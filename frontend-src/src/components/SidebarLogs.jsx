import React from 'react';
import { Activity, X } from 'lucide-react';

export default function SidebarLogs({
  drawerOpen, setDrawerOpen, emailLogs = []
}) {
  return (
    <>
      <div className={`drawer-overlay ${drawerOpen ? 'active' : ''}`} onClick={() => setDrawerOpen(false)}></div>
      <div className={`drawer-panel ${drawerOpen ? 'active' : ''}`}>
        <div className="drawer-header">
          <div className="drawer-title">
            <Activity size={16} style={{ color: 'var(--primary)' }} /> Server Telemetry Monitor
          </div>
          <button onClick={() => setDrawerOpen(false)} className="drawer-close" title="Close feed">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {emailLogs.filter(log => log.type === 'email').length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '3rem 0', fontSize: '0.8125rem' }}>
              No mail telemetry logs recorded for your profile session.
            </div>
          ) : (
            emailLogs
              .filter(log => log.type === 'email')
              .map((log) => {
                const isBreach = log.subject.includes('BREACH') || log.subject.includes('CRITICAL') || log.subject.includes('ALERT');
                return (
                  <div key={log.id} className={`log-card ${isBreach ? 'breach' : 'normal'}`} style={{ borderColor: isBreach ? '#ef4444' : 'var(--primary)', borderLeftWidth: '3px', background: 'var(--bg-surface)', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', borderLeft: '4px solid ' + (isBreach ? '#ef4444' : '#3b82f6'), marginBottom: '0.5rem' }}>
                    <div className="log-meta" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      <span>✉️ MAIL LOG INGESTED</span>
                      <span>{new Date(log.sentAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="log-subject" style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-primary)', marginBottom: '0.25rem' }}>{log.subject}</div>
                    <div className="log-content" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: '1.3' }}>{log.body}</div>
                  </div>
                );
              })
          )}
        </div>
      </div>
    </>
  );
}