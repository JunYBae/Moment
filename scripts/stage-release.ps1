$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable version' }
$directory = Join-Path $root "release/v$version"
$notes = Get-Item -LiteralPath (Join-Path $root "docs/releases/release-$version.md")
$files = foreach ($type in 'Setup','Portable') {
    $file = Get-Item -LiteralPath (Join-Path $root "release/build/Moment-$type-$version-x64.exe")
    if ($file.VersionInfo.FileVersion -ne $version) { throw "Unexpected version in $file" }
    $file
}
$resources = Join-Path $root 'release/build/win-unpacked/resources'
if (Test-Path -LiteralPath (Join-Path $resources 'app-update.yml')) { throw 'Unexpected update feed' }
foreach ($name in 'LICENSE','notices.txt','blocknote-notice.txt','PRIVACY.md','CODE_SIGNING.md','SECURITY.md','THIRD_PARTY_NOTICES.md','../LICENSE.electron.txt','../LICENSES.chromium.html') {
    $notice = Get-Item -LiteralPath (Join-Path $resources $name)
    if (!$notice.Length) { throw "Empty notice $name" }
}
if (Test-Path -LiteralPath $directory) { throw "Release already exists at $directory" }
New-Item -ItemType Directory -Path $directory | Out-Null
$checksums = foreach ($file in $files) {
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    $copy = Copy-Item -LiteralPath $file.FullName -Destination $directory -PassThru
    if ((Get-FileHash -LiteralPath $copy.FullName -Algorithm SHA256).Hash -ne $hash) {
        throw "Copy mismatch for $file"
    }
    "$($hash.ToLowerInvariant())  $($file.Name)"
}
Copy-Item -LiteralPath $notes.FullName -Destination $directory
$checksums | Set-Content -LiteralPath (Join-Path $directory 'SHA256SUMS.txt') -Encoding ASCII
Get-ChildItem -LiteralPath $directory | Select-Object Name,Length
