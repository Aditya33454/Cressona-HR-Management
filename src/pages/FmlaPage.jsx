// Provides the FMLA overview, case register, validation queue, and notification views.
// Handles case entry, review state, employee-linked details, filtering, and CSV/print exports.
import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDownToLine, CalendarDays, Check, ChevronDown, ChevronUp, Clock3, FileText, Mail, Plus, Printer, Search, ShieldCheck, X } from "lucide-react";
import { newRecordId, SITE_LOCATION } from "../data/initialRecords.js";
import { Button, PageHeader, StatGrid, StatusPill } from "../components/Primitives.jsx";
import { useRecords } from "../state/RecordsContext.jsx";

const PAGE_SIZE = 10;
const CLAIM_STATUSES = ["Pending Validation", "Validated", "Active", "Approved", "Denied", "Expired", "Closed"];
const LEAVE_TYPES = ["Intermittent FMLA", "Continuous FMLA", "Reduced Schedule FMLA"];
const RELATIONSHIPS = ["Self", "Spouse", "Child", "Parent", "Other"];
const REASONS = ["Employee medical", "Family care", "Bonding", "Military caregiver", "Qualifying exigency", "Other"];
const COLUMNS = [
  { key: "status", label: "Status" },
  { key: "claimId", label: "Claim ID" },
  { key: "startDate", label: "Start Date" },
  { key: "endDate", label: "End Date" },
  { key: "leaveType", label: "Leave Type" },
  { key: "reason", label: "Leave Reason" },
  { key: "relationship", label: "Relationship" },
  { key: "frequencyDuration", label: "Frequency Duration" },
  { key: "signedLetter", label: "Signed Letter" },
  { key: "vacationAvailable", label: "Vacation Available" },
];

const EMPTY_DRAFT = {
  employeeId: "",
  claimId: "",
  status: "Pending Validation",
  leaveType: "Intermittent FMLA",
  reason: "",
  relationship: "Self",
  startDate: "",
  endDate: "",
  frequencyDuration: "",
  estimatedHoursPerOccurrence: "",
  maximumAllowedTime: "",
  approvalDate: "",
  certificationExpirationDate: "",
  prudentialCaseNumber: "",
  department: "",
  position: "",
  supervisor: "",
  workLocation: SITE_LOCATION,
  notes: "",
  signedLetter: "",
  supportingDocuments: [],
  certificationDocuments: [],
};

function getEmployeeName(employee) {
  if (!employee) return "Employee not found";
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.id;
}

function employeeForRecord(record, employees) {
  return employees.find((employee) => employee.id === record.employeeId);
}

function getSupervisorName(employee, employees) {
  const supervisorId = employee?.supervisorEmployeeId || employee?.managerEmployeeId;
  const supervisor = employees.find((candidate) => candidate.id === supervisorId);
  return supervisor ? getEmployeeName(supervisor) : employee?.managerName || employee?.supervisorName || "";
}

function isAwaitingValidation(record) {
  return record.validationRequired === true
    || (record.source === "Prudential Email" || record.source === "Prudential email")
      && record.validationStatus !== "Validated";
}

function claimStatus(record) {
  return record.status === "Pending review" ? "Pending Validation" : record.status || "Active";
}

function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(date);
}

function dateWithinNext30Days(value, today) {
  if (!value) return false;
  const target = new Date(`${value}T00:00:00`);
  const end = new Date(today);
  end.setDate(end.getDate() + 30);
  return target >= today && target <= end;
}

function normalizeRecord(record) {
  return {
    ...record,
    claimId: record.claimId || record.id,
    frequencyDuration: record.frequencyDuration || record.frequency || "",
    signedLetter: record.signedLetter || "",
    vacationAvailable: record.vacationAvailable ?? "",
    relationship: record.relationship || "",
    status: claimStatus(record),
  };
}

