import React, { useEffect, useState, useRef } from 'react';

const APP_ICONS = {
  'VS Code': '⚙️',
  'Chrome': '🌐',
  'Slack': '💬',
  'Terminal': '🖥️',
  'Postman': '📡',
  'Notion': '📝',
  'Figma': '🎨',
};

const APP_COLORS = {
  'VS Code': 'from-blue-500/20 to-blue-600/10 border-blue-500/30',
  'Chrome': 'from-yellow-500/20 to-orange-600/10 border-yellow-500/30',
  'Slack': 'from-purple-500/20 to-pink-600/10 border-purple-500/30',
  'Terminal': 'from-green-500/20 to-emerald-600/10 border-green-500/30',
  'Postman': 'from-orange-500/20 to-red-600/10 border-orange-500/30',
  'Notion': 'from-gray-400/20 to-gray-500/10 border-gray-400/30',
  'Figma': 'from-pink-500/20 to-purple-600/10 border-pink-500/30',
};

export default function LiveActivityMonitor({ api }) {
  const [activities, setActivities] = useState([]);
  const [connected, setConnected] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const feedRef = useRef(null);

  useEffect(() => {
    const eventSource = new EventSource(`${api}/api/activity/live`);

    eventSource.onopen = () => setConnected(true);
    eventSource.onerror = () => setConnected(false);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setActivities((prev) => [data, ...prev].slice(0, 20));
        setElapsed(0);
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    return () => eventSource.close();
  }, [api]);

  // Live elapsed timer for current activity
  useEffect(() => {
    const timer = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatElapsed = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}m ${sec < 10 ? '0' : ''}${sec}s`;
  };

  const currentActivity = activities[0];

  return (
    <div className="flex-1 flex flex-col min-w-0 gap-4">
      {/* Current Focus Card */}
      <div className="bg-gradient-to-br from-[#1a1f2e] to-[#141820] rounded-2xl border border-white/[0.06] p-5 shadow-2xl relative overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

        <div className="flex justify-between items-start mb-4 relative z-10">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${connected ? 'bg-emerald-500 live-indicator' : 'bg-red-500'}`}></span>
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Current Focus</h2>
          </div>
          <span className="text-xs text-slate-600 bg-white/[0.04] px-2.5 py-1 rounded-md border border-white/[0.06]">
            {connected ? 'Live' : 'Connecting...'}
          </span>
        </div>

        {currentActivity ? (
          <div className="relative z-10">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center text-2xl">
                {APP_ICONS[currentActivity.app_name] || '💻'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xl font-bold text-white truncate">{currentActivity.app_name}</p>
                <p className="text-sm text-slate-400 truncate">{currentActivity.window_title}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl font-bold text-indigo-400 tabular-nums">{formatElapsed(elapsed)}</p>
                <p className="text-[11px] text-slate-600">elapsed</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs rounded-full font-medium">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                Mapped to Task #{currentActivity.task_id || '—'}
              </span>
              <span className="text-xs text-slate-600">Auto-labeled</span>
            </div>
          </div>
        ) : (
          <div className="text-center py-6 relative z-10">
            <div className="w-12 h-12 bg-white/[0.03] border border-white/[0.06] rounded-xl flex items-center justify-center mx-auto mb-3 text-xl opacity-50">
              💤
            </div>
            <p className="text-sm font-semibold text-slate-500">Focus Mode Dormant</p>
            <p className="text-[11px] text-slate-600 mt-1 max-w-[200px] mx-auto">OS monitoring will activate automatically when you start a task.</p>
          </div>
        )}
      </div>

      {/* Activity Feed */}
      <div className="flex-1 bg-[#12151b] rounded-2xl border border-white/[0.06] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-white/[0.06] flex justify-between items-center shrink-0">
          <h3 className="text-sm font-semibold text-slate-300">Activity Timeline</h3>
          <span className="text-xs text-slate-600">{activities.length} events</span>
        </div>

        <div ref={feedRef} className="flex-1 overflow-y-auto p-3 space-y-2">
          {activities.map((act, idx) => {
            const colors = APP_COLORS[act.app_name] || 'from-gray-500/20 to-gray-600/10 border-gray-500/30';
            return (
              <div
                key={`${act.id}-${idx}`}
                className={`bg-gradient-to-r ${colors} border rounded-xl p-3 flex items-center gap-3 transition-all duration-500 ${idx === 0 ? 'scale-100 opacity-100' : 'opacity-70 hover:opacity-100'}`}
              >
                <div className="w-9 h-9 rounded-lg bg-black/30 flex items-center justify-center text-lg shrink-0">
                  {APP_ICONS[act.app_name] || '💻'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">{act.app_name} <span className="text-slate-500">—</span> <span className="text-slate-400 font-normal">{act.window_title}</span></p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{act.start_time ? new Date(act.start_time).toLocaleTimeString() : ''}</p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${act.task_id ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
                  {act.task_id ? `Task #${act.task_id}` : 'Unlabeled'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
