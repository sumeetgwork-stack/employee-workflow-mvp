import React, { useEffect, useState } from 'react';

export default function TaskChecklist({ api, onStartFocus, user, taskRefreshTrigger }) {
  const [tasks, setTasks] = useState([]);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchTasks = async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${api}/api/tasks?employee_id=${user.id}`);
      const data = await res.json();
      if (data.tasks) setTasks(data.tasks);
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    fetchTasks(); 
  }, [taskRefreshTrigger]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const updateStatus = async (id, status) => {
    try {
      await fetch(`${api}/api/tasks/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      fetchTasks();

      if (status === 'skipped') {
        await fetch(`${api}/api/ai/regenerate-checklist`, { method: 'POST' });
        showToast('⏩ Task skipped — Checklist will regenerate tonight for tomorrow', 'warning');
      } else if (status === 'done') {
        showToast('✅ Task completed! Great work.', 'success');
      } else if (status === 'in_progress') {
        showToast('🔄 Task started — Focus mode activated', 'info');
      }
    } catch (err) {
      console.error('Status update failed:', err);
    }
  };

  const statusConfig = {
    done: { color: 'border-emerald-500/40 bg-emerald-500/[0.07]', badge: 'bg-emerald-500/20 text-emerald-400', icon: '✅', label: 'Done' },
    in_progress: { color: 'border-amber-500/40 bg-amber-500/[0.07]', badge: 'bg-amber-500/20 text-amber-400', icon: '🔄', label: 'In Progress' },
    skipped: { color: 'border-red-500/40 bg-red-500/[0.07] opacity-60', badge: 'bg-red-500/20 text-red-400', icon: '⏭️', label: 'Skipped' },
    not_started: { color: 'border-white/[0.08] bg-white/[0.02]', badge: 'bg-white/[0.08] text-slate-400', icon: '⬜', label: 'Not Started' },
  };

  const doneCount = tasks.filter(t => t.status === 'done').length;
  const progress = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);

  return (
    <div className="w-[480px] shrink-0 flex flex-col gap-4">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-16 right-6 z-[100] px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium transition-all duration-300 animate-[slideIn_0.3s_ease]
          ${toast.type === 'success' ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300' : ''}
          ${toast.type === 'warning' ? 'bg-amber-500/20 border-amber-500/30 text-amber-300' : ''}
          ${toast.type === 'info' ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300' : ''}
        `}>
          {toast.message}
        </div>
      )}

      {/* Ticket Header Card */}
      <div className="bg-gradient-to-br from-[#1a1f2e] to-[#141820] rounded-2xl border border-white/[0.06] p-5 relative overflow-hidden">
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-purple-500/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>

        <div className="relative z-10">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-[11px] text-indigo-400 font-semibold uppercase tracking-wider mb-1">
                 {tasks.length > 0 ? "DeepShell Generated Subtasks" : "Active Sprint Workload"}
              </p>
              <h2 className="text-lg font-bold text-white leading-snug">
                {tasks.length > 0 
                  ? (() => {
                      const uniqueTitles = [...new Set(tasks.map(t => t.jira_issue_title).filter(Boolean))];
                      const uniqueKeys = [...new Set(tasks.map(t => t.jira_issue_key).filter(Boolean))];
                      return uniqueTitles.length > 0 ? uniqueTitles.join(' • ') : uniqueKeys.join(', ') || "Local Checklists";
                    })()
                  : "No tasks assigned today"
                }
              </h2>
            </div>
            {tasks.length > 0 && <span className="px-2.5 py-1 bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold rounded-full border border-emerald-500/20">Live Sync</span>}
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-500">Today's Progress</span>
              <span className="text-white font-semibold">{doneCount}/{tasks.length} tasks • {progress}%</span>
            </div>
            <div className="w-full bg-white/[0.06] rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-700 ease-out shadow-[0_0_12px_rgba(99,102,241,0.4)]"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="flex-1 bg-[#12151b] rounded-2xl border border-white/[0.06] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-white/[0.06] flex justify-between items-center shrink-0">
          <h3 className="text-sm font-semibold text-slate-300">📋 Daily Checklist</h3>
          <span className="text-[11px] text-slate-600">{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center h-full text-slate-600">
              <p>Loading tasks...</p>
            </div>
          ) : [1, 2, 3].map(pLevel => {
            const pTasks = tasks.filter(t => (t.priority === pLevel) || (!t.priority && pLevel === 2));
            if (pTasks.length === 0) return null;

            return (
              <div key={`p-group-${pLevel}`} className="mb-6 last:mb-0">
                <div className="flex items-center gap-2 mb-3">
                  <h4 className={`text-xs font-bold uppercase tracking-widest ${
                    pLevel === 1 ? 'text-red-400' :
                    pLevel === 2 ? 'text-amber-400' :
                    'text-emerald-400'
                  }`}>
                    {pLevel === 1 ? '🔥 High Priority' : pLevel === 2 ? '⚡ Medium Priority' : '✨ Low Priority'}
                  </h4>
                  <div className="flex-1 h-px bg-white/[0.04]"></div>
                </div>
                
                <div className="space-y-3">
                  {pTasks.map(task => {
                    const cfg = statusConfig[task.status] || statusConfig.not_started;
                    return (
                      <div key={task.id} className={`rounded-xl border p-4 transition-all duration-300 hover:scale-[1.01] ${cfg.color}`}>
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="text-base mt-0.5">{cfg.icon}</span>
                            <div className="min-w-0">
                              <h4 className="text-sm font-semibold text-white truncate">{task.title}</h4>
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{task.description}</p>
                            </div>
                          </div>
                          <span className={`text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-full shrink-0 ml-2 ${cfg.badge}`}>
                            {cfg.label}
                          </span>
                        </div>

                        {/* Meta row */}
                        <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-500">
                          <span className={`px-1.5 py-0.5 rounded font-bold ${
                            task.priority === 1 ? 'bg-red-500/20 text-red-400' :
                            task.priority === 2 ? 'bg-amber-500/20 text-amber-400' :
                            'bg-emerald-500/20 text-emerald-400'
                          }`}>
                            P{task.priority || 2}
                          </span>
                          <span>⏳ ~{task.predicted_duration_minutes}m</span>
                          {task.actual_duration_minutes && <span>✅ {task.actual_duration_minutes}m actual</span>}
                          <span className="flex items-center gap-1">
                            🛠️ {Array.isArray(task.suggested_workflow) ? task.suggested_workflow.join(', ') : '—'}
                          </span>
                        </div>

                        {/* Action buttons */}
                        {task.status !== 'done' && task.status !== 'skipped' && (
                          <div className="flex gap-2 mt-3 justify-end">
                            {(task.status === 'not_started' || task.status === 'in_progress') && onStartFocus && (
                              <button
                                onClick={() => {
                                  if (task.status === 'not_started') updateStatus(task.id, 'in_progress');
                                  onStartFocus(task);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500/30 to-purple-500/30 hover:from-indigo-500/50 hover:to-purple-500/50 text-indigo-200 text-xs font-semibold transition border border-indigo-500/30 cursor-pointer shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                              >
                                🎯 Focus Start
                              </button>
                            )}
                            <button
                              onClick={() => updateStatus(task.id, 'skipped')}
                              className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/20 text-slate-400 hover:text-red-300 text-xs font-medium transition border border-white/[0.06] hover:border-red-500/20 cursor-pointer"
                            >
                              Skip
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
