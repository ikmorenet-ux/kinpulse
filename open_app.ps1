# Launch KinPulse in default web browser and start background server
$appUrl = "http://127.0.0.1:3456"
Start-Process $appUrl
& "C:\Users\USER\AppData\Roaming\Antigravity\bin\agy-node.cmd" "$PSScriptRoot\server.js"
