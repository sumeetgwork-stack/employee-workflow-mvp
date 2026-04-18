$user32Monitor = @"
using System;
using System.Runtime.InteropServices;
public class Win32Monitor {
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
}
"@
Add-Type -TypeDefinition $user32Monitor -ErrorAction SilentlyContinue

# Force output encoding to UTF-8 and auto-flush  
$OutputEncoding = [System.Text.Encoding]::UTF8

$lastPName = ""

while ($true) {
    try {
        $hwnd = [Win32Monitor]::GetForegroundWindow()
        
        if ($hwnd -ne [IntPtr]::Zero) {
            [uint32]$pid = 0
            [Win32Monitor]::GetWindowThreadProcessId($hwnd, [ref]$pid) | Out-Null
            
            if ($pid -gt 0) {
                $proc = Get-Process -Id $pid -ErrorAction SilentlyContinue
                if ($proc) {
                    $pname = $proc.Name
                    if ($pname -ne $lastPName) {
                        $lastPName = $pname
                        # Use Write-Host to bypass PowerShell's output buffering
                        # Node.js reads this from stderr when using spawn
                        Write-Host "FOCUS: $pname"
                    }
                }
            }
        }
    } catch {
        # ignore transient access errors
    }

    Start-Sleep -Milliseconds 400
}
