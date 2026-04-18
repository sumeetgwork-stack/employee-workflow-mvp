import React, { useState, useEffect, useRef } from 'react';

const TOOL_CONFIG = {
  'VS Code': { icon: '⚙️', color: 'from-blue-500 to-blue-700', desc: 'Code Editor', shortcut: 'Ctrl+Shift+V' },
  'Chrome': { icon: '🌐', color: 'from-yellow-500 to-orange-600', desc: 'Web Browser', shortcut: 'Ctrl+Shift+C' },
  'Terminal': { icon: '🖥️', color: 'from-green-500 to-emerald-700', desc: 'Command Line', shortcut: 'Ctrl+Shift+T' },
  'Postman': { icon: '📡', color: 'from-orange-500 to-red-600', desc: 'API Testing', shortcut: 'Ctrl+Shift+P' },
  'Slack': { icon: '💬', color: 'from-purple-500 to-fuchsia-600', desc: 'Team Chat', shortcut: 'Ctrl+Shift+S' },
  'Notion': { icon: '📝', color: 'from-gray-400 to-gray-600', desc: 'Notes & Docs', shortcut: 'Ctrl+Shift+N' },
  'Figma': { icon: '🎨', color: 'from-pink-500 to-rose-600', desc: 'Design Tool', shortcut: 'Ctrl+Shift+F' },
  'Jira': { icon: '📋', color: 'from-blue-400 to-indigo-600', desc: 'Project Tracker', shortcut: 'Ctrl+Shift+J' },
  'Docker': { icon: '🐳', color: 'from-cyan-500 to-blue-600', desc: 'Containers', shortcut: 'Ctrl+Shift+D' },
  'Cypress': { icon: '🧪', color: 'from-teal-500 to-green-600', desc: 'E2E Testing', shortcut: 'Ctrl+Shift+Y' },
};

