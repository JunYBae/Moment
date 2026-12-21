$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
function Read-Appointment($item) {
    $status = [int]$item.MeetingStatus
    # Canceled items may no longer expose schedule or recurrence details.
    if ($status -in 5,7) { return @{ meetingStatus = $status } }
    # Active items carry their status as well, so downstream filtering uses the same field.
    $start = $item.Start
    $end = $item.End
    $allDay = [bool]$item.AllDayEvent
    if ($allDay) { $end = $end.AddDays(-1) }
    return @{
        meetingStatus = $status
        title = [string]$item.Subject
        location = [string]$item.Location
        date = $start.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
        endDate = $end.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
        start = $start.ToString('HH:mm', [cultureinfo]::InvariantCulture)
        end = $end.ToString('HH:mm', [cultureinfo]::InvariantCulture)
        allDay = $allDay
    }
}

function Read-Calendar($calendar) {
    $from = [datetime]::Today.AddDays(-15)
    $until = $from.AddDays(31)
    $items = $calendar.Items
    # Outlook requires ascending Start order before expanding and restricting.
    $items.Sort('[Start]')
    $items.IncludeRecurrences = $true
    $filter = "[Start] < '$($until.ToString('g'))' AND [End] >= '$($from.ToString('g'))'"
    $matchesInRange = $items.Restrict($filter)
    if ($null -eq $matchesInRange) { throw 'Calendar query failed' }
    $seen = @{}
    $store = $calendar.StoreID
    $session = $calendar.Session
    # Count is undefined for an expanded collection. Never enumerate unbounded recurrences.
    $entries = @(foreach ($occurrence in $matchesInRange) {
        if ($null -eq $occurrence.Class) { throw 'Missing item' }
        if ($occurrence.Class -ne 26) { continue }
        if ($occurrence.Start -ge $until -or $occurrence.End -lt $from) { throw 'Invalid date filter' }
        if ($occurrence.End -eq $from -and $occurrence.Start -lt $from) { continue }
        $id = $occurrence.EntryID
        if (!$id) { throw 'Missing calendar identifier' }
        if ($seen.ContainsKey($id)) { continue }
        $seen[$id] = $true
        $item = $occurrence
        if ($occurrence.IsRecurring) {
            $item = $session.GetItemFromID($id, $store)
            if ($item.RecurrenceState -ne 1) { throw 'Missing recurrence master' }
        }
        $entry = Read-Appointment $item
        if ($entry.meetingStatus -in 5,7) { continue }
        $entry.entryId = $item.EntryID
        $entry.globalId = $item.GlobalAppointmentID
        $entry.modified = $item.LastModificationTime.ToUniversalTime().ToString('o')
        if ($item.IsRecurring) {
            $pattern = $item.GetRecurrencePattern()
            $type = [int]$pattern.RecurrenceType
            $rule = @{ type = $type; interval = [int]$pattern.Interval }
            if ($type -in 1,3,6) { $rule.mask = [int]$pattern.DayOfWeekMask }
            if ($type -in 3,6) { $rule.instance = [int]$pattern.Instance }
            if ($type -in 2,5) { $rule.day = [int]$pattern.DayOfMonth }
            if (!$pattern.NoEndDate) {
                $rule.until = $pattern.PatternEndDate.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
            }
            $entry.pattern = $rule
            $entry.exceptions = @{}
            foreach ($exception in $pattern.Exceptions) {
                # Include moved occurrences even if their original date is outside this window.
                $original = $exception.OriginalDate
                if ($original -ge $until -or $original.Date.AddDays(($item.End.Date - $item.Start.Date).Days) -lt $from) {
                    if ($exception.Deleted) { continue }
                    $moved = $exception.AppointmentItem
                    if ($moved.Start -ge $until -or $moved.End -lt $from) { continue }
                }
                $key = $original.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
                if ($exception.Deleted) { $entry.exceptions[$key] = @{deleted = $true} }
                else { $entry.exceptions[$key] = Read-Appointment $exception.AppointmentItem }
            }
        }
        $entry
    })
    @{ windowStart = $from.ToString('yyyy-MM-dd', [cultureinfo]::InvariantCulture)
       store = $store; folder = $calendar.EntryID; name = $calendar.Name; account = $calendar.Store.DisplayName; entries = @($entries) } | ConvertTo-Json -Depth 8 -Compress
}

$outlook = New-Object -ComObject Outlook.Application
Read-Calendar ($outlook.GetNamespace('MAPI').GetDefaultFolder(9))
