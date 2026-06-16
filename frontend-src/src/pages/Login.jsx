import React from 'react';
import { Shield, AlertTriangle, KeyRound } from 'lucide-react';

export default function Login({
  loginEmpID,
  setLoginEmpID,
  loginPassword,
  setLoginPassword,
  loginError,
  loginSubmitting,
  handleLogin,
  handleLoginSSO
}) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      width: '100vw',
      boxSizing: 'border-box',
      backgroundColor: '#f8fafc',
      padding: '1rem',
      // Enforce light-theme variables locally to ensure it is always light
      '--bg-app': '#f8fafc',
      '--bg-surface': '#ffffff',
      '--bg-input': '#ffffff',
      '--border-color': '#cbd5e1',
      '--border-color-muted': 'rgba(203, 213, 225, 0.5)',
      '--text-primary': '#0f172a',
      '--text-secondary': '#475569',
      '--text-muted': '#64748b',
      '--text-dimmed': '#94a3b8',
      '--primary': '#4f46e5',
      '--primary-hover': '#4338ca',
      '--primary-glow': 'rgba(79, 70, 229, 0.15)',
      color: '#0f172a'
    }}>
      <div className="enterprise-card" style={{ width: '100%', maxWidth: '440px', padding: '2.5rem 2rem', textAlign: 'center', backgroundColor: '#ffffff', borderColor: '#cbd5e1' }}>
        
        <div style={{ marginBottom: '1.75rem' }}>
          <div style={{ display: 'inline-flex', padding: '0.75rem', borderRadius: '50%', background: 'rgba(79,70,229,0.1)', color: '#4f46e5', marginBottom: '1rem' }}>
            <Shield size={36} />
          </div>
          <h1 style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 800 }}>Service Desk Console</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginTop: '0.35rem' }}>Internal Operator Identity Portal</p>
        </div>

        {loginError && (
          <div className="alert-banner error" style={{ margin: '1rem 0', textAlign: 'left' }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{loginError}</span>
          </div>
        )}

        {/* Choice A: Traditional Gate */}
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.02em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.35rem', marginBottom: '0.25rem' }}>
            <KeyRound size={14} style={{ color: 'var(--primary)' }} />
            <span>Credentials</span>
          </div>

          <div className="form-group" style={{ marginBottom: '0.5rem', textAlign: 'left' }}>
            <label htmlFor="login-empid" style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Employee ID or Email</label>
            <input
              id="login-empid"
              type="text"
              value={loginEmpID}
              onChange={(e) => setLoginEmpID(e.target.value)}
              placeholder="e.g. EMP-001 or admin@gmail.com"
              required
              style={{ padding: '0.45rem 0.65rem', fontSize: '0.8125rem' }}
              disabled={loginSubmitting}
            />
          </div>

          <div className="form-group" style={{ marginBottom: '0.75rem', textAlign: 'left' }}>
            <label htmlFor="login-password" style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Password</label>
            <input
              id="login-password"
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••"
              required
              style={{ padding: '0.45rem 0.65rem', fontSize: '0.8125rem' }}
              disabled={loginSubmitting}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', padding: '0.55rem', fontSize: '0.875rem', borderRadius: 'var(--radius-md)', backgroundColor: '#4f46e5', borderColor: '#4f46e5', color: '#ffffff', cursor: 'pointer' }}
            disabled={loginSubmitting}
          >
            {loginSubmitting ? 'Verifying Session...' : 'Establish Session'}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', margin: '1.25rem 0', color: 'var(--text-muted)' }}>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color-muted)' }}></div>
          <span style={{ padding: '0 0.75rem', fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase' }}>OR</span>
          <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color-muted)' }}></div>
        </div>

        {/* Choice B: Enterprise Gate */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.02em', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.35rem', marginBottom: '0.25rem' }}>
            <svg viewBox="0 0 23 23" style={{ width: '0.875rem', height: '0.875rem' }} fill="currentColor">
              <path d="M0 0h11v11H0z" fill="#f25022"/>
              <path d="M12 0h11v11H12z" fill="#7fba00"/>
              <path d="M0 12h11v11H0z" fill="#00a4ef"/>
              <path d="M12 12h11v11H12z" fill="#ffb900"/>
            </svg>
            <span>SSO</span>
          </div>

          <button 
            onClick={handleLoginSSO}
            className="btn btn-secondary"
            style={{ width: '100%', padding: '0.55rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderColor: 'var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}
            disabled={loginSubmitting}
          >
            <svg viewBox="0 0 23 23" style={{ width: '1.1rem', height: '1.1rem' }} fill="currentColor">
              <path d="M0 0h11v11H0z" fill="#f25022"/>
              <path d="M12 0h11v11H12z" fill="#7fba00"/>
              <path d="M0 12h11v11H0z" fill="#00a4ef"/>
              <path d="M12 12h11v11H12z" fill="#ffb900"/>
            </svg>
            {loginSubmitting ? 'Connecting Microsoft...' : 'Sign in with Microsoft'}
          </button>
        </div>

        <div style={{ marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', textAlign: 'left' }}>
          <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', display: 'block', marginBottom: '0.35rem' }}>
            Testing Mappings & Fallbacks:
          </span>
          <p style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
            Traditional Form credentials use Employee ID or Email. Microsoft SSO maps emails to identities:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.6875rem', color: 'var(--text-secondary)', fontFamily: 'monospace', marginTop: '0.5rem' }}>
            <div>• Manager: <code>manager@gmail.com</code></div>
            <div>• Team Member: <code>member@gmail.com</code></div>
            <div>• Administrator: <code>admin@gmail.com</code></div>
          </div>
        </div>

      </div>
    </div>
  );
}