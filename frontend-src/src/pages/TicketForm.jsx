import React, { useState, useEffect, useRef } from 'react';
import { PlusCircle, CheckCircle, AlertTriangle, ChevronDown } from 'lucide-react';

// Searchable Dropdown Helper Component (Declared outside parent to ensure DOM and focus stability)
function SearchableDropdown({ options, value, onChange, placeholder, disabled }) {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const prevValueRef = useRef(value);

  const safeOptions = options || [];

  useEffect(() => {
    if (!isOpen || prevValueRef.current !== value) {
      const matched = safeOptions.find(opt => String(opt.id) === String(value));
      setSearch(matched ? matched.name : '');
    }
    prevValueRef.current = value;
  }, [value, safeOptions, isOpen]);

  const matchedOption = safeOptions.find(opt => String(opt.id) === String(value));
  const isPreFilled = matchedOption && search === matchedOption.name;

  const filtered = isPreFilled
    ? safeOptions
    : safeOptions.filter(opt =>
      (opt.name || '').toLowerCase().includes((search || '').toLowerCase())
    );

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        const matched = safeOptions.find(opt => String(opt.id) === String(value));
        setSearch(matched ? matched.name : '');
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [value, safeOptions]);

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%', boxSizing: 'border-box' }}>
      <div 
        style={{ position: 'relative', display: 'flex', alignItems: 'center', boxSizing: 'border-box' }}
        onFocus={() => {
          if (!disabled) {
            if (!isOpen) {
              setSearch('');
            }
            setIsOpen(true);
          }
        }}
        onClick={() => {
          if (!disabled) {
            if (!isOpen) {
              setSearch('');
            }
            setIsOpen(true);
          }
        }}
      >
        <input
          type="text"
          placeholder={placeholder}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
          }}
          disabled={disabled}
          style={{
            width: '100%',
            padding: '0.55rem 2rem 0.55rem 0.55rem',
            borderRadius: '4px',
            background: disabled ? 'var(--bg-app)' : 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
            cursor: disabled ? 'not-allowed' : 'default',
            boxSizing: 'border-box',
            fontSize: '0.85rem'
          }}
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) {
              if (!isOpen) {
                setSearch('');
              }
              setIsOpen(!isOpen);
            }
          }}
          disabled={disabled}
          style={{
            position: 'absolute',
            right: '0.5rem',
            background: 'transparent',
            border: 'none',
            cursor: disabled ? 'not-allowed' : 'pointer',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0
          }}
        >
          <ChevronDown size={16} />
        </button>
      </div>
      {isOpen && !disabled && (
        <div style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          background: 'var(--bg-surface, #ffffff)',
          border: '1px solid var(--border-color, #cbd5e1)',
          borderRadius: '4px',
          maxHeight: '200px',
          overflowY: 'auto',
          zIndex: 9999,
          boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
          width: '100%',
          boxSizing: 'border-box'
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>No results found</div>
          ) : (
            filtered.map(opt => (
              <div
                key={opt.id}
                onClick={() => {
                  onChange(opt.id);
                  setSearch(opt.name);
                  setIsOpen(false);
                }}
                style={{
                  padding: '0.5rem 0.75rem',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  background: String(opt.id) === String(value) ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                  color: 'var(--text-primary)'
                }}
                onMouseEnter={(e) => e.target.style.background = 'var(--zebra-bg, #f1f5f9)'}
                onMouseLeave={(e) => e.target.style.background = String(opt.id) === String(value) ? 'rgba(99, 102, 241, 0.15)' : 'transparent'}
              >
                {opt.name}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function TicketForm({
  currentUser,
  projects = [],
  units = [],
  departments = [],
  formType,
  setFormType,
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
  const handleLocalFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedExtensions = ['.png', '.jpg', '.jpeg', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
      const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (!allowedExtensions.includes(extension)) {
        alert("Invalid file format! Allowed types: .png, .jpg, .jpeg, .doc, .docx, .xls, .xlsx, .ppt, .pptx");
        e.target.value = '';
        if (typeof handleFileChange === 'function') {
          handleFileChange({ target: { files: [] } });
        }
        return;
      }
    }
    if (typeof handleFileChange === 'function') {
      handleFileChange(e);
    }
  };

  // Filter departments based on chosen Unit (must match where an active app exists for that Unit-Dept intersection)
  const filteredDepartments = (departments || []).filter(d => {
    if (!formUnit) return true;
    return (projects || []).some(p => p.UnitID === parseInt(formUnit) && p.DepartmentID === d.DepartmentID && p.IsActive === 1);
  });

  // Filter projects based on chosen Unit and Department, ensuring only active applications are shown
  const filteredProjects = (projects || []).filter(
    p => p.UnitID === parseInt(formUnit) && p.DepartmentID === parseInt(formDepartment) && p.IsActive === 1
  );

  const normRole = currentUser?.Role?.trim().toLowerCase();
  const isAdmin = normRole === 'admin' || normRole === 'administrator';

  return (
    <div className="enterprise-card" style={{ background: 'var(--bg-surface)', padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', boxSizing: 'border-box', width: '100%' }}>
      <h2 style={{ margin: '0 0 1.25rem', fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: 'none', paddingBottom: 0 }}>
        <PlusCircle size={16} style={{ color: 'var(--primary)' }} /> Raise Ticket Spec
      </h2>

      <form onSubmit={handleSubmitTicket} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {/* Locked Operator Identity Data Containers */}
        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '1rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Employee Id</label>
            <input type="text" value={currentUser.EmpID || ''} className="autofill-success" style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Employee Name</label>
            <input type="text" value={currentUser.Name || ''} className="autofill-success" style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
          </div>
        </div>

        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Corporate Mail Routing Endpoint</label>
          <input type="email" value={currentUser.Email || ''} className="autofill-success" style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed' }} disabled />
        </div>

        {/* 5-Tier Cascading Selector Group (Dynamic & Scoped) */}

        {/* Tier 0: Ticket Type */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Ticket Type *</label>
          <select value={formType} onChange={(e) => setFormType(e.target.value)} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="Service Request">Service Request</option>
            <option value="Incident Request">Incident Request</option>
          </select>
        </div>

        {/* Tier 1: Unit / Location */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Unit / Location *</label>
          <SearchableDropdown
            options={(units || []).map(u => ({ id: u.UnitID, name: u.UnitName }))}
            value={formUnit}
            onChange={(val) => {
              setFormUnit(val);
              setFormDepartment('');
              setFormTool('');
            }}
            placeholder="Search unit/location..."
          />
        </div>

        {/* Tier 2: Department */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Department *</label>
          <SearchableDropdown
            options={(filteredDepartments || []).map(d => ({ id: d.DepartmentID, name: d.DepartmentName }))}
            value={formDepartment}
            onChange={(val) => {
              setFormDepartment(val);
              setFormTool('');
            }}
            placeholder="Search department..."
          />
        </div>

        {/* Tier 3: Target Application / Tool Partition */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Target Application / Tool Partition *</label>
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
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Classification Primary Category *</label>
          <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)} disabled={!formTool} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Category --</option>
            {(availableCategories || []).map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {formCategory === 'Not Mentioned' && (
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>Specify Custom Category Name *</label>
            <input type="text" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="Type custom asset error title tracking notes..." required style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box' }} />
          </div>
        )}

        {/* Tier 5: Cascading SubCategory Chip Routing Selection Box */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Sub-Classification Diagnosis Route *</label>
          <select value={formSubCategory} onChange={(e) => setFormSubCategory(e.target.value)} disabled={!formCategory} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="">-- Choose Subcategory Diagnostic --</option>
            {(availableSubCategories || []).map(sub => (
              <option key={sub} value={sub}>{sub}</option>
            ))}
          </select>
        </div>

        {formSubCategory === 'Not Mentioned' && (
          <div className="form-group">
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>Specify Custom Sub-classification Context *</label>
            <input type="text" value={customSubCategory} onChange={(e) => setCustomSubCategory(e.target.value)} placeholder="Provide unique runtime tracking symptom labels..." required style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', fontSize: '0.85rem' }} />
          </div>
        )}

        {/* Dynamic Priority Severity Settings Selection Dropdown Box Row Container */}
        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Impact Severity Tier (SLA Bound) *</label>
          <select value={formSeverity} onChange={(e) => setFormSeverity(e.target.value)} required style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
            <option value="Basic">Basic Resolution Queue</option>
            <option value="Moderate">Moderate Resolution Queue</option>
            <option value="Severe">Severe Priority Escalation</option>
          </select>
        </div>

        <div className="form-group">
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-primary)' }}>Problem Context Statement / Scope Notes *</label>
          <textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Provide descriptive trace summaries or application breakdown scenarios details..." rows={3} required style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', resize: 'vertical', boxSizing: 'border-box' }} />
        </div>

        <div className="form-group" style={{ marginBottom: '0.5rem' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '0.25rem', color: 'var(--text-secondary)' }}>Attach Logs Audit Reference Payload File</label>
          <input id="ticket-file-input" type="file" accept=".png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={handleLocalFileChange} style={{ fontSize: '0.8125rem' }} />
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