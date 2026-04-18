import React, { useState } from 'react';

export default function DemoControls({ api, onClose }) {
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState('');

  const doAction = async (label, url, body = {}) => {
    setLoading(label);
    try {
      const res = await fetch(`${api}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      setStatus(`✅ ${label}: ${data.message || JSON.stringify(data)}`);
    } catch (e) {
      setStatus(`❌ ${label}: ${e.message}`);
    }
    setLoading('');
  };

  return (
    <div className="absolute bottom-4 right-4 w-80 bg-[#1a1f2e]/95 backdrop-blur-xl rounded-2xl border border-white/[0.08] shadow-2xl z-50 overflow-hidden">
      {/* Header */}
      <div className="flex justify-between items-center px-4 py-3 border-b border-white/[0.06] bg-gradient-to-r from-indigo-500/10 to-purple-500/10">
        <h3 className="text-sm font-semibold text-indigo-300">🎛️ Demo Controls</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-white text-lg leading-none transition cursor-pointer">✕</button>
      </div>

      {/* Buttons */}
      <div className="p-4 space-y-2">
        <button
          disabled={loading === 'Toggle Idle'}
          onClick={() => doAction('Toggle Idle', '/api/demo/toggle-idle')}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-amber-500/20 border border-white/[0.06] hover:border-amber-500/20 text-sm text-slate-300 hover:text-amber-300 transition font-medium cursor-pointer disabled:opacity-50 text-left"
        >
          ⏸️ Toggle Idle Simulation
        </button>

        <button
          disabled={loading === 'Fast Forward'}
          onClick={() => doAction('Fast Forward', '/api/demo/fast-forward')}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-indigo-500/20 border border-white/[0.06] hover:border-indigo-500/20 text-sm text-slate-300 hover:text-indigo-300 transition font-medium cursor-pointer disabled:opacity-50 text-left"
        >
          ⏩ Fast-Forward (Complete All In-Progress)
        </button>

        <button
          disabled={loading === 'Skip Task'}
          onClick={() => doAction('Skip Task', '/api/demo/skip-task')}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-red-500/20 border border-white/[0.06] hover:border-red-500/20 text-sm text-slate-300 hover:text-red-300 transition font-medium cursor-pointer disabled:opacity-50 text-left"
        >
          ⏭️ Simulate Task Skip
        </button>

        <button
          disabled={loading === 'AI Breakdown'}
          onClick={() => doAction('AI Breakdown', '/api/ai/breakdown-ticket', { ticketId: 101 })}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-emerald-500/20 border border-white/[0.06] hover:border-emerald-500/20 text-sm text-slate-300 hover:text-emerald-300 transition font-medium cursor-pointer disabled:opacity-50 text-left"
        >
          🤖 Trigger AI Ticket Breakdown
        </button>

        <button
          disabled={loading === 'Regenerate'}
          onClick={() => doAction('Regenerate', '/api/ai/regenerate-checklist')}
          className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-purple-500/20 border border-white/[0.06] hover:border-purple-500/20 text-sm text-slate-300 hover:text-purple-300 transition font-medium cursor-pointer disabled:opacity-50 text-left"
        >
          🔄 Regenerate Checklist
        </button>
      </div>

      {/* Status */}
      {status && (
        <div className="px-4 py-2 border-t border-white/[0.06] text-[11px] text-slate-500 bg-black/20">
          {status}
        </div>
      )}
    </div>
  );
}