function quoteCsv(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function exportCsv(records) {
  const lines = [
    COLUMNS.map((column) => quoteCsv(column.label)).join(","),
    ...records.map((record) => {
      return [
        claimStatus(record),
        record.claimId || record.id,
        record.startDate,
        record.endDate,
        record.leaveType,
        record.reason,
        record.relationship,
        record.frequencyDuration || record.frequency,
        record.signedLetter || record.signedLetterFiles?.length ? "Yes" : "No",
        record.vacationAvailable,
      ].map(quoteCsv).join(",");
    }),
  ];
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `fmla-filtered-cases-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function printRecords(records) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  const headings = COLUMNS.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("");
  const body = records.map((record) => `<tr>${COLUMNS.map(({ key }) => {
    const value = key === "claimId" ? record.claimId || record.id
      : key === "status" ? claimStatus(record)
        : key === "signedLetter" ? (record.signedLetter ? "Yes" : "No")
          : key === "startDate" || key === "endDate" ? dateLabel(record[key])
            : key === "frequencyDuration" ? record.frequencyDuration || record.frequency
              : record[key];
    return `<td>${escapeHtml(value || "—")}</td>`;
  }).join("")}</tr>`).join("");
  printWindow.document.write(`<!doctype html><html><head><title>FMLA case register</title><style>
    body{font:12px Arial,sans-serif;color:#111;padding:24px}h1{font-size:20px}p{color:#555}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:7px;text-align:left}
    th{background:#eee} @media print{body{padding:0}}
  </style></head><body><h1>Intermittent FMLA case register</h1>
    <p>Filtered results · ${records.length} ${records.length === 1 ? "case" : "cases"} · ${new Date().toLocaleDateString()}</p>
    <table><thead><tr>${headings}</tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=()=>window.print();</script></body></html>`);
  printWindow.document.close();
  return true;
}

function InputField({ label, value, onChange, type = "text", required = false, options, placeholder, readOnly = false, help }) {
  return (
    <label className="fmla-field">
      <span>{label}{required && <i aria-hidden="true"> *</i>}</span>
      {options ? (
        <select value={value ?? ""} onChange={(event) => onChange(event.target.value)} required={required} disabled={readOnly}>
          {options.map((option) => typeof option === "string"
            ? <option value={option} key={option}>{option || "Select"}</option>
            : <option value={option.value} key={option.value}>{option.label}</option>)}
        </select>
      ) : type === "textarea" ? (
        <textarea value={value ?? ""} onChange={(event) => onChange(event.target.value)} required={required} readOnly={readOnly} rows={3} placeholder={placeholder} />
      ) : (
        <input type={type} value={value ?? ""} onChange={(event) => onChange(event.target.value)} required={required} readOnly={readOnly} placeholder={placeholder} />
      )}
      {help && <small>{help}</small>}
    </label>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div className="dialog-backdrop fmla-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`dialog fmla-dialog${wide ? " fmla-dialog--wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="dialog-header">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

function FmlaForm({ draft, setDraft, employees, onSubmit, onCancel, editing }) {
  const selectedEmployee = employees.find((employee) => employee.id === draft.employeeId);
  const employeeOptions = [{ value: "", label: "Select an employee" }, ...employees.map((employee) => ({
    value: employee.id,
    label: `${getEmployeeName(employee)} · ${employee.id}`,
  }))];
  const setField = (field) => (value) => setDraft((current) => ({ ...current, [field]: value }));
  const setEmployee = (employeeId) => {
    const employee = employees.find((item) => item.id === employeeId);
    setDraft((current) => ({
      ...current,
      employeeId,
      department: employee?.department || "",
      position: employee?.jobTitle || employee?.positionTitle || "",
      supervisor: getSupervisorName(employee, employees),
      workLocation: SITE_LOCATION,
    }));
  };
  const filesChanged = (field, files) => setDraft((current) => ({
    ...current,
    [field]: [...new Set([...(current[field] || []), ...Array.from(files, (file) => file.name)])],
  }));

  return (
    <form className="fmla-form" onSubmit={onSubmit}>
      <div className="fmla-form-grid">
        <section className="fmla-form-section">
          <h3>Employee information</h3>
          <div className="fmla-fields">
            <InputField label="Employee" value={draft.employeeId} onChange={setEmployee} options={employeeOptions} required />
            <InputField label="Employee name" value={selectedEmployee ? getEmployeeName(selectedEmployee) : draft.employeeName || ""} onChange={() => {}} readOnly />
            <InputField label="Department" value={draft.department} onChange={setField("department")} />
            <InputField label="Position" value={draft.position} onChange={setField("position")} />
            <InputField label="Supervisor" value={draft.supervisor} onChange={setField("supervisor")} />
            <InputField label="Work location" value={SITE_LOCATION} onChange={() => {}} readOnly />
          </div>
        </section>

        <section className="fmla-form-section">
          <h3>FMLA case information</h3>
          <div className="fmla-fields">
            <InputField label="Claim ID" value={draft.claimId} onChange={setField("claimId")} required />
            <InputField label="Status" value={draft.status} onChange={setField("status")} options={CLAIM_STATUSES.filter((status) => status !== "Validated")} required />
            <InputField label="Leave type" value={draft.leaveType} onChange={setField("leaveType")} options={LEAVE_TYPES} required />
            <InputField label="Leave reason" value={draft.reason} onChange={setField("reason")} options={["", ...REASONS]} required />
            <InputField label="Relationship" value={draft.relationship} onChange={setField("relationship")} options={RELATIONSHIPS} required />
            <InputField label="Start date" type="date" value={draft.startDate} onChange={setField("startDate")} required />
            <InputField label="End date" type="date" value={draft.endDate} onChange={setField("endDate")} />
            <InputField label="Frequency / duration" value={draft.frequencyDuration} onChange={setField("frequencyDuration")} placeholder="e.g. 2 days per week" />
            <InputField label="Estimated hours per occurrence" type="number" value={draft.estimatedHoursPerOccurrence} onChange={setField("estimatedHoursPerOccurrence")} />
            <InputField label="Maximum allowed time" value={draft.maximumAllowedTime} onChange={setField("maximumAllowedTime")} placeholder="e.g. 480 hours" />
            <InputField label="Approval date" type="date" value={draft.approvalDate} onChange={setField("approvalDate")} />
            <InputField label="Certification expiration" type="date" value={draft.certificationExpirationDate || draft.certificationDue} onChange={setField("certificationExpirationDate")} />
            <InputField label="Prudential case number" value={draft.prudentialCaseNumber} onChange={setField("prudentialCaseNumber")} />
            <InputField label="Vacation available" value={draft.vacationAvailable} onChange={setField("vacationAvailable")} placeholder="e.g. 40 hours" />
          </div>
        </section>

        <section className="fmla-form-section">
          <h3>Documentation</h3>
          <p className="fmla-prototype-note">Files are selected for this browser prototype only. Secure document upload and storage require a backend service.</p>
          <div className="fmla-fields">
            <label className="fmla-field"><span>Upload signed letter</span><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={(event) => filesChanged("signedLetterFiles", event.target.files)} /><small>{draft.signedLetterFiles?.join(", ") || draft.signedLetter || "No file selected"}</small></label>
            <label className="fmla-field"><span>Supporting documents</span><input type="file" multiple onChange={(event) => filesChanged("supportingDocuments", event.target.files)} /><small>{draft.supportingDocuments?.join(", ") || "No files selected"}</small></label>
            <label className="fmla-field"><span>Certification documents</span><input type="file" multiple onChange={(event) => filesChanged("certificationDocuments", event.target.files)} /><small>{draft.certificationDocuments?.join(", ") || "No files selected"}</small></label>
            <InputField label="Notes / comments" type="textarea" value={draft.notes} onChange={setField("notes")} />
          </div>
        </section>
      </div>
      <footer className="fmla-dialog-actions">
        <Button type="button" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" icon={Check}>{editing ? "Save changes" : "Create case"}</Button>
      </footer>
    </form>
  );
}

export default function FmlaPage() {
  const { records, storageError, addRecord, updateRecord } = useRecords();
  const location = useLocation();
  const navigate = useNavigate();
  const view = location.pathname === "/fmla/cases"
    ? "cases"
    : location.pathname === "/fmla/validation"
      ? "validation"
      : location.pathname === "/fmla/notifications"
        ? "notifications"
        : "overview";
  const viewTitles = {
    overview: ["FMLA Overview", "A focused view of cases and items needing HR attention."],
    cases: ["FMLA Case Register", "Search, review, and manage all FMLA case records."],
    validation: ["Validation Queue", "Review and validate records awaiting HR approval."],
    notifications: ["FMLA Notifications", "Review expiration, document, and validation alerts."],
  };
  const [title, subtitle] = viewTitles[view];
  const employees = records.employees;
  const cases = useMemo(() => records.fmla.map(normalizeRecord), [records.fmla]);
  const today = new Date();
  const todayString = today.toISOString().slice(0, 10);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortKey, setSortKey] = useState("startDate");
  const [sortDirection, setSortDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [detailId, setDetailId] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const validationPending = (record) => isAwaitingValidation(record);
  const activeCases = cases.filter((record) => ["Active", "Approved"].includes(claimStatus(record)) && /intermittent/i.test(record.leaveType || ""));
  const pendingCases = cases.filter(validationPending);
  const expiringCases = cases.filter((record) => dateWithinNext30Days(record.certificationExpirationDate || record.certificationDue, today));
  const expiredCases = cases.filter((record) => claimStatus(record) === "Expired" || ((record.certificationExpirationDate || record.certificationDue) && (record.certificationExpirationDate || record.certificationDue) < todayString && !["Closed", "Denied", "Expired"].includes(claimStatus(record))));
  const importedToday = cases.filter((record) => (record.source === "Prudential Email" || record.source === "Prudential email") && record.intakeDate === todayString);
  const closedCases = cases.filter((record) => claimStatus(record) === "Closed");
  const openCases = cases.filter((record) => !["Closed", "Denied", "Expired"].includes(claimStatus(record)));
  const stats = [
    { label: "Active intermittent cases", value: activeCases.length, note: "Active and approved claims", icon: ShieldCheck },
    { label: "Pending validation", value: pendingCases.length, note: "Requires HR review", tone: "amber", icon: AlertTriangle },
    { label: "Expiring within 30 days", value: expiringCases.length, note: "Certification expiration", tone: "amber", icon: CalendarDays },
    { label: "Expired cases", value: expiredCases.length, note: "Claim or certification expired", tone: "red", icon: Clock3 },
    { label: "Prudential imports today", value: importedToday.length, note: "No mailbox connection configured", icon: Mail },
    { label: "Open claims", value: openCases.length, note: "Excludes closed, denied, expired", icon: FileText },
    { label: "Closed claims", value: closedCases.length, note: "Historical case records", icon: Check },
  ];

  const filteredCases = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return cases.filter((record) => {
      const employee = employeeForRecord(record, employees);
      const searchable = [
        record.employeeId,
        getEmployeeName(employee),
        employee?.firstName,
        employee?.lastName,
        employee?.email,
        record.claimId,
        record.id,
        claimStatus(record),
      ].filter(Boolean).join(" ").toLowerCase();
      const start = record.startDate || "";
      return (view !== "validation" || validationPending(record))
        && (!normalizedQuery || searchable.includes(normalizedQuery))
        && (view === "validation" || !statusFilter || claimStatus(record) === statusFilter)
        && (!dateFrom || start >= dateFrom)
        && (!dateTo || start <= dateTo);
    }).sort((left, right) => {
      const a = sortKey === "status" ? claimStatus(left) : left[sortKey] || left[sortKey === "claimId" ? "id" : sortKey] || "";
      const b = sortKey === "status" ? claimStatus(right) : right[sortKey] || right[sortKey === "claimId" ? "id" : sortKey] || "";
      const comparison = String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [cases, employees, query, statusFilter, dateFrom, dateTo, sortKey, sortDirection, view]);
  const pageCount = Math.max(1, Math.ceil(filteredCases.length / PAGE_SIZE));
  const visiblePage = Math.min(page, pageCount);
  const visibleCases = filteredCases.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE);
  const detail = cases.find((record) => record.id === detailId);
  const detailEmployee = detail && employeeForRecord(detail, employees);
  const alerts = [
    ...importedToday.map((record) => ({ id: `import-${record.id}`, label: `New Prudential import received: ${record.claimId || record.id}`, detail: getEmployeeName(employeeForRecord(record, employees)), severity: "warning", recordId: record.id })),
    ...pendingCases.map((record) => ({ id: `validation-${record.id}`, label: `${record.claimId || record.id} needs validation`, detail: getEmployeeName(employeeForRecord(record, employees)), severity: "warning", recordId: record.id })),
    ...expiredCases.map((record) => ({ id: `expired-${record.id}`, label: `${record.claimId || record.id} has an expired certification or claim`, detail: getEmployeeName(employeeForRecord(record, employees)), severity: "danger", recordId: record.id })),
    ...expiringCases.map((record) => ({ id: `expiring-${record.id}`, label: `${record.claimId || record.id} certification expires soon`, detail: dateLabel(record.certificationExpirationDate || record.certificationDue), severity: "warning", recordId: record.id })),
    ...cases.filter((record) => ["Active", "Approved"].includes(claimStatus(record)) && !record.signedLetter && !record.signedLetterFiles?.length).map((record) => ({ id: `letter-${record.id}`, label: `${record.claimId || record.id} is missing a signed letter`, detail: getEmployeeName(employeeForRecord(record, employees)), severity: "warning", recordId: record.id })),
    ...cases.filter((record) => record.auditHistory?.some((entry) => entry.action === "Updated" && entry.details === "Changed status")).map((record) => ({ id: `status-${record.id}`, label: `${record.claimId || record.id} status changed`, detail: getEmployeeName(employeeForRecord(record, employees)), severity: "warning", recordId: record.id })),
  ];

  const announce = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  };

  const openCreate = () => {
    setEditingId("");
    setError("");
    setDraft({ ...EMPTY_DRAFT, claimId: newRecordId("fmla", records) });
    setFormOpen(true);
  };

  const openEdit = (record) => {
    setEditingId(record.id);
    setError("");
    setDraft({
      ...EMPTY_DRAFT,
      ...record,
      claimId: record.claimId || record.id,
      frequencyDuration: record.frequencyDuration || record.frequency || "",
      certificationExpirationDate: record.certificationExpirationDate || record.certificationDue || "",
      signedLetterFiles: record.signedLetterFiles || [],
      supportingDocuments: record.supportingDocuments || [],
      certificationDocuments: record.certificationDocuments || [],
      status: claimStatus(record),
    });
    setDetailId("");
    setFormOpen(true);
  };

  const saveDraft = (event) => {
    event.preventDefault();
    setError("");
    const duplicateClaim = cases.some((record) => (record.claimId || record.id) === draft.claimId && record.id !== editingId);
    if (duplicateClaim) {
      setError("That Claim ID is already in use. Enter a unique Claim ID.");
      return;
    }
    if (draft.endDate && draft.startDate && draft.endDate < draft.startDate) {
      setError("End Date cannot be earlier than Start Date.");
      return;
    }
    const employee = employees.find((item) => item.id === draft.employeeId);
    if (!employee) {
      setError("Select an employee from the employee directory.");
      return;
    }
    const timestamp = new Date().toISOString();
    const previous = cases.find((record) => record.id === editingId);
    const requiresValidation = draft.status === "Pending Validation"
      || Boolean(previous?.source?.toLowerCase().includes("prudential") && previous.validationStatus !== "Validated");
    const common = {
      ...draft,
      workLocation: SITE_LOCATION,
      employeeName: getEmployeeName(employee),
      claimId: draft.claimId.trim(),
      source: editingId ? (previous?.source || "Manual entry") : "Manual entry",
      certificationDue: draft.certificationExpirationDate,
      frequency: draft.frequencyDuration,
      validationRequired: requiresValidation,
      validationStatus: requiresValidation ? "Needs Validation" : previous?.validationStatus === "Validated" || draft.status === "Validated" ? "Validated" : "Not Required",
      updatedAt: timestamp,
    };
    if (editingId) {
      const changed = Object.keys(draft).filter((key) => draft[key] !== previous?.[key]);
      const updates = changed.length
        ? changed.map((field) => ({
          action: "Updated",
          user: "Current HR user",
          timestamp,
          details: `Changed ${field}`,
          previousValue: String(previous?.[field] ?? ""),
          newValue: String(draft[field] ?? ""),
        }))
        : [{ action: "Updated", user: "Current HR user", timestamp, details: "Saved case details." }];
      const auditHistory = [...(previous?.auditHistory || []), ...updates];
      updateRecord("fmla", editingId, { ...common, auditHistory });
      announce(`Case ${draft.claimId} updated.`);
    } else {
      const id = newRecordId("fmla", records);
      addRecord("fmla", {
        ...common,
        id,
        createdAt: timestamp,
        intakeDate: todayString,
        validatedBy: draft.status === "Validated" ? "Current HR user" : "",
        validatedAt: draft.status === "Validated" ? timestamp : "",
        auditHistory: [{ action: "Created", user: "Current HR user", timestamp, details: "Case created manually." }],
      });
      announce(`Case ${draft.claimId} created.`);
    }
    setFormOpen(false);
  };

  const validateRecord = (record) => {
    const timestamp = new Date().toISOString();
    updateRecord("fmla", record.id, {
      validationRequired: false,
      status: "Validated",
      validationStatus: "Validated",
      validatedAt: timestamp,
      validatedBy: "Current HR user",
      auditHistory: [
        ...(record.auditHistory || []),
        { action: "Validated", user: "Current HR user", timestamp, previousValue: claimStatus(record), newValue: "Validated" },
      ],
    });
    announce(`Case ${record.claimId || record.id} validated.`);
  };

  const toggleSort = (key) => {
    if (key === sortKey) setSortDirection((current) => current === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const updateQuery = (value) => { setQuery(value); setPage(1); };
  const updateStatus = (value) => { setStatusFilter(value); setPage(1); };
  const updateDateFrom = (value) => { setDateFrom(value); setPage(1); };
  const updateDateTo = (value) => { setDateTo(value); setPage(1); };
  const clearFilters = () => { setQuery(""); setStatusFilter(""); setDateFrom(""); setDateTo(""); setPage(1); };

  return (
    <section className="page-content module-page fmla-page">
      <PageHeader
        eyebrow="LEAVE MANAGEMENT"
        title={title}
        subtitle={subtitle}
        actions={view !== "notifications" && <Button variant="primary" icon={Plus} onClick={openCreate}>New FMLA case</Button>}
      />

      <div className="fmla-connection-note" role="note">
        <AlertTriangle size={16} />
        <span><strong>Prototype mode</strong> · Data is stored in this browser. Prudential email intake and secure document storage are not connected.</span>
      </div>
      {storageError && <div className="fmla-error fmla-storage-error" role="alert">{storageError}</div>}

      {view === "overview" && <>
        <StatGrid stats={[stats[0], stats[1], stats[2], stats[5]]} />
        <div className="fmla-overview-grid">
          <section className="panel fmla-overview-panel">
            <div className="panel-header">
              <div><h2 className="panel-title">Needs validation</h2><p className="panel-subtitle">Imported or manually flagged cases to review.</p></div>
              <button className="text-button" type="button" onClick={() => navigate("/fmla/validation")}>View queue ({pendingCases.length})</button>
            </div>
            {pendingCases.length ? <div className="fmla-overview-list">{pendingCases.slice(0, 4).map((record) => (
              <button type="button" key={record.id} onClick={() => setDetailId(record.id)}>
                <span><strong>{getEmployeeName(employeeForRecord(record, employees))}</strong><small>{record.claimId || record.id} · {record.employeeId}</small></span>
                <span className="fmla-validation-badge"><AlertTriangle size={12} />Review</span>
              </button>
            ))}</div> : <p className="fmla-empty-inline">No cases are awaiting validation.</p>}
          </section>
          <section className="panel fmla-overview-panel">
            <div className="panel-header">
              <div><h2 className="panel-title">Action notifications</h2><p className="panel-subtitle">Items that may need HR attention.</p></div>
              <button className="text-button" type="button" onClick={() => navigate("/fmla/notifications")}>View all ({alerts.length})</button>
            </div>
            {alerts.length ? <div className="fmla-overview-list">{alerts.slice(0, 4).map((alert) => (
              <button type="button" key={alert.id} onClick={() => setDetailId(alert.recordId)}>
                <span><strong>{alert.label}</strong><small>{alert.detail}</small></span>
                <AlertTriangle size={14} className={alert.severity === "danger" ? "fmla-alert-icon--danger" : ""} />
              </button>
            ))}</div> : <p className="fmla-empty-inline">No current alerts.</p>}
          </section>
        </div>
        <section className="fmla-overview-actions">
          <span>Quick access</span>
          <Button onClick={() => navigate("/fmla/cases")}>Open case register</Button>
          <Button onClick={() => navigate("/fmla/validation")}>Review validation queue</Button>
          <Button onClick={openCreate} icon={Plus}>Create FMLA case</Button>
        </section>
      </>}

      {view === "notifications" && <section className="panel fmla-notifications">
        <div className="panel-header">
          <div><h2 className="panel-title">Action notifications</h2><p className="panel-subtitle">Items that may need HR attention based on saved case data.</p></div>
          <span className="queue-count">{alerts.length} alerts</span>
        </div>
        {alerts.length ? <div className="fmla-alert-list">
          {alerts.map((alert) => (
            <button type="button" className={`fmla-alert fmla-alert--${alert.severity}`} key={alert.id} onClick={() => setDetailId(alert.recordId)}>
              <AlertTriangle size={15} /><span><strong>{alert.label}</strong><small>{alert.detail}</small></span>
            </button>
          ))}
        </div> : <p className="fmla-empty-inline">No current alerts.</p>}
      </section>}

      {(view === "cases" || view === "validation") && <section className="panel fmla-register">
        <div className="panel-header fmla-register-header">
          <div><h2 className="panel-title">{view === "validation" ? "Cases awaiting validation" : "FMLA case register"}</h2><p className="panel-subtitle">{view === "validation" ? "Open a case to compare the record and validate it." : "Search by employee name, employee ID, Claim ID, or status. Export includes the filtered results."}</p></div>
          <div className="fmla-export-actions">
            <Button icon={ArrowDownToLine} onClick={() => {
              if (!filteredCases.length) { announce("There are no filtered cases to export."); return; }
              exportCsv(filteredCases);
              announce(`Exported ${filteredCases.length} filtered ${filteredCases.length === 1 ? "case" : "cases"} as Excel-compatible CSV.`);
            }}>Export Excel (CSV)</Button>
            <Button icon={Printer} onClick={() => {
              if (!filteredCases.length) { announce("There are no filtered cases to print."); return; }
              if (printRecords(filteredCases)) announce("Print view opened. Choose Save as PDF in the print dialog.");
              else announce("Allow pop-ups to open the PDF print view.");
            }}>Print / Save PDF</Button>
          </div>
        </div>
        <div className="fmla-filters">
          <label className="fmla-search"><Search size={16} /><input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search employee, ID, claim, status" aria-label="Search FMLA cases" /><button type="button" onClick={() => updateQuery("")} aria-label="Clear search" disabled={!query}><X size={15} /></button></label>
          {view !== "validation" && <select value={statusFilter} onChange={(event) => updateStatus(event.target.value)} aria-label="Filter by case status">
            <option value="">All statuses</option>
            {CLAIM_STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}
          </select>}
          <label className="fmla-date-filter"><span>Start date from</span><input type="date" value={dateFrom} onChange={(event) => updateDateFrom(event.target.value)} /></label>
          <label className="fmla-date-filter"><span>Start date to</span><input type="date" value={dateTo} onChange={(event) => updateDateTo(event.target.value)} /></label>
          <button className="text-button fmla-clear" type="button" onClick={clearFilters}>Clear filters</button>
        </div>
        {error && <div className="fmla-error" role="alert">{error}</div>}
        <div className="table-wrap">
          <table className="fmla-table">
            <thead><tr>{COLUMNS.map((column) => (
              <th key={column.key} aria-sort={sortKey === column.key ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" onClick={() => toggleSort(column.key)}>{column.label}{sortKey === column.key && (sortDirection === "asc" ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}</button>
              </th>
            ))}</tr></thead>
            <tbody>
              {visibleCases.map((record) => (
                <tr key={record.id} className={validationPending(record) ? "fmla-row--needs-validation" : ""}>
                  <td><span className="fmla-status-cell"><StatusPill status={claimStatus(record)} />{validationPending(record) ? <span className="fmla-validation-badge"><AlertTriangle size={12} />Needs Validation</span> : record.validationStatus === "Validated" ? <span className="fmla-validated-badge"><Check size={12} />Validated</span> : null}</span></td>
                  <td><button className="fmla-record-link" type="button" onClick={() => setDetailId(record.id)}>{record.claimId || record.id}</button></td>
                  <td>{dateLabel(record.startDate)}</td>
                  <td>{dateLabel(record.endDate)}</td>
                  <td>{record.leaveType || "—"}</td>
                  <td>{record.reason || "—"}</td>
                  <td>{record.relationship || "—"}</td>
                  <td>{record.frequencyDuration || record.frequency || "—"}</td>
                  <td>{record.signedLetter || record.signedLetterFiles?.length ? <span className="fmla-document-value"><FileText size={13} />Available</span> : "—"}</td>
                  <td>{record.vacationAvailable || "—"}</td>
                </tr>
              ))}
              {!visibleCases.length && <tr><td colSpan={COLUMNS.length}><div className="empty-state"><Search size={19} /><strong>{cases.length ? "No matching FMLA cases" : "No FMLA cases yet"}</strong>{cases.length ? "Clear or adjust the search and filters." : "Create a case to begin tracking FMLA leave."}</div></td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="table-footer fmla-table-footer">
          <span>Showing {visibleCases.length ? (visiblePage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(visiblePage * PAGE_SIZE, filteredCases.length)} of {filteredCases.length} filtered cases</span>
          <div className="fmla-pagination"><button type="button" aria-label="Previous page" disabled={visiblePage <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {visiblePage} of {pageCount}</span><button type="button" aria-label="Next page" disabled={visiblePage >= pageCount} onClick={() => setPage((current) => current + 1)}>Next</button></div>
        </footer>
      </section>}

      {toast && <div className="toast-message fmla-toast" role="status">{toast}</div>}

      {formOpen && (
        <Modal title={editingId ? "Edit FMLA case" : "Create FMLA case"} subtitle="Fields marked with * are required." onClose={() => setFormOpen(false)} wide>
          <FmlaForm draft={draft} setDraft={setDraft} employees={employees} onSubmit={saveDraft} onCancel={() => setFormOpen(false)} editing={Boolean(editingId)} />
        </Modal>
      )}

      {detail && (
        <Modal title={detail.claimId || detail.id} subtitle={`${getEmployeeName(detailEmployee)} · ${detail.employeeId}`} onClose={() => setDetailId("")} wide>
          <div className="fmla-detail-body">
            <div className="fmla-detail-topline"><StatusPill status={claimStatus(detail)} />{validationPending(detail) ? <span className="fmla-validation-badge"><AlertTriangle size={12} />Needs Validation</span> : <span className="fmla-validated-badge"><Check size={12} />{detail.validationStatus || "Validation not required"}</span>}<span className="fmla-source-label">Source: {detail.source || "Manual entry"}</span></div>
            <div className="fmla-detail-grid">
              <section className="fmla-detail-section"><h3>Employee information</h3><dl>
                <dt>Employee</dt><dd>{getEmployeeName(detailEmployee)}</dd><dt>Employee ID</dt><dd>{detail.employeeId || "—"}</dd>
                <dt>Department</dt><dd>{detail.department || detailEmployee?.department || "—"}</dd><dt>Position</dt><dd>{detail.position || detailEmployee?.jobTitle || detailEmployee?.positionTitle || "—"}</dd>
                <dt>Supervisor</dt><dd>{detail.supervisor || getSupervisorName(detailEmployee, employees) || "—"}</dd><dt>Work location</dt><dd>{detail.workLocation || detailEmployee?.location || detailEmployee?.plant || "—"}</dd>
              </dl></section>
              <section className="fmla-detail-section"><h3>FMLA information</h3><dl>
                <dt>Leave type</dt><dd>{detail.leaveType || "—"}</dd><dt>Leave reason</dt><dd>{detail.reason || "—"}</dd>
                <dt>Relationship</dt><dd>{detail.relationship || "—"}</dd><dt>Start / end</dt><dd>{dateLabel(detail.startDate)} – {dateLabel(detail.endDate)}</dd>
                <dt>Frequency / duration</dt><dd>{detail.frequencyDuration || detail.frequency || "—"}</dd><dt>Estimated hours</dt><dd>{detail.estimatedHoursPerOccurrence || "—"}</dd>
                <dt>Maximum allowed</dt><dd>{detail.maximumAllowedTime || "—"}</dd><dt>Approval date</dt><dd>{dateLabel(detail.approvalDate)}</dd>
                <dt>Certification expiration</dt><dd>{dateLabel(detail.certificationExpirationDate || detail.certificationDue)}</dd><dt>Prudential case number</dt><dd>{detail.prudentialCaseNumber || "—"}</dd>
              </dl></section>
              <section className="fmla-detail-section"><h3>Prudential information</h3><dl>
                <dt>Source</dt><dd>{detail.source || "Manual entry"}</dd><dt>Intake date</dt><dd>{dateLabel(detail.intakeDate)}</dd>
                <dt>Import timestamp</dt><dd>{detail.importTimestamp ? new Date(detail.importTimestamp).toLocaleString() : "—"}</dd>
                <dt>Email subject</dt><dd>{detail.originalEmailSubject || "Not available in local prototype"}</dd>
                <dt>Processing status</dt><dd>{detail.processingStatus || (detail.source?.toLowerCase().includes("prudential") ? "Email integration not connected" : "Manual entry")}</dd>
                <dt>Validation date</dt><dd>{detail.validatedAt ? new Date(detail.validatedAt).toLocaleString() : "—"}</dd>
                <dt>Validated by</dt><dd>{detail.validatedBy || "—"}</dd>
                <dt>Original email body</dt><dd className="fmla-email-body">{detail.originalEmailBody || "Original Prudential email content is not stored for this record."}</dd>
              </dl></section>
              <section className="fmla-detail-section"><h3>Documentation</h3><dl>
                <dt>Signed letter</dt><dd>{detail.signedLetterFiles?.join(", ") || detail.signedLetter || "Not available"}</dd>
                <dt>Supporting documents</dt><dd>{detail.supportingDocuments?.join(", ") || "None recorded"}</dd>
                <dt>Certification documents</dt><dd>{detail.certificationDocuments?.join(", ") || "None recorded"}</dd>
                <dt>Vacation available</dt><dd>{detail.vacationAvailable || "—"}</dd><dt>Notes / comments</dt><dd>{detail.notes || "—"}</dd>
              </dl></section>
            </div>
            <section className="fmla-detail-section fmla-audit-section">
              <h3>Audit history</h3>
              {detail.auditHistory?.length ? <ol className="fmla-audit-list">{[...detail.auditHistory].reverse().map((entry, index) => (
                <li key={`${entry.timestamp}-${index}`}><span className="fmla-audit-dot" /><div><strong>{entry.action}</strong><small>{entry.user || "HR user"} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "Time unavailable"}</small>{entry.details && <p>{entry.details}</p>}{entry.previousValue && <p>{entry.previousValue} → {entry.newValue}</p>}</div></li>
              ))}</ol> : <p className="fmla-empty-inline">No audit events are stored for this legacy record.</p>}
              <p className="fmla-prototype-note">Audit history is local browser data and is not tamper-proof or compliance-grade.</p>
            </section>
          </div>
          <footer className="fmla-dialog-actions">
            {validationPending(detail) && <Button variant="primary" icon={ShieldCheck} onClick={() => validateRecord(detail)}>Validate Record</Button>}
            <Button onClick={() => openEdit(detail)}>Edit case</Button>
            <Button onClick={() => setDetailId("")}>Close</Button>
          </footer>
        </Modal>
      )}
    </section>
  );
}
