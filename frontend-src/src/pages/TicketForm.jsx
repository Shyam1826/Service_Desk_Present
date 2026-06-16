import React from 'react';
import { PlusCircle, CheckCircle, AlertTriangle } from 'lucide-react';

export default function TicketForm({
  currentUser,
  projects = [],
  units = [],
  departments = [],
  formUnit,
  setFormUnit,
  formDepartment,
  setFormDepartment,
  formTool,
  setFormTool,
  formCategory,
  setFormCategory,
  formSubCategory,
  setFormSubCategory,
  formSeverity,
  setFormSeverity,
  formDescription,
  setFormDescription,
  formAttachmentName,
  handleFileChange,
  formMessage,
  formSubmitting,
  handleSubmitTicket,
  availableCategories = [],
  availableSubCategories = [],
  customCategory,
  setCustomCategory,
  customSubCategory,
  setCustomSubCategory
}) {
  // Filter projects based on chosen Unit and Department
  const filteredProjects = (projects || []).filter(
    p => p.UnitID === parseInt(formUnit) && p.DepartmentID === parseInt(formDepartment)
  );

  return (
    <div className="enterprise-card" style={{ background: 'var(--bg-surface)', padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', boxSizing: 'border-box', width: '100%' }}>
      <h2 style={{ margin: '0 0 1.25rem', fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: 'none', paddingBottom: 0 }}>
        <PlusCircle size={16} style={{ color: 'var(--primary)' }} /> Raise Service Request Ticket
      </h2>

      <form onSubmit={handleSubmitTicket} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {/* Locked Operator Identity Data Containers */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Employee Identifier Code</label>
            <input type="text" value={currentUser.EmpID || ''} className="autofill-success" style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Operator Name Reference</label>
            <input type="text" value={currentUser.Name || ''} className="autofill-success" style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
          </div>
        </div>

        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Corporate Mail Routing Endpoint</label>
          <input type="email" value={currentUser.Email || ''} className="autofill-success" style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
        </div>

        {/* 5-Tier Cascading Selector Group (Dynamic) */}
        
        {/* Tier 1: Unit / Location */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Unit / Location</label>
          <select value={formUnit} onChange={(e) => { setFormUnit(e.target.value); setFormDepartment(''); setFormTool(''); }} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Unit / Location --</option>
            {(units || []).map(u => (
              <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>
            ))}
          </select>
        </div>

        {/* Tier 2: Department */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Department</label>
          <select value={formDepartment} onChange={(e) => { setFormDepartment(e.target.value); setFormTool(''); }} disabled={!formUnit} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Department --</option>
            {(departments || []).map(d => (
              <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>
            ))}
          </select>
        </div>

        {/* Tier 3: Target Application / Tool Partition */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Target Application / Tool Partition</label>
          <select value={formTool} onChange={(e) => setFormTool(e.target.value)} disabled={!formDepartment} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Deployed System Profile --</option>
            {(filteredProjects || []).map(p => (
              <option key={p.ProjectID} value={p.ProjectID}>
                {p.ProjectName}
              </option>
            ))}
          </select>
        </div>

        {/* Tier 4: Dynamic Category Selection Gate Container Block */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Classification Primary Category</label>
          <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} disabled={!formTool} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Category --</option>
            {(availableCategories || []).map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {formCategory === 'Not Mentioned' && (
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>Specify Custom Category Name</label>
            <input type="text" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="Type custom asset error title tracking notes..." required style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box' }} />
          </div>
        )}

        {/* Tier 5: Cascading SubCategory Chip Routing Selection Box */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Sub-Classification Diagnosis Route</label>
          <select value={formSubCategory} onChange={(e) => setFormSubCategory(e.target.value)} disabled={!formCategory} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Subcategory Diagnostic --</option>
            {(availableSubCategories || []).map(sub => (
              <option key={sub} value={sub}>{sub}</option>
            ))}
          </select>
        </div>

        {formCategory !== 'Not Mentioned' && formSubCategory === 'Not Mentioned' && (
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>Specify Custom Sub-classification Context</label>
            <input type="text" value={customSubCategory} onChange={(e) => setCustomSubCategory(e.target.value)} placeholder="Provide unique runtime tracking symptom labels..." required style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box' }} />
          </div>
        )}

        {/* Dynamic Priority Severity Settings Selection Dropdown Box Row Container */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Impact Severity Tier (SLA Bound)</label>
          <select value={formSeverity} onChange={(e) => setFormSeverity(e.target.value)} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="Basic">Basic Resolution Queue</option>
            <option value="Moderate">Moderate Resolution Queue</option>
            <option value="Severe">Severe Priority Escalation</option>
          </select>
        </div>

        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Problem Context Statement / Scope Notes</label>
          <textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Provide descriptive trace summaries or application breakdown scenarios details..." rows={3} required style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', resize: 'vertical', boxSizing: 'border-box' }} />
        </div>

        <div className="form-group" style={{ marginBottom: '0.5rem' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Attach Logs Audit Reference Payload File</label>
          <input id="ticket-file-input" type="file" onChange={handleFileChange} style={{ fontSize: '0.8125rem' }} />
          {formAttachmentName && (
            <div style={{ color: '#10b981', fontSize: '0.75rem', fontWeight: 600, marginTop: '0.25rem' }}>Selected asset tracker track: {formAttachmentName}</div>
          )}
        </div>

        {formMessage && (
          <div className={`alert-banner ${formMessage.type}`} style={{ padding: '0.65rem', borderRadius: '4px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: formMessage.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: formMessage.type === 'success' ? '#10b981' : '#ef4444', border: '1px solid ' + (formMessage.type === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)') }}>
            <span>{formMessage.text}</span>
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.7rem', fontWeight: 'bold', fontSize: '0.85rem' }} disabled={formSubmitting}>
          {formSubmitting ? 'Registering Partition Track...' : '🚀 Dispatch Ticket to Operational Queue'}
        </button>

      </form>
    </div>
  );
}