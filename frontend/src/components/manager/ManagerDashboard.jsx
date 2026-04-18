import React, { useEffect, useState } from 'react';

export default function ManagerDashboard({ api }) {
  const [data, setData] = useState(null);
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [detail, setDetail] = useState(null);
  
  // Jira Form States
  const [activeTab, setActiveTab] = useState('overview');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueAssignee, setIssueAssignee] = useState('');
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [ticketNotif, setTicketNotif] = useState(null);

  useEffect(() => {
    fetch(`${api}/api/manager/stats`, {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('ds_token')}` }
    })
      .then(r => r.json())
      .then(d => setData(d))
      .catch(console.error);
  }, [api]);

  const viewEmployee = async (empId) => {
    try {
      const res = await fetch(`${api}/api/manager/employee/${empId}`);
      const d = await res.json();
      setDetail(d);
      setSelectedEmp(empId);
      setActiveTab('overview');
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!issueTitle || !issueDesc) {
      setTicketNotif({ msg: 'Please enter title and description', type: 'error' });
      return;
    }
    
    setCreatingTicket(true);
    setTicketNotif(null);
    try {
      const res = await fetch(`${api}/api/manager/tickets`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('ds_token')}` 
        },
        body: JSON.stringify({ 
          title: issueTitle, 
          description: issueDesc, 
          employeeId: issueAssignee 
        })
      });
      const data = await res.json();
      if (res.ok) {
        setTicketNotif({ msg: `Ticket ${data.ticket.key} successfully posted to Jira!`, type: 'success' });
        setIssueTitle('');
        setIssueDesc('');
        setIssueAssignee('');
      } else {
        setTicketNotif({ msg: data.error || 'Failed to create ticket', type: 'error' });
      }
    } catch (err) {
      setTicketNotif({ msg: 'Network error or server unreachable', type: 'error' });
    }
    setCreatingTicket(false);
  };

  if (!data) {
    return <div className="flex items-center justify-center h-full text-slate-600">Loading dashboard...</div>;
  }

  // Aggregate stats
  const totalCompleted = data.employees.reduce((s, e) => s + (e.today?.tasks_completed || 0), 0);
  const totalSkipped = data.employees.reduce((s, e) => s + (e.today?.tasks_skipped || 0), 0);
  const avgScore = data.employees.length > 0 ? Math.round(data.employees.reduce((s, e) => s + (e.today?.productivity_score || 0), 0) / data.employees.length) : 0;
  const totalHours = (data.employees.reduce((s, e) => s + (e.today?.total_active_minutes || 0), 0) / 60).toFixed(1);

  return (
    <div className="h-full flex">
      {/* Sidebar */}
      <aside className="w-56 bg-[#12151b] border-r border-white/[0.06] p-4 flex flex-col shrink-0">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center font-bold text-white text-sm">
              PS
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Priya Sharma</p>
              <p className="text-[11px] text-slate-500">Eng. Manager</p>
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1 text-sm">
          <a onClick={() => { setSelectedEmp(null); setDetail(null); setActiveTab('overview') }} 
             className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium cursor-pointer transition-colors ${activeTab === 'overview' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 hover:bg-white/[0.04] border border-transparent'}`}>
            📊 Team Overview
          </a>
          <a onClick={() => { setSelectedEmp(null); setDetail(null); setActiveTab('sprint') }} 
             className={`flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium cursor-pointer transition-colors ${activeTab === 'sprint' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 hover:bg-white/[0.04] border border-transparent'}`}>
            📅 Sprint Board
          </a>
          <a className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-400 hover:bg-white/[0.04] hover:text-white transition-colors cursor-pointer border border-transparent">
            📈 Reports
          </a>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto">
          {!selectedEmp ? (
            activeTab === 'overview' ? (
              <>
                {/* Team Overview Header */}
                <div className="mb-6">
                  <h1 className="text-2xl font-bold text-white mb-1">Team Overview</h1>
                  <p className="text-sm text-slate-500">Real-time workforce monitoring dashboard</p>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-4 gap-4 mb-6">
                  <StatCard icon="⚡" title="Avg Productivity" value={`${avgScore}%`} subtitle="across team" gradient="from-indigo-500/15 to-purple-500/10" accent="text-indigo-400" />
                  <StatCard icon="✅" title="Tasks Completed" value={totalCompleted} subtitle="today" gradient="from-emerald-500/15 to-teal-500/10" accent="text-emerald-400" />
                  <StatCard icon="⏭️" title="Tasks Skipped" value={totalSkipped} subtitle="needs attention" gradient="from-amber-500/15 to-orange-500/10" accent="text-amber-400" />
                  <StatCard icon="⏱️" title="Active Hours" value={`${totalHours}h`} subtitle="today total" gradient="from-blue-500/15 to-cyan-500/10" accent="text-blue-400" />
                </div>

                {/* 7-Day Productivity Chart (simple bar chart) */}
                <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] p-5 mb-6">
                  <h3 className="text-sm font-semibold text-slate-300 mb-4">📈 Team Productivity — Last 7 Days</h3>
                  <div className="flex items-end gap-3 h-40">
                    {[72, 78, 85, 80, 88, 82, avgScore].map((val, i) => {
                      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
                      const isToday = i === 6;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2">
                          <span className="text-[10px] text-slate-500 font-medium">{val}%</span>
                          <div className="w-full relative rounded-lg overflow-hidden" style={{ height: `${val * 1.2}px` }}>
                            <div className={`absolute inset-0 rounded-lg ${isToday ? 'bg-gradient-to-t from-indigo-600 to-purple-500' : 'bg-gradient-to-t from-slate-700 to-slate-600'}`}></div>
                          </div>
                          <span className={`text-[10px] font-medium ${isToday ? 'text-indigo-400' : 'text-slate-600'}`}>{days[i]}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Employee Table */}
                <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] overflow-hidden">
                  <div className="px-5 py-3 border-b border-white/[0.06]">
                    <h3 className="text-sm font-semibold text-slate-300">👥 Live Workforce Roster</h3>
                  </div>
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[11px] text-slate-500 uppercase tracking-wider border-b border-white/[0.04]">
                        <th className="px-5 py-3 font-medium">Employee</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium">Score</th>
                        <th className="px-5 py-3 font-medium">Tasks Done</th>
                        <th className="px-5 py-3 font-medium">Top Tools</th>
                        <th className="px-5 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.04]">
                      {data.employees.filter(e => e.role !== 'Engineering Manager').map(emp => {
                        const score = emp.today?.productivity_score || 0;
                        const topApps = emp.today?.top_apps || [];
                        const isActive = score > 70;
                        const initials = emp.name.split(' ').map(n => n[0]).join('');

                        const colors = ['from-emerald-500 to-teal-600', 'from-pink-500 to-rose-600', 'from-blue-500 to-cyan-600', 'from-amber-500 to-orange-600'];
                        const colorIdx = emp.id % colors.length;

                        return (
                          <tr key={emp.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${colors[colorIdx]} flex items-center justify-center font-bold text-white text-xs`}>
                                  {initials}
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-white">{emp.name}</p>
                                  <p className="text-[11px] text-slate-500">{emp.role}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className={`flex items-center gap-1.5 text-xs ${isActive ? 'text-emerald-400' : 'text-slate-500'}`}>
                                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-600'}`}></span>
                                {isActive ? 'Active' : 'Idle'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className={`text-sm font-bold ${score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-amber-400' : 'text-red-400'}`}>
                                {score}%
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-sm text-slate-300">{emp.today?.tasks_completed || 0}</td>
                            <td className="px-5 py-3.5">
                              <div className="flex gap-1">
                                {topApps.slice(0, 3).map((app, i) => (
                                  <span key={i} className="text-[10px] bg-white/[0.05] border border-white/[0.06] px-2 py-0.5 rounded-md text-slate-400">{app}</span>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button onClick={() => viewEmployee(emp.id)} className="text-xs text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer transition">
                                View Details →
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : activeTab === 'sprint' ? (
              <>
                {/* Sprint Board Header */}
                <div className="mb-8">
                  <h1 className="text-2xl font-bold text-white mb-1">Sprint Board</h1>
                  <p className="text-sm text-slate-500">Dispatch and assign new Jira tasks to your team.</p>
                </div>

                <div className="max-w-2xl bg-gradient-to-br from-[#1a1f2e] to-[#141820] rounded-2xl border border-white/[0.06] p-8 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                  
                  <h2 className="text-lg font-bold text-white mb-6">Create New Jira Issue</h2>
                  
                  {ticketNotif && (
                    <div className={`mb-6 px-4 py-3 rounded-xl border text-sm font-medium ${ticketNotif.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                      {ticketNotif.msg}
                    </div>
                  )}

                  <form onSubmit={handleCreateTicket} className="space-y-5 relative z-10">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Issue Title</label>
                      <input 
                        type="text" 
                        value={issueTitle} 
                        onChange={e => setIssueTitle(e.target.value)}
                        placeholder="e.g. Implement OAuth Flow"
                        className="w-full bg-[#080base2] border border-white/[0.06] focus:border-indigo-500/50 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Description</label>
                      <textarea 
                        value={issueDesc}
                        onChange={e => setIssueDesc(e.target.value)}
                        placeholder="Provide details about this task..."
                        className="w-full bg-[#080base2] border border-white/[0.06] focus:border-indigo-500/50 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 h-32 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all"
                        required
                      ></textarea>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Assign To (Optional)</label>
                      <select 
                        value={issueAssignee}
                        onChange={e => setIssueAssignee(e.target.value)}
                        className="w-full bg-[#080base2] border border-white/[0.06] focus:border-indigo-500/50 rounded-xl px-4 py-3 text-sm text-white focus:outline-none transition-all appearance-none"
                      >
                        <option value="" className="bg-[#12151b]">Unassigned</option>
                        {data.employees.filter(e => e.role !== 'Engineering Manager').map(emp => (
                          <option key={emp.id} value={emp.id} className="bg-[#12151b]">{emp.name} — {emp.role}</option>
                        ))}
                      </select>
                    </div>

                    <div className="pt-4 border-t border-white/[0.04]">
                      <button 
                        type="submit" 
                        disabled={creatingTicket}
                        className="w-full bg-gradient-to-r from-indigo-500 to-fuchsia-600 hover:from-indigo-400 hover:to-fuchsia-500 text-white font-semibold py-3 px-6 rounded-xl shadow-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {creatingTicket ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            Creating Issue...
                          </>
                        ) : 'Create & Sync to Jira'}
                      </button>
                    </div>
                  </form>
                </div>
              </>
            ) : null
          ) : detail && (
            <>
              {/* Employee Detail View */}
              <button onClick={() => { setSelectedEmp(null); setDetail(null); }} className="mb-4 text-sm text-indigo-400 hover:text-indigo-300 cursor-pointer">
                ← Back to Team Overview
              </button>

              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center font-bold text-white text-lg">
                  {detail.employee.name.split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">{detail.employee.name}</h2>
                  <p className="text-sm text-slate-500">{detail.employee.role}</p>
                </div>
              </div>

              {/* Stats History */}
              <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] p-5 mb-6">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">📊 Productivity History</h3>
                <div className="flex items-end gap-4 h-32">
                  {detail.stats.reverse().map((s, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-medium">{s.productivity_score}%</span>
                      <div className="w-full rounded-lg overflow-hidden" style={{ height: `${s.productivity_score * 1.1}px` }}>
                        <div className="w-full h-full bg-gradient-to-t from-indigo-600 to-purple-500 rounded-lg"></div>
                      </div>
                      <span className="text-[10px] text-slate-600">{new Date(s.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Task History */}
              <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] p-5 mb-6">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">📋 Task Completion</h3>
                <div className="space-y-2">
                  {detail.tasks.slice(0, 8).map(task => (
                    <div key={task.id} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{task.status === 'done' ? '✅' : task.status === 'in_progress' ? '🔄' : task.status === 'skipped' ? '⏭️' : '⬜'}</span>
                        <span className="text-sm text-slate-300">{task.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{task.predicted_duration_minutes}m est.</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] p-5">
                <h3 className="text-sm font-semibold text-slate-300 mb-3">🕐 Recent Activity Log</h3>
                <div className="space-y-2">
                  {detail.activities.slice(0, 10).map((act, i) => (
                    <div key={i} className="flex items-center gap-3 py-2 border-b border-white/[0.04] last:border-0">
                      <span className="text-xs bg-white/[0.05] px-2 py-0.5 rounded-md text-slate-400 shrink-0 w-20 text-center">{act.app_name}</span>
                      <span className="text-sm text-slate-400 truncate flex-1">{act.window_title}</span>
                      <span className="text-[11px] text-slate-600 shrink-0">{new Date(act.start_time).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, title, value, subtitle, gradient, accent }) {
  return (
    <div className={`bg-gradient-to-br ${gradient} border border-white/[0.06] p-5 rounded-2xl relative overflow-hidden`}>
      <div className="absolute top-0 right-0 w-20 h-20 bg-white/[0.03] rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
      <p className="text-lg mb-1">{icon}</p>
      <p className="text-[11px] text-slate-500 font-medium mb-1">{title}</p>
      <p className={`text-2xl font-bold ${accent}`}>{value}</p>
      <p className="text-[10px] text-slate-600 mt-1">{subtitle}</p>
    </div>
  );
}
