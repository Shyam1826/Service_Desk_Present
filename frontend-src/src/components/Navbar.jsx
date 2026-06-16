import React from 'react';
import { Sun, Moon, Activity, RefreshCw, LogOut } from 'lucide-react';

export default function Navbar({
  currentUser, theme, toggleTheme, setDrawerOpen, hasNewLogs, loading, refreshAllData, handleLogout
}) {
  const isAdmin = currentUser?.Role?.trim().toLowerCase() === 'admin' || currentUser?.Role?.trim().toLowerCase() === 'administrator';

  return (
    <header className="app-header">
      <div>
        <h1>Service Desk Operator Console</h1>
        <div className="subtitle">Ticket Raising Center</div>
      </div>

      <div className="header-controls">
        <button onClick={toggleTheme} className="btn-icon-toggle" title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button onClick={() => setDrawerOpen(true)} className="btn btn-secondary telemetry-indicator-btn" title="Open server logs">
          <Activity size={16} />
          <span>Telemetry Feed</span>
          {hasNewLogs && <span className="telemetry-dot"></span>}
        </button>

        <button onClick={refreshAllData} className="btn-icon-toggle" title="Refresh data">
          <RefreshCw className={loading ? 'animate-spin' : ''} size={16} />
        </button>

        {currentUser && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderLeft: '1px solid var(--border-color)', paddingLeft: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'right' }}>
              <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)' }}>{currentUser.Name}</span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                {/* 🌟 FULL LIFE OPERATIONAL CONSOLE ROLE DICTIONARY RENAME DEFINITIONS */}
                {isAdmin ? 'Administrator' : 
                 currentUser?.Role?.trim().toLowerCase() === 'application support manager' || currentUser?.Role?.trim().toLowerCase() === 'team leader' ? 'Application Support Manager' : 
                 currentUser?.Role?.trim().toLowerCase() === 'team member' || currentUser?.Role?.trim().toLowerCase() === 'support engineer' ? 'Team Member' : 'User'} ({currentUser.Department || 'IT'})
              </span>
            </div>
            <button onClick={handleLogout} className="btn-icon-toggle" style={{ padding: '0.4rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }} title="End session">
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}