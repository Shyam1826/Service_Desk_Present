import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import SidebarLogs from './components/SidebarLogs';
import TicketForm from './pages/TicketForm';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import { io } from 'socket.io-client';

const socket = io(window.location.origin);

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [theme, setTheme] = useState('light');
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

  const isAdmin = currentUser?.Role?.trim().toLowerCase() === 'admin' || currentUser?.Role?.trim().toLowerCase() === 'administrator';

  // Session persistence check on mount
  useEffect(() => {
    const cachedUser = localStorage.getItem('currentUser');
    if (cachedUser) {
      setCurrentUser(JSON.parse(cachedUser));
    }
  }, []);

  const fetchMasterDatabaseCaches = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const pRes = await fetch('http://localhost:5000/api/projects');
      if (pRes.ok) setGlobalProjects(await pRes.json());

      const cRes = await fetch('http://localhost:5000/api/classifications');
      if (cRes.ok) setGlobalClassifications(await cRes.json());

      const tRes = await fetch(`http://localhost:5000/api/tickets?role=${currentUser.Role}&userId=${currentUser.EmpID}`);
      if (tRes.ok) setGlobalTickets(await tRes.json());

      const uLRes = await fetch('http://localhost:5000/api/units');
      if (uLRes.ok) setGlobalUnits(await uLRes.json());

      const dLRes = await fetch('http://localhost:5000/api/departments');
      if (dLRes.ok) setGlobalDepartments(await dLRes.json());

      if (isAdmin) {
        const uRes = await fetch('http://localhost:5000/api/users');
        if (uRes.ok) setGlobalUsersList(await uRes.json());
      }

      const lRes = await fetch(`http://localhost:5000/api/system/logs?email=${currentUser.Email}&role=${currentUser.Role}`);
      if (lRes.ok) setEmailTelemetryLogs(await lRes.json());

    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  useEffect(() => { if (currentUser) fetchMasterDatabaseCaches(); }, [currentUser]);

  useEffect(() => {
    socket.on('ticket_raised_broadcast_event', () => fetchMasterDatabaseCaches());
    socket.on('application_created', () => fetchMasterDatabaseCaches());
    socket.on('classification_created', () => fetchMasterDatabaseCaches());
    socket.on('user_team_updated', () => fetchMasterDatabaseCaches());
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
      socket.off('telemetry_log');
    };
  }, [currentUser]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSubmitting(true);
    try {
      const res = await fetch('http://localhost:5000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ EmpID: loginEmpID, Password: loginPassword })
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data);
        localStorage.setItem('currentUser', JSON.stringify(data));
      } else {
        setLoginError(data.error || "Authentication failed.");
      }
    } catch {
      setLoginError("Could not reach service authentication endpoint engine.");
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('currentUser');
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    setFormMessage(null);
    setFormSubmitting(true);
    const cat = formCategory === 'Not Mentioned' ? customCategory.trim() : formCategory;
    const sub = formSubCategory === 'Not Mentioned' ? customSubCategory.trim() : formSubCategory;
    try {
      const response = await fetch('http://localhost:5000/api/tickets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ RaisedByID: currentUser.EmpID || currentUser.Email, ProjectID: parseInt(formTool), IssueCategory: cat, IssueSubCategory: sub, Severity: formSeverity, Description: formDescription.trim() })
      });
      if (response.ok) {
        setFormMessage({ type: 'success', text: 'Ticket successfully dispatched!' });
        setFormDescription(''); setFormTool(''); setFormCategory(''); setFormSubCategory(''); setCustomCategory(''); setCustomSubCategory(''); setFormAttachmentName('');
        setFormUnit(''); setFormDepartment('');
      }
    } catch { setFormMessage({ type: 'error', text: 'Timeout error.' }); } finally { setFormSubmitting(false); }
  };

  const handleTicketTransition = async (ticketId, action, status) => {
    try {
      await fetch(`http://localhost:5000/api/tickets/${ticketId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Status: status || (action === 'close' ? 'Closed' : 'In Progress'), OperatorID: currentUser.EmpID, transition: action })
      });
    } catch (err) { console.error(err); }
  };

  const handleAssignTicket = async (ticketId, engId) => {
    try {
      await fetch(`http://localhost:5000/api/tickets/${ticketId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ AssignedToID: engId, OperatorID: currentUser.EmpID })
      });
    } catch (err) { console.error(err); }
  };

  const handleDeactivateUser = async (empId) => {
    if (!window.confirm(`Suspend profile entry: ${empId}?`)) return;
    try {
      const res = await fetch(`http://localhost:5000/api/users/${empId}/deactivate`, { method: 'PUT' });
      if (res.ok) fetchMasterDatabaseCaches();
    } catch (err) { console.error(err); }
  };

  const availableCategories = [...new Set(globalClassifications.filter((c) => c.ProjectID === parseInt(formTool)).map((c) => c.Category))];
  if (formTool) availableCategories.push('Not Mentioned');

  const availableSubCategories = globalClassifications.filter((c) => c.ProjectID === parseInt(formTool) && c.Category === formCategory).map((c) => c.SubCategory);
  if (formCategory) availableSubCategories.push('Not Mentioned');

  const engineersList = globalUsersList.filter((u) => u.Role?.trim().toLowerCase() === 'team member' || u.Role?.trim().toLowerCase() === 'support engineer');

  // Render original clean login module layout if token profile is null
  if (!currentUser) {
    return (
      <Login 
        loginEmpID={loginEmpID} setLoginEmpID={setLoginEmpID}
        loginPassword={loginPassword} setLoginPassword={setLoginPassword}
        loginError={loginError} loginSubmitting={loginSubmitting}
        handleLogin={handleLoginSubmit} handleLoginSSO={() => alert("SSO redirect engine initialized.")}
      />
    );
  }

  return (
    <div className={`app-workspace-layout ${theme}`} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-app)', color: 'var(--text-primary)', fontFamily: 'sans-serif' }}>
      <Navbar currentUser={currentUser} theme={theme} toggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')} setDrawerOpen={(v) => { setDrawerOpen(v); if(v) setHasNewLogs(false); }} hasNewLogs={hasNewLogs} loading={loading} refreshAllData={fetchMasterDatabaseCaches} handleLogout={handleLogout} />
      <SidebarLogs drawerOpen={drawerOpen} setDrawerOpen={setDrawerOpen} emailLogs={emailTelemetryLogs} />
      <main style={{ flex: 1, padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', alignItems: 'start', width: '100%', boxSizing: 'border-box' }}>
        <TicketForm 
          currentUser={currentUser} 
          projects={globalProjects} 
          units={globalUnits}
          departments={globalDepartments}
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
          adminTab={adminTab} 
          setAdminTab={setAdminTab} 
          filterSeverity={filterSeverity} 
          setFilterSeverity={setFilterSeverity} 
          filterStatus={filterStatus} 
          setFilterStatus={setFilterStatus} 
          filterBreach={filterBreach} 
          setFilterBreach={setFilterBreach} 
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
          handleAssignTicket={handleAssignTicket} 
        />
      </main>
    </div>
  );
}