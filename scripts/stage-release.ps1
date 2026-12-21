$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a stable version' }
$directory = Join-Path $root "release/v$version"
$notes = Get-Item -LiteralPath (Join-Path $root "docs/releases/release-$version.md")
$setup = Get-Item -LiteralPath (Join-Path $root "release/build/Moment-Setup-$version-x64.exe")
$unpacked = Get-Item -LiteralPath (Join-Path $root 'release/build/win-unpacked')
$program = Get-Item -LiteralPath (Join-Path $unpacked.FullName 'Moment.exe')
foreach ($file in $setup, $program) {
    if ($file.VersionInfo.FileVersion -ne $version) { throw "Unexpected version in $file" }
}
$resources = Join-Path $root 'release/build/win-unpacked/resources'
if (Test-Path -LiteralPath (Join-Path $resources 'app-update.yml')) { throw 'Unexpected update feed' }
foreach ($name in 'LICENSE','notices.txt','blocknote-notice.txt','PRIVACY.md','CODE_SIGNING.md','SECURITY.md','THIRD_PARTY_NOTICES.md','../LICENSE.electron.txt','../LICENSES.chromium.html') {
    $notice = Get-Item -LiteralPath (Join-Path $resources $name)
    if (!$notice.Length) { throw "Empty notice $name" }
}
if (Test-Path -LiteralPath $directory) { throw "Release already exists at $directory" }
New-Item -ItemType Directory -Path $directory | Out-Null
$copy = Copy-Item -LiteralPath $setup.FullName -Destination $directory -PassThru
if ((Get-FileHash -LiteralPath $copy.FullName).Hash -ne (Get-FileHash -LiteralPath $setup.FullName).Hash) {
    throw 'Installer copy mismatch'
}

# Keep one top-level folder, including all runtime files and license notices.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = Join-Path $directory "Moment-Windows-$version-x64.zip"
$archive = [IO.Compression.ZipFile]::Open($zip, [IO.Compression.ZipArchiveMode]::Create, [Text.Encoding]::UTF8)
try {
    foreach ($file in Get-ChildItem -LiteralPath $unpacked.FullName -File -Recurse -Force) {
        $relative = $file.FullName.Substring($unpacked.FullName.Length + 1).Replace('\','/')
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, "Moment/$relative")
    }
} finally { $archive.Dispose() }

$checksums = foreach ($file in $copy.FullName, $zip) {
    $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $([IO.Path]::GetFileName($file))"
}
Copy-Item -LiteralPath $notes.FullName -Destination $directory
$checksums | Set-Content -LiteralPath (Join-Path $directory 'SHA256SUMS.txt') -Encoding ASCII
Get-ChildItem -LiteralPath $directory | Select-Object Name,Length
