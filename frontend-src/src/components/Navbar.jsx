import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, Activity, RefreshCw, LogOut, Pencil } from 'lucide-react';

export default function Navbar({
  currentUser, theme, toggleTheme, setDrawerOpen, hasNewLogs, loading, refreshAllData, handleLogout, isOperatorView, setIsOperatorView
}) {
  const isAdmin = currentUser?.Role?.trim().toLowerCase() === 'admin' || currentUser?.Role?.trim().toLowerCase() === 'administrator';
  
  // 🛡️ BULLETPROOF ROLE STRING CLEANING (Strips trailing spaces & internal duplicate whitespace)
  const curRoleLower = currentUser?.Role 
    ? String(currentUser.Role).toLowerCase().trim().replace(/\s+/g, ' ') 
    : '';

  // ✅ EQUIPS ALL OPERATORS (INCLUDING TEAM MEMBERS) WITH THE SWITCH COUPLING CLEARANCE
  const isPrivileged = [
    'admin',
    'administrator',
    'team manager',
    'team leader',
    'application support manager',
    'team member',       
    'support engineer'   
  ].includes(curRoleLower);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profileImage, setProfileImage] = useState(() => {
    if (currentUser?.EmpID) {
      return localStorage.getItem(`helpdesk_profile_image_${currentUser.EmpID}`) || '';
    }
    return '';
  });
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result;
        setProfileImage(base64String);
        if (currentUser?.EmpID) {
          localStorage.setItem(`helpdesk_profile_image_${currentUser.EmpID}`, base64String);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <header className="app-header">
      {/* Left side: Clean vertical text stack with title and subtitle */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>Service Desk</h1>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)', fontWeight: 500 }}>Ticket Raising Center</div>
      </div>

      {/* Right side: Space out individual control actions evenly */}
      <div className="header-controls" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {isPrivileged && (
          <button
            onClick={() => setIsOperatorView(!isOperatorView)}
            className="btn btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontWeight: '600',
              backgroundColor: isOperatorView ? '#4b5563' : 'var(--primary, #6366f1)', // Changes to neutral gray when in management view
              color: '#ffffff',
              border: 'none',
              padding: '0.5rem 1rem',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
              fontSize: '0.8125rem',
              marginRight: '0.5rem'
            }}
          >
            {isOperatorView ? 'Back to My Desk' : 'Go to Work Desk'}
          </button>
        )}

        {/* 1. Theme Toggle Button */}
        <button onClick={toggleTheme} className="btn-icon-toggle" title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {/* 2. Telemetry Feed Button */}
        <button onClick={() => setDrawerOpen(true)} className="btn btn-secondary telemetry-indicator-btn" title="Open server logs">
          <Activity size={16} />
          <span>Telemetry Feed</span>
          {hasNewLogs && <span className="telemetry-dot"></span>}
        </button>

        {/* 3. Data Refresh Button */}
        <button onClick={() => refreshAllData()} className="btn-icon-toggle" title="Refresh data">
          <RefreshCw className={loading ? 'animate-spin' : ''} size={16} />
        </button>

        {/* 4. Profile Dropdown Trigger Panel */}
        {currentUser && (
          <div ref={dropdownRef} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: 'var(--primary, #6366f1)',
                color: '#ffffff',
                border: '2px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                fontSize: '1rem',
                cursor: 'pointer',
                overflow: 'hidden',
                padding: 0,
                position: 'relative'
              }}
              title="Profile menu"
            >
              {profileImage ? (
                <img src={profileImage} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                currentUser.Name ? currentUser.Name.charAt(0).toUpperCase() : 'U'
              )}
            </button>

            {dropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: '0.5rem',
                  width: '340px',
                  backgroundColor: 'var(--bg-surface, #ffffff)',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  borderRadius: '8px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                  padding: '1.25rem',
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}
              >
                {/* Profile Image Frame */}
                <div style={{ position: 'relative', width: '80px', height: '80px' }}>
                  <div
                    style={{
                      width: '80px',
                      height: '80px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--primary, #6366f1)',
                      color: '#ffffff',
                      border: '3px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 'bold',
                      fontSize: '2rem',
                      overflow: 'hidden'
                    }}
                  >
                    {profileImage ? (
                      <img src={profileImage} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      currentUser.Name ? currentUser.Name.charAt(0).toUpperCase() : 'U'
                    )}
                  </div>
                  
                  {/* Small interactive pencil 'edit' overlay icon button */}
                  <label
                    htmlFor="profile-image-upload-input"
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      right: 0,
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--primary, #6366f1)',
                      border: '2px solid var(--bg-surface, #ffffff)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                      color: '#ffffff'
                    }}
                    title="Change profile picture"
                  >
                    <Pencil size={12} />
                  </label>
                  <input
                    id="profile-image-upload-input"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />
                </div>

                {/* Vertical typographic details stack */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', width: '100%' }}>
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>{currentUser.Name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', justifyContent: 'center', marginTop: '0.25rem', width: '100%' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {isAdmin ? 'Administrator' :
                        curRoleLower === 'application support manager' || curRoleLower === 'team leader' ? 'Application Support Manager' :
                          curRoleLower === 'team member' || curRoleLower === 'support engineer' ? 'Team Member' : 'User'}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{currentUser.Email}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Logout Button */}
        {currentUser && (
          <button
            onClick={handleLogout}
            className="btn-icon-toggle"
            style={{
              padding: '0.5rem',
              color: '#ef4444',
              borderColor: 'rgba(239, 68, 68, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '6px',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              background: 'transparent',
              cursor: 'pointer'
            }}
            title="End session"
          >
            <LogOut size={16} />
          </button>
        )}
      </div>
    </header>
  );
}