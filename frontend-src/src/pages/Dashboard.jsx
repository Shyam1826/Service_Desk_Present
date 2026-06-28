import React, { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Ticket, User, Plus, Save, Edit, FileText, Clock, Info, X, Settings, Search, AlertTriangle, Shield, CheckCircle, Database, Trash2, Download, Upload, ChevronDown } from 'lucide-react';

const fontWeight700 = '700';

const getNormalizedTicketType = (type) => {
  if (!type) return 'Service Request';
  const trimmed = type.trim();
  if (trimmed === 'Incident' || trimmed === 'Incident Request') {
    return 'Incident Request';
  }
  return 'Service Request';
};

// Autocomplete Searchable Ingestion Helper Component (Keyboard navigable & blur-revert safe)
function SearchableAutocomplete({ options = [], value, onChange, placeholder, disabled }) {
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);

  // Synchronize the search input with the current value and options lists
  useEffect(() => {
    if (!isOpen) {
      const matched = options.find(opt => String(opt.id) === String(value));
      setSearch(matched ? matched.name : '');
    }
  }, [value, options, isOpen]);

  const filtered = options.filter(opt =>
    (opt.name || '').toLowerCase().includes((search || '').toLowerCase())
  );

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        handleCloseOrRevert();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [value, options, search]);

  const handleCloseOrRevert = () => {
    setIsOpen(false);
    setHighlightedIndex(-1);
    const matched = options.find(opt => String(opt.id) === String(value));
    if (matched) {
      setSearch(matched.name);
    } else {
      setSearch('');
      if (value !== '') {
        onChange('');
      }
    }
  };

  const handleSelectOption = (option) => {
    onChange(option.id);
    setSearch(option.name);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex(prev => {
        const next = prev + 1;
        return next >= filtered.length ? 0 : next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      setHighlightedIndex(prev => {
        const next = prev - 1;
        return next < 0 ? filtered.length - 1 : next;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < filtered.length) {
        handleSelectOption(filtered[highlightedIndex]);
      } else if (isOpen && filtered.length > 0) {
        handleSelectOption(filtered[0]);
      } else {
        setIsOpen(true);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCloseOrRevert();
    }
  };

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
            setHighlightedIndex(0);
          }}
          onKeyDown={handleKeyDown}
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
              setSearch('');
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
            filtered.map((opt, index) => (
              <div
                key={opt.id}
                onClick={() => handleSelectOption(opt)}
                style={{
                  padding: '0.5rem 0.75rem',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  background: index === highlightedIndex
                    ? 'var(--zebra-bg, #f1f5f9)'
                    : String(opt.id) === String(value)
                      ? 'rgba(99, 102, 241, 0.15)'
                      : 'transparent',
                  color: 'var(--text-primary)'
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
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

// Aliasing SearchableDropdown for compatibility in other tabs
const SearchableDropdown = SearchableAutocomplete;

const availableColumns = [
  { id: 'ticketId', label: 'Ticket ID' },
  { id: 'ticketType', label: 'Ticket Type' },
  { id: 'username', label: 'Emp Name' },
  { id: 'unit', label: 'Unit' },
  { id: 'department', label: 'Department' },
  { id: 'application', label: 'Application' },
  { id: 'category', label: 'Category' },
  { id: 'subcategory', label: 'SubCategory' },
  { id: 'description', label: 'Description' },
  { id: 'severity', label: 'Severity' },
  { id: 'status', label: 'Status' },
  { id: 'slaCountdown', label: 'SLA Countdown' },
  { id: 'tat', label: 'Turnaround Time (TAT)' },
  { id: 'controls', label: 'Operator Control' }
];

function ColumnsCustomizerWidget({ visibleColumns = [], setVisibleColumns, isOperatorView }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const columnsToShow = isOperatorView
    ? availableColumns
    : availableColumns.filter(col => col.id !== 'status');

  const handleToggle = (id) => {
    const updated = visibleColumns.includes(id)
      ? visibleColumns.filter(item => item !== id)
      : [...visibleColumns, id];
    setVisibleColumns(updated);
    localStorage.setItem('helpdesk_visible_columns', JSON.stringify(updated));
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block', zIndex: 10 }}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.35rem',
          padding: '0.4rem 0.8rem',
          fontSize: '0.8125rem',
          fontWeight: 'bold',
          border: '1px solid var(--border-color, #cbd5e1)',
          borderRadius: '6px',
          background: 'var(--bg-surface, #ffffff)',
          color: 'var(--text-primary, #0f172a)',
          cursor: 'pointer',
          boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
        }}
      >
        <span>⚙️ Customize Columns</span>
        <ChevronDown size={14} />
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute',
          right: 0,
          top: '100%',
          marginTop: '0.25rem',
          background: 'var(--bg-surface, #ffffff)',
          border: '1px solid var(--border-color, #cbd5e1)',
          borderRadius: '8px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          padding: '0.75rem',
          width: '220px',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          zIndex: 999
        }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 'bold', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.3rem', marginBottom: '0.2rem' }}>
            Toggle Columns
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '200px', overflowY: 'auto' }}>
            {columnsToShow.map(col => (
              <label
                key={col.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.8125rem',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  padding: '0.2rem'
                }}
              >
                <input
                  type="checkbox"
                  checked={visibleColumns.includes(col.id)}
                  onChange={() => handleToggle(col.id)}
                  style={{ cursor: 'pointer', width: '14px', height: '14px' }}
                />
                <span>{col.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Checkbox Dropdown Panel wrapper (Registration & User edits) - Declared outside parent to ensure DOM and focus stability
function CheckboxMultiSelector({ label, options, selectedValues, onChange, placeholder }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const containerRef = useRef(null);

  const safeOptions = options || [];
  const safeSelectedValues = selectedValues || [];

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleOption = (id) => {
    const numericId = Number(id);
    if (safeSelectedValues.includes(numericId)) {
      onChange(safeSelectedValues.filter(val => val !== numericId));
    } else {
      onChange([...safeSelectedValues, numericId]);
    }
  };

  const displayLabel = safeSelectedValues.length === 0
    ? placeholder
    : `${safeSelectedValues.length} Selected (${safeSelectedValues.map(v => {
      const opt = safeOptions.find(o => Number(o.id) === v);
      return opt ? (opt.name || opt.label || opt.UnitName || opt.DepartmentName || opt.ProjectName || '') : '';
    }).filter(Boolean).slice(0, 2).join(', ')}${safeSelectedValues.length > 2 ? '...' : ''})`;

  const filteredOptions = safeOptions.filter(opt =>
    (opt.name || opt.label || opt.UnitName || opt.DepartmentName || opt.ProjectName || '').toLowerCase().includes(searchVal.toLowerCase())
  );

  return (
    <div ref={containerRef} style={{ position: 'relative', zIndex: isOpen ? 50 : 'auto', width: '100%', minWidth: '130px', boxSizing: 'border-box' }}>
      {label && <label style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>{label}</label>}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          padding: '0.55rem',
          borderRadius: '4px',
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-color)',
          fontSize: '0.8125rem',
          cursor: 'pointer',
          boxSizing: 'border-box',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: '0.5rem', textAlign: 'left' }}>{displayLabel}</span>
        <ChevronDown size={14} className="text-muted" style={{ flexShrink: 0 }} />
      </button>
      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            width: '100%',
            boxSizing: 'border-box',
            background: 'var(--bg-surface, #ffffff)',
            border: '1px solid var(--border-color, #cbd5e1)',
            borderRadius: '6px',
            maxHeight: '220px',
            overflowY: 'auto',
            zIndex: 9999,
            boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
            padding: '0.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem'
          }}
        >
          <div style={{ position: 'sticky', top: 0, background: 'var(--bg-surface)', paddingBottom: '0.25rem', borderBottom: '1px solid var(--border-color)', marginBottom: '0.25rem', zIndex: 100 }}>
            <input
              type="text"
              placeholder="Search..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              style={{
                width: '100%',
                padding: '0.25rem 0.5rem',
                fontSize: '0.75rem',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box'
              }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '140px', overflowY: 'auto' }}>
            {filteredOptions.length === 0 ? (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '0.25rem' }}>No items found</span>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = safeSelectedValues.includes(Number(opt.id));
                const labelText = opt.UnitName || opt.name || opt.label || opt.DepartmentName || opt.ProjectName || '';
                return (
                  <div
                    key={opt.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      width: '100%',
                      padding: '0.4rem 0.6rem',
                      background: 'transparent',
                      boxSizing: 'border-box'
                    }}
                  >
                    <input
                      type="checkbox"
                      id={`chk-${opt.id}`}
                      checked={isChecked}
                      onChange={() => toggleOption(opt.id)}
                      style={{ cursor: 'pointer', flexShrink: 0, width: '14px', height: '14px' }}
                    />
                    <label
                      htmlFor={`chk-${opt.id}`}
                      style={{
                        textAlign: 'left',
                        fontSize: '0.8125rem',
                        color: 'var(--text-primary, #0f172a)',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: 'block',
                        flex: 1,
                        margin: 0,
                        padding: 0
                      }}
                    >
                      {labelText}
                    </label>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const formatTimestamp = (ts) => {
  if (!ts) return 'N/A';
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return ts;
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const parts = formatter.formatToParts(d);
    const getVal = (type) => parts.find(p => p.type === type).value;
    return `${getVal('year')}-${getVal('month')}-${getVal('day')} ${getVal('hour')}:${getVal('minute')}:${getVal('second')}`;
  } catch (e) {
    return String(ts);
  }
};

