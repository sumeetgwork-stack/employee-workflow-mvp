Add-Type -AssemblyName System.Windows.Forms
$wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
Write-Output "WorkingArea: X=$($wa.X) Y=$($wa.Y) W=$($wa.Width) H=$($wa.Height)"

# Now test arrangement logic
$procs = Get-Process | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object Name, MainWindowTitle, MainWindowHandle
$procs | Format-Table -AutoSize
