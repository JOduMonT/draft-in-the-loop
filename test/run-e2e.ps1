# Windows only. Drives real Obsidian windows, each with a fresh profile and vault, and asks for two real answers.
# They come from Claude Code. For another program: $env:PROVIDER = 'codex', and $env:PROGRAM and $env:MODEL if needed.
# For Ollama, LM Studio or llama.cpp: $env:PROVIDER = 'ollama', 'lmstudio' or 'llamacpp', $env:MODEL, and $env:ADDRESS if it is not the usual one.
# run-e2e.ps1, or run-e2e.ps1 review, or run-e2e.ps1 -Source <folder with main.js, styles.css and manifest.json>
# Without -Latest, it runs the version inside the installer. With -Latest, the newest update your own Obsidian downloaded
# (obsidian-<version>.asar in %APPDATA%\obsidian). The "plugin loads" line names the version that ran.
param([string[]]$Parts = @('write', 'settings', 'review'), [string]$Source = (Split-Path $PSScriptRoot), [switch]$Latest)
$update = $null
if ($Latest) {
  $update = Get-ChildItem "$env:APPDATA\obsidian\obsidian-*.asar" -ErrorAction SilentlyContinue |
    Sort-Object { [version]($_.BaseName -replace '^obsidian-', '') } | Select-Object -Last 1
  if (-not $update) { throw "No downloaded Obsidian update in $env:APPDATA\obsidian. Open Obsidian and let it update first." }
}
$root = "$env:TEMP\draft-in-the-loop-e2e\run"
$shots = "$env:TEMP\draft-in-the-loop-e2e\shots"
$utf8 = New-Object Text.UTF8Encoding $false
function Stop-TestObsidian {
  Get-CimInstance Win32_Process -Filter "Name='Obsidian.exe'" | Where-Object { $_.CommandLine -like '*\draft-in-the-loop-e2e\*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
}
Stop-TestObsidian
if (Test-Path $root) { Remove-Item $root -Recurse -Force }
New-Item -ItemType Directory -Force $shots | Out-Null
$port = 9341
$jobs = foreach ($part in $Parts) {
  $plugin = "$root\$part\vault\.obsidian\plugins\draft-in-the-loop"
  New-Item -ItemType Directory -Force $plugin, "$root\$part\profile" | Out-Null
  Copy-Item "$Source\main.js", "$Source\styles.css", "$Source\manifest.json" $plugin
  $vault = @{ vaults = @{ a1b2c3d4e5f60718 = @{ path = "$root\$part\vault"; open = $true; ts = 1767000000000 } } }
  [IO.File]::WriteAllText("$root\$part\profile\obsidian.json", ($vault | ConvertTo-Json -Depth 5), $utf8)
  if ($update) { Copy-Item $update.FullName "$root\$part\profile\" }
  Start-Process 'C:\Program Files\Obsidian\Obsidian.exe' -ArgumentList "--user-data-dir=`"$root\$part\profile`"", "--remote-debugging-port=$port" -WindowStyle Minimized
  Start-Process node -ArgumentList "`"$PSScriptRoot\e2e.js`"", $part, $port, "`"$shots`"" -NoNewWindow -PassThru -RedirectStandardOutput "$root\$part.log" -RedirectStandardError "$root\$part.err"
  $port++
}
$jobs | Wait-Process -Timeout 150
Stop-TestObsidian
foreach ($part in $Parts) { "== $part"; Get-Content "$root\$part.log", "$root\$part.err" -Encoding UTF8 }