export default function FocusMode({ task, api, onComplete, onExit }) {
  const [elapsed, setElapsed] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [toolsLaunched, setToolsLaunched] = useState([]);
  const [toolLaunching, setToolLaunching] = useState(null); // currently launching tool name
  const [launchNotif, setLaunchNotif] = useState(null);
  const [phase, setPhase] = useState('setup'); // 'setup' | 'working' | 'completing'
  const [breatheIn, setBreatheIn] = useState(true);
  const timerRef = useRef(null);

  // Start elapsed timer
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsed(e => e + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []);

  // Breathing animation cycle
  useEffect(() => {
    const b = setInterval(() => setBreatheIn(v => !v), 4000);
    return () => clearInterval(b);
  }, []);

  // Keyboard trap — prevent Escape from closing
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowExitConfirm(true);
      }
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, []);

  const formatTime = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m ${sec.toString().padStart(2, '0')}s`;
    return `${m}m ${sec.toString().padStart(2, '0')}s`;
  };

  const progressPercent = task.predicted_duration_minutes
    ? Math.min(100, Math.round((elapsed / (task.predicted_duration_minutes * 60)) * 100))
    : 0;

  // Animation state for macOS-style launch
  const [launchAnim, setLaunchAnim] = useState(null); // { toolName, phase: 'expand' | 'flyout' | null }
  const [mainTool, setMainTool] = useState(null);
  const [arranging, setArranging] = useState(false);

  // OS Monitor Web Streams
  useEffect(() => {
    const sse = new EventSource(`${api}/api/tools/monitor/stream`);
    sse.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'MAIN_TOOL_SWITCHED') {
          setMainTool(data.toolName);
          setLaunchNotif({ msg: `⚡ Autodetected focus shift. ${data.toolName} is now Main.`, type: 'success' });
          setTimeout(() => setLaunchNotif(null), 3000);
        }
      } catch (err) {}
    };
    return () => sse.close();
  }, [api]);

  useEffect(() => {
    // If we have at least 1 tool running, instruct backend to actively monitor
    // and assume Chrome is the secondary default tool if they only have 1!
    if (toolsLaunched.length > 0) {
      const activeTools = toolsLaunched.length === 1 && !toolsLaunched.includes('Chrome')
        ? [...toolsLaunched, 'Chrome']
        : toolsLaunched;

      fetch(`${api}/api/tools/monitor/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tools: activeTools })
      }).catch(() => {});
    }
  }, [toolsLaunched, api]);

  const arrangeTools = async (selectedMainTool) => {
    if (arranging || toolsLaunched.length < 2) return;
    
    setMainTool(selectedMainTool);
    setArranging(true);
    setLaunchNotif({ msg: `🔄 Arranging windows: ${selectedMainTool} set as main`, type: 'success' });
    
    try {
      const otherTools = toolsLaunched.filter(t => t !== selectedMainTool);
      await fetch(`${api}/api/tools/arrange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mainTool: selectedMainTool, otherTools })
      });
    } catch (e) {
      console.error('Failed to arrange windows:', e);
    }
    
    setTimeout(() => {
      setArranging(false);
      setLaunchNotif(null);
    }, 2000);
  };

  const launchTool = async (toolName) => {
    if (toolLaunching || launchAnim) return;
    
    if (toolsLaunched.includes(toolName)) {
      if (toolsLaunched.length > 1) {
        arrangeTools(toolName);
      } else {
        // Automatically assume they want to split their current browser alongside the launched tool
        setMainTool(toolName);
        setArranging(true);
        setLaunchNotif({ msg: `🔄 Splitting screen with DeepShell OS (Chrome)`, type: 'success' });
        
        try {
          await fetch(`${api}/api/tools/arrange`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mainTool: toolName, otherTools: ['Chrome'] })
          });
        } catch (e) {
          console.error('Failed to arrange windows:', e);
        }
        
        setTimeout(() => {
          setArranging(false);
          setLaunchNotif(null);
        }, 2000);
      }
      return;
    }
    
    const cfg = TOOL_CONFIG[toolName] || { icon: '💻', color: 'from-slate-500 to-slate-700', desc: 'Application' };
    
    // Phase 1: Show expanding window animation
    setLaunchAnim({ toolName, phase: 'expand', cfg });
    setToolLaunching(toolName);

    // Phase 2: After window expands, call backend to actually launch
    setTimeout(async () => {
      try {
        const res = await fetch(`${api}/api/tools/launch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ toolName })
        });
        const data = await res.json();

        // Phase 3: Fly the window out (mimics app going to desktop)
        setLaunchAnim(prev => prev ? { ...prev, phase: 'flyout' } : null);

        setTimeout(() => {
          setLaunchAnim(null);
          setToolLaunching(null);

          if (data.launched) {
            if (!toolsLaunched.includes(toolName)) {
              setToolsLaunched(prev => [...prev, toolName]);
            }
            setLaunchNotif({ msg: `✅ ${toolName} opened successfully. Shrinking to tab...`, type: 'success' });
            
            // The backend script will poll for up to 10s until the window renders, then resize it
            fetch(`${api}/api/tools/float`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ toolName })
            }).catch(e => console.error('Float error:', e));

          } else {
            setLaunchNotif({ msg: `⚠️ ${data.message}`, type: 'warn' });
          }
          setTimeout(() => setLaunchNotif(null), 3500);
        }, 700); // fly-out duration

      } catch (err) {
        setLaunchAnim(null);
        setToolLaunching(null);
        setLaunchNotif({ msg: `❌ Failed to launch ${toolName}`, type: 'error' });
        setTimeout(() => setLaunchNotif(null), 3500);
      }
    }, 800); // expand duration before API call
  };

  const startWorking = async () => {
    setPhase('working');
    try {
      await fetch(`${api}/api/tasks/${task.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'in_progress' })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleComplete = async () => {
    setPhase('completing');
    try {
      await fetch(`${api}/api/tasks/${task.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' })
      });
    } catch (e) {
      console.error(e);
    }
    setTimeout(() => onComplete(elapsed), 800);
  };

  const tools = Array.isArray(task.suggested_workflow) ? task.suggested_workflow : [];

  return (
    <div className="fixed inset-0 z-[200] bg-[#080a0f] flex flex-col overflow-hidden">
      {/* Ambient background effects */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className={`absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-[120px] transition-all duration-[4000ms] ease-in-out ${breatheIn ? 'bg-indigo-600/15 scale-110' : 'bg-purple-600/10 scale-90'}`}></div>
        <div className={`absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full blur-[100px] transition-all duration-[4000ms] ease-in-out ${breatheIn ? 'bg-emerald-600/10 scale-90' : 'bg-cyan-600/12 scale-110'}`}></div>
      </div>

      {/* Launch Notification Toast */}
      {launchNotif && (
        <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-[250] px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium
          ${launchNotif.type === 'success' ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300 shadow-emerald-500/10' : ''}
          ${launchNotif.type === 'warn' ? 'bg-amber-500/20 border-amber-500/30 text-amber-300' : ''}
          ${launchNotif.type === 'error' ? 'bg-red-500/20 border-red-500/30 text-red-300' : ''}
        `}>
          {launchNotif.msg}
        </div>
      )}

      {/* Top Bar — Locked indicator */}
      <div className="relative z-10 flex items-center justify-between px-6 py-3 bg-black/40 backdrop-blur-xl border-b border-white/[0.04]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/15 border border-red-500/25 rounded-full">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            <span className="text-xs font-semibold text-red-400 uppercase tracking-wider">Focus Locked</span>
          </div>
          <span className="text-xs text-slate-600">Complete the task to exit</span>
        </div>

        <div className="flex items-center gap-4">
          {toolLaunching && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-500/15 border border-indigo-500/25 rounded-full mr-2">
              <div className="w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs text-indigo-400 font-medium">Launching {toolLaunching}...</span>
            </div>
          )}
          <div className="text-right">
            <p className="text-2xl font-bold text-white tabular-nums tracking-tight">{formatTime(elapsed)}</p>
            <p className="text-[10px] text-slate-500">ELAPSED</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex items-center justify-center p-8">
        {phase === 'setup' ? (
          /* ═══════ SETUP PHASE: Show tools to launch ═══════ */
          <div className="max-w-3xl w-full">
            <div className="text-center mb-10">
              <p className="text-indigo-400 text-sm font-semibold uppercase tracking-widest mb-3">Entering Focus Mode</p>
              <h1 className="text-4xl font-bold text-white mb-4 leading-tight">{task.title}</h1>
              <p className="text-lg text-slate-400 max-w-xl mx-auto">{task.description}</p>
              <div className="flex items-center justify-center gap-4 mt-4 text-sm text-slate-500">
                <span>⏳ Estimated: ~{task.predicted_duration_minutes}m</span>
                <span className="text-slate-700">•</span>
                <span>🛠️ {tools.length} tools recommended</span>
              </div>
            </div>

            {/* Tool Cards */}
            <div className="mb-10">
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-4 text-center">Recommended Tools — Click to Launch or Set as Main</p>
              <div className="grid grid-cols-3 gap-4">
                {tools.map((toolName, i) => {
                  const cfg = TOOL_CONFIG[toolName] || { icon: '💻', color: 'from-slate-500 to-slate-700', desc: 'Application', shortcut: '—' };
                  const launched = toolsLaunched.includes(toolName);
                  const isMain = mainTool === toolName;

                  return (
                    <button
                      key={i}
                      onClick={() => launchTool(toolName)}
                      disabled={toolLaunching === toolName || arranging}
                      className={`group relative p-5 rounded-2xl border transition-all duration-300 text-left ${launched ? 'cursor-pointer' : 'cursor-pointer'}
                        ${isMain
                          ? 'bg-indigo-500/15 border-indigo-500/50 scale-[0.98] ring-2 ring-indigo-500/30'
                          : launched
                            ? 'bg-emerald-500/10 border-emerald-500/30 scale-[0.98] hover:border-indigo-400/50'
                            : toolLaunching === toolName
                              ? 'bg-indigo-500/10 border-indigo-500/30 animate-pulse'
                              : 'bg-white/[0.03] border-white/[0.08] hover:border-indigo-500/40 hover:bg-indigo-500/[0.06] hover:scale-[1.02]'
                        }`}
                    >
                      {/* Glow effect on hover */}
                      <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${cfg.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>

                      <div className="relative z-10">
                        <div className="flex items-start justify-between mb-3">
                          <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${cfg.color} flex items-center justify-center text-xl shadow-lg relative`}>
                            {toolLaunching === toolName ? (
                              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : cfg.icon}
                          </div>
                          
                          {isMain && (
                             <span className="text-indigo-400 text-xs font-semibold bg-indigo-500/20 px-2 py-0.5 rounded-full border border-indigo-500/30">🌟 Main View</span>
                          )}
                          {!isMain && launched && (
                            <span className="text-emerald-400 text-xs font-semibold bg-emerald-500/15 px-2 py-0.5 rounded-full">✅ Running</span>
                          )}
                          {!isMain && toolLaunching === toolName && (
                            <span className="text-indigo-400 text-xs font-semibold bg-indigo-500/15 px-2 py-0.5 rounded-full animate-pulse">Opening...</span>
                          )}
                        </div>
                        <h3 className="text-base font-semibold text-white mb-0.5">{toolName}</h3>
                        <p className="text-xs text-slate-500">{cfg.desc}</p>
                        <p className="text-[10px] text-slate-400 mt-2">
                          {isMain ? 'Currently focused' : launched ? (toolsLaunched.length > 1 ? 'Click to Set as Main (Split Screen)' : '● Window Active') : 'Click to launch'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Working Button */}
            <div className="flex justify-center">
              <button
                onClick={startWorking}
                className="group relative px-10 py-4 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-semibold text-lg shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/40 transition-all duration-300 hover:scale-105 cursor-pointer"
              >
                <span className="relative z-10">🚀 Enter Deep Work</span>
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-400 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </button>
            </div>
          </div>
        ) : phase === 'completing' ? (
          /* ═══════ COMPLETION ANIMATION ═══════ */
          <div className="text-center">
            <div className="w-24 h-24 rounded-full bg-emerald-500/20 border-2 border-emerald-500/50 flex items-center justify-center text-5xl mx-auto mb-6 animate-bounce">
              ✅
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">Task Complete!</h2>
            <p className="text-lg text-slate-400">You focused for {formatTime(elapsed)}</p>
          </div>
        ) : (
          /* ═══════ WORKING PHASE: Focus workspace ═══════ */
          <div className="max-w-4xl w-full">
            <div className="grid grid-cols-3 gap-6">
              {/* Left — Task Info */}
              <div className="col-span-2">
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6">
                  <p className="text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-2">Current Task</p>
                  <h2 className="text-2xl font-bold text-white mb-3">{task.title}</h2>
                  <p className="text-sm text-slate-400 leading-relaxed mb-6">{task.description}</p>

                  {/* Progress toward estimated time */}
                  <div className="mb-6">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-slate-500">Time Progress</span>
                      <span className={`font-semibold ${progressPercent >= 100 ? 'text-amber-400' : 'text-indigo-400'}`}>
                        {progressPercent >= 100 ? '⚠️ Over estimate' : `${progressPercent}%`}
                      </span>
                    </div>
                    <div className="w-full bg-white/[0.06] rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ease-linear ${progressPercent >= 100 ? 'bg-gradient-to-r from-amber-500 to-red-500' : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500'}`}
                        style={{ width: `${Math.min(progressPercent, 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                      <span>{formatTime(elapsed)}</span>
                      <span>~{task.predicted_duration_minutes}m estimated</span>
                    </div>
                  </div>

                  {/* Active Tools */}
                  <div>
                    <p className="text-xs text-slate-500 font-medium mb-3">Active Tools</p>
                    <div className="flex flex-wrap gap-2">
                      {tools.map((toolName, i) => {
                        const cfg = TOOL_CONFIG[toolName] || { icon: '💻', color: 'from-slate-500 to-slate-700' };
                        const launched = toolsLaunched.includes(toolName);
                        return (
                          <button
                            key={i}
                            onClick={() => launchTool(toolName)}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm transition-all cursor-pointer
                              ${launched
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                                : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-white hover:border-indigo-500/30'
                              }`}
                          >
                            <span>{cfg.icon}</span>
                            <span className="font-medium">{toolName}</span>
                            {launched && <span className="text-[10px]">●</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right — Timer + Actions */}
              <div className="flex flex-col gap-4">
                {/* Big Timer */}
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 text-center">
                  <p className="text-[10px] text-slate-600 uppercase tracking-widest mb-2">Deep Work Timer</p>
                  <p className="text-4xl font-bold text-white tabular-nums tracking-tight mb-1">{formatTime(elapsed)}</p>
                  <div className="w-16 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full mx-auto mt-3"></div>
                </div>

                {/* Mindset Card */}
                <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-2xl p-5">
                  <p className="text-sm text-indigo-300 font-semibold mb-1">💡 Stay Focused</p>
                  <p className="text-xs text-slate-400 leading-relaxed">Deep work produces 2-4x more value than shallow work. You're building mastery.</p>
                </div>

                {/* Complete Button */}
                <button
                  onClick={handleComplete}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold text-base shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 transition-all hover:scale-[1.02] cursor-pointer"
                >
                  ✓ Complete Task
                </button>

                {/* Emergency Exit */}
                <button
                  onClick={() => setShowExitConfirm(true)}
                  className="text-xs text-slate-600 hover:text-red-400 transition-colors cursor-pointer py-2"
                >
                  Emergency Exit →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══════ macOS-STYLE LAUNCH ANIMATION OVERLAY ═══════ */}
      {launchAnim && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center launch-overlay-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)' }}>
          <div className={`w-[600px] ${launchAnim.phase === 'flyout' ? 'launch-window-exit' : 'launch-window-enter'}`}>
            {/* Mock Window Chrome */}
            <div className={`bg-gradient-to-b from-[#2a2f3a] to-[#1e222a] rounded-xl border border-white/[0.12] shadow-2xl overflow-hidden`}
                 style={{ boxShadow: '0 25px 80px rgba(0,0,0,0.5), 0 0 40px rgba(99,102,241,0.15)' }}>
              {/* Title Bar — macOS style */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#1a1d24] border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  {/* Traffic light buttons */}
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-[#ff5f57] border border-[#e0443e]"></div>
                    <div className="w-3 h-3 rounded-full bg-[#febc2e] border border-[#d4a020]"></div>
                    <div className="w-3 h-3 rounded-full bg-[#28c840] border border-[#1aab29]"></div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-5 h-5 rounded bg-gradient-to-br ${launchAnim.cfg.color} flex items-center justify-center text-xs`}>
                    {launchAnim.cfg.icon}
                  </div>
                  <span className="text-xs text-slate-300 font-medium">{launchAnim.toolName}</span>
                </div>
                <div className="w-16"></div>
              </div>

              {/* Toolbar */}
              <div className="flex items-center gap-2 px-4 py-2 bg-[#1e2128] border-b border-white/[0.04]">
                <div className="flex gap-1">
                  <div className="w-6 h-6 rounded bg-white/[0.06] flex items-center justify-center text-[10px] text-slate-500">◀</div>
                  <div className="w-6 h-6 rounded bg-white/[0.06] flex items-center justify-center text-[10px] text-slate-500">▶</div>
                </div>
                <div className="flex-1 h-7 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center px-3">
                  <span className="text-[11px] text-slate-500">{launchAnim.toolName} — Loading workspace...</span>
                </div>
              </div>

              {/* Content Area — Simulated app loading */}
              <div className="h-64 bg-[#0d1117] relative overflow-hidden window-scanline">
                {/* Loading shimmer effect */}
                <div className="absolute inset-0 flex items-center justify-center flex-col gap-4">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${launchAnim.cfg.color} flex items-center justify-center text-3xl shadow-2xl dock-bounce`}>
                    {launchAnim.cfg.icon}
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-white mb-1">Opening {launchAnim.toolName}</p>
                    <p className="text-xs text-slate-500">{launchAnim.cfg.desc}</p>
                  </div>
                  {/* Progress bar */}
                  <div className="w-48 h-1.5 bg-white/[0.06] rounded-full overflow-hidden mt-2">
                    <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full" style={{ animation: 'loading-bar 0.8s ease-out forwards' }}></div>
                  </div>
                </div>

                {/* Fake code/content lines in background */}
                <div className="absolute inset-0 p-6 opacity-10">
                  <div className="space-y-2">
                    {[...Array(8)].map((_, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="w-6 text-right text-[10px] text-slate-600">{i + 1}</div>
                        <div className="h-3 rounded bg-slate-600" style={{ width: `${Math.random() * 60 + 20}%`, animationDelay: `${i * 0.05}s` }}></div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Status Bar */}
              <div className="flex items-center justify-between px-4 py-1.5 bg-[#1a1d24] border-t border-white/[0.06]">
                <span className="text-[10px] text-slate-600">Ready</span>
                <span className="text-[10px] text-slate-600">UTF-8 • LF</span>
              </div>
            </div>
          </div>

          <style>{`
            @keyframes loading-bar {
              0% { width: 0%; }
              100% { width: 100%; }
            }
          `}</style>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-[#1a1f2e] border border-white/[0.1] rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
            <div className="w-16 h-16 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center text-3xl mx-auto mb-4">
              ⚠️
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Exit Focus Mode?</h3>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">
              You've been focused for <strong className="text-white">{formatTime(elapsed)}</strong>. Exiting now will log this session as incomplete. Are you sure?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 py-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/25 text-indigo-300 font-medium transition cursor-pointer"
              >
                Keep Working
              </button>
              <button
                onClick={() => onExit(elapsed)}
                className="flex-1 py-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/25 text-red-300 font-medium transition cursor-pointer"
              >
                Exit Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
