# PowerShell script to create Desktop Shortcut for KinPulse
$wsh = New-Object -ComObject WScript.Shell
$desktopPaths = @(
    [Environment]::GetFolderPath('Desktop'),
    "$env:USERPROFILE\Desktop",
    "$env:USERPROFILE\OneDrive\Desktop"
)

$targetDesktop = $null
foreach ($path in $desktopPaths) {
    if (![string]::IsNullOrEmpty($path) -and (Test-Path $path)) {
        $targetDesktop = $path
        break
    }
}

if (!$targetDesktop) {
    $targetDesktop = "$env:USERPROFILE\OneDrive\Desktop"
}

$workspaceDir = "c:\Users\USER\OneDrive\Documents\Antigravity"
$shortcutPath = Join-Path $targetDesktop "KinPulse - Sibling Birthday Radar.lnk"

# Remove existing if any
if (Test-Path $shortcutPath) {
    Remove-Item -Path $shortcutPath -Force -ErrorAction SilentlyContinue
}

$shortcut = $wsh.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "wscript.exe"
$shortcut.Arguments = "`"$workspaceDir\launch.vbs`""
$shortcut.WorkingDirectory = $workspaceDir
$shortcut.Description = "KinPulse - Sibling Birthday Radar and Secret Circle"
$shortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll, 260"
$shortcut.Save()

Write-Output "Shortcut successfully created at: $shortcutPath"
