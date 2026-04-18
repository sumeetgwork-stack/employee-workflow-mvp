// Real OS Activity Engine
const { exec } = require('child_process');
const path = require('path');

let isSimulatingIdle = false;

const toggleIdle = () => {
  isSimulatingIdle = !isSimulatingIdle;
  return isSimulatingIdle;
};

const getIconForApp = (appName) => {
  const name = appName.toLowerCase();
  if (name.includes('code') || name.includes('cursor')) return '⚙️';
  if (name.includes('chrome') || name.includes('edge') || name.includes('brave') || name.includes('firefox')) return '🌐';
  if (name.includes('slack') || name.includes('teams') || name.includes('discord')) return '💬';
  if (name.includes('powershell') || name.includes('cmd') || name.includes('terminal') || name.includes('antigravity')) return '🖥️';
  if (name.includes('postman') || name.includes('insomnia')) return '📡';
  if (name.includes('notion') || name.includes('obsidian')) return '📝';
  return '💻';
};

const initMonitor = (callback) => {
  const scriptPath = path.join(__dirname, '..', 'windows-monitor.ps1');
  
  setInterval(() => {
    if (isSimulatingIdle) return;
    
    exec(`powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"`, (error, stdout) => {
      if (error) return; // Silent fail if powershell errors out occasionally
      
      const output = stdout.trim();
      if (!output) return;
      
      const parts = output.split('|');
      const processName = parts[0] ? parts[0].trim() : 'Unknown';
      const windowTitle = parts.slice(1).join('|').trim() || 'Unknown';
      
      // Filter out empty ghost windows
      if (windowTitle === 'Unknown' || windowTitle === '') return;
      
      callback({
        app_name: processName,
        window_title: windowTitle,
        icon: getIconForApp(processName)
      });
    });
  }, 5000); // Check every 5 seconds for a snappy, responsive UI tracking mapping
};

module.exports = {
  initMonitor,
  toggleIdle
};
