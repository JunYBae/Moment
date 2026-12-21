$from = [datetime]::Today.AddDays(-15)
$until = $from.AddDays(31)
function New-Sample($id, $start, $end) {
    [pscustomobject]@{
        Class = 26; EntryID = $id; Subject = $id; Start = $start; End = $end
        LastModificationTime = $from; IsRecurring = $false; MeetingStatus = 1
    }
}

$items = [pscustomobject]@{ IncludeRecurrences = $false; Sorted = $false }
$items | Add-Member ScriptMethod Sort {
    param($column)
    if ($column -ne '[Start]' -or $this.IncludeRecurrences) { throw 'Unexpected sort' }
    $this.Sorted = $true
}
$items | Add-Member ScriptMethod Restrict {
    param($filter)
    $expected = "[Start] < '$($until.ToString('g'))' AND [End] >= '$($from.ToString('g'))'"
    if (!$this.Sorted -or !$this.IncludeRecurrences -or $filter -ne $expected) { throw 'Unexpected query' }
    if ($scenario -eq 'failure') { return $null }
    if ($scenario -eq 'empty') { return ,@() }
    if ($scenario -eq 'outside') { return New-Sample 'excluded' $until $until.AddHours(1) }
    New-Sample 'midnight' $from.AddHours(-1) $from
    New-Sample 'first' $from $from.AddHours(1)
    New-Sample 'last' $until.AddMinutes(-1) $until
    foreach ($day in 1,2) {
        $instance = New-Sample 'series' $from.AddDays($day) $from.AddDays($day).AddHours(1)
        $instance.IsRecurring = $true
        $instance
    }
    [pscustomobject]@{ Class=26; EntryID='cancel'; MeetingStatus=7; Start=$from; End=$from.AddHours(1) }
}
$session = [pscustomobject]@{ Reads = 0 }
$session | Add-Member ScriptMethod GetItemFromID {
    param($id, $store)
    if ($id -ne 'series' -or $store -ne 'store') { throw 'Wrong master key' }
    $this.Reads++
    if ($scenario -eq 'no-master') { return $null }
    $master = New-Sample $id $from.AddYears(-1) $from.AddYears(-1).AddHours(1)
    $master.IsRecurring = $true
    $master | Add-Member NoteProperty RecurrenceState 1
    $master | Add-Member ScriptMethod GetRecurrencePattern {
        @{ RecurrenceType=0; Interval=1; NoEndDate=$true; Exceptions=@(@{OriginalDate=$from;Deleted=$true}) }
    }
    $master
}

try {
    $result = Read-Calendar @{ StoreID='store'; EntryID='default'; Items=$items; Session=$session; Store=@{DisplayName='Example'} }
    @{ snapshot=($result | ConvertFrom-Json); masterReads=$session.Reads } | ConvertTo-Json -Depth 10 -Compress
} catch {
    @{ error=$_.Exception.Message } | ConvertTo-Json -Compress
}
