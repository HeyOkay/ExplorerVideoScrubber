param([string]$WindhawkPath='C:\Program Files\Windhawk')
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$buildDir=Join-Path $projectRoot 'build'
New-Item -ItemType Directory -Force -Path $buildDir | Out-Null
$env:TEMP=$buildDir;$env:TMP=$buildDir
$source=Join-Path $projectRoot 'explorer-video-scrubber.wh.cpp'
$match=[regex]::Match([IO.File]::ReadAllText($source),'(?m)^// @version\s+(\S+)')
if(-not $match.Success){throw 'Missing mod version'}
$engine=Get-ChildItem (Join-Path $WindhawkPath 'Engine') -Directory | Where-Object {Test-Path (Join-Path $_.FullName '64\windhawk.lib')} | Sort-Object Name -Descending | Select-Object -First 1
if(-not $engine){throw 'Existing Windhawk x64 engine was not found'}
$compiler=Join-Path $WindhawkPath 'Compiler\bin\clang++.exe'
$buildArgs=@('-target','x86_64-w64-mingw32','-std=c++23','-O2','-static','-shared','-Wl,--export-all-symbols',
 '-DUNICODE','-D_UNICODE','-DWINVER=0x0A00','-D_WIN32_WINNT=0x0A00','-D_WIN32_IE=0x0A00',
 '-DNTDDI_VERSION=0x0A000008','-DWH_MOD','-DWH_MOD_ID=L"explorer-video-scrubber"',
 ('-DWH_MOD_VERSION=L"'+$match.Groups[1].Value+'"'),'-include','windhawk_api.h','-Wno-pragma-pack','-Wall','-Wextra','-Werror',
 $source,(Join-Path $engine.FullName '64\windhawk.lib'),'-lole32','-loleaut32','-luuid','-lcomctl32','-lgdi32',
 '-lshlwapi','-lshell32','-lpsapi','-lruntimeobject','-lwindowscodecs','-o',(Join-Path $buildDir 'explorer-video-scrubber.dll'))
& $compiler @buildArgs
if($LASTEXITCODE -ne 0){throw "Compiler failed: $LASTEXITCODE"}
Write-Output (Join-Path $buildDir 'explorer-video-scrubber.dll')
