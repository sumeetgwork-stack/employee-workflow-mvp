import React, { useState, useEffect } from 'react';
import LiveActivityMonitor from './LiveActivityMonitor';
import CompletedTaskList from './CompletedTaskList';
import TaskChecklist from './TaskChecklist';
import FocusMode from './FocusMode';

export default function EmployeeView({ api, user, onAiBreakdown, loadingAi, taskRefreshTrigger }) {
  const [focusTask, setFocusTask] = useState(null);
  const [lastSession, setLastSession] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [jiraTickets, setJiraTickets] = useState([]);
  const [fetchingJira, setFetchingJira] = useState(false);
  const [history, setHistory] = useState([]);
  const [fetchingHistory, setFetchingHistory] = useState(false);

  useEffect(() => {
    if (activeTab === 'tickets') {
      setFetchingJira(true);
      fetch(`${api}/api/tickets`)
        .then(res => res.json())
        .then(data => setJiraTickets(data.tickets || []))
        .catch(console.error)
        .finally(() => setFetchingJira(false));
    } else if (activeTab === 'activity') {
      setFetchingHistory(true);
      fetch(`${api}/api/activity/log?employee_id=${user?.id || 2}`)
        .then(res => res.json())
        .then(data => setHistory(data.activities || []))
        .catch(console.error)
        .finally(() => setFetchingHistory(false));
    }
  }, [activeTab, api, user]);

  const enterFocusMode = (task) => {
    setFocusTask(task);
  };

  const exitFocusMode = (elapsedSeconds) => {
    setLastSession({ task: focusTask, elapsed: elapsedSeconds, completed: false });
    setFocusTask(null);
  };

  const completeFocusMode = (elapsedSeconds) => {
    setLastSession({ task: focusTask, elapsed: elapsedSeconds, completed: true });
    setFocusTask(null);
  };

  // If in focus mode, render the fullscreen locked overlay
  if (focusTask) {
    return (
      <FocusMode
        task={focusTask}
        api={api}
        onComplete={completeFocusMode}
        onExit={exitFocusMode}
      />
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'tasks':
        return (
          <div className="flex-1 flex gap-5 p-5 overflow-hidden">
            <LiveActivityMonitor api={api} />
            <TaskChecklist api={api} onStartFocus={enterFocusMode} user={user} taskRefreshTrigger={taskRefreshTrigger} />
          </div>
        );
      case 'tickets':
        return (
          <div className="flex-1 p-6 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                <span>🎫</span> Assigned Jira Issues
              </h2>
              <p className="text-sm text-slate-400 mb-6">Issues assigned to you in the current sprint.</p>
              
              {fetchingJira ? (
                <div className="text-center text-slate-500 py-10">Fetching live from Atlassian...</div>
              ) : jiraTickets.length === 0 ? (
                <div className="text-center text-slate-500 py-10 bg-[#12151b] rounded-2xl border border-white/[0.06]">
                  <span className="text-4xl mb-3 block">📭</span>
                  <p>No open issues found in Jira for the configured account.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {jiraTickets.map(ticket => (
                    <div key={ticket.id} className="bg-[#12151b] border border-white/[0.06] rounded-2xl p-5 hover:border-indigo-500/30 transition-colors">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-1 bg-white/[0.05] rounded-md text-xs font-semibold text-slate-300 border border-white/[0.05]">
                            {ticket.key}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            ticket.priority === 'Highest' || ticket.priority === 'High' ? 'bg-red-500/10 text-red-400' :
                            ticket.priority === 'Medium' ? 'bg-amber-500/10 text-amber-400' :
                            'bg-emerald-500/10 text-emerald-400'
                          }`}>
                            {ticket.priority}
                          </span>
                        </div>
                        <a href={ticket.external_link} target="_blank" rel="noreferrer" className="text-xs text-indigo-400 hover:text-indigo-300">
                          View in Jira ↗
                        </a>
                      </div>
                      <h3 className="text-lg font-semibold text-white mb-2">{ticket.title}</h3>
                      <p className="text-sm text-slate-400 line-clamp-2 mb-4">{ticket.description}</p>
                      
                      <div className="flex justify-end pt-3 border-t border-white/[0.04]">
                        <button
                          disabled={loadingAi === ticket.key}
                          onClick={() => onAiBreakdown(ticket.key)}
                          className="flex items-center gap-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 px-4 py-2 rounded-lg shadow-[0_0_15px_rgba(99,102,241,0.2)] hover:shadow-[0_0_20px_rgba(99,102,241,0.4)] transition-all disabled:opacity-50 cursor-pointer"
                        >
                          {loadingAi === ticket.key ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : '⚡'}
                          {loadingAi === ticket.key ? 'AI is Planning...' : 'Generate Daily Subtasks'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      case 'activity':
        return (
          <div className="flex-1 overflow-y-auto p-6 bg-[#0a0c10]">
            <div className="max-w-4xl mx-auto">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-white mb-1">Full Activity Log</h1>
                <p className="text-sm text-slate-500">A complete historical timeline of your desktop focus and checklist mapping.</p>
              </div>
              
              {fetchingHistory ? (
                <div className="flex items-center justify-center p-10 text-slate-500">Loading history...</div>
              ) : history.length === 0 ? (
                <div className="flex items-center justify-center p-10 text-slate-500 border border-white/[0.04] rounded-2xl">No recorded activity yet.</div>
              ) : (
                <div className="bg-[#12151b] border border-white/[0.06] rounded-2xl overflow-hidden shadow-xl">
                  <div className="px-5 py-3 border-b border-white/[0.06] bg-white/[0.02] flex justify-between items-center">
                     <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Timeline Entries ({history.length})</span>
                  </div>
                  <div className="divide-y divide-white/[0.04]">
                    {history.map((log) => {
                      const date = new Date(log.start_time);
                      const name = log.app_name.toLowerCase();
                      const icon = name.includes('code') || name.includes('cursor') ? '⚙️' :
                                   name.includes('chrome') || name.includes('edge') ? '🌐' :
                                   name.includes('slack') ? '💬' :
                                   name.includes('powershell') || name.includes('cmd') ? '🖥️' : '💻';
                      return (
                        <div key={log.id} className="p-4 flex items-center gap-4 hover:bg-white/[0.02] transition-colors">
                          <div className="text-2xl w-10 text-center shrink-0">
                            {icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                               <p className="text-sm font-semibold text-white">{log.app_name}</p>
                               <span className="text-[10px] text-slate-500 font-medium bg-white/[0.04] px-2 py-0.5 rounded-md">
                                 {date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second: '2-digit'})} • {date.toLocaleDateString([], {month: 'short', day: 'numeric'})}
                               </span>
                            </div>
                            <p className="text-xs text-slate-400 truncate">{log.window_title}</p>
                          </div>
                          <div className="shrink-0 max-w-[200px] text-right">
                            {log.task_id ? (
                               <div className="text-xs">
                                 <span className="text-emerald-400/80 font-medium flex items-center justify-end gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Mapped</span>
                                 <p className="text-slate-300 truncate mt-0.5" title={log.task_title}>{log.task_title}</p>
                               </div>
                            ) : (
                               <span className="text-[10px] text-slate-600 font-semibold bg-white/[0.04] border border-white/[0.06] px-2 py-1 rounded">UNMAPPED</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      case 'completed':
        return (
          <div className="flex-1 overflow-y-auto p-6 bg-[#0a0c10]">
            <div className="max-w-4xl mx-auto h-full flex flex-col pb-10">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-white mb-1">Completed Tasks</h1>
                <p className="text-sm text-slate-500">All of your deep work victories, logged securely.</p>
              </div>
              <CompletedTaskList api={api} user={user} taskRefreshTrigger={taskRefreshTrigger} />
            </div>
          </div>
        );
      case 'settings':
        return (
          <div className="flex-1 flex items-center justify-center p-5">
            <div className="text-center text-slate-500">
              <span className="text-4xl mb-3 block">⚙️</span>
              <h2 className="text-lg font-medium text-white mb-2">Settings</h2>
              <p className="text-sm">Configure your DeepShell OS preferences.</p>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const navItems = [
    { id: 'tasks', icon: '📋', label: "Today's Tasks" },
    { id: 'tickets', icon: '🎫', label: 'Tickets' },
    { id: 'activity', icon: '📊', label: 'Activity Log' },
    { id: 'completed', icon: '✅', label: 'Completed Tasks' },
    { id: 'settings', icon: '⚙️', label: 'Settings' }
  ];

  return (
    <div className="flex h-full">
      {/* Left Sidebar — Navigation */}
      <aside className="w-56 bg-[#12151b] border-r border-white/[0.06] p-4 flex flex-col shrink-0">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center font-bold text-white text-sm">
              AK
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Alex Kumar</p>
              <p className="text-[11px] text-slate-500">Software Engineer</p>
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 text-sm">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors cursor-pointer text-left ${
                activeTab === item.id
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium'
                  : 'text-slate-400 hover:bg-white/[0.04] hover:text-white border border-transparent'
              }`}
            >
              <span>{item.icon}</span> {item.label}
            </button>
          ))}
        </nav>

        {/* Last Focus Session */}
        {lastSession && (
          <div className={`mt-4 p-3 rounded-xl border ${lastSession.completed ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-amber-500/10 border-amber-500/20'}`}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold mb-1">Last Session</p>
            <p className="text-xs text-slate-300 font-medium truncate">{lastSession.task.title}</p>
            <p className={`text-xs mt-1 ${lastSession.completed ? 'text-emerald-400' : 'text-amber-400'}`}>
              {lastSession.completed ? '✅ Completed' : '⚠️ Exited early'} • {Math.floor(lastSession.elapsed / 60)}m
            </p>
          </div>
        )}

        <div className="mt-auto pt-4 border-t border-white/[0.06]">
          <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-xl p-3">
            <p className="text-[11px] text-indigo-300 font-semibold mb-1">🔥 Focus Streak</p>
            <p className="text-2xl font-bold text-white">3 Days</p>
            <p className="text-[10px] text-slate-500 mt-1">Keep it going!</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      {renderContent()}
    </div>
  );
}
