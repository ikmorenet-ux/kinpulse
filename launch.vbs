Set WshShell = CreateObject("WScript.Shell")
scriptDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir
WshShell.Environment("Process")("ELECTRON_RUN_AS_NODE") = "1"
WshShell.Run """C:\Users\USER\AppData\Local\Programs\antigravity\Antigravity.exe"" server.js", 0, False
WScript.Sleep 1000
WshShell.Run "http://localhost:3456"