export default function Dashboard({
  currentUser = {}, adminTab = 'Queue', setAdminTab, filterSeverity = 'All', setFilterSeverity, filterStatus = 'All', setFilterStatus, filterBreach = 'All', setFilterBreach,
  filteredTickets: rawTicketsProp = [], setTickets, engineers = [], allUsers = [], units = [], departments = [], projects = [], classifications = [],
  handleDeactivateUser = () => { }, handleTicketTransition = () => { }, handleAddUnit = () => { }, handleAddDepartment = () => { },
  editingUsers = {}, handleEditRowChange = () => { }, handleSaveUserEdit = () => { }, handleAssignTicket = () => { },
  isOperatorView = false, setIsOperatorView = () => { }, socket
}) {
  // Column Visibility Config mapping with Persistent Cache LocalStorage
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const defaults = [
      'ticketId',
      'ticketType',
      'username',
      'unit',
      'department',
      'application',
      'category',
      'subcategory',
      'description',
      'severity',
      'status',
      'slaCountdown',
      'tat',
      'controls'
    ];
    try {
      const cached = localStorage.getItem('helpdesk_visible_columns');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          // Map legacy key names to new standardized key names
          const migrated = parsed.map(key => {
            if (key === 'raisedBy') return 'username';
            if (key === 'unitLocation') return 'unit';
            if (key === 'applicationName') return 'application';
            if (key === 'subCategory') return 'subcategory';
            if (key === 'slaDeadline') return 'slaCountdown';
            if (key === 'actions') return 'controls';
            return key;
          });
          if (!migrated.includes('tat')) {
            migrated.push('tat');
          }
          if (!migrated.includes('description')) {
            migrated.push('description');
          }
          return migrated.filter(k => defaults.includes(k));
        }
        const activeCols = Object.keys(parsed).filter(k => parsed[k]).map(key => {
          if (key === 'raisedBy') return 'username';
          if (key === 'unitLocation') return 'unit';
          if (key === 'applicationName') return 'application';
          if (key === 'subCategory') return 'subcategory';
          if (key === 'slaDeadline') return 'slaCountdown';
          if (key === 'actions') return 'controls';
          return key;
        });
        if (!activeCols.includes('tat')) {
          activeCols.push('tat');
        }
        if (!activeCols.includes('description')) {
          activeCols.push('description');
        }
        return activeCols.filter(k => defaults.includes(k));
      }
      return defaults;
    } catch {
      return defaults;
    }
  });

  // Search query states
  const [searchQuery, setSearchQuery] = useState('');

  // 🗓️ Twin date boundaries & enterprise filters states
  const [ticketFromDate, setTicketFromDate] = useState('');
  const [ticketToDate, setTicketToDate] = useState('');
  const [auditFromDate, setAuditFromDate] = useState('');
  const [auditToDate, setAuditToDate] = useState('');
  const [userVisibilityFilter, setUserVisibilityFilter] = useState('Active Only');
  const [appVisibilityFilter, setAppVisibilityFilter] = useState('Active Only');
  const [unitVisibilityFilter, setUnitVisibilityFilter] = useState('Active Only');
  const [unitSearchQuery, setUnitSearchQuery] = useState('');
  const [infraTab, setInfraTab] = useState('units');
  const [deptSearchQuery, setDeptSearchQuery] = useState('');
  const [deptVisibilityFilter, setDeptVisibilityFilter] = useState('Active Only');
  const [localUnits, setLocalUnits] = useState(units);
  const [localDepartments, setLocalDepartments] = useState(departments);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  // Custom ticket raising form local states
  const [ticketFormUnit, setTicketFormUnit] = useState('');
  const [ticketFormDept, setTicketFormDept] = useState('');
  const [ticketFormType, setTicketFormType] = useState('Service Request');
  const [ticketFormProject, setTicketFormProject] = useState('');
  const [ticketFormCategory, setTicketFormCategory] = useState('');
  const [ticketFormSubCategory, setTicketFormSubCategory] = useState('');
  const [ticketCustomCategory, setTicketCustomCategory] = useState('');
  const [ticketCustomSubCategory, setTicketCustomSubCategory] = useState('');
  const [ticketFormSeverity, setTicketFormSeverity] = useState('Basic');
  const [ticketFormDesc, setTicketFormDesc] = useState('');
  const [ticketFormAttachmentName, setTicketFormAttachmentName] = useState('');
  const [ticketFormMessage, setTicketFormMessage] = useState(null);
  const [ticketFormSubmitting, setTicketFormSubmitting] = useState(false);

  // General dashboard local states
  const [activeEditRow, setActiveEditRow] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedAuditTicket, setSelectedAuditTicket] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);

  const [applicationsList, setApplicationsList] = useState([]);
  const [staffAssignments, setStaffAssignments] = useState([]);
  const [dbAuditLogs, setDbAuditLogs] = useState([]);
  const [eligibleAssignees, setEligibleAssignees] = useState({});

  // Selected application for classifications sub-grid inside Manage Applications tab
  const [selectedAppForClassifications, setSelectedAppForClassifications] = useState(null);

  // Software assets search query
  const [appSearchQuery, setAppSearchQuery] = useState('');

  // Local timed alerts messaging block state
  const [timedFeedbackMessage, setTimedAlertMessage] = useState(null);

  // Registration Multi-selector states
  const [creationSelectedPIDs, setCreationSelectedPIDs] = useState([]);
  const [creationSelectedUnits, setCreationSelectedUnits] = useState([]);
  const [creationSelectedDepts, setCreationSelectedDepts] = useState([]);
  const [registrationRole, setRegistrationRole] = useState('user');

  // Row Edit state mapping selections
  const [editSelectedPIDs, setEditSelectedPIDs] = useState([]);
  const [editSelectedUnits, setEditSelectedUnits] = useState([]);
  const [editSelectedDepts, setEditSelectedDepts] = useState([]);

  // Local user edit row state
  const [localEditingUsers, setLocalEditingUsers] = useState({});

  const handleLocalEditRowChange = (empId, field, value) => {
    setLocalEditingUsers(prev => ({
      ...prev,
      [empId]: {
        ...prev[empId],
        [field]: value
      }
    }));
    if (typeof handleEditRowChange === 'function') {
      handleEditRowChange(empId, field, value);
    }
  };

  // Close remarks modal states
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [remarksTicketId, setRemarksTicketId] = useState(null);
  const [resolutionRemarks, setResolutionRemarks] = useState('');

  // 🚀 FIXED: Implemented submitCloseTicket callback handler to finish close processing sequence
  const submitCloseTicket = (e) => {
    e.preventDefault();
    if (typeof handleTicketTransition === 'function') {
      handleTicketTransition(remarksTicketId, 'close', resolutionRemarks);
    }
    setShowCloseModal(false);
    setResolutionRemarks('');
  };

  // Asset Workspace modal state
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [assetModalType, setAssetModalType] = useState('AppProfile'); // 'AppProfile' | 'Category'

  // Forms states for Asset Workspace Modal
  const [modalAppName, setModalAppName] = useState('');
  const [modalAppURL, setModalAppURL] = useState('');
  const [modalAppDesc, setModalAppDesc] = useState('');
  const [modalAppUnit, setModalAppUnit] = useState('');
  const [modalAppDept, setModalAppDept] = useState('');

  const [modalCatAppID, setModalCatAppID] = useState('');
  const [modalCatName, setModalCatName] = useState('');
  const [modalCatSubName, setModalCatSubName] = useState('');
  const [classificationTicketType, setClassificationTicketType] = useState('');
  const [modalSlaBasic, setModalSlaBasic] = useState(1440);
  const [modalSlaModerate, setModalSlaModerate] = useState(300);
  const [modalSlaSevere, setModalSlaSevere] = useState(120);

  // Dynamic filters
  const [localFilterSeverity, setLocalFilterSeverity] = useState('All');
  const [localFilterStatus, setLocalFilterStatus] = useState('All');
  const [localFilterUnit, setLocalFilterUnit] = useState('All');
  const [localFilterDept, setLocalFilterDept] = useState('All');
  const [localFilterApp, setLocalFilterApp] = useState('All');

  // Classifications grid search & filter states
  const [classSearch, setClassSearch] = useState('');
  const [classTicketTypeFilter, setClassTicketTypeFilter] = useState('All');

  // Excel Bulk Ingestion staged file state
  const [bulkImportFile, setBulkImportFile] = useState(null);

  // Edit App States
  const [showEditAppModal, setShowEditAppModal] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [editAppName, setEditAppName] = useState('');
  const [editAppURL, setEditAppURL] = useState('');
  const [editAppUnit, setEditAppUnit] = useState('');
  const [editAppDept, setEditAppDept] = useState('');
  const [editAppDesc, setEditAppDesc] = useState('');

  // Edit Classification States
  const [showEditClassModal, setShowEditClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [editClassTicketType, setEditClassTicketType] = useState('Service Request');
  const [editClassCatName, setEditClassCatName] = useState('');
  const [editClassSubCatName, setEditClassSubCatName] = useState('');
  const [editClassSlaBasic, setEditClassSlaBasic] = useState('1440');
  const [editClassSlaModerate, setEditClassSlaModerate] = useState('300');
  const [editClassSlaSevere, setEditClassSlaSevere] = useState('120');

  // User grid search & filter states
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('All');
  const [userDeptFilter, setUserDeptFilter] = useState('All');

  // Edit User Account States (Feature 4)
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserRole, setEditUserRole] = useState('user');

  // File Upload Reference for Bulk Import
  const fileInputRef = useRef(null);

  // Reference for smooth auto-scroll to Ticket Classifications section (Issue 3)
  const classificationsSectionRef = useRef(null);

  const triggerTimedUIMessage = (type, text) => {
    setTimedAlertMessage({ type, text });
    setTimeout(() => {
      setTimedAlertMessage(null);
    }, 2000); // Dissolves alert cleanly after 2 seconds
  };

  const evaluateDisplayStatus = (status, assignedToId) => {
    if (status === 'Closed') return { text: 'Closed', cssClass: 'closed' };
    if (status === 'On Hold') return { text: 'On Hold', cssClass: 'onhold' };
    if (status === 'In Progress') return { text: 'In Progress', cssClass: 'inprogress' };
    return assignedToId ? { text: 'Assigned', cssClass: 'assigned' } : { text: 'Not Assigned', cssClass: 'notassigned' };
  };

  // Hoisted handleClearFilters to the very top of component definitions so it is never referenced out of scope
  const handleClearFilters = () => {
    setLocalFilterSeverity('All');
    setLocalFilterStatus('All');
    setLocalFilterUnit('All');
    setLocalFilterDept('All');
    setLocalFilterApp('All');
    setSearchQuery('');
    setTicketFromDate('');
    setTicketToDate('');
  };

  const filteredTickets = (rawTicketsProp || []).filter(ticket => {
    // Under My Personal Space / User Workspace View, strictly show user's raised tickets
    if (!isOperatorView) {
      const selfEmpId = String(currentUser?.EmpID || '').trim().toLowerCase();
      const raisedById = String(ticket?.RaisedByID || '').trim().toLowerCase();
      if (raisedById !== selfEmpId) return false;
    }
    if (localFilterSeverity !== 'All' && ticket?.Severity !== localFilterSeverity) return false;
    const statusMeta = evaluateDisplayStatus(ticket?.Status, ticket?.AssignedToID);
    if (localFilterStatus !== 'All' && statusMeta.text !== localFilterStatus) return false;
    if (localFilterUnit !== 'All' && ticket?.Unit !== localFilterUnit) return false;
    if (localFilterDept !== 'All' && ticket?.Department !== localFilterDept) return false;
    if (localFilterApp !== 'All' && ticket?.ApplicationTool !== localFilterApp) return false;

    // Date range filters with robust empty boundary bypass check
    if (ticketFromDate) {
      const fromDate = new Date(ticketFromDate + 'T00:00:00');
      const ticketDate = new Date(ticket?.CreatedAt);
      if (isNaN(fromDate.getTime()) || ticketDate < fromDate) return false;
    }
    if (ticketToDate) {
      const toDate = new Date(ticketToDate + 'T23:59:59');
      const ticketDate = new Date(ticket?.CreatedAt);
      if (isNaN(toDate.getTime()) || ticketDate > toDate) return false;
    }

    return true;
  });

  const filteredAuditLogs = (dbAuditLogs || []).filter(log => {
    if (auditFromDate) {
      const fromDate = new Date(auditFromDate + 'T00:00:00');
      const logDate = new Date(log.Timestamp);
      if (isNaN(fromDate.getTime()) || logDate < fromDate) return false;
    }
    if (auditToDate) {
      const toDate = new Date(auditToDate + 'T23:59:59');
      const logDate = new Date(log.Timestamp);
      if (isNaN(toDate.getTime()) || logDate > toDate) return false;
    }
    return true;
  });

  const handleExportAuditLogsToExcel = () => {
    if (!filteredAuditLogs || filteredAuditLogs.length === 0) {
      triggerTimedUIMessage('error', 'No active data matching current filter scopes to export.');
      return;
    }

    try {
      const exportData = filteredAuditLogs.map(log => ({
        'Audit Log ID': log.AuditLogID ? `#${log.AuditLogID}` : '',
        'Operator ID': log.EmpID || '',
        'Operator Name': log.OperatorName || 'System Service',
        'Event Type': log.EventType || '',
        'Action Description': log.ActionDescription || 'N/A',
        'Timestamp (IST)': log.Timestamp || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Audit Logs');

      // Adjust column widths automatically
      const maxColWidths = [];
      exportData.forEach(row => {
        Object.keys(row).forEach((key, colIndex) => {
          const valStr = String(row[key] ?? '');
          const keyLen = key.length;
          const valLen = valStr.length;
          const maxLen = Math.max(keyLen, valLen);
          maxColWidths[colIndex] = Math.max(maxColWidths[colIndex] || 10, maxLen + 3);
        });
      });
      worksheet['!cols'] = maxColWidths.map(w => ({ wch: w }));

      const trackingDateStamp = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `System_Audit_Logs_Export_${trackingDateStamp}.xlsx`);
      triggerTimedUIMessage('success', 'Audit logs spreadsheet downloaded successfully.');
    } catch (err) {
      console.error('Audit export error:', err);
      triggerTimedUIMessage('error', 'Audit logs Excel generation failed.');
    }
  };

  const handleExportToExcel = () => {
    if (!filteredTickets || filteredTickets.length === 0) {
      triggerTimedUIMessage('error', 'No active data matching current filter scopes to export.');
      return;
    }

    try {
      const exportData = filteredTickets.map(t => {
        const netMin = t.NetProcessingMinutes != null ? Number(t.NetProcessingMinutes) : 0;
        const h = Math.floor(netMin / 60);
        const m = netMin % 60;
        const tatFormatted = `${netMin} Minutes (${h}h ${m}m)`;

        const row = {};
        if (visibleColumns.includes('ticketId')) {
          row['Ticket ID'] = t.TicketID ? `#${t.TicketID}` : '';
        }
        if (visibleColumns.includes('ticketType')) {
          row['Ticket Type'] = t.TicketType || 'Request';
        }
        if (visibleColumns.includes('username')) {
          row['Emp Name'] = t.RaisedByName || t.RaisedByID || '';
        }
        if (visibleColumns.includes('unit')) {
          row['Unit'] = t.Unit || '';
        }
        if (visibleColumns.includes('department')) {
          row['Department'] = t.Department || '';
        }
        if (visibleColumns.includes('application')) {
          row['Application'] = t.ApplicationTool || '';
        }
        if (visibleColumns.includes('category')) {
          row['Category'] = t.IssueCategory || '';
        }
        if (visibleColumns.includes('subcategory')) {
          row['SubCategory'] = t.IssueSubCategory || '';
        }
        if (visibleColumns.includes('description')) {
          row['Description'] = t.Description || '';
        }
        if (visibleColumns.includes('severity')) {
          row['Severity'] = t.Severity || '';
        }
        if (visibleColumns.includes('status')) {
          row['Status'] = t.Status || '';
        }
        if (visibleColumns.includes('slaCountdown')) {
          row['Start Time'] = t.CreatedAt || '';
          row['End Time'] = t.ClosedAt || 'Active / In Progress';
        }
        if (visibleColumns.includes('tat')) {
          row['Turnaround Time (TAT)'] = tatFormatted;
        }

        return row;
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Ticket Logs Audit');

      // Adjust column widths automatically to prevent text truncation
      const maxColWidths = [];
      exportData.forEach(row => {
        Object.keys(row).forEach((key, colIndex) => {
          const valStr = String(row[key] ?? '');
          const keyLen = key.length;
          const valLen = valStr.length;
          const maxLen = Math.max(keyLen, valLen);
          maxColWidths[colIndex] = Math.max(maxColWidths[colIndex] || 10, maxLen + 3);
        });
      });
      worksheet['!cols'] = maxColWidths.map(w => ({ wch: w }));

      const trackingDateStamp = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `Ticket_Logs_Audit_${trackingDateStamp}.xlsx`);
      triggerTimedUIMessage('success', 'Excel report downloaded successfully.');
    } catch (err) {
      console.error('Export error:', err);
      triggerTimedUIMessage('error', 'Excel file generation failed.');
    }
  };

  // Cache syncer
  const syncAllCacheLayers = async () => {
    try {
      const pRes = await fetch('http://localhost:5000/api/classifications/projects');
      if (pRes.ok) {
        const apps = await pRes.json();
        setApplicationsList(apps || []);
        if (apps && apps.length > 0 && !selectedAppForClassifications) {
          setSelectedAppForClassifications(apps[0]);
        }
      }
      const sRes = await fetch('http://localhost:5000/api/users/project-staff');
      if (sRes.ok) setStaffAssignments(await sRes.json() || []);
    } catch (e) { console.error(e); }
  };

  const fetchUnitsAndDepartments = async () => {
    try {
      const uRes = await fetch('http://localhost:5000/api/infrastructure/units');
      if (uRes.ok) {
        const data = await uRes.json();
        setLocalUnits(data || []);
      }
      const dRes = await fetch('http://localhost:5000/api/infrastructure/departments');
      if (dRes.ok) {
        const data = await dRes.json();
        setLocalDepartments(data || []);
      }
    } catch (e) {
      console.error("Error fetching units and departments:", e);
    }
  };

  useEffect(() => {
    fetchUnitsAndDepartments();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleInfraUpdate = () => {
      fetchUnitsAndDepartments();
    };
    socket.on('infrastructure_updated', handleInfraUpdate);
    return () => {
      socket.off('infrastructure_updated', handleInfraUpdate);
    };
  }, [socket]);

  useEffect(() => {
    setLocalUnits(units);
  }, [units]);

  useEffect(() => {
    setLocalDepartments(departments);
  }, [departments]);

  // Audit Logs reader
  const fetchDbAuditLogs = async () => {
    if (currentUser?.Role?.trim().toLowerCase() === 'admin' || currentUser?.Role?.trim().toLowerCase() === 'administrator') {
      try {
        const res = await fetch(`http://localhost:5000/api/audit-logs?role=${currentUser.Role}`);
        if (res.ok) {
          const logs = await res.json();
          setDbAuditLogs(logs || []);
        }
      } catch (err) { console.error("Error fetching database audit logs:", err); }
    }
  };

  useEffect(() => {
    syncAllCacheLayers();
    fetchDbAuditLogs();
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Sync audit logs on tab change
  useEffect(() => {
    if (adminTab === 'AuditLogs') {
      fetchDbAuditLogs();
    }
  }, [adminTab]);

  // Auto-Reset Sub-Tab Navigation State when returning to User Workspace View
  useEffect(() => {
    if (!isOperatorView) {
      if (typeof setAdminTab === 'function') {
        setAdminTab('Queue');
      }
      // Force clean slate for ticket raising form defaults (Requirement A)
      setTicketFormUnit('');
      setTicketFormDept('');
      setTicketFormProject('');
      setTicketFormCategory('');
      setTicketFormSubCategory('');
      setTicketCustomCategory('');
      setTicketCustomSubCategory('');
    }
  }, [isOperatorView, setAdminTab]);

  // Debounced search query hook
  useEffect(() => {
    if (!currentUser?.EmpID) return;
    const delayDebounceFn = setTimeout(() => {
      fetch(`http://localhost:5000/api/tickets?role=${currentUser.Role}&userId=${currentUser.EmpID}&searchQuery=${encodeURIComponent(searchQuery)}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setTickets(data);
          } else {
            setTickets([]);
          }
        })
        .catch(err => {
          console.error("Search fetch failed:", err);
          setTickets([]);
        });
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, currentUser?.Role, currentUser?.EmpID]);

  // Setup defaults for local ticket form
  useEffect(() => {
    setTicketFormUnit('');
    setTicketFormDept('');
  }, [currentUser]);

  // Session Initialization Security Gate (Prevents flashing/blanking on hard reloads)
  if (!currentUser || Object.keys(currentUser).length === 0 || !currentUser.EmpID) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-main, #0f172a)', color: 'var(--text-primary, #f8fafc)', fontFamily: 'sans-serif' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ border: '4px solid rgba(255,255,255,0.1)', borderTop: '4px solid #6366f1', borderRadius: '50%', width: '36px', height: '36px', animation: 'secureSpin 1s linear infinite', margin: '0 auto 1rem' }}></div>
          <style>{`@keyframes secureSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0.05em' }}>VERIFYING SECURE SERVICE DESK SESSION...</div>
        </div>
      </div>
    );
  }

  // Raise Ticket Submission Handler
  const handleRaiseTicketLocal = async (e) => {
    e.preventDefault();
    setTicketFormMessage(null);
    setTicketFormSubmitting(true);
    const cat = ticketFormCategory === 'Not Mentioned' ? ticketCustomCategory.trim() : ticketFormCategory;
    const sub = ticketFormSubCategory === 'Not Mentioned' ? ticketCustomSubCategory.trim() : ticketFormSubCategory;
    try {
      const response = await fetch('http://localhost:5000/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          RaisedByID: currentUser.EmpID || currentUser.Email,
          ProjectID: parseInt(ticketFormProject),
          IssueCategory: cat,
          IssueSubCategory: sub,
          Severity: ticketFormSeverity,
          Description: ticketFormDesc.trim(),
          TicketType: ticketFormType
        })
      });
      if (response.ok) {
        triggerTimedUIMessage('success', 'Ticket successfully dispatched to queue!');
        setTicketFormDesc('');
        setTicketFormProject('');
        setTicketFormCategory('');
        setTicketFormSubCategory('');
        setTicketCustomCategory('');
        setTicketCustomSubCategory('');
        setTicketFormAttachmentName('');
        setTicketFormUnit('');
        setTicketFormDept('');
      } else {
        const errData = await response.json();
        triggerTimedUIMessage('error', errData.error || 'Failed to dispatch ticket.');
      }
    } catch (err) {
      triggerTimedUIMessage('error', 'Server response timeout.');
    } finally {
      setTicketFormSubmitting(false);
    }
  };

  const handleDeployAssetWorkspace = async (e) => {
    e.preventDefault();
    try {
      if (assetModalType === 'AppProfile') {
        const response = await fetch('http://localhost:5000/api/classifications/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ProjectName: modalAppName.trim(),
            ApplicationURL: modalAppURL.trim(),
            Description: modalAppDesc.trim(),
            UnitID: modalAppUnit ? parseInt(modalAppUnit) : null,
            DepartmentID: modalAppDept ? parseInt(modalAppDept) : null,
            OperatorID: currentUser?.EmpID
          })
        });
        if (response.ok) {
          setModalAppName(''); setModalAppURL(''); setModalAppDesc(''); setModalAppUnit(''); setModalAppDept('');
          setShowAssetModal(false);
          syncAllCacheLayers();
          triggerTimedUIMessage('success', 'Application Workspace profile added.');
        } else {
          const errData = await response.json();
          triggerTimedUIMessage('error', errData.error || 'Deployment validation error.');
        }
      } else if (assetModalType === 'Category') {
        if (!modalCatAppID) {
          triggerTimedUIMessage('error', 'Application selection missing.');
          return;
        }
        if (!modalCatName.trim() || !modalCatSubName.trim()) {
          triggerTimedUIMessage('error', 'Classification metadata row routes cannot be blank.');
          return;
        }
        if (!classificationTicketType) {
          triggerTimedUIMessage('error', 'Ticket Type selection is mandatory.');
          return;
        }
        const response = await fetch('http://localhost:5000/api/classifications/projects/append-classifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ProjectID: parseInt(modalCatAppID),
            Category: modalCatName.trim(),
            TicketType: classificationTicketType,
            SubClassifications: [
              {
                SubCategory: modalCatSubName.trim(),
                SLA_Basic_Mins: parseInt(modalSlaBasic),
                SLA_Moderate_Mins: parseInt(modalSlaModerate),
                SLA_Severe_Mins: parseInt(modalSlaSevere)
              }
            ],
            OperatorID: currentUser?.EmpID
          })
        });
        if (response.ok) {
          setModalCatAppID(''); setModalCatName(''); setModalCatSubName('');
          setClassificationTicketType('');
          setModalSlaBasic(1440); setModalSlaModerate(300); setModalSlaSevere(120);
          setShowAssetModal(false);
          syncAllCacheLayers();
          triggerTimedUIMessage('success', 'Classification custom matrix route attached.');
        } else {
          const errData = await response.json();
          triggerTimedUIMessage('error', errData.error || 'Failed to append classification.');
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSoftDeleteProject = async (projectId, isActive) => {
    const actionText = isActive === 0 ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${actionText} this application profile?`)) return;
    try {
      const res = await fetch(`http://localhost:5000/api/classifications/projects/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ProjectID: projectId })
      });
      if (res.ok) {
        if (selectedAppForClassifications?.ProjectID === projectId) {
          setSelectedAppForClassifications(null);
        }
        syncAllCacheLayers();
        triggerTimedUIMessage('success', `Application profile ${actionText}d successfully.`);
      } else {
        triggerTimedUIMessage('error', 'Failed to change application context parameters.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSoftDeleteClassification = async (classificationId) => {
    if (!window.confirm("Are you sure you want to soft-delete this classification mapping route?")) return;
    try {
      const res = await fetch(`http://localhost:5000/api/classifications/${classificationId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        syncAllCacheLayers();
        triggerTimedUIMessage('success', 'Classification route path removed successfully.');
      } else {
        triggerTimedUIMessage('error', 'Failed to clear selected map configuration.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleBulkImportExcel = async () => {
    const file = bulkImportFile;
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('http://localhost:5000/api/classifications/bulk-import', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        syncAllCacheLayers();
        setShowAssetModal(false);
        setBulkImportFile(null);
        triggerTimedUIMessage('success', `Excel ingestion complete: parsed ${data.count} matrices rules.`);
      } else {
        triggerTimedUIMessage('error', data.error || 'Bulk workbook parsing rejected.');
      }
    } catch (err) {
      console.error(err);
      triggerTimedUIMessage('error', 'Bulk import failed due to network / server error.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleStartEditApp = (app) => {
    setEditingApp(app);
    setEditAppName(app.ProjectName || '');
    setEditAppURL(app.ApplicationURL || '');
    setEditAppUnit(app.UnitID ? String(app.UnitID) : '');
    setEditAppDept(app.DepartmentID ? String(app.DepartmentID) : '');
    setEditAppDesc(app.Description || '');
    setShowEditAppModal(true);
  };

  const handleStartEditClassification = (c) => {
    setEditingClass(c);
    setEditClassTicketType(c.TicketType || 'Service Request');
    setEditClassCatName(c.Category || '');
    setEditClassSubCatName(c.SubCategory || '');
    setEditClassSlaBasic(String(c.SLA_Basic_Mins || 1440));
    setEditClassSlaModerate(String(c.SLA_Moderate_Mins || 300));
    setEditClassSlaSevere(String(c.SLA_Severe_Mins || 120));
    setShowEditClassModal(true);
  };

  const handleUpdateApp = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`http://localhost:5000/api/classifications/projects/${editingApp.ProjectID}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ProjectName: editAppName,
          ApplicationURL: editAppURL,
          UnitID: editAppUnit ? parseInt(editAppUnit) : null,
          DepartmentID: editAppDept ? parseInt(editAppDept) : null,
          Description: editAppDesc,
          OperatorID: currentUser?.EmpID || 'SYSTEM'
        })
      });
      const data = await response.json();
      if (response.ok) {
        triggerTimedUIMessage('success', 'Application profile updated successfully.');
        syncAllCacheLayers();
        setShowEditAppModal(false);
        setEditingApp(null);
      } else {
        triggerTimedUIMessage('error', data.error || 'Failed to update application.');
      }
    } catch (err) {
      console.error(err);
      triggerTimedUIMessage('error', 'Network fault during update.');
    }
  };

  const handleUpdateClassification = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`http://localhost:5000/api/classifications/${editingClass.ClassificationID}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          TicketType: editClassTicketType,
          Category: editClassCatName,
          SubCategory: editClassSubCatName,
          SLA_Basic_Mins: parseInt(editClassSlaBasic),
          SLA_Moderate_Mins: parseInt(editClassSlaModerate),
          SLA_Severe_Mins: parseInt(editClassSlaSevere),
          OperatorID: currentUser?.EmpID || 'SYSTEM'
        })
      });
      const data = await response.json();
      if (response.ok) {
        triggerTimedUIMessage('success', 'Classification matrix updated successfully.');
        syncAllCacheLayers();
        setShowEditClassModal(false);
        setEditingClass(null);
      } else {
        triggerTimedUIMessage('error', data.error || 'Failed to update classification.');
      }
    } catch (err) {
      console.error(err);
      triggerTimedUIMessage('error', 'Network fault during update.');
    }
  };

  const startEditUser = (user) => {
    setEditingUser(user);
    setEditUserName(user?.Name || '');
    setEditUserEmail(user?.Email || '');
    setEditUserRole(user?.Role || 'user');
    setEditSelectedUnits(user?.UnitIDs || []);
    setEditSelectedDepts(user?.DepartmentIDs || []);
    setEditSelectedPIDs(user?.ProjectIDs || []);
    setShowEditUserModal(true);
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/users/assign-teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          EmpID: editingUser.EmpID,
          Name: editUserName,
          Email: editUserEmail,
          Role: editUserRole.trim().toLowerCase(),
          UnitIDs: (editSelectedUnits || []).map(Number),
          DepartmentIDs: (editSelectedDepts || []).map(Number),
          ProjectIDs: (editSelectedPIDs || []).map(Number)
        })
      });
      if (res.ok) {
        if (typeof handleSaveUserEdit === 'function') {
          await handleSaveUserEdit(editingUser.EmpID);
        }
        setShowEditUserModal(false);
        setEditingUser(null);
        syncAllCacheLayers();
        triggerTimedUIMessage('success', 'User operator profile updated successfully.');
      } else {
        const data = await res.json();
        triggerTimedUIMessage('error', data.error || 'Failed to update user.');
      }
    } catch (err) {
      console.error(err);
      triggerTimedUIMessage('error', 'Network fault during user update.');
    }
  };

  const fetchEligees = async (ticketId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/eligible-assignees`);
      if (res.ok) {
        const data = await res.json();
        setEligibleAssignees(prev => ({ ...prev, [ticketId]: data || [] }));
      }
    } catch (err) { console.error(err); }
  };

  const localHandleCreateUser = async (e) => {
    e.preventDefault();

    const empIdVal = e.target.empId.value.trim();
    const nameVal = e.target.name.value.trim();
    const emailVal = e.target.email.value.trim();
    const passwordVal = e.target.password.value;

    const isRegRoleUser = registrationRole === 'user' || registrationRole === 'normal users';
    let deptVal = '';
    if (isRegRoleUser) {
      deptVal = e.target.dept ? e.target.dept.value : '';
    } else {
      if (creationSelectedDepts && creationSelectedDepts.length > 0) {
        const firstDeptId = creationSelectedDepts[0];
        const matchedDept = (departments || []).find(d => Number(d.DepartmentID) === Number(firstDeptId));
        deptVal = matchedDept ? matchedDept.DepartmentName : 'IT Support';
      } else {
        deptVal = 'IT Support';
      }
    }

    if (!empIdVal || !nameVal || !emailVal || !deptVal || !passwordVal) {
      triggerTimedUIMessage('error', 'Please complete all required profile fields contextually.');
      return;
    }

    try {
      const selectedDeptObj = (departments || []).find(d => d.DepartmentName === deptVal);
      const deptIdArr = selectedDeptObj ? [selectedDeptObj.DepartmentID] : [];

      const response = await fetch('http://localhost:5000/api/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          EmpID: empIdVal,
          Name: nameVal,
          Email: emailVal,
          Department: deptVal,
          Role: registrationRole.trim().toLowerCase(),
          Password: passwordVal,
          UnitIDs: isRegRoleUser ? [] : (creationSelectedUnits || []).map(Number),
          DepartmentIDs: isRegRoleUser ? [] : (((creationSelectedDepts || []).length > 0) ? (creationSelectedDepts || []).map(Number) : deptIdArr),
          ProjectIDs: isRegRoleUser ? [] : (creationSelectedPIDs || []).map(Number)
        })
      });
      if (response.ok) {
        setCreationSelectedPIDs([]);
        setCreationSelectedUnits([]);
        setCreationSelectedDepts([]);
        setRegistrationRole('user');
        e.target.reset();
        syncAllCacheLayers();
        triggerTimedUIMessage('success', 'Employee operator profile provisioned successfully.');
        setShowAddUserModal(false);
      } else {
        const errData = await response.json();
        triggerTimedUIMessage('error', errData.error || 'System validation failed.');
      }
    } catch { console.error("Write error."); }
  };

  const triggerMatrixSaveUser = async (empId) => {
    try {
      const editedUser = localEditingUsers[empId] || (editingUsers || {})[empId] || (allUsers || []).find(u => u.EmpID === empId) || {};
      const editedName = editedUser.Name;
      const editedEmail = editedUser.Email;
      const editedRole = String(editedUser.Role || 'user').trim().toLowerCase();

      const res = await fetch('http://localhost:5000/api/users/assign-teams', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          EmpID: empId,
          Name: editedName,
          Email: editedEmail,
          Role: editedRole,
          UnitIDs: (editSelectedUnits || []).map(Number),
          DepartmentIDs: (editSelectedDepts || []).map(Number),
          ProjectIDs: (editSelectedPIDs || []).map(Number)
        })
      });
      if (res.ok) {
        if (typeof handleSaveUserEdit === 'function') {
          await handleSaveUserEdit(empId);
        }
        setActiveEditRow(null);
        syncAllCacheLayers();
        triggerTimedUIMessage('success', 'Staff redistribution mapping saved.');
      }
    } catch { console.error("Mobility error."); }
  };

  const curRoleLower = currentUser?.Role?.trim().toLowerCase();
  const isUser = curRoleLower === 'user' || curRoleLower === 'normal users';
  const isAdmin = curRoleLower === 'admin' || curRoleLower === 'administrator';

  const applications = (applicationsList && applicationsList.length > 0) ? applicationsList : (projects || []);

  const filteredDepartmentsForRaisingForm = (departments || []).filter(d => {
    if (!ticketFormUnit) return true;
    return (applications || []).some(p => p.UnitID === parseInt(ticketFormUnit) && p.DepartmentID === d.DepartmentID);
  });

  const filteredProjectsForRaisingForm = (applications || []).filter(p => {
    return p.UnitID === parseInt(ticketFormUnit) && p.DepartmentID === parseInt(ticketFormDept);
  });

  const availableCategoriesForForm = [...new Set((classifications || []).filter((c) => c.ProjectID === parseInt(ticketFormProject) && c.TicketType === ticketFormType).map((c) => c.Category))];
  if (ticketFormProject) availableCategoriesForForm.push('Not Mentioned');

  const availableSubCategoriesForForm = (classifications || []).filter((c) => c.ProjectID === parseInt(ticketFormProject) && c.Category === ticketFormCategory && c.TicketType === ticketFormType).map((c) => c.SubCategory);
  if (ticketFormCategory) availableSubCategoriesForForm.push('Not Mentioned');

  const isClearanceAllowed = curRoleLower === 'team member' || curRoleLower === 'application support manager' || curRoleLower === 'admin' || curRoleLower === 'administrator';

  const filteredApplications = (applications || []).filter(app => {
    if (appVisibilityFilter === 'Active Only') {
      if (app.IsActive === 0) return false;
    } else if (appVisibilityFilter === 'Deactivated Only') {
      if (app.IsActive !== 0) return false;
    }
    const query = (appSearchQuery || '').toLowerCase().trim();
    if (!query) return true;
    return (
      (app.ProjectName || '').toLowerCase().includes(query) ||
      (app.Description || '').toLowerCase().includes(query)
    );
  });

  const filteredUnits = (localUnits || []).filter(u => {
    if (unitVisibilityFilter === 'Active Only') {
      if (u.IsActive === 0) return false;
    } else if (unitVisibilityFilter === 'Deactivated Only') {
      if (u.IsActive !== 0) return false;
    }
    const q = (unitSearchQuery || '').toLowerCase().trim();
    if (!q) return true;
    return (u.UnitName || '').toLowerCase().includes(q);
  });

  const filteredDepartments = (localDepartments || []).filter(d => {
    if (deptVisibilityFilter === 'Active Only') {
      if (d.IsActive === 0) return false;
    } else if (deptVisibilityFilter === 'Deactivated Only') {
      if (d.IsActive !== 0) return false;
    }
    const q = (deptSearchQuery || '').toLowerCase().trim();
    if (!q) return true;
    return (d.DepartmentName || '').toLowerCase().includes(q);
  });

  // Dynamic unique array map filtering users down to their specified business unit context (departments)
  const uniqueDepartmentsForFilter = [...new Set(
    (allUsers || []).reduce((acc, u) => {
      if (u.Department && u.Department.trim()) {
        acc.push(u.Department.trim());
      }
      if (Array.isArray(u.DepartmentIDs)) {
        u.DepartmentIDs.forEach(did => {
          const matchedDept = (departments || []).find(d => d.DepartmentID === did);
          if (matchedDept && matchedDept.DepartmentName) {
            acc.push(matchedDept.DepartmentName.trim());
          }
        });
      }
      return acc;
    }, [])
  )].sort();

  // Filter users by live search, role, and department
  const filteredUsers = (allUsers || []).filter(user => {
    if (userVisibilityFilter === 'Active Only') {
      if (user.IsActive === 0) return false;
    } else if (userVisibilityFilter === 'Deactivated Only') {
      if (user.IsActive !== 0) return false;
    }
    const search = (userSearch || '').toLowerCase().trim();
    if (search) {
      const empId = (user.EmpID || '').toLowerCase();
      const name = (user.Name || '').toLowerCase();
      const email = (user.Email || '').toLowerCase();
      if (!empId.includes(search) && !name.includes(search) && !email.includes(search)) {
        return false;
      }
    }

    if (userRoleFilter !== 'All') {
      const role = (user.Role || '').trim().toLowerCase();
      const filterRole = userRoleFilter.trim().toLowerCase();
      if (role !== filterRole) {
        return false;
      }
    }

    if (userDeptFilter !== 'All') {
      const filterDept = userDeptFilter.trim().toLowerCase();
      const userDeptName = (user.Department || '').trim().toLowerCase();
      let matchesDeptId = false;
      if (Array.isArray(user.DepartmentIDs)) {
        matchesDeptId = user.DepartmentIDs.some(did => {
          const matched = (departments || []).find(d => d.DepartmentID === did);
          return matched && matched.DepartmentName && matched.DepartmentName.trim().toLowerCase() === filterDept;
        });
      }
      if (userDeptName !== filterDept && !matchesDeptId) {
        return false;
      }
    }

    return true;
  });

  return (
    <div style={{ width: '100%' }}>
      <style>{`
        main > :first-child { display: none !important; }
        main { grid-template-columns: 1fr !important; }

        .badge-notassigned { background-color: var(--badge-open-bg); color: var(--badge-open-text); border: 1px solid var(--badge-open-border); border-radius: 9999px; }
        .badge-assigned { background-color: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.3); border-radius: 9999px; }
        .badge-inprogress { background-color: var(--badge-progress-bg); color: var(--badge-progress-text); border: 1px solid var(--badge-progress-border); border-radius: 9999px; }
        .badge-onhold { background-color: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 9999px; }
        .badge-closed { background-color: var(--badge-closed-bg); color: var(--badge-closed-text); border: 1px solid var(--badge-closed-border); border-radius: 9999px; }
        
        .app-pill-container { display: flex; flex-wrap: wrap; gap: 0.3rem; max-width: 250px; }
        .app-pill { background-color: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; border-radius: 12px; padding: 0.15rem 0.5rem; font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
        .drawer-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.4); z-index: 100; display: none; }
        .drawer-overlay.active { display: block; }
        .drawer-panel { position: fixed; top: 0; right: -400px; width: 30%; min-width: 360px; height: 100vh; background: #ffffff; border-left: 1px solid #cbd5e1; box-shadow: -4px 0 15px rgba(0,0,0,0.1); z-index: 101; transition: right 0.3s ease; padding: 1.5rem; box-sizing: border-box; }
        .drawer-panel.active { right: 0; }
        
        .managed-grid-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .managed-grid-table th, .managed-grid-table td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0.75rem 0.5rem; text-align: left; }
        .managed-grid-table tbody tr { cursor: pointer; transition: background-color 0.2s; }
        .managed-grid-table tbody tr:hover { background-color: var(--bg-app); }
        
        .audit-modal-backdrop { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 200; }
        .audit-modal-body { background: var(--bg-surface, #ffffff); border: 1px solid var(--border-color, #cbd5e1); border-radius: var(--radius-lg, 12px); box-shadow: 0 10px 25px rgba(0,0,0,0.15); color: var(--text-primary, #0f172a); }
        
        .tab-btn { padding: 0.4rem 0.8rem; font-size: 0.8125rem; font-weight: 600; transition: all 0.2s; }
        .searchable-combobox-input { width: 100%; padding: 0.55rem; border-radius: 4px; background: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-color); box-sizing: border-box; }
      `}</style>

      {timedFeedbackMessage && (
        <div style={{
          position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
          backgroundColor: timedFeedbackMessage.type === 'success' ? '#10b981' : '#ef4444',
          color: '#ffffff', padding: '0.75rem 2rem', borderRadius: '4px', fontWeight: 'bold',
          boxShadow: '0 4px 12px rgba(0,0,0,0.2)', zIndex: 99999, transition: 'all 0.3s ease'
        }}>
          {timedFeedbackMessage.text}
        </div>
      )}

      {/* Main 2-Column Dashboard Grid & Unified Workspace Layout Switch Pivot */}
      <div style={{ display: 'grid', gridTemplateColumns: isOperatorView ? '1fr' : '1fr 2.5fr', gap: '1.5rem', alignItems: 'start', width: '100%', boxSizing: 'border-box' }}>

        {/* Left Column: Raise Request Form Panel (unmounted in Operator View) */}
        {!isOperatorView && (
          <div className="enterprise-card" style={{ background: 'var(--bg-surface)', padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', boxSizing: 'border-box' }}>
            <h2 style={{ margin: '0 0 1.25rem', fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: 'none', paddingBottom: 0, color: 'var(--text-primary)' }}>
              + Raise Ticket SPEC
            </h2>

            <form onSubmit={handleRaiseTicketLocal} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Ticket Type *</label>
                <select
                  value={ticketFormType}
                  onChange={(e) => setTicketFormType(e.target.value)}
                  required
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                >
                  <option value="Service Request">Service Request</option>
                  <option value="Incident Request">Incident Request</option>
                </select>
              </div>

              {/* ID and Name side-by-side equal 50/50 splits */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-secondary)' }}>Employee ID</label>
                  <input type="text" value={currentUser.EmpID || ''} className="autofill-success" style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed', boxSizing: 'border-box', fontSize: '0.85rem' }} disabled />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-secondary)' }}>Employee Name</label>
                  <input type="text" value={currentUser.Name || ''} className="autofill-success" style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'not-allowed', boxSizing: 'border-box', fontSize: '0.85rem' }} disabled />
                </div>
              </div>

              {/* SEARCHABLE AUTOCOMPLETE INPUT: Unit/Location */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Unit / Location *</label>
                <SearchableAutocomplete
                  options={(units || []).map(u => ({ id: u.UnitID, name: u.UnitName }))}
                  value={ticketFormUnit}
                  onChange={(val) => {
                    setTicketFormUnit(val);
                    setTicketFormDept('');
                    setTicketFormProject('');
                    setTicketFormCategory('');
                    setTicketFormSubCategory('');
                  }}
                  placeholder="Search location..."
                />
              </div>

              {/* SEARCHABLE AUTOCOMPLETE INPUT: Department */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Department *</label>
                <SearchableAutocomplete
                  options={(filteredDepartmentsForRaisingForm || []).map(d => ({ id: d.DepartmentID, name: d.DepartmentName }))}
                  value={ticketFormDept}
                  onChange={(val) => {
                    setTicketFormDept(val);
                    setTicketFormProject('');
                    setTicketFormCategory('');
                    setTicketFormSubCategory('');
                  }}
                  placeholder="Search department..."
                  disabled={!ticketFormUnit}
                />
              </div>

              {/* SEARCHABLE AUTOCOMPLETE INPUT: Application Name */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Application  *</label>
                <SearchableAutocomplete
                  options={(filteredProjectsForRaisingForm || []).map(p => ({ id: p.ProjectID, name: p.ProjectName }))}
                  value={ticketFormProject}
                  onChange={(val) => {
                    setTicketFormProject(val);
                    setTicketFormCategory('');
                    setTicketFormSubCategory('');
                  }}
                  placeholder="Search application..."
                  disabled={!ticketFormDept}
                />
              </div>

              {/* SEARCHABLE AUTOCOMPLETE INPUT: Category */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Classification *</label>
                <SearchableAutocomplete
                  options={(availableCategoriesForForm || []).map(cat => ({ id: cat, name: cat }))}
                  value={ticketFormCategory}
                  onChange={(val) => {
                    setTicketFormCategory(val);
                    setTicketFormSubCategory('');
                  }}
                  placeholder="Search category..."
                  disabled={!ticketFormProject}
                />
              </div>

              {ticketFormCategory === 'Not Mentioned' && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.35rem' }}>Specify Custom Category*</label>
                  <input
                    type="text"
                    value={ticketCustomCategory}
                    onChange={(e) => setTicketCustomCategory(e.target.value)}
                    placeholder="Custom asset error category..."
                    required
                    style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box', fontSize: '0.85rem' }}
                  />
                </div>
              )}

              {/* SEARCHABLE AUTOCOMPLETE INPUT: SubCategory */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Sub-Classification  *</label>
                <SearchableAutocomplete
                  options={(availableSubCategoriesForForm || []).map(sub => ({ id: sub, name: sub }))}
                  value={ticketFormSubCategory}
                  onChange={(val) => {
                    setTicketFormSubCategory(val);
                  }}
                  placeholder="Search subcategory..."
                  disabled={!ticketFormCategory}
                />
              </div>

              {ticketFormSubCategory === 'Not Mentioned' && (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Specify Custom Sub-classification*</label>
                  <input
                    type="text"
                    value={ticketCustomSubCategory}
                    onChange={(e) => setTicketCustomSubCategory(e.target.value)}
                    placeholder="Unique runtime tracking symptoms..."
                    required
                    style={{ width: '100%', padding: '0.5rem', boxSizing: 'border-box', fontSize: '0.85rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                  />
                </div>
              )}

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Severity Level *</label>
                <select
                  value={ticketFormSeverity}
                  onChange={(e) => setTicketFormSeverity(e.target.value)}
                  required
                  style={{ width: '100%', padding: '0.55rem', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                >
                  <option value="Basic">Basic Priority</option>
                  <option value="Moderate">Moderate Priority</option>
                  <option value="Severe">Severe Priority</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-primary)' }}>Problem Description *</label>
                <textarea
                  value={ticketFormDesc}
                  onChange={(e) => setTicketFormDesc(e.target.value)}
                  placeholder="Provide description of the problem"
                  rows={3}
                  required
                  style={{ width: '100%', padding: '0.5rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', resize: 'vertical', boxSizing: 'border-box', fontSize: '0.85rem' }}
                />
              </div>

              {/* Styled upload button element next to the string indicator No file Chosen */}
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 'bold', marginBottom: '0.2rem', color: 'var(--text-secondary)' }}>Attach File</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => document.getElementById('ticket-file-input-local').click()}
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      backgroundColor: 'var(--bg-app)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease-in-out'
                    }}
                  >
                    Choose File
                  </button>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                    {ticketFormAttachmentName || 'No file Chosen'}
                  </span>
                  <input
                    id="ticket-file-input-local"
                    type="file"
                    accept=".png, .jpg, .jpeg, .doc, .docx, .xls, .xlsx, .ppt, .pptx"
                    onChange={(e) => setTicketFormAttachmentName(e.target.files[0]?.name || '')}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '0.65rem', fontWeight: 'bold', fontSize: '0.85rem', marginTop: '0.35rem' }}
                disabled={ticketFormSubmitting}
              >
                Raise Ticket
              </button>

            </form>
          </div>
        )}

        {/* Right Column: Dashboard Elements Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>

          {/* Dashboard Tab Picker Controls (only mounted in Operator view) */}
          {isOperatorView && (isAdmin || curRoleLower === 'application support manager' || curRoleLower === 'team leader') && !isUser && (
            <div className="admin-picker-controls" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setAdminTab('Queue')}
                className={`btn tab-btn ${adminTab === 'Queue' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Ticket size={14} />
                <span>Tickets Queue</span>
              </button>

              <button
                onClick={() => setAdminTab('Users')}
                className={`btn tab-btn ${adminTab === 'Users' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <User size={14} />
                <span>Master User Profiles</span>
              </button>

              {isAdmin && (
                <button
                  onClick={() => setAdminTab('Applications')}
                  className={`btn tab-btn ${adminTab === 'Applications' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Settings size={14} />
                  <span>Manage Applications</span>
                </button>
              )}

              {isAdmin && (
                <button
                  onClick={() => setAdminTab('Infrastructure')}
                  className={`btn tab-btn ${adminTab === 'Infrastructure' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={14} />
                  <span>Infrastructure</span>
                </button>
              )}

              {isAdmin && (
                <button
                  onClick={() => setAdminTab('AuditLogs')}
                  className={`btn tab-btn ${adminTab === 'AuditLogs' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Shield size={14} />
                  <span>System Audit Logs</span>
                </button>
              )}
            </div>
          )}

          {adminTab === 'Queue' && (
            <div className="enterprise-card" style={{ background: 'var(--bg-surface)', padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', boxSizing: 'border-box', marginBottom: '1rem' }}>
              <h3 style={{ margin: '0 0 1rem', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>🔍 Filter Tickets</h3>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end', width: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '2 1 220px', minWidth: '180px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Employee Name/Number/Ticket Number</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Type employee ID, name, or ticket #..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.35rem 0.5rem 0.35rem 1.8rem',
                        fontSize: '0.8125rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Search size={14} style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Severities</label>
                  <select value={localFilterSeverity} onChange={(e) => setLocalFilterSeverity(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                    <option value="All">All Severities</option>
                    <option value="Basic">Basic</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Status</label>
                  <select value={localFilterStatus} onChange={(e) => setLocalFilterStatus(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                    <option value="All">All Statuses</option>
                    <option value="Not Assigned">Not Assigned</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Locations</label>
                  <select value={localFilterUnit} onChange={(e) => setLocalFilterUnit(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                    <option value="All">All Locations</option>
                    {(units || []).map(u => <option key={u.UnitID} value={u.UnitName}>{u.UnitName}</option>)}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Departments</label>
                  <select value={localFilterDept} onChange={(e) => setLocalFilterDept(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                    <option value="All">All Departments</option>
                    {(departments || []).map(d => <option key={d.DepartmentID} value={d.DepartmentName}>{d.DepartmentName}</option>)}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Applications</label>
                  <select value={localFilterApp} onChange={(e) => setLocalFilterApp(e.target.value)} style={{ padding: '0.3rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>
                    <option value="All">All Applications</option>
                    {(applications || []).map(p => <option key={p.ProjectID} value={p.ProjectName}>{p.ProjectName}</option>)}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>From Date</label>
                  <input
                    type="date"
                    value={ticketFromDate}
                    onChange={(e) => setTicketFromDate(e.target.value)}
                    style={{ padding: '0.25rem 0.35rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 120px', minWidth: '110px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>To Date</label>
                  <input
                    type="date"
                    value={ticketToDate}
                    onChange={(e) => setTicketToDate(e.target.value)}
                    style={{ padding: '0.25rem 0.35rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 1rem', fontSize: '0.8125rem', height: '31px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {adminTab === 'Queue' && (
            <>
              {/* Upper Banner segment with columns dropdown (Part 1.2.2) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Ticket Queue</h3>
                  <span style={{
                    backgroundColor: 'var(--primary, #6366f1)',
                    color: '#ffffff',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '10px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                  }}>
                    Active Tickets: {(filteredTickets || []).filter(t => t.Status !== 'Closed').length}
                  </span>
                </div>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button
                    onClick={handleExportToExcel}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.4rem 0.8rem',
                      fontSize: '0.8125rem',
                      fontWeight: 'bold',
                      borderRadius: '6px',
                      background: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      height: 'fit-content',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                      transition: 'background-color 0.2s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#059669'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#10b981'; }}
                  >
                    <span>📥 Export to Excel</span>
                  </button>
                  <ColumnsCustomizerWidget visibleColumns={visibleColumns} setVisibleColumns={setVisibleColumns} isOperatorView={isOperatorView} />
                </div>
              </div>

              <div style={{ width: '100%', overflowX: 'auto', display: 'block', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '1rem' }}>
                {filteredTickets.length === 0 ? (
                  <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <FileText size={40} style={{ margin: '0 auto 0.75rem', display: 'block', opacity: 0.4 }} />
                    <span>No records found matching current view parameters.</span>
                  </div>
                ) : (
                  <table className="managed-grid-table ticket-queue-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '950px' }}>
                    <thead>
                      <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                        {visibleColumns.includes('ticketId') && <th style={{ width: '80px' }}>Ticket ID</th>}
                        {visibleColumns.includes('ticketType') && <th style={{ width: '120px' }}>Ticket Type</th>}
                        {visibleColumns.includes('username') && <th style={{ width: '140px' }}>Emp Name</th>}
                        {visibleColumns.includes('unit') && <th style={{ width: '130px' }}>Unit</th>}
                        {visibleColumns.includes('department') && <th style={{ width: '130px' }}>Department</th>}
                        {visibleColumns.includes('application') && <th style={{ width: '140px' }}>Application</th>}
                        {visibleColumns.includes('category') && <th style={{ width: '130px' }}>Category</th>}
                        {visibleColumns.includes('subcategory') && <th style={{ width: '130px' }}>SubCategory</th>}
                        {visibleColumns.includes('description') && <th style={{ width: '200px', minWidth: '200px', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Description</th>}
                        {visibleColumns.includes('severity') && <th style={{ width: '100px' }}>Severity</th>}
                        {isOperatorView && visibleColumns.includes('status') && <th style={{ width: '110px' }}>Status</th>}
                        {visibleColumns.includes('slaCountdown') && <th style={{ width: '140px' }}>SLA Countdown</th>}
                        {visibleColumns.includes('tat') && <th style={{ width: '150px' }}>Turnaround Time (TAT)</th>}
                        {visibleColumns.includes('controls') && (
                          <th style={{ width: '190px' }}>
                            {isUser ? ' Fulfill Status' : 'Operator Control'}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {(filteredTickets || []).map((ticket) => {
                        const statusMeta = evaluateDisplayStatus(ticket?.Status, ticket?.AssignedToID);
                        const dynamicAssigneeOptions = eligibleAssignees[ticket?.TicketID] || (ticket?.AssignedToID ? [{ EmpID: ticket?.AssignedToID, Name: ticket?.AssignedToName || 'Current Assignee' }] : []);
                        return (
                          <tr key={ticket?.TicketID} onClick={() => setSelectedTicket(ticket)} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                            {visibleColumns.includes('ticketId') && (
                              <td>
                                <div style={{ fontWeight: 700 }}>#{ticket?.TicketID}</div>
                              </td>
                            )}
                            {visibleColumns.includes('ticketType') && (
                              <td style={{ fontSize: '0.85rem' }}>
                                {ticket?.TicketType || 'Request'}
                              </td>
                            )}
                            {visibleColumns.includes('username') && <td>{ticket?.RaisedByName}</td>}
                            {visibleColumns.includes('unit') && <td>{ticket?.Unit}</td>}
                            {visibleColumns.includes('department') && <td>{ticket?.Department}</td>}
                            {visibleColumns.includes('application') && (
                              <td>
                                <strong>{ticket?.ApplicationTool}</strong>
                              </td>
                            )}
                            {visibleColumns.includes('category') && <td>{ticket?.IssueCategory}</td>}
                            {visibleColumns.includes('subcategory') && <td>{ticket?.IssueSubCategory}</td>}
                            {visibleColumns.includes('description') && (
                              <td
                                style={{
                                  width: '200px',
                                  minWidth: '200px',
                                  maxWidth: '200px',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                                title={ticket?.Description}
                              >
                                {ticket?.Description}
                              </td>
                            )}
                            {visibleColumns.includes('severity') && (
                              <td>
                                <span className={`badge badge-${ticket?.Severity?.toLowerCase()}`}>{ticket?.Severity}</span>
                              </td>
                            )}
                            {isOperatorView && visibleColumns.includes('status') && (
                              <td>
                                <span className={`badge badge-${statusMeta.cssClass}`} style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}>{statusMeta.text}</span>
                              </td>
                            )}
                            {visibleColumns.includes('slaCountdown') && (
                              <td>
                                {ticket?.Status === 'Closed' ? (
                                  <span className="badge badge-closed" style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}>Closed</span>
                                ) : ticket?.Status === 'On Hold' ? (
                                  <span className="badge badge-onhold" style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}>On Hold</span>
                                ) : (() => {
                                  const diffMs = new Date(ticket?.SLA_ResolutionDeadline) - currentTime;
                                  if (diffMs <= 0) return <span style={{ color: '#ef4444', fontWeight: 'bold' }}>BREACHED</span>;
                                  const hrs = Math.floor(diffMs / 3600000);
                                  const mins = Math.floor((diffMs % 3600000) / 60000);
                                  return <span style={{ fontFamily: 'monospace' }}>{hrs}h {mins}m</span>;
                                })()}
                              </td>
                            )}
                            {/* 💡 Wrap your cell execution strictly with the visibleColumns includes gate check */}
                            {visibleColumns.includes('tat') && (
                              <td style={{ padding: '0.75rem', fontSize: '0.8125rem', fontFamily: 'monospace', fontWeight: 600, color: '#1e1b4b' }}>
                                {(() => {
                                  const netMin = ticket?.NetProcessingMinutes != null ? Number(ticket.NetProcessingMinutes) : 0;
                                  const h = Math.floor(netMin / 60);
                                  const m = netMin % 60;
                                  return `${netMin} Minutes (${h}h ${m}m)`;
                                })()}
                              </td>
                            )}
                            {visibleColumns.includes('controls') && (
                              <td onClick={(e) => e.stopPropagation()}>
                                {curRoleLower === 'user' ? (
                                  <span className={`badge badge-${statusMeta.cssClass}`} style={{ fontSize: '0.72rem', padding: '0.25rem 0.5rem' }}>{statusMeta.text}</span>
                                ) : (
                                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                    {isAdmin && <button onClick={() => setSelectedAuditTicket(ticket)} className="btn btn-secondary" style={{ padding: '0.2rem' }}><Info size={12} /></button>}
                                    {(curRoleLower === 'team member' || curRoleLower === 'support engineer' || curRoleLower === 'engineer') && !ticket?.AssignedToID && <button onClick={() => handleTicketTransition(ticket?.TicketID, 'claim')} className="btn-primary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}>Accept</button>}
                                    {(isAdmin || curRoleLower === 'application support manager' || curRoleLower === 'team leader' || curRoleLower === 'manager') && ticket?.Status !== 'Closed' && (
                                      <select
                                        value={ticket?.AssignedToID || ''}
                                        onFocus={() => fetchEligees(ticket?.TicketID)}
                                        onChange={(e) => handleAssignTicket(ticket?.TicketID, e.target.value)}
                                        style={{ padding: '0.15rem', fontSize: '0.7rem', width: '90px' }}
                                      >
                                        <option value="">Assign...</option>
                                        {(dynamicAssigneeOptions || []).map(eng => (
                                          <option key={eng.EmpID} value={eng.EmpID}>{eng.Name}</option>
                                        ))}
                                      </select>
                                    )}
                                    {ticket?.Status === 'In Progress' && (ticket?.SLA_Breached === 0 || !ticket?.SLA_Breached) && (new Date(ticket?.SLA_ResolutionDeadline) - currentTime > 0) && (isAdmin || ticket?.AssignedToID?.trim() === currentUser.EmpID?.trim()) && (
                                      <button onClick={() => handleTicketTransition(ticket?.TicketID, 'hold')} className="btn-secondary" style={{ padding: '0.2rem 0.4rem', fontSize: '0.7rem', borderColor: '#f59e0b', color: '#f59e0b' }}>Hold</button>
                                    )}
                                    {ticket?.Status === 'On Hold' && (isAdmin || ticket?.AssignedToID?.trim() === currentUser.EmpID?.trim()) && (
                                      <button onClick={() => handleTicketTransition(ticket?.TicketID, 'resume')} className="btn-secondary" style={{ padding: '0.2rem 0.4rem', fontSize: '0.7rem', borderColor: '#10b981', color: '#10b981' }}>Resume</button>
                                    )}
                                    {ticket?.Status !== 'Closed' && (isAdmin || ticket?.AssignedToID?.trim() === currentUser.EmpID?.trim()) && (
                                      <button
                                        onClick={() => {
                                          setRemarksTicketId(ticket?.TicketID);
                                          setResolutionRemarks('');
                                          setShowCloseModal(true);
                                        }}
                                        className="btn-secondary"
                                        style={{ padding: '0.2rem 0.4rem', fontSize: '0.7rem', borderColor: '#ef4444', color: '#ef4444' }}
                                      >
                                        Close
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {adminTab === 'Users' && (isAdmin || curRoleLower === 'application support manager' || curRoleLower === 'team leader') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
              {isAdmin && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '0.5rem' }}>
                  <button
                    onClick={() => {
                      setCreationSelectedPIDs([]);
                      setCreationSelectedUnits([]);
                      setCreationSelectedDepts([]);
                      setRegistrationRole('user');
                      setShowAddUserModal(true);
                    }}
                    className="btn btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Plus size={16} />
                    <span>+ Add New User Profile</span>
                  </button>
                </div>
              )}

              {/* Users Search & Filter Toolbar */}
              <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--zebra-bg)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 240px' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Search Users</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Search by Emp ID, Name, or Email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.35rem 0.5rem 0.35rem 1.8rem',
                        fontSize: '0.8125rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        boxSizing: 'border-box'
                      }}
                    />
                    <Search size={14} style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Filter by System Role</label>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                  >
                    <option value="All">All</option>
                    <option value="admin">Admin</option>
                    <option value="team member">Team Member</option>
                    <option value="application support manager">Application Support Manager</option>
                    <option value="user">User</option>
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Filter by Department</label>
                  <select
                    value={userDeptFilter}
                    onChange={(e) => setUserDeptFilter(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                  >
                    <option value="All">All</option>
                    {uniqueDepartmentsForFilter.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Profile Visibility Scope</label>
                  <select
                    value={userVisibilityFilter}
                    onChange={(e) => setUserVisibilityFilter(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                  >
                    <option value="Active Only">Active Only</option>
                    <option value="Deactivated Only">Deactivated Only</option>
                    <option value="All Records">All Records</option>
                  </select>
                </div>

                <button
                  onClick={() => {
                    setUserSearch('');
                    setUserRoleFilter('All');
                    setUserDeptFilter('All');
                    setUserVisibilityFilter('Active Only');
                  }}
                  className="btn btn-secondary"
                  style={{ alignSelf: 'flex-end', padding: '0.35rem 0.75rem', fontSize: '0.8125rem', height: 'fit-content' }}
                >
                  Clear
                </button>
              </div>

              {/* 🚀 FIXED: Injected layout overflow flags to ensure CheckboxMultiSelector drops down above table records cleanly */}
              <div className={`table-container ${activeEditRow ? 'table-overflow-visible' : ''}`} style={{ width: '100%', overflowX: activeEditRow ? 'visible' : 'auto', overflowY: activeEditRow ? 'visible' : 'hidden', display: 'block', border: '1px solid var(--border-color)', borderRadius: '8px', position: 'relative' }}>
                <table className="managed-grid-table" style={{ minWidth: '1000px', tableLayout: 'fixed', width: '100%', overflow: activeEditRow ? 'visible' : 'hidden' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                      <th style={{ width: '90px' }}>EmpID</th>
                      <th style={{ width: '150px' }}>Full Name</th>
                      <th style={{ width: '180px' }}>Email Address</th>
                      <th style={{ width: '140px' }}>System Role</th>
                      <th style={{ width: '180px' }}>Application</th>
                      <th style={{ width: '150px' }}>Units</th>
                      <th style={{ width: '150px' }}>Departments</th>
                      <th style={{ width: '160px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                          No users match the search criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => {
                        return (
                          <tr key={user.EmpID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                            <td style={{ fontWeight: 700 }}>{user.EmpID}</td>
                            <td>{user.Name}</td>
                            <td>{user.Email}</td>
                            <td style={{ textTransform: 'capitalize' }}>{user.Role}</td>
                            <td>
                              <div className="app-pill-container">
                                {(user.ProjectIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>General</span> : (user.ProjectIDs || []).map(pid => {
                                  const matchedApp = (applications || []).find(a => a.ProjectID === pid);
                                  return matchedApp ? <span key={pid} className="app-pill">{matchedApp.ProjectName}</span> : null;
                                })}
                              </div>
                            </td>
                            <td>
                              <div className="app-pill-container">
                                {(user.UnitIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>General</span> : (user.UnitIDs || []).map(uid => {
                                  const matchedUnit = (units || []).find(u => u.UnitID === uid);
                                  return matchedUnit ? <span key={uid} className="app-pill">{matchedUnit.UnitName}</span> : null;
                                })}
                              </div>
                            </td>
                            <td>
                              <div className="app-pill-container">
                                {(user.DepartmentIDs || []).length === 0 ? <span style={{ fontStyle: 'italic', fontSize: '0.7rem', color: 'var(--text-muted)' }}>General</span> : (user.DepartmentIDs || []).map(did => {
                                  const matchedDept = (departments || []).find(d => d.DepartmentID === did);
                                  return matchedDept ? <span key={did} className="app-pill">{matchedDept.DepartmentName}</span> : null;
                                })}
                              </div>
                            </td>
                            <td style={{ textAlign: 'right', paddingRight: '1rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'stretch' }}>
                                <button onClick={() => startEditUser(user)} className="btn-claim" style={{ borderColor: 'var(--primary)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.2rem', padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}><Edit size={12} /> Edit</button>
                                <button
                                  onClick={() => handleDeactivateUser(user.EmpID)}
                                  className="btn-close-ticket"
                                  style={{
                                    color: user.IsActive === 0 ? '#10b981' : '#ef4444',
                                    borderColor: user.IsActive === 0 ? '#10b981' : '#ef4444',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '0.25rem 0.5rem',
                                    fontSize: '0.75rem',
                                    background: 'transparent',
                                    border: '1px solid',
                                    borderRadius: '4px',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {user.IsActive === 0 ? 'Activate' : 'Deactivate'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'Applications' && isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <button
                  onClick={() => {
                    setAssetModalType('AppProfile');
                    setShowAssetModal(true);
                  }}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Plus size={16} />
                  <span>Add Application</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '280px' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Search Application</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Search by name or description..."
                      value={appSearchQuery}
                      onChange={(e) => setAppSearchQuery(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.55rem 2rem 0.55rem 2.2rem',
                        borderRadius: '4px',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-color)',
                        boxSizing: 'border-box',
                        fontSize: '0.85rem'
                      }}
                    />
                    <Search size={16} style={{ position: 'absolute', left: '0.75rem', color: 'var(--text-secondary)' }} />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '180px' }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Profile Visibility Scope</label>
                  <select
                    value={appVisibilityFilter}
                    onChange={(e) => setAppVisibilityFilter(e.target.value)}
                    style={{ padding: '0.5rem 0.55rem', fontSize: '0.85rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', height: '37px', boxSizing: 'border-box' }}
                  >
                    <option value="Active Only">Active Only</option>
                    <option value="Deactivated Only">Deactivated Only</option>
                    <option value="All Records">All Records</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAppSearchQuery('');
                    setAppVisibilityFilter('Active Only');
                  }}
                  className="btn btn-secondary"
                  style={{ alignSelf: 'flex-end', padding: '0.55rem 1rem', fontSize: '0.85rem', height: '37px', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  Clear
                </button>
              </div>

              {selectedAppForClassifications && (
                <div style={{ padding: '0.5rem 1rem', background: 'rgba(99, 102, 241, 0.08)', borderRadius: '4px', borderLeft: '4px solid var(--primary)', fontSize: '0.8125rem' }}>
                  Selected Target: <strong>{selectedAppForClassifications.ProjectName}</strong>
                </div>
              )}

              <div style={{ width: '100%', overflowX: 'auto', overflowY: 'auto', maxHeight: '480px', display: 'block', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <table className="managed-grid-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '750px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                      <th style={{ width: '220px' }}>Application Name</th>
                      <th style={{ width: '280px' }}>Application URL</th>
                      <th style={{ width: '220px' }}>Description Details</th>
                      <th style={{ width: '120px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApplications.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                          No software assets match the search criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredApplications.map(app => {
                        const isSelected = selectedAppForClassifications?.ProjectID === app.ProjectID;
                        return (
                          <tr
                            key={app.ProjectID}
                            onClick={() => {
                              setSelectedAppForClassifications(app);
                              classificationsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            style={{
                              borderBottom: '1px solid var(--border-color-muted)',
                              background: isSelected ? 'rgba(99, 102, 241, 0.05)' : 'transparent'
                            }}
                          >
                            <td style={{ fontWeight: 700 }}>{app.ProjectName}</td>
                            <td style={{ color: 'var(--primary)' }}>
                              {app.ApplicationURL ? (
                                <a href={app.ApplicationURL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
                                  {app.ApplicationURL}
                                </a>
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No profile URL mapped</span>
                              )}
                            </td>
                            <td style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{app.Description || 'N/A'}</td>
                            <td style={{ textAlign: 'right', paddingRight: '1rem' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'stretch' }}>
                                <button
                                  onClick={() => handleStartEditApp(app)}
                                  className="btn btn-secondary"
                                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.2rem' }}
                                >
                                  <Edit size={12} /> Edit
                                </button>
                                <button
                                  onClick={() => handleSoftDeleteProject(app.ProjectID, app.IsActive)}
                                  className="btn-close-ticket"
                                  style={{
                                    color: app.IsActive === 0 ? '#10b981' : '#ef4444',
                                    borderColor: app.IsActive === 0 ? '#10b981' : '#ef4444',
                                    background: 'transparent',
                                    border: '1px solid',
                                    borderRadius: '4px',
                                    padding: '0.25rem 0.5rem',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                >
                                  {app.IsActive === 0 ? 'Activate' : 'Deactivate'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div ref={classificationsSectionRef}>
                {selectedAppForClassifications && (() => {
                  const filteredAndSortedClassifications = [...(classifications || [])]
                    .filter(c => c.ProjectID === selectedAppForClassifications.ProjectID)
                    .filter(c => {
                      const search = classSearch.toLowerCase().trim();
                      if (search) {
                        const cat = (c.Category || '').toLowerCase();
                        const sub = (c.SubCategory || '').toLowerCase();
                        if (!cat.includes(search) && !sub.includes(search)) {
                          return false;
                        }
                      }
                      if (classTicketTypeFilter !== 'All') {
                        const type = getNormalizedTicketType(c.TicketType);
                        if (type !== classTicketTypeFilter) {
                          return false;
                        }
                      }
                      return true;
                    })
                    .sort((a, b) => {
                      const catA = (a.Category || '').toLowerCase();
                      const catB = (b.Category || '').toLowerCase();
                      if (catA !== catB) {
                        return catA.localeCompare(catB);
                      }
                      const subA = (a.SubCategory || '').toLowerCase();
                      const subB = (b.SubCategory || '').toLowerCase();
                      return subA.localeCompare(subB);
                    });
                  return (
                    <div style={{ marginTop: '1.5rem', padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '8px', backgroundColor: 'var(--zebra-bg)' }}>

                      {/* Standalone Searchable Dropdown selector field right above the table */}
                      <div style={{ marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', maxWidth: '360px' }}>
                        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Filter Application</label>
                        <SearchableDropdown
                          options={(applications || []).map(app => ({ id: app.ProjectID, name: app.ProjectName }))}
                          value={selectedAppForClassifications ? String(selectedAppForClassifications.ProjectID) : ''}
                          onChange={(val) => {
                            const matched = (applications || []).find(app => String(app.ProjectID) === String(val));
                            setSelectedAppForClassifications(matched || null);
                          }}
                          placeholder="Select Application..."
                        />
                      </div>

                      {/* Inline search and ticket type filter panel */}
                      <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--zebra-bg)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 200px' }}>
                          <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Search Category / Sub-classification</label>
                          <input
                            type="text"
                            placeholder="Search by Category or Sub-classification..."
                            value={classSearch}
                            onChange={(e) => setClassSearch(e.target.value)}
                            style={{
                              padding: '0.35rem 0.5rem',
                              fontSize: '0.8125rem',
                              border: '1px solid var(--border-color)',
                              borderRadius: '4px',
                              background: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                              boxSizing: 'border-box',
                              width: '100%'
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Ticket Type</label>
                          <select
                            value={classTicketTypeFilter}
                            onChange={(e) => setClassTicketTypeFilter(e.target.value)}
                            style={{ padding: '0.3rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                          >
                            <option value="All">All</option>
                            <option value="Incident Request">Incident Request</option>
                            <option value="Service Request">Service Request</option>
                          </select>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <h4 style={{ margin: 0, fontWeight: 700 }}>Classifications linked to: {selectedAppForClassifications.ProjectName}</h4>
                        <button
                          onClick={() => {
                            setModalCatAppID(String(selectedAppForClassifications.ProjectID));
                            setAssetModalType('Category');
                            setShowAssetModal(true);
                          }}
                          className="btn btn-secondary"
                          style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                        >
                          <Plus size={12} /> Add Classification
                        </button>
                      </div>
                      <div style={{ width: '100%', overflowX: 'auto', display: 'block', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--bg-surface)' }}>
                        <table className="managed-grid-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '600px' }}>
                          <thead>
                            <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                              <th style={{ width: '130px' }}>Category</th>
                              <th style={{ width: '130px' }}>Ticket Type</th>
                              <th style={{ width: '180px' }}>Subcategory</th>
                              <th style={{ width: '200px' }}>SLA Priorities (Basic / Moderate / Severe)</th>
                              <th style={{ width: '120px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredAndSortedClassifications.length === 0 ? (
                              <tr>
                                <td colSpan={5} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                                  No active classifications registered for this application.
                                </td>
                              </tr>
                            ) : (
                              filteredAndSortedClassifications.map(c => (
                                <tr key={c.ClassificationID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                                  <td style={{ fontWeight: 600 }}>{c.Category}</td>
                                  <td style={{ fontSize: '0.8125rem' }}>{getNormalizedTicketType(c.TicketType)}</td>
                                  <td>{c.SubCategory}</td>
                                  <td style={{ fontSize: '0.78rem' }}>
                                    <span style={{ color: '#10b981' }}>{c.SLA_Basic_Mins}m</span> / <span style={{ color: '#f59e0b' }}>{c.SLA_Moderate_Mins}m</span> / <span style={{ color: '#ef4444' }}>{c.SLA_Severe_Mins}m</span>
                                  </td>
                                  <td style={{ textAlign: 'right', paddingRight: '1rem', whiteSpace: 'nowrap' }}>
                                    <div style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                                      <button
                                        onClick={() => handleStartEditClassification(c)}
                                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem', display: 'inline-flex', alignItems: 'center' }}
                                        title="Edit classification"
                                      >
                                        <Edit size={14} style={{ color: 'var(--primary)' }} />
                                      </button>
                                      <button
                                        onClick={() => handleSoftDeleteClassification(c.ClassificationID)}
                                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem', transition: 'transform 0.15s' }}
                                        title="Soft Delete SLA classification path"
                                        onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.15)'}
                                        onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                                      >
                                        <Trash2 size={15} style={{ color: '#ef4444' }} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </div>

            </div>
          )}

          {adminTab === 'Infrastructure' && isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>

                <div style={{ padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '12px', backgroundColor: 'var(--zebra-bg)' }}>
                  <h3>Add New Location (Unit)</h3>
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    const val = e.target.unitName.value.trim();
                    try {
                      await handleAddUnit(val);
                      triggerTimedUIMessage('success', 'Location layout node appended.');
                      e.target.reset();
                    } catch (err) {
                      triggerTimedUIMessage('error', err.message);
                    }
                  }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                    <input type="text" name="unitName" placeholder="Location Name (e.g., Tokyo)" required style={{ padding: '0.55rem', border: '1px solid var(--border-color)', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
                    <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Add Location</button>
                  </form>
                </div>

                <div style={{ padding: '1.5rem', border: '1px solid var(--border-color)', borderRadius: '12px', backgroundColor: 'var(--zebra-bg)' }}>
                  <h3>Add New Department</h3>
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    const val = e.target.deptName.value.trim();
                    try {
                      await handleAddDepartment(val);
                      triggerTimedUIMessage('success', 'Department layout matrix appended.');
                      e.target.reset();
                    } catch (err) {
                      triggerTimedUIMessage('error', err.message);
                    }
                  }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                    <input type="text" name="deptName" placeholder="Department Name (e.g., Marketing)" required style={{ padding: '0.55rem', border: '1px solid var(--border-color)', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
                    <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Add Department</button>
                  </form>
                </div>

              </div>

              {/* Sub-Navigation Tabs */}
              <div className="sub-tab-picker-controls" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setInfraTab('units')}
                  className={`btn tab-btn ${infraTab === 'units' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8125rem' }}
                >
                  <span>📍Units</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInfraTab('departments')}
                  className={`btn tab-btn ${infraTab === 'departments' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8125rem' }}
                >
                  <span>🏢 Departments</span>
                </button>
              </div>

              {infraTab === 'units' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                  <h3 style={{ margin: 0 }}>Units</h3>
                  
                  <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--zebra-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 240px' }}>
                      <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Search Units</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Search by Location Unit Name..."
                          value={unitSearchQuery}
                          onChange={(e) => setUnitSearchQuery(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.35rem 0.5rem 0.35rem 1.8rem',
                            fontSize: '0.8125rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            boxSizing: 'border-box'
                          }}
                        />
                        <Search size={14} style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Profile Visibility Scope</label>
                      <select
                        value={unitVisibilityFilter}
                        onChange={(e) => setUnitVisibilityFilter(e.target.value)}
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                      >
                        <option value="Active Only">Active Only</option>
                        <option value="Deactivated Only">Deactivated Only</option>
                        <option value="All Records">All Records</option>
                      </select>
                    </div>

                    <button
                      onClick={() => {
                        setUnitSearchQuery('');
                        setUnitVisibilityFilter('Active Only');
                      }}
                      className="btn btn-secondary"
                      style={{ alignSelf: 'flex-end', padding: '0.35rem 0.75rem', fontSize: '0.8125rem', height: 'fit-content' }}
                    >
                      Clear
                    </button>
                  </div>

                  <div style={{ width: '100%', overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                    <table className="managed-grid-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '500px' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                          <th style={{ width: '100px' }}>Unit ID</th>
                          <th>Unit Name</th>
                          <th style={{ width: '150px' }}>Status</th>
                          <th style={{ width: '150px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUnits.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                              No units found matching search criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredUnits.map(u => (
                            <tr key={u.UnitID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                              <td style={{ fontWeight: 700 }}>#{u.UnitID}</td>
                              <td>{u.UnitName}</td>
                              <td>
                                <span style={{
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '9999px',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  background: u.IsActive === 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                  color: u.IsActive === 0 ? '#ef4444' : '#10b981',
                                  border: u.IsActive === 0 ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)'
                                }}>
                                  {u.IsActive === 0 ? 'Deactivated' : 'Active'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', paddingRight: '1rem' }}>
                                <button
                                  onClick={async () => {
                                    const actionText = u.IsActive === 0 ? 'activate' : 'deactivate';
                                    if (!window.confirm(`Are you sure you want to ${actionText} the unit: ${u.UnitName}?`)) return;
                                    try {
                                      const res = await fetch('http://localhost:5000/api/infrastructure/units/toggle', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ UnitID: u.UnitID })
                                      });
                                      if (res.ok) {
                                        syncAllCacheLayers();
                                        fetchUnitsAndDepartments();
                                        triggerTimedUIMessage('success', `Location unit ${actionText}d successfully.`);
                                      } else {
                                        triggerTimedUIMessage('error', 'Failed to toggle unit status.');
                                      }
                                    } catch (err) {
                                      console.error(err);
                                      triggerTimedUIMessage('error', 'Error calling status toggle endpoint.');
                                    }
                                  }}
                                  className="btn-close-ticket"
                                  style={{
                                    color: u.IsActive === 0 ? '#10b981' : '#ef4444',
                                    borderColor: u.IsActive === 0 ? '#10b981' : '#ef4444',
                                    background: 'transparent',
                                    border: '1px solid',
                                    borderRadius: '4px',
                                    padding: '0.25rem 0.5rem',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {u.IsActive === 0 ? 'Activate' : 'Deactivate'}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {infraTab === 'departments' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                  <h3 style={{ margin: 0 }}>Departments</h3>
                  
                  <div className="filter-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', backgroundColor: 'var(--zebra-bg)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: '1 1 240px' }}>
                      <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Search Departments</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Search by Department Name..."
                          value={deptSearchQuery}
                          onChange={(e) => setDeptSearchQuery(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '0.35rem 0.5rem 0.35rem 1.8rem',
                            fontSize: '0.8125rem',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            background: 'var(--bg-surface)',
                            color: 'var(--text-primary)',
                            boxSizing: 'border-box'
                          }}
                        />
                        <Search size={14} style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <label style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Profile Visibility Scope</label>
                      <select
                        value={deptVisibilityFilter}
                        onChange={(e) => setDeptVisibilityFilter(e.target.value)}
                        style={{ padding: '0.35rem 0.5rem', fontSize: '0.8125rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                      >
                        <option value="Active Only">Active Only</option>
                        <option value="Deactivated Only">Deactivated Only</option>
                        <option value="All Records">All Records</option>
                      </select>
                    </div>

                    <button
                      onClick={() => {
                        setDeptSearchQuery('');
                        setDeptVisibilityFilter('Active Only');
                      }}
                      className="btn btn-secondary"
                      style={{ alignSelf: 'flex-end', padding: '0.35rem 0.75rem', fontSize: '0.8125rem', height: 'fit-content' }}
                    >
                      Clear
                    </button>
                  </div>

                  <div style={{ width: '100%', overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                    <table className="managed-grid-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '500px' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                          <th style={{ width: '100px' }}>Dept ID</th>
                          <th>Dept Name</th>
                          <th style={{ width: '150px' }}>Status</th>
                          <th style={{ width: '150px', textAlign: 'right', paddingRight: '1rem' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDepartments.length === 0 ? (
                          <tr>
                            <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                              No departments found matching search criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredDepartments.map(d => (
                            <tr key={d.DepartmentID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                              <td style={{ fontWeight: 700 }}>#{d.DepartmentID}</td>
                              <td>{d.DepartmentName}</td>
                              <td>
                                <span style={{
                                  padding: '0.15rem 0.5rem',
                                  borderRadius: '9999px',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  background: d.IsActive === 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                                  color: d.IsActive === 0 ? '#ef4444' : '#10b981',
                                  border: d.IsActive === 0 ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)'
                                }}>
                                  {d.IsActive === 0 ? 'Deactivated' : 'Active'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', paddingRight: '1rem' }}>
                                <button
                                  onClick={async () => {
                                    const actionText = d.IsActive === 0 ? 'activate' : 'deactivate';
                                    if (!window.confirm(`Are you sure you want to ${actionText} the department: ${d.DepartmentName}?`)) return;
                                    try {
                                      const res = await fetch('http://localhost:5000/api/infrastructure/departments/toggle', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ DepartmentID: d.DepartmentID })
                                      });
                                      if (res.ok) {
                                        syncAllCacheLayers();
                                        fetchUnitsAndDepartments();
                                        triggerTimedUIMessage('success', `Department ${actionText}d successfully.`);
                                      } else {
                                        triggerTimedUIMessage('error', 'Failed to toggle department status.');
                                      }
                                    } catch (err) {
                                      console.error(err);
                                      triggerTimedUIMessage('error', 'Error calling status toggle endpoint.');
                                    }
                                  }}
                                  className="btn-close-ticket"
                                  style={{
                                    color: d.IsActive === 0 ? '#10b981' : '#ef4444',
                                    borderColor: d.IsActive === 0 ? '#10b981' : '#ef4444',
                                    background: 'transparent',
                                    border: '1px solid',
                                    borderRadius: '4px',
                                    padding: '0.25rem 0.5rem',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer'
                                  }}
                                >
                                  {d.IsActive === 0 ? 'Activate' : 'Deactivate'}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {adminTab === 'AuditLogs' && isAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Database size={16} />Audit Logs</h3>
                <button onClick={fetchDbAuditLogs} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8125rem' }}>Refresh Logs</button>
              </div>

              {/* 🗓️ Audit Logs Twin Date Filters & Export Button */}
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', backgroundColor: 'var(--bg-surface)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>From Date:</label>
                  <input
                    type="date"
                    value={auditFromDate}
                    onChange={(e) => setAuditFromDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '0.8rem' }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>To Date:</label>
                  <input
                    type="date"
                    value={auditToDate}
                    onChange={(e) => setAuditToDate(e.target.value)}
                    style={{ padding: '0.35rem 0.5rem', borderRadius: '4px', border: '1px solid var(--border-color)', background: 'var(--bg-app)', color: 'var(--text-primary)', fontSize: '0.8rem' }}
                  />
                </div>
                <button
                  onClick={() => { setAuditFromDate(''); setAuditToDate(''); }}
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                >
                  Clear Dates
                </button>
                <button
                  onClick={handleExportAuditLogsToExcel}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.4rem 0.8rem',
                    fontSize: '0.8125rem',
                    fontWeight: 'bold',
                    borderRadius: '6px',
                    background: '#10b981',
                    color: '#ffffff',
                    border: 'none',
                    height: 'fit-content',
                    cursor: 'pointer',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                    marginLeft: 'auto',
                    transition: 'background-color 0.2s ease'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#059669'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#10b981'; }}
                >
                  <span>📥 Export Audit Logs</span>
                </button>
              </div>

              <div style={{ width: '100%', overflowX: 'auto', display: 'block', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <table className="managed-grid-table audit-log-table" style={{ tableLayout: 'fixed', width: '100%', minWidth: '850px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-app)' }}>
                      <th style={{ width: '70px' }}>Log ID</th>
                      <th style={{ width: '160px' }}>Timestamp (IST)</th>
                      <th style={{ width: '120px' }}>Operator ID</th>
                      <th style={{ width: '150px' }}>Operator Name</th>
                      <th style={{ width: '180px' }}>Audit Event</th>
                      <th style={{ width: '320px' }}>Action details / Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No audit events logged in DB.</td>
                      </tr>
                    ) : (
                      (filteredAuditLogs || []).map(log => (
                        <tr key={log.AuditLogID} style={{ borderBottom: '1px solid var(--border-color-muted)' }}>
                          <td style={{ fontWeight: 700 }}>#{log.AuditLogID}</td>
                          <td style={{ fontFamily: 'monospace' }} className="monospace">{log.Timestamp}</td>
                          <td><strong>{log.EmpID}</strong></td>
                          <td>{log.OperatorName || 'System Service'}</td>
                          <td style={{ color: 'var(--primary)' }}>{log.EventType}</td>
                          <td style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'normal', wordBreak: 'break-word' }}>
                            {log.ActionDescription || 'N/A'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* 🚀 FIXED: Injected scroll chaining block modifiers and styling configurations inside showAssetModal tree */}
      {showAssetModal && (
        <div
          className="audit-modal-backdrop"
          onClick={() => setShowAssetModal(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
            overflowY: 'auto',
            padding: '2rem 0'
          }}
        >
          <div
            className="audit-modal-body"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '800px',
              maxWidth: '95vw',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '2.5rem',
              borderRadius: '12px',
              background: 'var(--bg-surface, #ffffff)',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Settings size={18} /> Deploy Application</span>
              <button onClick={() => setShowAssetModal(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>

            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', marginBottom: '1.5rem', gap: '0.25rem' }}>
              <button
                type="button"
                onClick={() => setAssetModalType('AppProfile')}
                style={{ padding: '0.5rem 1rem', border: 'none', background: assetModalType === 'AppProfile' ? 'var(--bg-app)' : 'transparent', borderBottom: assetModalType === 'AppProfile' ? '2px solid var(--primary)' : 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-primary)' }}
              >
                1. Add Application
              </button>
              <button
                type="button"
                onClick={() => setAssetModalType('Category')}
                style={{ padding: '0.5rem 1rem', border: 'none', background: assetModalType === 'Category' ? 'var(--bg-app)' : 'transparent', borderBottom: assetModalType === 'Category' ? '2px solid var(--primary)' : 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-primary)' }}
              >
                2. Add New Classification And Sub-Classiffication
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {assetModalType === 'AppProfile' ? (
                <form onSubmit={handleDeployAssetWorkspace} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Application Name *</label>
                      <input type="text" placeholder="e.g. Attendance Portal" value={modalAppName} onChange={(e) => setModalAppName(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Application URL </label>
                      <input type="url" placeholder="https://portal.example.com" value={modalAppURL} onChange={(e) => setModalAppURL(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Unit / Location *</label>
                      <select value={modalAppUnit} onChange={(e) => setModalAppUnit(e.target.value)} style={{ width: '100%', padding: '0.55rem' }}>
                        <option value="">-- Choose Unit --</option>
                        {(units || []).map(u => <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>)}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Department *</label>
                      <select value={modalAppDept} onChange={(e) => setModalAppDept(e.target.value)} style={{ width: '100%', padding: '0.55rem' }}>
                        <option value="">Choose Dept</option>
                        {(departments || []).map(d => <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Description Details</label>
                    <textarea placeholder="Description of Application" value={modalAppDesc} onChange={(e) => setModalAppDesc(e.target.value)} rows={3} style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                    <button type="button" onClick={() => setShowAssetModal(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                    <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Add Application</button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Excel Bulk Ingestion Hub */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'var(--zebra-bg, #f1f5f9)', padding: '1.25rem', borderRadius: '6px', border: '1px dashed var(--border-color, #cbd5e1)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary, #475569)' }}>Excel Bulk Ingestion Hub</div>

                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <a
                        href="http://localhost:5000/api/classifications/download-template"
                        download
                        className="btn btn-secondary"
                        style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-primary)', border: '1px solid var(--border-color)', padding: '0.45rem 0.8rem', fontSize: '0.8125rem', background: 'var(--bg-surface)' }}
                      >
                        <Download size={14} />
                        <span>Download Template</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          if (fileInputRef.current) {
                            fileInputRef.current.click();
                          }
                        }}
                        className="btn btn-secondary"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          cursor: 'pointer',
                          padding: '0.45rem 0.8rem',
                          fontSize: '0.8125rem',
                          background: 'var(--bg-surface)'
                        }}
                      >
                        <Upload size={14} />
                        <span>{bulkImportFile ? 'Change Excel File' : 'Select Excel File'}</span>
                      </button>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={(e) => setBulkImportFile(e.target.files[0] || null)}
                        accept=".xlsx, .xls"
                        style={{ display: 'none' }}
                      />

                      {bulkImportFile && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(99, 102, 241, 0.1)', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-primary)', fontWeight: 500 }}>{bulkImportFile.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setBulkImportFile(null);
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, color: 'var(--text-secondary)' }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        onClick={handleBulkImportExcel}
                        disabled={!bulkImportFile}
                        className="btn btn-primary"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          cursor: !bulkImportFile ? 'not-allowed' : 'pointer',
                          padding: '0.55rem 1rem',
                          fontSize: '0.8125rem',
                          opacity: !bulkImportFile ? 0.5 : 1
                        }}
                      >
                        <Upload size={14} />
                        <span>Upload Bulk Data</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '0.5rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>Or Add Classification Manually</div>
                    <form onSubmit={handleDeployAssetWorkspace} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Application Name</label>
                        <select value={modalCatAppID} onChange={(e) => setModalCatAppID(e.target.value)} required style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                          <option value="">-- Select Application --</option>
                          {(applications || []).map(app => <option key={app.ProjectID} value={app.ProjectID}>{app.ProjectName}</option>)}
                        </select>
                      </div>

                      <div className="form-group" style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Ticket Type</label>
                        <select value={classificationTicketType} onChange={(e) => setClassificationTicketType(e.target.value)} required style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                          <option value="">-- Select Ticket Type --</option>
                          <option value="Incident Request">Incident Request</option>
                          <option value="Service Request">Service Request</option>
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Category Name *</label>
                          <input type="text" placeholder="e.g. Software" value={modalCatName} onChange={(e) => setModalCatName(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Sub-Classification</label>
                          <input type="text" placeholder="e.g. DB Access Denied" value={modalCatSubName} onChange={(e) => setModalCatSubName(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#10b981', marginBottom: '0.25rem' }}>Basic SLA (Mins) *</label>
                          <input type="number" min="1" value={modalSlaBasic} onChange={(e) => setModalSlaBasic(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(22, 163, 74, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#f59e0b', marginBottom: '0.25rem' }}>Moderate SLA (Mins) *</label>
                          <input type="number" min="1" value={modalSlaModerate} onChange={(e) => setModalSlaModerate(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(245, 158, 11, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', marginBottom: '0.25rem' }}>Severe SLA (Mins) *</label>
                          <input type="number" min="1" value={modalSlaSevere} onChange={(e) => setModalSlaSevere(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(239, 68, 68, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                        <button type="button" onClick={() => setShowAssetModal(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                        <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Deploy  Specification</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ticket trace overlay dialog */}
      {selectedAuditTicket && (
        <div className="audit-modal-backdrop" onClick={() => setSelectedAuditTicket(null)}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '450px', padding: '1.5rem', borderRadius: '12px' }}>
            {!selectedAuditTicket || !selectedAuditTicket.TicketID ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyCenter: 'center', height: '200px', gap: '0.5rem' }}>
                <Clock className="animate-spin text-primary" size={24} />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Loading ticket details trace...</span>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}><Ticket size={16} /> Ticket #{selectedAuditTicket?.TicketID} Detail Trace</span>
                  <button onClick={() => setSelectedAuditTicket(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={16} /></button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Raiser:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.RaisedByName} ({selectedAuditTicket?.RaisedByID})</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Ticket Type:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.TicketType || 'Service Request'}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Location / Unit:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.Unit || 'Headquarters'}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Department:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.Department || 'IT Support'}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Application:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.ApplicationTool}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Category Path:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.IssueCategory} / {selectedAuditTicket?.IssueSubCategory}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Assigned By:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.AssignedByName || 'Auto / Self'}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Start Time:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{formatTimestamp(selectedAuditTicket?.AssignedAt)}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Closed by:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.ClosedByName || 'Still Open'}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Close Time:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{formatTimestamp(selectedAuditTicket?.ClosedAt)}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Paused Time:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace' }}>{selectedAuditTicket?.TotalPausedMinutes || 0} Minutes</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9', backgroundColor: 'rgba(99, 102, 241, 0.05)' }}>
                  <span style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.8125rem', paddingLeft: '0.25rem' }}>Net Processing Time:</span>
                  <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontFamily: 'monospace', fontWeight: 700, paddingRight: '0.25rem' }}>
                    {/* 💡 Dynamically parse and format the backend value payload mapping */}
                    {(() => {
                      const netMins = selectedAuditTicket?.NetProcessingMinutes || 0;
                      const hrs = Math.floor(netMins / 60);
                      const mins = netMins % 60;
                      return `${netMins} Minutes (${hrs}h ${mins}m)`;
                    })()}
                  </span>
                </div>

                {selectedAuditTicket?.ResolutionRemarks && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                    <span style={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Resolution Remarks:</span>
                    <span style={{ color: '#0f172a', fontSize: '0.8125rem', fontStyle: 'italic', background: 'var(--bg-app)', padding: '0.5rem', borderRadius: '4px', whiteSpace: 'normal', wordBreak: 'break-word' }}>{selectedAuditTicket?.ResolutionRemarks}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Resolution Remarks Modal Dialog */}
      {showCloseModal && (
        <div className="audit-modal-backdrop" onClick={() => setShowCloseModal(false)}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '500px', maxWidth: '95vw', padding: '2.5rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700 }}>Resolve Ticket - Solution Description Details</span>
              <button onClick={() => setShowCloseModal(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={submitCloseTicket} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Resolution Remarks / Actions Taken *</label>
                <textarea
                  value={resolutionRemarks}
                  onChange={(e) => setResolutionRemarks(e.target.value)}
                  placeholder="Provide unique runtime tracking symptom labels or action summaries..."
                  required
                  style={{ width: '100%', height: '100px', padding: '0.5rem', boxSizing: 'border-box', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button type="button" onClick={() => setShowCloseModal(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Submit Resolution</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Application Profile Modal */}
      {showEditAppModal && editingApp && (
        <div className="audit-modal-backdrop" onClick={() => { setShowEditAppModal(false); setEditingApp(null); }}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '600px', maxWidth: '95vw', padding: '2.5rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Settings size={18} /> Edit Application Profile</span>
              <button onClick={() => { setShowEditAppModal(false); setEditingApp(null); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleUpdateApp} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Application Name *</label>
                  <input type="text" required placeholder="e.g. Attendance Portal" value={editAppName} onChange={(e) => setEditAppName(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Application URL </label>
                  <input type="url" placeholder="https://portal.example.com" value={editAppURL} onChange={(e) => setEditAppURL(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Unit / Location *</label>
                  <select required value={editAppUnit} onChange={(e) => setEditAppUnit(e.target.value)} style={{ width: '100%', padding: '0.55rem' }}>
                    <option value="">-- Choose Unit --</option>
                    {(units || []).map(u => <option key={u.UnitID} value={u.UnitID}>{u.UnitName}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Department *</label>
                  <select required value={editAppDept} onChange={(e) => setEditAppDept(e.target.value)} style={{ width: '100%', padding: '0.55rem' }}>
                    <option value="">Choose Dept</option>
                    {(departments || []).map(d => <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Description Details</label>
                <textarea placeholder="Description of Application" value={editAppDesc} onChange={(e) => setEditAppDesc(e.target.value)} rows={3} style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button type="button" onClick={() => { setShowEditAppModal(false); setEditingApp(null); }} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Classification Mapping Modal */}
      {showEditClassModal && editingClass && (
        <div className="audit-modal-backdrop" onClick={() => { setShowEditClassModal(false); setEditingClass(null); }}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '600px', maxWidth: '95vw', padding: '2.5rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Settings size={18} /> Edit Classification Mapping</span>
              <button onClick={() => { setShowEditClassModal(false); setEditingClass(null); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleUpdateClassification} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Ticket Type *</label>
                <select value={editClassTicketType} onChange={(e) => setEditClassTicketType(e.target.value)} required style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                  <option value="Incident Request">Incident Request</option>
                  <option value="Service Request">Service Request</option>
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Category Name *</label>
                  <input type="text" placeholder="e.g. Software" value={editClassCatName} onChange={(e) => setEditClassCatName(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Sub-Classification *</label>
                  <input type="text" placeholder="e.g. DB Access Denied" value={editClassSubCatName} onChange={(e) => setEditClassSubCatName(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#10b981', marginBottom: '0.25rem' }}>Basic SLA (Mins) *</label>
                  <input type="number" min="1" value={editClassSlaBasic} onChange={(e) => setEditClassSlaBasic(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(22, 163, 74, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#f59e0b', marginBottom: '0.25rem' }}>Moderate SLA (Mins) *</label>
                  <input type="number" min="1" value={editClassSlaModerate} onChange={(e) => setEditClassSlaModerate(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(245, 158, 11, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#ef4444', marginBottom: '0.25rem' }}>Severe SLA (Mins) *</label>
                  <input type="number" min="1" value={editClassSlaSevere} onChange={(e) => setEditClassSlaSevere(e.target.value)} required style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', backgroundColor: 'rgba(239, 68, 68, 0.08)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button type="button" onClick={() => { setShowEditClassModal(false); setEditingClass(null); }} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Account Popup Modal (Feature 4) */}
      {showEditUserModal && editingUser && (
        <div className="audit-modal-backdrop" onClick={() => { setShowEditUserModal(false); setEditingUser(null); }}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '600px', maxWidth: '95vw', padding: '2.5rem', borderRadius: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><User size={18} /> Edit User Account</span>
              <button onClick={() => { setShowEditUserModal(false); setEditingUser(null); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleUpdateUser} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Full Name *</label>
                  <input type="text" required value={editUserName} onChange={(e) => setEditUserName(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Email Address *</label>
                  <input type="email" required value={editUserEmail} onChange={(e) => setEditUserEmail(e.target.value)} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Employee ID</label>
                  <input type="text" disabled value={editingUser.EmpID} style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box', background: 'var(--bg-app)', cursor: 'not-allowed' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>System Role *</label>
                  <select required value={editUserRole} onChange={(e) => setEditUserRole(e.target.value)} style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                    <option value="user">User</option>
                    <option value="team member">Team Member</option>
                    <option value="application support manager">Application Support Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Applications</label>
                  <div className="table-overflow-visible" style={{ position: 'relative' }}>
                    <CheckboxMultiSelector
                      options={(applications || []).map(app => ({ id: app.ProjectID, name: app.ProjectName }))}
                      selectedValues={editSelectedPIDs}
                      onChange={setEditSelectedPIDs}
                      placeholder="Select Apps"
                    />
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Units / Locations</label>
                  <div className="table-overflow-visible" style={{ position: 'relative' }}>
                    <CheckboxMultiSelector
                      options={(units || []).map(u => ({ id: u.UnitID, name: u.UnitName }))}
                      selectedValues={editSelectedUnits}
                      onChange={setEditSelectedUnits}
                      placeholder="Select Units"
                    />
                  </div>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Departments</label>
                <div className="table-overflow-visible" style={{ position: 'relative' }}>
                  <CheckboxMultiSelector
                    options={(departments || []).map(d => ({ id: d.DepartmentID, name: d.DepartmentName }))}
                    selectedValues={editSelectedDepts}
                    onChange={setEditSelectedDepts}
                    placeholder="Select Depts"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button type="button" onClick={() => { setShowEditUserModal(false); setEditingUser(null); }} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register New User Profile Modal (Feature 4) */}
      {showAddUserModal && (
        <div className="audit-modal-backdrop" onClick={() => setShowAddUserModal(false)}>
          <div className="audit-modal-body" onClick={(e) => e.stopPropagation()} style={{ width: '600px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', padding: '2.5rem', borderRadius: '12px', background: 'var(--bg-surface, #ffffff)', position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}><User size={18} /> Register New Employee Profile</span>
              <button onClick={() => setShowAddUserModal(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            
            <form onSubmit={localHandleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Employee ID *</label>
                  <input type="text" name="empId" required placeholder="EmpID (e.g. EMP001)" style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Full Name *</label>
                  <input type="text" name="name" required placeholder="Full Name" style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Email Address *</label>
                  <input type="email" name="email" required placeholder="Email Address" style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Password *</label>
                  <input type="password" name="password" required placeholder="Password" style={{ width: '100%', padding: '0.55rem', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>System Role *</label>
                  <select name="role" value={registrationRole} onChange={(e) => setRegistrationRole(e.target.value)} style={{ width: '100%', padding: '0.55rem', background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '4px' }}>
                    <option value="user">User</option>
                    <option value="team member">Team Member</option>
                    <option value="application support manager">Application Support Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  {(registrationRole === 'user' || registrationRole === 'normal users') && (
                    <>
                      <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.35rem' }}>Department *</label>
                      <select name="dept" required style={{ width: '100%', padding: '0.55rem' }}>
                        <option value="">Choose Department</option>
                        {(departments || []).map(d => (
                          <option key={d.DepartmentID} value={d.DepartmentName}>{d.DepartmentName}</option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              </div>

              {registrationRole !== 'user' && registrationRole !== 'normal users' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', background: 'var(--bg-app)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                  <CheckboxMultiSelector
                    label="Assign Unit"
                    options={(units || []).map(u => ({ id: u.UnitID, name: u.UnitName }))}
                    selectedValues={creationSelectedUnits}
                    onChange={setCreationSelectedUnits}
                    placeholder="Select Units"
                  />
                  <CheckboxMultiSelector
                    label="Assign Department"
                    options={(departments || []).map(d => ({ id: d.DepartmentID, name: d.DepartmentName }))}
                    selectedValues={creationSelectedDepts}
                    onChange={setCreationSelectedDepts}
                    placeholder="Select Departments"
                  />
                  <CheckboxMultiSelector
                    label="Assign Application"
                    options={(applications || []).map(app => ({ id: app.ProjectID, name: app.ProjectName }))}
                    selectedValues={creationSelectedPIDs}
                    onChange={setCreationSelectedPIDs}
                    placeholder="Select Applications"
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button type="button" onClick={() => setShowAddUserModal(false)} className="btn btn-secondary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '0.55rem 1.25rem', fontSize: '0.85rem' }}>Register Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed side drawer panel */}
      <div className={`drawer-overlay ${selectedTicket ? 'active' : ''}`} onClick={() => setSelectedTicket(null)}></div>
      <div className={`drawer-panel ${selectedTicket ? 'active' : ''}`}>
        {selectedTicket && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #cbd5e1', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>Ticket Details — #{selectedTicket.TicketID}</h3>
                <X size={16} style={{ cursor: 'pointer' }} onClick={() => setSelectedTicket(null)} />
              </div>
              <p><strong>App Profile Node:</strong> {selectedTicket.ApplicationTool}</p>
              <p><strong>Ticket Type:</strong> {selectedTicket.TicketType || 'Service Request'}</p>
              <p><strong>Classification Matrix:</strong> {selectedTicket.IssueCategory} / {selectedTicket.IssueSubCategory}</p>
              <p><strong>Current Active Phase:</strong> {selectedTicket.Status}</p>
              <p><strong>SLA Resolution Limit:</strong> {formatTimestamp(selectedTicket.SLA_ResolutionDeadline)}</p>
              <div style={{ marginTop: '1rem' }}>
                <strong>Complete Issue Description:</strong>
                <div style={{ background: '#f8fafc', padding: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '4px', marginTop: '0.25rem', fontStyle: 'italic', fontSize: '0.82rem', whiteSpace: 'normal', wordBreak: 'break-word', color: '#334155' }}>
                  {selectedTicket.Description}
                </div>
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