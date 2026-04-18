import React, { useEffect, useState } from 'react';

export default function CompletedTaskList({ api, user, taskRefreshTrigger }) {
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    if (!user?.id) return;
    const fetchTasks = async () => {
      try {
        const res = await fetch(`${api}/api/tasks?employee_id=${user.id}`);
        const data = await res.json();
        if (data.tasks) {
          setTasks(data.tasks.filter(t => t.status === 'done'));
        }
      } catch (err) {
        console.error('Failed to fetch tasks:', err);
      }
    };
    fetchTasks();
  }, [api, user?.id, taskRefreshTrigger]);

  if (tasks.length === 0) {
    return (
      <div className="flex-1 border border-white/[0.04] bg-[#12151b] rounded-2xl flex flex-col items-center justify-center p-10 text-slate-500">
        <span className="text-4xl mb-3 block opacity-50">🏆</span>
        <h3 className="text-lg font-medium text-slate-300">No completed tasks yet.</h3>
        <p className="text-sm mt-1">Get to work and start checking things off your list!</p>
      </div>
    );
  }

  return (
    <div className="bg-[#12151b] rounded-2xl border border-white/[0.06] flex flex-col flex-1 overflow-hidden">
      <div className="px-5 py-4 border-b border-white/[0.06] flex justify-between items-center shrink-0">
        <h3 className="text-sm font-semibold text-emerald-400">✅ Completed Tasks</h3>
        <span className="text-[11px] font-bold text-slate-400 px-2.5 py-0.5 rounded-full bg-white/[0.02] border border-white/[0.05]">{tasks.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {tasks.map(task => (
           <div key={task.id} className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.02] p-4 transition-all duration-300 hover:bg-emerald-500/[0.05]">
             <div className="flex justify-between items-start mb-1">
               <h4 className="text-sm font-semibold text-emerald-50 line-through opacity-80 decoration-emerald-500/50">{task.title}</h4>
               {task.actual_duration_minutes && <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md shrink-0 ml-3">{task.actual_duration_minutes}m actual</span>}
             </div>
             <p className="text-xs text-slate-500 line-clamp-1">{task.jira_issue_title || task.jira_issue_key}</p>
           </div>
        ))}
      </div>
    </div>
  );
}
