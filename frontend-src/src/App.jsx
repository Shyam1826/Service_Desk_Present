import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import SidebarLogs from './components/SidebarLogs';
import TicketForm from './pages/TicketForm';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { io } from 'socket.io-client';

const socket = io(window.location.origin);
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const fontWeight700 = '700';

export default function App() {
  // Synchronous User State Initializer Pattern
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const cachedUser = localStorage.getItem('currentUser');
      return cachedUser ? JSON.parse(cachedUser) : null;
    } catch (err) {
      console.error("Session integrity fault:", err);
      return null;
    }
  });

  // FIXED THEME FLICKER: Read from localStorage instantly on frame one before first DOM render loop
  const [theme, setTheme] = useState(() => {
    try {
      const cachedTheme = localStorage.getItem('appTheme');
      return cachedTheme ? cachedTheme : 'light';
    } catch {
      return 'light';
    }
  });

  // State to manage pivot between operator workspace and personal workspace view
  const [isOperatorView, setIsOperatorView] = useState(false);

  // FIXED LOADING GATE LOCK STATE: Controls rendering based on API response completion instead of table lengths
  const [dataInitialized, setDataInitialized] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasNewLogs, setHasNewLogs] = useState(false);

  const [loginEmpID, setLoginEmpID] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [globalTickets, setGlobalTickets] = useState([]);
  const [globalProjects, setGlobalProjects] = useState([]);
  const [globalClassifications, setGlobalClassifications] = useState([]);
  const [globalUsersList, setGlobalUsersList] = useState([]);
  const [emailTelemetryLogs, setEmailTelemetryLogs] = useState([]);

  const [globalUnits, setGlobalUnits] = useState([]);
  const [globalDepartments, setGlobalDepartments] = useState([]);

  // Dynamic cascading form states
  const [formUnit, setFormUnit] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formType, setFormType] = useState('Service Request');
  const [formTool, setFormTool] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formSubCategory, setFormSubCategory] = useState('');
  const [formSeverity, setFormSeverity] = useState('Basic');
  const [formDescription, setFormDescription] = useState('');
  const [formAttachmentName, setFormAttachmentName] = useState('');
  const [formMessage, setFormMessage] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [customCategory, setCustomCategory] = useState('');
  const [customSubCategory, setCustomSubCategory] = useState('');

  const [adminTab, setAdminTab] = useState('Queue');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterBreach, setFilterBreach] = useState('All');
  const [filterTicketType, setFilterTicketType] = useState('All');

  const isAdmin = currentUser?.Role?.trim().toLowerCase() === 'admin' || currentUser?.Role?.trim().toLowerCase() === 'administrator';

  // Toggle Theme helper that writes safely to disk
  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('appTheme', nextTheme);
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('theme-dark');
    } else {
      document.documentElement.classList.remove('theme-dark');
    }
  }, [theme]);

  // SAML SSO Token Listener & URL Cleansing
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('sso_token');
      if (token) {
        const decoded = atob(token);
        const parsed = JSON.parse(decoded);
        if (parsed && parsed.EmpID) {
          setCurrentUser(parsed);
          localStorage.setItem('currentUser', JSON.stringify(parsed));
          setIsOperatorView(false);
        }
        // Completely strip the token from the browser address bar for security
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (err) {
      console.error("SSO token parsing or URL cleansing failure:", err);
    }
  }, []);

  // Pre-populate ticket creation form states for non-admins natively
  useEffect(() => {
    setFormUnit('');
    setFormDepartment('');
  }, [currentUser]);

  // Clear ticket form defaults when switching away from administrative operator desk (Requirement A)
  useEffect(() => {
    if (!isOperatorView) {
      setFormUnit('');
      setFormDepartment('');
      setFormTool('');
      setFormCategory('');
      setFormSubCategory('');
      setCustomCategory('');
      setCustomSubCategory('');
      setFormDescription('');
      setFormAttachmentName('');
    }
  }, [isOperatorView]);

  const fetchMasterDatabaseCaches = async () => {
    if (!currentUser) {
      setDataInitialized(true);
      return;
    }
    setLoading(true);

    // Isolated Safe Data Fetching Sub-Ecosystem
    try {
      try {
        const pRes = await fetch(API_BASE_URL + '/classifications/projects');
        if (pRes.ok) {
          const data = await pRes.json();
          setGlobalProjects(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Projects sync error:", e); }

      try {
        const cRes = await fetch(API_BASE_URL + '/classifications/classifications');
        if (cRes.ok) {
          const data = await cRes.json();
          setGlobalClassifications(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Classifications sync error:", e); }

      try {
        const tRes = await fetch(`${API_BASE_URL}/tickets?role=${currentUser.Role}&userId=${currentUser.EmpID}`);
        if (tRes.ok) {
          const data = await tRes.json();
          setGlobalTickets(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Tickets sync error:", e); }

      try {
        const uLRes = await fetch(API_BASE_URL + '/infrastructure/units');
        if (uLRes.ok) {
          const data = await uLRes.json();
          setGlobalUnits(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Units sync error:", e); }

      try {
        const dLRes = await fetch(API_BASE_URL + '/infrastructure/departments');
        if (dLRes.ok) {
          const data = await dLRes.json();
          setGlobalDepartments(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Departments sync error:", e); }

      try {
        const isManager = currentUser?.Role?.trim().toLowerCase() === 'application support manager' || currentUser?.Role?.trim().toLowerCase() === 'team leader';
        if (isAdmin || isManager) {
          const uRes = await fetch(`${API_BASE_URL}/users?role=${currentUser.Role}&userId=${currentUser.EmpID}`);
          if (uRes.ok) {
            // 🚀 FIXED TYPO: Changed buggy .query() call to correct native browser response .json() execution parser
            const data = await uRes.json();
            setGlobalUsersList(Array.isArray(data) ? data : []);
          }
        }
      } catch (e) { console.error("Users list sync error:", e); }

      try {
        const lRes = await fetch(`${API_BASE_URL}/system/logs?email=${currentUser.Email}&role=${currentUser.Role}`);
        if (lRes.ok) {
          const data = await lRes.json();
          setEmailTelemetryLogs(Array.isArray(data) ? data : []);
        }
      } catch (e) { console.error("Telemetry sync error:", e); }

    } catch (globalErr) {
      console.error("Global pipeline breakdown:", globalErr);
    } finally {
      setLoading(false);
      // GUARANTEED INITIALIZATION BYPASS: Unlocks rendering loops under all layout environments safely
      setDataInitialized(true);
    }
  };

  useEffect(() => { if (currentUser) fetchMasterDatabaseCaches(); }, [currentUser]);

  useEffect(() => {
    socket.on('ticket_raised_broadcast_event', () => fetchMasterDatabaseCaches());
    socket.on('application_created', () => fetchMasterDatabaseCaches());
    socket.on('classification_created', () => fetchMasterDatabaseCaches());
    socket.on('user_team_updated', () => fetchMasterDatabaseCaches());
    socket.on('infrastructure_updated', () => fetchMasterDatabaseCaches());
    socket.on('telemetry_log', (log) => {
      const normRole = currentUser?.Role?.trim().toLowerCase();
      const isUserAdmin = normRole === 'admin' || normRole === 'administrator';
      if (isUserAdmin || log.to === currentUser?.Email) {
        setEmailTelemetryLogs((prev) => [log, ...prev].slice(0, 100));
        setHasNewLogs(true);
      }
    });
    return () => {
      socket.off('ticket_raised_broadcast_event');
      socket.off('application_created');
      socket.off('classification_created');
      socket.off('user_team_updated');
      socket.off('infrastructure_updated');
      socket.off('telemetry_log');
    };
  }, [currentUser]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSubmitting(true);
    try {
      const res = await fetch(API_BASE_URL + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ EmpID: loginEmpID, Password: loginPassword })
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data);
        localStorage.setItem('currentUser', JSON.stringify(data));
        setIsOperatorView(false); // ALL profiles initially land on User Workspace View
      } else {
        setLoginError(data.error || "Authentication failed.");
      }
    } catch {
      setLoginError("Could not reach service authentication endpoint engine.");
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (currentUser?.EmpID) {
      try {
        await fetch(API_BASE_URL + '/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ EmpID: currentUser.EmpID })
        });
      } catch (err) {
        console.error("Logout request error:", err);
      }
    }
    setCurrentUser(null);
    localStorage.removeItem('currentUser');
    setIsOperatorView(false); // Reset pivot view on logout
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    setFormMessage(null);
    setFormSubmitting(true);
    const cat = formCategory === 'Not Mentioned' ? customCategory.trim() : formCategory;
    const sub = formSubCategory === 'Not Mentioned' ? customSubCategory.trim() : formSubCategory;
    try {
      const response = await fetch(API_BASE_URL + '/tickets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ RaisedByID: currentUser.EmpID || currentUser.Email, ProjectID: parseInt(formTool), IssueCategory: cat, IssueSubCategory: sub, Severity: formSeverity, Description: formDescription.trim(), TicketType: formType })
      });
      if (response.ok) {
        setFormMessage({ type: 'success', text: 'Ticket successfully dispatched!' });
        setFormDescription(''); setFormTool(''); setFormCategory(''); setFormSubCategory(''); setCustomCategory(''); setCustomSubCategory(''); setFormAttachmentName('');
        setFormType('Service Request');
        setFormUnit('');
        setFormDepartment('');
      } else {
        const errorData = await response.json();
        setFormMessage({ type: 'error', text: errorData.error || 'Failed to dispatch ticket.' });
      }
    } catch { setFormMessage({ type: 'error', text: 'Timeout error.' }); } finally { setFormSubmitting(false); }
  };

  const handleAddUnit = async (unitName) => {
    try {
      const res = await fetch(API_BASE_URL + '/infrastructure/units', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ UnitName: unitName })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create unit location.");
      }
      return data;
    } catch (err) {
      throw err;
    }
  };

  const handleAddDepartment = async (deptName) => {
    try {
      const res = await fetch(API_BASE_URL + '/infrastructure/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ DepartmentName: deptName })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create department.");
      }
      return data;
    } catch (err) {
      throw err;
    }
  };

  const handleTicketTransition = async (ticketId, action, remarks) => {
    try {
      const body = {
        Status: action === 'close' ? 'Closed' : (action === 'pause' ? 'On Hold' : 'In Progress'),
        OperatorID: currentUser.EmpID,
        transition: action === 'pause' ? 'hold' : action
      };
      if (action === 'close') {
        body.ResolutionRemarks = remarks || '';
      }
      await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    } catch (err) { console.error(err); }
  };

  const handleAppTransitions = async (ticketId, engId) => {
    try {
      await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ AssignedToID: engId, OperatorID: currentUser.EmpID })
      });
    } catch (err) { console.error(err); }
  };

  const handleDeactivateUser = async (empId) => {
    if (!window.confirm(`Are you sure you want to toggle the status of profile: ${empId}?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/users/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ EmpID: empId })
      });
      if (res.ok) await fetchMasterDatabaseCaches();
    } catch (err) { console.error(err); }
  };

  const availableCategories = [...new Set((globalClassifications || []).filter((c) => c.ProjectID === parseInt(formTool) && c.TicketType === formType && c.IsActive !== 0).map((c) => c.Category))];
  if (formTool) availableCategories.push('Not Mentioned');

  const availableSubCategories = (globalClassifications || []).filter((c) => c.ProjectID === parseInt(formTool) && c.Category === formCategory && c.TicketType === formType && c.IsActive !== 0).map((c) => c.SubCategory);
  if (formCategory) availableSubCategories.push('Not Mentioned');

  const engineersList = (globalUsersList || []).filter((u) => u.Role?.trim().toLowerCase() === 'team member' || u.Role?.trim().toLowerCase() === 'support engineer');

if (!currentUser) {
    return (
      <Login
        loginEmpID={loginEmpID} setLoginEmpID={setLoginEmpID}
        loginPassword={loginPassword} setLoginPassword={setLoginPassword}
        loginError={loginError} loginSubmitting={loginSubmitting}
        handleLogin={handleLoginSubmit} 
        handleLoginSSO={() => {
          console.log("SSO redirect engine initialized.");
          window.location.href = `${API_BASE_URL}/auth/saml/login`;
        }}
      />
    );
  }

  // FIXED THEME SHELL LOADING SCREEN PARAMETERS: Eradicates canvas flickering and unmaps perfectly
  if (currentUser && !dataInitialized) {
    return (
      <div className={`app-workspace-layout ${theme}`} style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: theme === 'dark' ? '#0f172a' : '#f8fafc', color: theme === 'dark' ? '#f8fafc' : '#0f172a', fontFamily: 'sans-serif' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ border: theme === 'dark' ? '4px solid rgba(255,255,255,0.1)' : '4px solid rgba(0,0,0,0.1)', borderTop: '4px solid #6366f1', borderRadius: '50%', width: '36px', height: '36px', animation: 'secureSpin 1s linear infinite', margin: '0 auto 1rem' }}></div>
          <style>{`@keyframes secureSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.05em' }}>SYNCHRONIZING DESK INFRASTRUCTURE MATRICES...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-workspace-layout ${theme}`} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-app)', color: 'var(--text-primary)', fontFamily: 'sans-serif' }}>
      <Navbar currentUser={currentUser} theme={theme} toggleTheme={toggleTheme} setDrawerOpen={(v) => { setDrawerOpen(v); if (v) setHasNewLogs(false); }} hasNewLogs={hasNewLogs} loading={loading} refreshAllData={fetchMasterDatabaseCaches} handleLogout={handleLogout} isOperatorView={isOperatorView} setIsOperatorView={setIsOperatorView} />
      <SidebarLogs drawerOpen={drawerOpen} setDrawerOpen={setDrawerOpen} emailLogs={emailTelemetryLogs} />
      <main style={{ flex: 1, padding: '1.5rem', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)', gap: '1.5rem', alignItems: 'start', width: '100%', boxSizing: 'border-box' }}>
        <TicketForm
          currentUser={currentUser}
          projects={globalProjects}
          units={globalUnits}
          departments={globalDepartments}
          formType={formType}
          setFormType={(v) => { setFormType(v); setFormCategory(''); setFormSubCategory(''); }}
          formUnit={formUnit}
          setFormUnit={setFormUnit}
          formDepartment={formDepartment}
          setFormDepartment={setFormDepartment}
          formTool={formTool}
          setFormTool={(v) => { setFormTool(v); setFormCategory(''); setFormSubCategory(''); }}
          formCategory={formCategory}
          setFormCategory={(v) => { setFormCategory(v); setFormSubCategory(''); }}
          formSubCategory={formSubCategory}
          setFormSubCategory={setFormSubCategory}
          formSeverity={formSeverity}
          setFormSeverity={setFormSeverity}
          formDescription={formDescription}
          setFormDescription={setFormDescription}
          formAttachmentName={formAttachmentName}
          handleFileChange={(e) => setFormAttachmentName(e.target.files[0]?.name || '')}
          formMessage={formMessage}
          formSubmitting={formSubmitting}
          handleSubmitTicket={handleSubmitTicket}
          availableCategories={availableCategories}
          availableSubCategories={availableSubCategories}
          customCategory={customCategory}
          setCustomCategory={setCustomCategory}
          customSubCategory={customSubCategory}
          setCustomSubCategory={setCustomSubCategory}
        />
        <Dashboard
          currentUser={currentUser}
          socket={socket}
          adminTab={adminTab}
          setAdminTab={setAdminTab}
          filterSeverity={filterSeverity}
          setFilterSeverity={setFilterSeverity}
          filterStatus={filterStatus}
          setFilterStatus={setFilterStatus}
          filterBreach={filterBreach}
          setFilterBreach={setFilterBreach}
          filterTicketType={filterTicketType}
          setFilterTicketType={setFilterTicketType}
          filteredTickets={globalTickets}
          setTickets={setGlobalTickets}
          engineers={engineersList}
          allUsers={globalUsersList}
          units={globalUnits}
          departments={globalDepartments}
          projects={globalProjects}
          classifications={globalClassifications}
          handleDeactivateUser={handleDeactivateUser}
          handleTicketTransition={handleTicketTransition}
          handleAssignTicket={handleAppTransitions}
          handleAddUnit={handleAddUnit}
          handleAddDepartment={handleAddDepartment}
          isOperatorView={isOperatorView}
          setIsOperatorView={setIsOperatorView}
        />
      </main>
    </div>
  );
}