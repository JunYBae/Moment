$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
    throw 'Run this installation test only on a disposable GitHub-hosted Windows runner'
}

$version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
$stage = Join-Path $PWD "release/v$version"
$target = Join-Path $env:RUNNER_TEMP 'MomentInstallTest'
$profile = Join-Path $env:APPDATA 'moment'
if ((Test-Path -LiteralPath $target) -or (Test-Path -LiteralPath $profile)) { throw 'Expected a fresh runner' }
$setup = Join-Path $stage "Moment-Setup-$version-x64.exe"
$portable = Join-Path $stage "Moment-Portable-$version-x64.exe"
$source = (Resolve-Path 'release/build/win-unpacked/resources/app.asar').Path
$expected = (Get-FileHash -LiteralPath $source).Hash

function Invoke-MomentInstaller($file, $arguments) {
    $process = Start-Process -FilePath $file -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw "Installer failed: $($process.ExitCode)" }
}

function Test-MomentStartup($file) {
    $process = Start-Process -FilePath $file -WindowStyle Hidden -PassThru
    try {
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Seconds 1
            if ($process.HasExited) { throw "Early exit: $($process.ExitCode)" }
            if ((Test-Path -LiteralPath "$profile/moment.sqlite") -and
                (Get-Process -Name '모먼트' -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0)) {
                Write-Output "Startup OK: $file"
                return
            }
        }
        throw "No main window or SQLite database: $file"
    } finally {
        if (!$process.HasExited) { $process.Kill($true); $process.WaitForExit() }
    }
}

foreach ($pass in 1,2) {
    Invoke-MomentInstaller $setup "/S /currentuser /D=$target"
    $archive = Join-Path $target 'resources/app.asar'
    if ((Get-FileHash -LiteralPath $archive).Hash -ne $expected) { throw 'Installed app mismatch' }
    Write-Output "Install pass $pass verified"
    Test-MomentStartup (Join-Path $target '모먼트.exe')
    $uninstaller = Get-ChildItem -LiteralPath $target -Filter 'Uninstall*.exe' -File
    Invoke-MomentInstaller $uninstaller.FullName '/S /currentuser'
    if (Test-Path -LiteralPath $archive) { throw 'Uninstall failed' }
    Write-Output "Uninstall pass $pass verified"
}
Test-MomentStartup $portable
