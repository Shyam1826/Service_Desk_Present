import React, { useState, useEffect } from 'react';
import { Ticket, User, Plus, Save, Edit, FileText, Clock, Info, X, Settings } from 'lucide-react';

export default function Dashboard({
  currentUser = {}, adminTab = 'Queue', setAdminTab, filterSeverity = 'All', setFilterSeverity, filterStatus = 'All', setFilterStatus, filterBreach = 'All', setFilterBreach,
  filteredTickets = [], setTickets, engineers = [], allUsers = [], units = [], departments = [], projects = [], classifications = [],
  handleCreateUser = () => {}, editingUsers = {}, handleEditRowChange = () => {}, handleSaveUserEdit = () => {}, handleDeactivateUser = () => {}, handleTicketTransition = () => {}, handleAssignTicket = () => {}
}) {
  const [activeEditRow, setActiveEditRow] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedAuditTicket, setSelectedAuditTicket] = useState(null); 
  const [selectedTicket, setSelectedTicket] = useState(null);

  const [applicationsList, setApplicationsList] = useState([]);
  const [staffAssignments, setStaffAssignments] = useState([]);
  
  // Creation state mapping selections
  const [creationSelectedPIDs, setCreationSelectedPIDs] = useState([]);
  const [creationSelectedUnits, setCreationSelectedUnits] = useState([]);
  const [creationSelectedDepts, setCreationSelectedDepts] = useState([]);

  // Edit state mapping selections
  const [editSelectedPIDs, setEditSelectedPIDs] = useState([]);
  const [editSelectedUnits, setEditSelectedUnits] = useState([]);
  const [editSelectedDepts, setEditSelectedDepts] = useState([]);

  // Filter states
  const [localFilterSeverity, setLocalFilterSeverity] = useState('All');
  const [localFilterStatus, setLocalFilterStatus] = useState('All');
  const [localFilterUnit, setLocalFilterUnit] = useState('All');
  const [localFilterDept, setLocalFilterDept] = useState('All');
  const [localFilterApp, setLocalFilterApp] = useState('All');

  const [appFormName, setAppFormName] = useState('');
  const [appFormDeptID, setAppFormDeptID] = useState('');
  const [appFormUnitID, setAppFormUnitID] = useState('');
  const [appFormDesc, setAppFormDesc] = useState('');
  const [appFormMessage, setAppFormMessage] = useState(null);

  const [appendFormProjectID, setAppendFormProjectID] = useState('');
  const [appFormCat, setAppFormCat] = useState('');
  const [appFormSub, setAppFormSub] = useState('');
  const [subSlaBasic, setSubSlaBasic] = useState(1440);
  const [subSlaModerate, setSubSlaModerate] = useState(300);
  const [subSlaSevere, setSubSlaSevere] = useState(120);

  // Dynamically scoped assignees
  const [eligibleAssignees, setEligibleAssignees] = useState({});

  const syncAllCacheLayers = async () => {
    try {
      const pRes = await fetch('http://localhost:5000/api/projects');
      if (pRes.ok) setApplicationsList(await pRes.json());
      const sRes = await fetch('http://localhost:5000/api/users/project-staff');
      if (sRes.ok) setStaffAssignments(await sRes.json());
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    syncAllCacheLayers();
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleClearFilters = () => {
    setLocalFilterSeverity('All');
    setLocalFilterStatus('All');
    setLocalFilterUnit('All');
    setLocalFilterDept('All');
    setLocalFilterApp('All');
  };

  const startEditUser = (user) => {
    setEditSelectedUnits(user.UnitIDs || []);
    setEditSelectedDepts(user.DepartmentIDs || []);
    setEditSelectedPIDs(user.ProjectIDs || []);
    setActiveEditRow(user.EmpID);
  };

  const fetchEligibleAssignees = async (ticketId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/eligible-assignees`);
      if (res.ok) {
        const data = await res.json();
        setEligibleAssignees(prev => ({ ...prev, [ticketId]: data }));
      }
    } catch (err) { console.error(err); }
  };

  const localHandleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('http://localhost:5000/api/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          EmpID: e.target.empId.value, 
          Name: e.target.name.value, 
          Email: e.target.email.value, 
          Department: e.target.dept.value, 
          Role: e.target.role.value, 
          Password: e.target.password.value,
          UnitIDs: creationSelectedUnits.map(Number),
          DepartmentIDs: creationSelectedDepts.map(Number),
          ProjectIDs: creationSelectedPIDs.map(Number)
        })
      });
      if (response.ok) {
        alert("Account Profile and clearances allocated natively!");
        setCreationSelectedPIDs([]); 
        setCreationSelectedUnits([]);
        setCreationSelectedDepts([]);
        e.target.reset(); 
        syncAllCacheLayers();
      } else {
        const errData = await response.json();
        alert(errData.error || "Provisioning error.");
      }
    } catch { alert("Write error."); }
  };

  const handleCreateApplication = async (e) => {
    e.preventDefault();
    setAppFormMessage(null);
    try {
      const response = await fetch('http://localhost:5000/api/projects', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ProjectName: appFormName.trim(), 
          Description: appFormDesc.trim(),
          UnitID: appFormUnitID ? parseInt(appFormUnitID) : null,
          DepartmentID: appFormDeptID ? parseInt(appFormDeptID) : null
        })
      });
      if (response.ok) {
        setAppFormMessage({ type: 'success', text: "Deployed successfully." });
        setAppFormName(''); setAppFormDesc(''); setAppFormUnitID(''); setAppFormDeptID(''); syncAllCacheLayers();
      }
    } catch { setAppFormMessage({ type: 'error', text: 'Server loop timeout.' }); }
  };

  const handleAppendClassifications = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('http://localhost:5000/api/projects/append-classifications', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ProjectID: parseInt(appendFormProjectID), 
          Category: appFormCat.trim(), 
          SubClassifications: [
            {
              SubCategory: appFormSub.trim(),
              SLA_Basic_Mins: parseInt(subSlaBasic),
              SLA_Moderate_Mins: parseInt(subSlaModerate),
              SLA_Severe_Mins: parseInt(subSlaSevere)
            }
          ]
        })
      });
      if (response.ok) { 
        alert("Matrix paths injected successfully."); 
        setAppFormCat(''); 
        setAppFormSub('');
        setSubSlaBasic(1440);
        setSubSlaModerate(300);
        setSubSlaSevere(120);
      }
    } catch { alert("Compilation fault."); }
  };

  const triggerMatrixSaveUser = async (empId) => {
    try {
      const editedUser = (allUsers || []).find(u => u.EmpID === empId) || {};
      const editedName = editedUser.Name;
      const editedEmail = editedUser.Email;
      const editedRole = editedUser.Role;

      const res = await fetch('http://localhost:5000/api/users/assign-teams', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          EmpID: empId, 
          Name: editedName,
          Email: editedEmail,
          Role: editedRole,
          UnitIDs: editSelectedUnits.map(Number), 
          DepartmentIDs: editSelectedDepts.map(Number),
          ProjectIDs: editSelectedPIDs.map(Number)
        })
      });
      if(res.ok) { 
        await handleSaveUserEdit(empId); 
        setActiveEditRow(null); 
        syncAllCacheLayers(); 
      }
    } catch { alert("Mobility error."); }
  };

  const evaluateDisplayStatus = (status, assignedToId) => {
    if (status === 'Closed') return { text: 'Closed', cssClass: 'closed' };
    if (status === 'In Progress') return { text: 'In Progress', cssClass: 'inprogress' };
    return assignedToId ? { text: 'Assigned', cssClass: 'assigned' } : { text: 'Not Assigned', cssClass: 'notassigned' };
  };

  const displayedTickets = (filteredTickets || []).filter(ticket => {
    if (localFilterSeverity !== 'All' && ticket.Severity !== localFilterSeverity) return false;
    const statusMeta = evaluateDisplayStatus(ticket.Status, ticket.AssignedToID);
    if (localFilterStatus !== 'All' && statusMeta.text !== localFilterStatus) return false;
    if (localFilterUnit !== 'All' && ticket.Unit !== localFilterUnit) return false;
    if (localFilterDept !== 'All' && ticket.Department !== localFilterDept) return false;
    if (localFilterApp !== 'All' && ticket.ApplicationTool !== localFilterApp) return false;
    return true;
  });

  const formatTimestamp = (ts) => {
    if (!ts) return 'Pending / Active';
    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} at ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  };

  const curRoleLower = currentUser?.Role?.trim().toLowerCase();
  const isUser = curRoleLower === 'user';
  const isAdmin = curRoleLower === 'admin' || curRoleLower === 'administrator';

  // Force ticket queue view mode strictly for standard users
  useEffect(() => {
    if (isUser && adminTab !== 'Queue') {
      setAdminTab('Queue');
    }
  }, [isUser, adminTab, setAdminTab]);

  return (
    <div className="enterprise-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0, width: '100%', overflowX: 'hidden', boxSizing: 'border-box' }}>
      <style>{`
        .badge-notassigned { background-color: var(--badge-open-bg); color: var(--badge-open-text); border: 1px solid var(--badge-open-border); }
        .badge-assigned { background-color: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.3); }
        .badge-inprogress { background-color: var(--badge-progress-bg); color: var(--badge-progress-text); border: 1px solid var(--badge-progress-border); }
        .badge-closed { background-color: var(--badge-closed-bg); color: var(--badge-closed-text); border: 1px solid var(--badge-closed-border); }
        .app-pill-container { display: flex; flex-wrap: wrap; gap: 0.3rem; max-width: 250px; }
        .app-pill { background-color: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; border-radius: 12px; padding: 0.15rem 0.5rem; font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
        .drawer-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.4); z-index: 100; display: none; }
        .drawer-overlay.active { display: block; }
        .drawer-panel { position: fixed; top: 0; right: -400px; width: 30%; min-width: 360px; height: 100vh; background: #ffffff; border-left: 1px solid #cbd5e1; box-shadow: -4px 0 15px rgba(0,0,0,0.1); z-index: 101; transition: right 0.3s ease; padding: 1.5rem; box-sizing: border-box; }
        .drawer-panel.active { right: 0; }
        .managed-grid-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .managed-grid-table th, .managed-grid-table td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0.75rem 0.5rem; text-align: left; }
      `}</style>

      {isAdmin && !isUser && (
        <div className="admin-picker-controls" style={{ display: 'flex', gap: '0.75rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '0.5rem' }}>
          <button 
            onClick={() => setAdminTab('Queue')} 
            className={`btn ${adminTab === 'Queue' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8125rem' }}
          >
            <Ticket size={14} />
            <span>Global Tickets Queue</span>
          </button>
          <button 
            onClick={() => setAdminTab('Users')} 
            className={`btn ${adminTab === 'Users' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8125rem' }}
          >
            <User size={14} />
            <span>Master User Profiles</span>
          </button>
          <button 
            onClick={() => setAdminTab('Applications')} 
            className={`btn ${adminTab === 'Applications' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8125rem' }}
          >
            <Settings size={14} />
            <span>Manage Applications</span>
          </button>
        </div>
      )}

      {adminTab === 'Queue' && (
        <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--zebra-bg)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Severity</label>
            <select value={localFilterSeverity} onChange={(e) => setLocalFilterSeverity(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem' }}>
              <option value="All">All Severities</option>
              <option value="Basic">Basic</option>
              <option value="Moderate">Moderate</option>
              <option value="Severe">Severe</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Status</label>
            <select value={localFilterStatus} onChange={(e) => setLocalFilterStatus(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem' }}>
              <option value="All">All Statuses</option>
              <option value="Not Assigned">Not Assigned</option>
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Unit / Location</label>
            <select value={localFilterUnit} onChange={(e) => setLocalFilterUnit(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem' }}>
              <option value="All">All Locations</option>
              {units.map(u => <option key={u.UnitID} value={u.UnitName}>{u.UnitName}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Department</label>
            <select value={localFilterDept} onChange={(e) => setLocalFilterDept(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem' }}>
              <option value="All">All Departments</option>
              {departments.map(d => <option key={d.DepartmentID} value={d.DepartmentName}>{d.DepartmentName}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Application</label>
            <select value={localFilterApp} onChange={(e) => setLocalFilterApp(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem' }}>
              <option value="All">All Applications</option>
              {projects.map(p => <option key={p.ProjectID} value={p.ProjectName}>{p.ProjectName}</option>)}
            </select>
          </div>

          <button 
            onClick={handleClearFilters}
            className="btn btn-secondary"
            style={{ alignSelf: 'flex-end', padding: '0.35rem 0.75rem', fontSize: '0.8125rem', height: 'fit-content' }}
          >
            Clear Filters
          </button>
        </div>
      )}

      {adminTab === 'Queue' && (
        <div style={{ width: '100%', overflowX: 'auto', display: 'block', whiteSpace: 'nowrap', WebkitOverflowScrolling: 'touch', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '1rem' }}>
          {displayedTickets.length === 0 ? (
            <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <FileText size={40} style={{ margin: '0 auto 0.75rem', display: 'block', opacity: 0.4 }} />
              <span>No tickets in the grid viewpoint.</span>
            </div>
          ) : (
            <table className="managed-grid-table" style={{ tableLayout: 'fixed', width: '100%' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                  <th style={{ width: '80px' }}>ID</th>
                  <th style={{ width: '150px' }}>Requester</th>
                  <th style={{ width: '140px' }}>App / Tool</th>
                  <th style={{ width: '180px' }}>Classification</th>
                  <th style={{ width: '300px' }}>Description</th>
                  <th style={{ width: '110px' }}>Severity</th>
                  <th style={{ width: '140px' }}>SLA Countdown</th>
                  <th style={{ width: '180px' }}>
                    {curRoleLower === 'user' ? ' Fulfill Phase Status' : 'Assignee Options'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedTickets.map((ticket) => {
                  const statusMeta = evaluateDisplayStatus(ticket.Status, ticket.AssignedToID);
                  const dynamicAssigneeOptions = eligibleAssignees[ticket.TicketID] || (ticket.AssignedToID ? [{ EmpID: ticket.AssignedToID, Name: ticket.AssignedToName || 'Current Assignee' }] : []);
                  return (
                    <tr key={ticket.TicketID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                      <td style={{ fontWeight: 700 }}>#{ticket.TicketID}</td>
                      <td>{ticket.RaisedByName}</td>
                      <td><strong>{ticket.ApplicationTool}</strong></td>
                      <td>{ticket.IssueCategory} / {ticket.IssueSubCategory}</td>
                      <td>{ticket.Description}</td>
                      <td><span className={`badge badge-${ticket.Severity?.toLowerCase()}`}>{ticket.Severity}</span></td>
                      <td>
                        {ticket.Status === 'Closed' ? <span style={{ color: 'var(--text-muted)' }}>--</span> : (() => {
                          const diffMs = new Date(ticket.SLA_ResolutionDeadline) - currentTime;
                          if (diffMs <= 0) return <span style={{ color: '#ef4444', fontWeight: 'bold' }}>BREACHED</span>;
                          const hrs = Math.floor(diffMs / 3600000);
                          const mins = Math.floor((diffMs % 3600000) / 60000);
                          return <span style={{ fontFamily: 'monospace' }}>{hrs}h {mins}m</span>;
                        })()}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {curRoleLower === 'user' ? (
                          <span className={`badge badge-${statusMeta.cssClass}`} style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}>{statusMeta.text}</span>
                        ) : (
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                            {isAdmin && <button onClick={() => setSelectedAuditTicket(ticket)} className="btn btn-secondary" style={{ padding: '0.2rem' }}><Info size={12}/></button>}
                            {(curRoleLower === 'team member' || curRoleLower === 'support engineer' || curRoleLower === 'engineer') && !ticket.AssignedToID && <button onClick={() => handleTicketTransition(ticket.TicketID, 'claim')} className="btn-primary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}>Accept</button>}
                            {(isAdmin || curRoleLower === 'application support manager' || curRoleLower === 'team leader' || curRoleLower === 'manager') && ticket.Status !== 'Closed' && (
                              <select 
                                value={ticket.AssignedToID || ''} 
                                onFocus={() => fetchEligibleAssignees(ticket.TicketID)}
                                onChange={(e) => handleAssignTicket(ticket.TicketID, e.target.value)} 
                                style={{ padding: '0.15rem', fontSize: '0.7rem', width: '100px' }}
                              >
                                <option value="">Assign...</option>
                                {dynamicAssigneeOptions.map(eng => (
                                  <option key={eng.EmpID} value={eng.EmpID}>{eng.Name}</option>
                                ))}
                              </select>
                            )}
                            {ticket.Status !== 'Closed' && (isAdmin || ticket.AssignedToID?.trim() === currentUser.EmpID?.trim()) && (
                              <button onClick={() => handleTicketTransition(ticket.TicketID, 'close')} className="btn-secondary" style={{ padding: '0.2rem 0.4rem', fontSize: '0.7rem', borderColor: '#ef4444', color: '#ef4444' }}>Close</button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {adminTab === 'Users' && isAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
          <div style={{ padding: '1.25rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--zebra-bg)' }}>
            <h3>Register New Employee Profile</h3>
            <form onSubmit={localHandleCreateUser} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', alignItems: 'end' }}>
              <input type="text" name="empId" placeholder="EmpID" required />
              <input type="text" name="name" placeholder="Full Name" required />
              <input type="email" name="email" placeholder="Email Address" required />
              
              {/* Dynamic Departments Selection */}
              <select name="dept" required>
                <option value="">-- Choose Department --</option>
                {departments.map(d => (
                  <option key={d.DepartmentID} value={d.DepartmentName}>{d.DepartmentName}</option>
                ))}
              </select>

              <select name="role"><option value="User">User</option><option value="Team Member">Team Member</option><option value="Application Support Manager">Application Support Manager</option></select>
              <input type="password" name="password" placeholder="Password" required />
              
              <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '0.5rem', background: 'var(--bg-app)', padding: '0.5rem', borderRadius: '4px' }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Assign Unit Locations</label>
                  <select multiple value={creationSelectedUnits} onChange={(e) => setCreationSelectedUnits(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px' }}>
                    {units.map(u => <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Assign Departments</label>
                  <select multiple value={creationSelectedDepts} onChange={(e) => setCreationSelectedDepts(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px' }}>
                    {departments.map(d => <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Assign Application Clearance</label>
                  <select multiple value={creationSelectedPIDs} onChange={(e) => setCreationSelectedPIDs(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px' }}>
                    {applicationsList.map(app => <option key={app.ProjectID} value={app.ProjectID}>{app.ProjectName}</option>)}
                  </select>
                </div>
              </div>
              
              <button type="submit" className="btn btn-primary" style={{ padding: '0.45rem 1rem', gridColumn: '1 / -1', justifySelf: 'start', marginTop: '0.5rem' }}>Register Operator Profile</button>
            </form>
          </div>

          <div style={{ width: '100%', overflowX: 'auto', display: 'block', whiteSpace: 'nowrap', WebkitOverflowScrolling: 'touch', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '1rem' }}>
            <table className="managed-grid-table" style={{ minWidth: '950px', tableLayout: 'fixed', width: '100%' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                  <th style={{ width: '100px' }}>EmpID</th>
                  <th style={{ width: '160px' }}>Full Name</th>
                  <th style={{ width: '200px' }}>Email Address</th>
                  <th style={{ width: '150px' }}>System Role</th>
                  <th style={{ width: '260px' }}>Active Application Mappings</th>
                  <th style={{ width: '150px' }}>Units</th>
                  <th style={{ width: '150px' }}>Departments</th>
                  <th style={{ width: '180px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(allUsers || []).map((user) => {
                  const edited = (editingUsers || {})[user.EmpID] || user;
                  const isRowUnlocked = activeEditRow === user.EmpID;
                  return (
                    <tr key={user.EmpID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                      <td style={{ fontWeight: 700 }}>{user.EmpID}</td>
                      <td><input type="text" value={edited.Name || ''} onChange={(e) => handleEditRowChange(user.EmpID, 'Name', e.target.value)} disabled={!isRowUnlocked} style={{ padding: '0.25rem', width: '100%' }} /></td>
                      <td><input type="email" value={edited.Email || ''} onChange={(e) => handleEditRowChange(user.EmpID, 'Email', e.target.value)} disabled={!isRowUnlocked} style={{ padding: '0.25rem', width: '100%' }} /></td>
                      <td>
                        <select value={edited.Role || 'User'} onChange={(e) => handleEditRowChange(user.EmpID, 'Role', e.target.value)} disabled={!isRowUnlocked} style={{ padding: '0.25rem', width: '100%' }}>
                          <option value="User">User</option>
                          <option value="Team Member">Team Member</option>
                          <option value="Application Support Manager">Application Support Manager</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        {isRowUnlocked ? (
                          <select multiple value={editSelectedPIDs} onChange={(e) => setEditSelectedPIDs(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px', border: '2px dashed var(--primary)' }}>
                            {(applicationsList || []).map(app => <option key={app.ProjectID} value={app.ProjectID}>{app.ProjectName}</option>)}
                          </select>
                        ) : (
                          <div className="app-pill-container">
                            {(user.ProjectIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>Standby Pool</span> : (user.ProjectIDs || []).map(pid => {
                              const matchedApp = (applicationsList || []).find(a => a.ProjectID === pid);
                              return matchedApp ? <span key={pid} className="app-pill">{matchedApp.ProjectName}</span> : null;
                            })}
                          </div>
                        )}
                      </td>
                      <td>
                        {isRowUnlocked ? (
                          <select multiple value={editSelectedUnits} onChange={(e) => setEditSelectedUnits(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px', border: '2px dashed var(--primary)' }}>
                            {(units || []).map(u => <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>)}
                          </select>
                        ) : (
                          <div className="app-pill-container">
                            {(user.UnitIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>Universal</span> : (user.UnitIDs || []).map(uid => {
                              const matchedUnit = (units || []).find(u => u.UnitID === uid);
                              return matchedUnit ? <span key={uid} className="app-pill">{matchedUnit.UnitName}</span> : null;
                            })}
                          </div>
                        )}
                      </td>
                      <td>
                        {isRowUnlocked ? (
                          <select multiple value={editSelectedDepts} onChange={(e) => setEditSelectedDepts(Array.from(e.target.selectedOptions, option => parseInt(option.value)))} style={{ width: '100%', minHeight: '60px', border: '2px dashed var(--primary)' }}>
                            {(departments || []).map(d => <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>)}
                          </select>
                        ) : (
                          <div className="app-pill-container">
                            {(user.DepartmentIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>Universal</span> : (user.DepartmentIDs || []).map(did => {
                              const matchedDept = (departments || []).find(d => d.DepartmentID === did);
                              return matchedDept ? <span key={did} className="app-pill">{matchedDept.DepartmentName}</span> : null;
                            })}
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', paddingRight: '1rem' }}>
                        <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                          {isRowUnlocked ? (
                            <button onClick={() => triggerMatrixSaveUser(user.EmpID)} className="btn-claim"><Save size={12} /> Save</button>
                          ) : (
                            <button onClick={() => startEditUser(user)} className="btn-claim" style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }}><Edit size={12} /> Edit</button>
                          )}
                          <button onClick={() => handleDeactivateUser(user.EmpID)} className="btn-close-ticket" style={{ color: '#ef4444' }}>Deactivate</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adminTab === 'Applications' && isAdmin && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
          <div style={{ padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '12px', backgroundColor: 'var(--zebra-bg)' }}>
            <h3><Settings size={16} /> Deploy New Master Application Partition</h3>
            <form onSubmit={handleCreateApplication} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', marginTop: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <input type="text" placeholder="Application Title" value={appFormName} onChange={(e) => setAppFormName(e.target.value)} required />
                <select value={appFormUnitID} onChange={(e) => setAppFormUnitID(e.target.value)} required>
                  <option value="">-- Choose Unit/Location --</option>
                  {units.map(u => <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>)}
                </select>
                <select value={appFormDeptID} onChange={(e) => setAppFormDeptID(e.target.value)} required>
                  <option value="">-- Choose Department --</option>
                  {departments.map(d => <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>)}
                </select>
              </div>
              <textarea placeholder="Describe parameters constraints details..." value={appFormDesc} onChange={(e) => setAppFormDesc(e.target.value)} style={{ width: '100%', padding: '0.5rem', height: '55px' }}></textarea>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>🚀 Deploy Application Channel Spec</button>
            </form>
          </div>

          <div style={{ padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', backgroundColor: 'var(--zebra-bg)' }}>
            <h3><Plus size={16} /> Map Classification Matrix to Application Profile</h3>
            <form onSubmit={handleAppendClassifications} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', marginTop: '1rem' }}>
              <select value={appendFormProjectID} onChange={(e) => setAppendFormProjectID(e.target.value)} required>
                <option value="">-- Choose Target Profile --</option>
                {(applicationsList || []).map(app => <option key={app.ProjectID} value={app.ProjectID}>{app.ProjectName}</option>)}
              </select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <input type="text" placeholder="Category" value={appFormCat} onChange={(e) => setAppFormCat(e.target.value)} required />
                <input type="text" placeholder="Subcategory Path..." value={appFormSub} onChange={(e) => setAppFormSub(e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ color: '#10b981', fontWeight: 600, fontSize: '0.75rem' }}>🟢 Basic SLA (Minutes)</label>
                  <input type="number" min="1" value={subSlaBasic} onChange={(e) => setSubSlaBasic(e.target.value)} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ color: '#f59e0b', fontWeight: 600, fontSize: '0.75rem' }}>🟡 Moderate SLA (Minutes)</label>
                  <input type="number" min="1" value={subSlaModerate} onChange={(e) => setSubSlaModerate(e.target.value)} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ color: '#ef4444', fontWeight: 600, fontSize: '0.75rem' }}>🔴 Severe SLA (Minutes)</label>
                  <input type="number" min="1" value={subSlaSevere} onChange={(e) => setSubSlaSevere(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>🚀 Inject Custom Issue Mapping Matrix</button>
            </form>
          </div>
        </div>
      )}

      {selectedAuditTicket && (
        <div className="audit-modal-backdrop" onClick={() => setSelectedAuditTicket(null)}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: 700 }}><Ticket size={16} /> Ticket #{selectedAuditTicket.TicketID} Workflow Tracking</span>
              <button onClick={() => setSelectedAuditTicket(null)} style={{ background: 'transparent', border: 'none' }}><X size={16} /></button>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Raiser Profile:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.RaisedByName} ({selectedAuditTicket.RaisedByID})</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Unit / Location:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.Unit || 'Headquarters'}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Department:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.Department || 'IT Support'}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Application Tool:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.ApplicationTool}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Classification Category:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.IssueCategory} / {selectedAuditTicket.IssueSubCategory}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Dispatched By Operator:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.AssignedByName || 'Self-Claimed / Auto'}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Allocation Timestamp:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{formatTimestamp(selectedAuditTicket.AssignedAt)}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Resolution Close Operator:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket.ClosedByName || 'Still Open'}</span>
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Resolution Close Timestamp:</span>
              <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{formatTimestamp(selectedAuditTicket.ClosedAt)}</span>
            </div>
          </div>
        </div>
      )}

      <div className={`drawer-overlay ${selectedTicket ? 'active' : ''}`} onClick={() => setSelectedTicket(null)}></div>
      <div className={`drawer-panel ${selectedTicket ? 'active' : ''}`}>
        {selectedTicket && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #cbd5e1', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                <h3>Ticket Details — #{selectedTicket.TicketID}</h3><X size={16} style={{ cursor: 'pointer' }} onClick={() => setSelectedTicket(null)}/>
              </div>
              <p><strong>App Profile Node:</strong> {selectedTicket.ApplicationTool}</p>
              <p><strong>Classification Matrix:</strong> {selectedTicket.IssueCategory} / {selectedTicket.IssueSubCategory}</p>
              <p><strong>Current Active Phase:</strong> {selectedTicket.Status}</p>
              <div style={{ marginTop: '1rem' }}>
                <strong>Complete Issue Description:</strong>
                <div style={{ background: '#f8fafc', padding: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', marginTop: '0.25rem', fontStyle: 'italic', fontSize: '0.82rem', whiteSpace: 'normal', wordBreak: 'break-word' }}>{selectedTicket.Description}</div>
              </div>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#475569', borderTop: '1px solid #cbd5e1', paddingTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <div><strong>Assigned By:</strong> {selectedTicket.AssignedByName || 'Self-Claimed / Unassigned'}</div>
              <div><strong>Resolved By:</strong> {selectedTicket.ClosedByName || 'Still Pending Phase'}</div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}