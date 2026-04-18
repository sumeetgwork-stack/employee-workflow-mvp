import React, { useState, useEffect } from 'react';
import EmployeeView from './components/employee/EmployeeView';
import ManagerDashboard from './components/manager/ManagerDashboard';
import LoginPage from './components/auth/LoginPage';

const API = 'http://localhost:3001';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingAi, setLoadingAi] = useState(null); // hold the specific issueKey
  const [aiMessage, setAiMessage] = useState(null);
  const [taskRefreshTrigger, setTaskRefreshTrigger] = useState(0);

  // Check auth state on load
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('ds_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`${API}/api/auth/me`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          localStorage.removeItem('ds_token');
        }
      } catch (err) {
        console.error('Auth error', err);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('ds_token');
    setUser(null);
  };

  const triggerAiBreakdown = async (issueKey) => {
    setLoadingAi(issueKey);
    try {
      // Pass the employee's ID and Jira issueKey
      const res = await fetch(`${API}/api/ai/breakdown-ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueKey, employeeId: user.id })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || 'Failed to breakdown');
      
      setAiMessage(data.message || 'AI Breakdown complete! Task list has been updated.');
      setTaskRefreshTrigger(prev => prev + 1); // Trigger the child to re-fetch
    } catch (e) {
      setAiMessage('❌ Failed to trigger AI Breakdown: ' + e.message);
    }
    setLoadingAi(null);
    setTimeout(() => setAiMessage(null), 4000);
  };

  if (loading) {
    return <div className="h-screen bg-[#0a0c10] flex items-center justify-center text-indigo-500">Loading DeepShell OS...</div>;
  }

  if (!user) {
    return <LoginPage api={API} onLogin={(u) => setUser(u)} />;
  }

  return (
    <div className="flex flex-col h-screen bg-[#0a0c10] text-slate-100 overflow-hidden">
      {/* ═══════ TOP NAV BAR ═══════ */}
      <header className="flex justify-between items-center px-5 py-3 bg-[#12151b]/80 backdrop-blur-xl border-b border-white/[0.06] z-50 shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-white text-sm shadow-[0_0_20px_rgba(99,102,241,0.35)]">
            DS
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-white leading-tight">DeepShell OS</h1>
            <p className="text-[10px] text-slate-500 font-medium tracking-wider uppercase">Workflow Workspace</p>
          </div>
        </div>

        {/* Center — Current View Info */}
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-white/[0.05] border border-white/[0.06] rounded-full text-xs text-slate-300 font-medium">
            {user.role === 'manager' ? '👨‍💼 Manager Mode' : '👨‍💻 Employee Mode'}
          </span>
        </div>

        {/* Right — Actions */}
        <div className="flex items-center gap-3">
          <button onClick={handleLogout} className="text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer px-2 bg-white/[0.05] border border-white/[0.06] rounded-lg py-1.5 hover:bg-white/[0.1]">
            Logout ⏏
          </button>
        </div>
      </header>

      {/* ═══════ MAIN AREA ═══════ */}
      <main className="flex-1 overflow-hidden relative">
        {user.role === 'employee' ? (
          <EmployeeView api={API} user={user} onAiBreakdown={triggerAiBreakdown} loadingAi={loadingAi} taskRefreshTrigger={taskRefreshTrigger} />
        ) : (
          <ManagerDashboard api={API} user={user} />
        )}
        
        {/* AI Notification Toast */}
        {aiMessage && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-slate-800 text-white px-6 py-3 rounded-xl border border-slate-700 shadow-2xl z-50 text-sm flex gap-3 items-center">
            <span>🤖</span>
            <span>{aiMessage}</span>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
