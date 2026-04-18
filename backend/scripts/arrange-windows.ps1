param(
    [string]$MainProcess,
    [string]$StackedProcesses
)

Add-Type -AssemblyName System.Windows.Forms

$user32 = @"
using System;
using System.Runtime.InteropServices;
public class Win32Arrange {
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
$scrX = $workArea.X
$scrY = $workArea.Y

$mainWidth = [math]::Floor($scrWidth * 0.65)
$stackedWidth = $scrWidth - $mainWidth

function ForceForeground($hwnd) {
    $fgHwnd = [Win32Arrange]::GetForegroundWindow()
    [uint32]$fgPid = 0
    $fgThread = [Win32Arrange]::GetWindowThreadProcessId($fgHwnd, [ref]$fgPid)
    $curThread = [Win32Arrange]::GetCurrentThreadId()
    
    if ($fgThread -ne $curThread) {
        [Win32Arrange]::AttachThreadInput($fgThread, $curThread, $true) | Out-Null
        [Win32Arrange]::SetForegroundWindow($hwnd) | Out-Null
        [Win32Arrange]::AttachThreadInput($fgThread, $curThread, $false) | Out-Null
    } else {
        [Win32Arrange]::SetForegroundWindow($hwnd) | Out-Null
    }
}

# Find the FIRST matching window handle from a pipe-delimited list of process alternatives
# e.g. "WindowsTerminal|powershell|cmd" — returns handles from whichever one is found first
function FindWindowHandles($altNames) {
    $candidates = $altNames.Split('|') | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }
    $handles = @()
    foreach ($name in $candidates) {
        $procs = Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }
        foreach ($p in $procs) {
            $handles += $p.MainWindowHandle
        }
    }
    return $handles
}

function MoveWindow($hwnd, $x, $y, $w, $h) {
    [Win32Arrange]::ShowWindow($hwnd, $SW_SHOWNORMAL) | Out-Null
    Start-Sleep -Milliseconds 50
    [Win32Arrange]::SetWindowPos($hwnd, [IntPtr]::Zero, $x, $y, $w, $h, 0x0040) | Out-Null
}

# --- MAIN LOGIC ---

# MainProcess uses commas as alternative names for ONE tool: "WindowsTerminal,powershell,cmd"
# StackedProcesses uses semicolons to separate different tools, commas for alternatives within:
#   "chrome,msedge;slack"  means Tool1=chrome OR msedge, Tool2=slack

# Convert commas in MainProcess to pipes for our internal parser
$mainAlts = $MainProcess.Replace(',', '|')

# For stacked, we expect semicolon-delimited tool groups from the backend.
# But the old backend sends comma-delimited process names that may be multi-alternative.
# We handle BOTH old format (comma-only) and new format (semicolon-separated).
$stackedToolGroups = @()
if (![string]::IsNullOrWhiteSpace($StackedProcesses)) {
    if ($StackedProcesses.Contains(';')) {
        # New format: "chrome,msedge;slack"
        $stackedToolGroups = $StackedProcesses.Split(';') | Where-Object { $_ -ne '' }
    } else {
        # Old format: entire string is alternatives for ONE stacked tool
        $stackedToolGroups = @($StackedProcesses)
    }
}

# 1. Position the main tool on the left 65%
$mainHandles = FindWindowHandles $mainAlts
foreach ($h in $mainHandles) {
    MoveWindow $h $scrX $scrY $mainWidth $scrHeight
}

# 2. Position stacked tools on the right 35%, evenly divided vertically
if ($stackedToolGroups.Count -gt 0) {
    $stackHeight = [math]::Floor($scrHeight / $stackedToolGroups.Count)
    $currentY = $scrY
    foreach ($group in $stackedToolGroups) {
        $alts = $group.Replace(',', '|')
        $handles = FindWindowHandles $alts
        foreach ($h in $handles) {
            MoveWindow $h ($scrX + $mainWidth) $currentY $stackedWidth $stackHeight
        }
        $currentY += $stackHeight
    }
}

# 3. Finally, bring main tool to absolute foreground
Start-Sleep -Milliseconds 100
if ($mainHandles.Count -gt 0) {
    ForceForeground $mainHandles[0]
}
