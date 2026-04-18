Add-Type @"
using System;
using System.Runtime.InteropServices;
public class FGWin {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
}
"@

$h = [FGWin]::GetForegroundWindow()
[uint32]$p = 0
[FGWin]::GetWindowThreadProcessId($h, [ref]$p) | Out-Null
if ($p -gt 0) {
    $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
    if ($proc) { Write-Output $proc.Name }
}
