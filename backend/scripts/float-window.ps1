param(
    [string]$ProcessName
)

Add-Type -AssemblyName System.Windows.Forms

$user32 = @"
using System;
using System.Runtime.InteropServices;
public class Win32Float {
    [DllImport("user32.dll")]
    public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll")]
    public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("kernel32.dll")]
    public static extern uint GetCurrentThreadId();
}
"@
Add-Type -TypeDefinition $user32 -ErrorAction SilentlyContinue

$SW_SHOWNORMAL = 1

$workArea = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$scrWidth = $workArea.Width
$scrHeight = $workArea.Height

# Small floating tab dimensions (40% width, 50% height), centered
$floatWidth = [math]::Floor($scrWidth * 0.4)
$floatHeight = [math]::Floor($scrHeight * 0.5)
$x = [math]::Floor(($scrWidth - $floatWidth) / 2)
$y = [math]::Floor(($scrHeight - $floatHeight) / 2)

function ForceForeground($hwnd) {
    $fgHwnd = [Win32Float]::GetForegroundWindow()
    [uint32]$fgPid = 0
    $fgThread = [Win32Float]::GetWindowThreadProcessId($fgHwnd, [ref]$fgPid)
    $curThread = [Win32Float]::GetCurrentThreadId()
    
    if ($fgThread -ne $curThread) {
        [Win32Float]::AttachThreadInput($fgThread, $curThread, $true) | Out-Null
        [Win32Float]::SetForegroundWindow($hwnd) | Out-Null
        [Win32Float]::AttachThreadInput($fgThread, $curThread, $false) | Out-Null
    } else {
        [Win32Float]::SetForegroundWindow($hwnd) | Out-Null
    }
}

function FloatProcessWindow($procName) {
    if ([string]::IsNullOrWhiteSpace($procName)) { return $false }
    $names = $procName.Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }
    
    $floated = $false
    foreach ($n in $names) {
        $procs = Get-Process -Name $n -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }
        foreach ($proc in $procs) {
            $hwnd = $proc.MainWindowHandle
            [Win32Float]::ShowWindow($hwnd, $SW_SHOWNORMAL) | Out-Null
            Start-Sleep -Milliseconds 50
            [Win32Float]::SetWindowPos($hwnd, [IntPtr]::Zero, $x, $y, $floatWidth, $floatHeight, 0x0040) | Out-Null
            ForceForeground $hwnd
            $floated = $true
        }
    }
    return $floated
}

# Poll for up to 10 seconds waiting for the window to appear
for ($i = 0; $i -lt 20; $i++) {
    $success = FloatProcessWindow $ProcessName
    if ($success) {
        Write-Output "Window forced into floating mode."
        exit 0
    }
    Start-Sleep -Milliseconds 500
}

Write-Error "Could not find a valid window handle for process '$ProcessName'."
exit 1
