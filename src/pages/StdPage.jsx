// Provides the STD overview, claim register, Prudential validation queue, and notification views.
// Calculates four-, five-, and six-month milestones and tracks letter previews and LTD transitions.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDownToLine, CalendarClock, Check, ChevronDown, ChevronUp, Clock3, FileText, Mail, Plus, Printer, Search, ShieldCheck, X } from "lucide-react";
import { newRecordId } from "../data/initialRecords.js";
import { Button, PageHeader, StatGrid, StatusPill } from "../components/Primitives.jsx";
import { useRecords } from "../state/RecordsContext.jsx";

const PAGE_SIZE = 10;
const STATUSES = ["Requested", "Pending Validation", "Approved", "Active", "Extended", "Denied", "Closed", "Returned to Work", "Transitioned to LTD"];
const LOA_TYPES = ["STD", "Parental Leave"];
const LTD_EMAIL_TO = [
  { name: "Angela Cook", email: "Angela.Cook@hydro.com" },
  { name: "Hydro Benefits ENA", email: "hydrobenefitsena@hydro.com" },
  { name: "GBS HR North America", email: "gbs.hr.na@hydro.com" },
];
const LTD_EMAIL_CC = [
  { name: "CRE Human Resources DL", email: "CRE_Human_Resources_DL@hydro.com" },
  { name: "CRE SM Human Resources", email: "cre.humanresources.us@hydro.com" },
];
const COLUMNS = [
  { key: "claimId", label: "Claim ID" },
  { key: "loaType", label: "LOA Type" },
  { key: "status", label: "STD Status" },
  { key: "startDate", label: "Start Date" },
  { key: "approvedThroughDate", label: "Approved Through Date" },
  { key: "rtwDate", label: "RTW Date" },
  { key: "fourMonths", label: "4 Months" },
  { key: "fiveMonths", label: "5 Months" },
  { key: "transitionToLTD", label: "Transition to LTD" },
];
const EMPTY_DRAFT = {
  employeeId: "",
  claimId: "",
  loaType: "STD",
  status: "Requested",
  startDate: "",
  approvedThroughDate: "",
  rtwDate: "",
  leaveReason: "",
  notes: "",
  comments: "",
};

function employeeName(employee) {
  if (!employee) return "Employee not found";
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.id;
}

function employeeFor(record, employees) {
  return employees.find((employee) => employee.id === record.employeeId);
}

function supervisorName(employee, employees) {
  const managerId = employee?.supervisorEmployeeId || employee?.managerEmployeeId;
  const manager = employees.find((candidate) => candidate.id === managerId);
  return manager ? employeeName(manager) : employee?.managerName || employee?.supervisorName || "";
}

function supervisorEmail(employee, employees) {
  const managerId = employee?.supervisorEmployeeId || employee?.managerEmployeeId;
  return employees.find((candidate) => candidate.id === managerId)?.email
    || employee?.managerEmail
    || employee?.supervisorEmail
    || "";
}

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addMonths(dateString, months) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  if (!year || !month || !day) return "";
  const targetMonthIndex = month - 1 + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  // Keep the original day when possible, but clamp dates such as the 31st to the target month's final day.
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

function startDateOf(record) {
  return record.startDate || record.leaveStart || "";
}

function approvedDateOf(record) {
  return record.approvedThroughDate || record.approvedThrough || "";
}

function rtwDateOf(record) {
  return record.rtwDate || record.expectedReturn || "";
}

function claimIdOf(record) {
  return record.claimId || record.id || "";
}

function loaTypeOf(record) {
  return record.loaType === "Parental Leave" || record.disabilityType === "Parental Leave"
    ? "Parental Leave"
    : "STD";
}

function statusOf(record) {
  return record.status === "Pending review" ? "Pending Validation" : record.status || "Requested";
}

function milestones(record) {
  // The transition point is six calendar months after leave start; it is not a fixed-day duration.
  const start = startDateOf(record);
  return {
    fourMonths: addMonths(start, 4),
    fiveMonths: addMonths(start, 5),
    transitionToLTD: addMonths(start, 6),
  };
}

function isPendingValidation(record) {
  // Imported Prudential cases remain in the review queue until explicitly marked validated.
  return record.validationRequired === true
    || (record.source?.toLowerCase().includes("prudential") && record.validationStatus !== "Validated");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(date);
}

function dateOffset(value, today) {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  const current = new Date(`${today}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target - current) / 86400000);
}

function isOpen(record) {
  return !["Denied", "Closed", "Returned to Work", "Transitioned to LTD"].includes(statusOf(record));
}

function csvEscape(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function exportCases(cases) {
  const rows = [
    COLUMNS.map((column) => csvEscape(column.label)).join(","),
    ...cases.map((record) => {
      const dates = milestones(record);
      return [
        claimIdOf(record), loaTypeOf(record), statusOf(record),
        startDateOf(record), approvedDateOf(record), rtwDateOf(record),
        dates.fourMonths, dates.fiveMonths, dates.transitionToLTD,
      ].map(csvEscape).join(",");
    }),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `std-filtered-cases-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function printCases(cases) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  const headings = COLUMNS.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("");
  const rows = cases.map((record) => {
    const dates = milestones(record);
    const values = [claimIdOf(record), loaTypeOf(record), statusOf(record), startDateOf(record), approvedDateOf(record), rtwDateOf(record), dates.fourMonths, dates.fiveMonths, dates.transitionToLTD];
    return `<tr>${values.map((value, index) => `<td>${escapeHtml(index >= 3 ? formatDate(value) : value || "—")}</td>`).join("")}</tr>`;
  }).join("");
  printWindow.document.write(`<!doctype html><html><head><title>STD case register</title><style>body{font:12px Arial,sans-serif;color:#111;padding:24px}h1{font-size:20px}p{color:#555}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:7px;text-align:left}th{background:#eee}@media print{body{padding:0}}</style></head><body><h1>Short-Term Disability case register</h1><p>Filtered results · ${cases.length} cases · ${new Date().toLocaleDateString()}</p><table><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print();</script></body></html>`);
  printWindow.document.close();
  return true;
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="dialog-backdrop fmla-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog fmla-dialog fmla-dialog--wide" role="dialog" aria-modal="true" aria-label={title}>
        <header className="dialog-header">
          <div><h2>{title}</h2><p>{subtitle}</p></div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required = false, options, readOnly = false, multiple = false, help }) {
  return (
    <label className="fmla-field">
      <span>{label}{required && <i aria-hidden="true"> *</i>}</span>
      {options ? <select value={value ?? ""} onChange={(event) => onChange(event.target.value)} required={required} disabled={readOnly}>
        {options.map((option) => typeof option === "string" ? <option value={option} key={option}>{option || "Select"}</option> : <option value={option.value} key={option.value}>{option.label}</option>)}
      </select> : type === "textarea"
        ? <textarea value={value ?? ""} onChange={(event) => onChange(event.target.value)} required={required} rows={3} />
        : <input type={type} value={type === "file" ? undefined : value ?? ""} onChange={(event) => onChange(type === "file" ? Array.from(event.target.files, (file) => file.name) : event.target.value)} required={required} readOnly={readOnly} multiple={multiple} />}
      {help && <small>{help}</small>}
    </label>
  );
}

function EmployeeFields({ employee, employees }) {
  const fields = [
    ["Employee ID", employee?.id],
    ["Employee Name", employeeName(employee)],
    ["Department", employee?.department],
    ["Position", employee?.jobTitle || employee?.positionTitle],
    ["Supervisor", supervisorName(employee, employees)],
    ["Cost Center", employee?.costCenter],
    ["Work Location", employee?.location || employee?.plant],
    ["Employment Status", employee?.status],
  ];
  return <dl className="std-employee-fields">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>;
}

export default function StdPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { records, storageError, addRecord, updateRecord } = useRecords();
  const employees = records.employees;
  const cases = useMemo(() => records.std.map((record) => ({
    ...record,
    claimId: claimIdOf(record),
    startDate: startDateOf(record),
    approvedThroughDate: approvedDateOf(record),
    rtwDate: rtwDateOf(record),
    loaType: loaTypeOf(record),
    ...milestones(record),
  })), [records.std]);
  const view = location.pathname === "/std/cases" ? "cases"
    : location.pathname === "/std/validation" ? "validation"
      : location.pathname === "/std/notifications" ? "notifications"
        : "overview";
  const titles = {
    overview: ["Short-Term Disability", "Manage disability claims, milestones, and return-to-work actions."],
    cases: ["STD Case Register", "Search, update, and track Short-Term Disability cases."],
    validation: ["STD Validation Queue", "Review Prudential-imported case information before accepting it."],
    notifications: ["STD Notifications", "Review validation, approval, milestone, and return-to-work alerts."],
  };
  const [title, subtitle] = titles[view];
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
  const [letterCaseId, setLetterCaseId] = useState("");
  const todayString = localDateString();

  const pending = cases.filter(isPendingValidation);
  const active = cases.filter((record) => ["Active", "Approved", "Extended"].includes(statusOf(record)));
  const returned = cases.filter((record) => statusOf(record) === "Returned to Work");
  const transitioned = cases.filter((record) => statusOf(record) === "Transitioned to LTD");
  const closed = cases.filter((record) => statusOf(record) === "Closed");
  const inWindow = (date, days = 30) => {
    const offset = dateOffset(date, todayString);
    return offset !== null && offset >= 0 && offset <= days;
  };
  const approachingFour = cases.filter((record) => isOpen(record) && inWindow(record.fourMonths));
  const approachingFive = cases.filter((record) => isOpen(record) && inWindow(record.fiveMonths));
  const approachingLTD = cases.filter((record) => isOpen(record) && inWindow(record.transitionToLTD));
  const newImports = cases.filter((record) => record.source?.toLowerCase().includes("prudential") && (record.intakeDate === todayString || record.importDate === todayString));
  const stats = [
    { label: "Active STD cases", value: active.length, note: "Approved, active, or extended", icon: ShieldCheck },
    { label: "Pending validation", value: pending.length, note: "Requires HR review", tone: "amber", icon: AlertTriangle },
    { label: "New Prudential imports", value: newImports.length, note: "Imported today", icon: Mail },
    { label: "Approaching 4 months", value: approachingFour.length, note: "Next 30 days", tone: "amber", icon: CalendarClock },
    { label: "Approaching 5 months", value: approachingFive.length, note: "Next 30 days", tone: "amber", icon: Clock3 },
    { label: "Approaching LTD", value: approachingLTD.length, note: "Next 30 days", tone: "red", icon: AlertTriangle },
    { label: "Returned to work", value: returned.length, note: "RTW completed", icon: Check },
    { label: "Transitioned to LTD", value: transitioned.length, note: "Transition status", icon: FileText },
    { label: "Closed claims", value: closed.length, note: "Closed STD records", icon: Check },
  ];

  useEffect(() => {
    const dueCases = cases.filter((record) => record.transitionToLTD && record.transitionToLTD <= todayString && isOpen(record));
    dueCases.forEach((record) => {
      const timestamp = new Date().toISOString();
      const employee = employeeFor(record, employees);
      const employeeId = employee?.employeeNumber || record.employeeId;
      const employeeFullName = employeeName(employee);
      updateRecord("std", record.id, {
        status: "Transitioned to LTD",
        auditHistory: [...(record.auditHistory || []), {
          action: "LTD transition due",
          user: "System (browser prototype)",
          timestamp,
          details: "Transition date reached. Email delivery requires the configured backend integration.",
          previousValue: statusOf(record),
          newValue: "Transitioned to LTD",
        }],
        communications: [...(record.communications || []), {
          type: "LTD transition notification",
          createdAt: timestamp,
          status: "Not sent — email integration required",
          from: "CRE_Human_Resources_DL@hydro.com",
          to: LTD_EMAIL_TO,
          cc: [...LTD_EMAIL_CC, { name: "Employee Line Manager", email: supervisorEmail(employee, employees) }].filter((recipient) => recipient.email),
          subject: `${employeeFullName} (${employeeId}) - LTD`,
          body: `${employee?.firstName || employeeFullName.split(" ")[0]} ${employee?.lastName || ""} (${employeeId}) transitioned to LTD on ${formatDate(record.transitionToLTD)}.\n\nONE has been updated.\n\nThank you,\n\nCressona HR`,
          messageId: "",
        }],
      });
    });
  }, [cases, employees, todayString, updateRecord]);

  const alerts = [
    ...newImports.map((record) => ({ id: `import-${record.id}`, recordId: record.id, tone: "warning", title: `New Prudential import · ${claimIdOf(record)}`, detail: employeeName(employeeFor(record, employees)) })),
    ...pending.map((record) => ({ id: `validate-${record.id}`, recordId: record.id, tone: "warning", title: `Validation required · ${claimIdOf(record)}`, detail: employeeName(employeeFor(record, employees)) })),
    ...cases.filter((record) => isOpen(record) && inWindow(record.approvedThroughDate)).map((record) => ({ id: `approved-${record.id}`, recordId: record.id, tone: "warning", title: `Approved-through date approaching · ${claimIdOf(record)}`, detail: formatDate(record.approvedThroughDate) })),
    ...cases.filter((record) => isOpen(record) && inWindow(record.rtwDate)).map((record) => ({ id: `rtw-${record.id}`, recordId: record.id, tone: "warning", title: `Return-to-work date approaching · ${claimIdOf(record)}`, detail: formatDate(record.rtwDate) })),
    ...cases.filter((record) => isOpen(record) && record.fourMonths && record.fourMonths <= todayString && !record.fourMonthLetterGeneratedAt).map((record) => ({ id: `letter-${record.id}`, recordId: record.id, tone: "warning", title: `4-month letter due · ${claimIdOf(record)}`, detail: formatDate(record.fourMonths) })),
    ...cases.filter((record) => record.fourMonthLetterGeneratedAt).map((record) => ({ id: `letter-generated-${record.id}`, recordId: record.id, tone: "warning", title: `4-month letter generated · ${claimIdOf(record)}`, detail: new Date(record.fourMonthLetterGeneratedAt).toLocaleDateString() })),
    ...cases.filter((record) => statusOf(record) === "Transitioned to LTD").map((record) => ({ id: `ltd-${record.id}`, recordId: record.id, tone: "danger", title: `LTD transition triggered · ${claimIdOf(record)}`, detail: formatDate(record.transitionToLTD) })),
  ];

  const filtered = useMemo(() => cases.filter((record) => {
    if (view === "validation" && !isPendingValidation(record)) return false;
    const employee = employeeFor(record, employees);
    const needle = query.trim().toLowerCase();
    const searchText = [
      claimIdOf(record), record.employeeId, employeeName(employee), employee?.firstName, employee?.lastName,
      employee?.email, employee?.department, statusOf(record), record.source,
    ].filter(Boolean).join(" ").toLowerCase();
    return (!needle || searchText.includes(needle))
      && (view === "validation" || !statusFilter || statusOf(record) === statusFilter)
      && (!dateFrom || record.startDate >= dateFrom)
      && (!dateTo || record.startDate <= dateTo);
  }).sort((a, b) => {
    const left = sortKey === "status" ? statusOf(a) : a[sortKey] || "";
    const right = sortKey === "status" ? statusOf(b) : b[sortKey] || "";
    const compare = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
    return sortDirection === "asc" ? compare : -compare;
  }), [cases, employees, view, query, statusFilter, dateFrom, dateTo, sortKey, sortDirection]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const detail = cases.find((record) => record.id === detailId);
  const detailEmployee = detail && employeeFor(detail, employees);
  const letterCase = cases.find((record) => record.id === letterCaseId);
  const letterEmployee = letterCase && employeeFor(letterCase, employees);

  function announce(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  }

  function openCreate() {
    setError("");
    setEditingId("");
    setDraft({ ...EMPTY_DRAFT, claimId: newRecordId("std", records) });
    setFormOpen(true);
  }

  function openEdit(record) {
    setError("");
    setEditingId(record.id);
    setDetailId("");
    setDraft({
      ...EMPTY_DRAFT,
      ...record,
      claimId: claimIdOf(record),
      loaType: loaTypeOf(record),
      startDate: startDateOf(record),
      approvedThroughDate: approvedDateOf(record),
      rtwDate: rtwDateOf(record),
      status: statusOf(record),
      documentNames: record.documentNames || [],
    });
    setFormOpen(true);
  }

  function saveCase(event) {
    event.preventDefault();
    setError("");
    const duplicate = cases.some((record) => claimIdOf(record) === draft.claimId.trim() && record.id !== editingId);
    if (duplicate) return setError("That Claim ID is already in use.");
    if (!employees.some((employee) => employee.id === draft.employeeId)) return setError("Select an employee from the employee directory.");
    if (draft.approvedThroughDate && draft.startDate && draft.approvedThroughDate < draft.startDate) return setError("Approved Through Date cannot be earlier than Start Date.");
    if (draft.rtwDate && draft.startDate && draft.rtwDate < draft.startDate) return setError("RTW Date cannot be earlier than Start Date.");
    const employee = employeeFor({ employeeId: draft.employeeId }, employees);
    const timestamp = new Date().toISOString();
    const previous = cases.find((record) => record.id === editingId);
    const isPrudential = previous?.source?.toLowerCase().includes("prudential");
    const shared = {
      ...draft,
      claimId: draft.claimId.trim(),
      employeeName: employeeName(employee),
      loaType: draft.loaType,
      disabilityType: draft.loaType,
      startDate: draft.startDate,
      leaveStart: draft.startDate,
      approvedThroughDate: draft.approvedThroughDate,
      rtwDate: draft.rtwDate,
      expectedReturn: draft.rtwDate,
      status: draft.status,
      prudentialStatus: editingId ? previous?.prudentialStatus || "Requested" : "Requested",
      source: editingId ? previous?.source || "Manual entry" : "Manual entry",
      validationRequired: Boolean(isPrudential && previous.validationStatus !== "Validated") || draft.status === "Pending Validation",
      updatedAt: timestamp,
    };
    if (editingId) {
      const changed = Object.keys(draft).filter((key) => draft[key] !== previous?.[key]);
      const audit = changed.length ? changed.map((key) => ({
        action: key === "status" && draft.status !== previous?.status ? "Status changed" : "Updated",
        user: "Current HR user",
        timestamp,
        details: `Changed ${key}`,
        previousValue: String(previous?.[key] ?? ""),
        newValue: String(draft[key] ?? ""),
      })) : [{ action: "Updated", user: "Current HR user", timestamp, details: "Saved case details." }];
      updateRecord("std", editingId, {
        ...shared,
        auditHistory: [...(previous.auditHistory || []), ...audit],
        communications: [
          ...(previous.communications || []),
          ...(changed.includes("status") || changed.some((key) => ["approvedThroughDate", "rtwDate"].includes(key)) ? [{
            type: "STD case updated",
            createdAt: timestamp,
            status: "Not sent — email integration required",
            recipients: [employee.email, supervisorName(employee, employees)].filter(Boolean),
          }] : []),
        ],
      });
      announce(`STD case ${shared.claimId} updated.`);
    } else {
      const id = newRecordId("std", records);
      addRecord("std", {
        ...shared,
        id,
        createdAt: timestamp,
        intakeDate: todayString,
        validationStatus: "Not Required",
        auditHistory: [{ action: "Created", user: "Current HR user", timestamp, details: "Manually entered. Prudential status set to Requested." }],
        communications: [],
        documents: draft.documentNames || [],
      });
      announce(`STD case ${shared.claimId} created. Prudential status set to Requested.`);
    }
    setFormOpen(false);
  }

  function validateCase(record) {
    const timestamp = new Date().toISOString();
    updateRecord("std", record.id, {
      validationRequired: false,
      validationStatus: "Validated",
      validatedAt: timestamp,
      validatedBy: "Current HR user",
      status: record.status === "Pending Validation" ? "Active" : record.status,
      auditHistory: [...(record.auditHistory || []), {
        action: "Validated",
        user: "Current HR user",
        timestamp,
        previousValue: "Pending Validation",
        newValue: record.status === "Pending Validation" ? "Active" : record.status,
      }],
    });
    announce(`STD case ${claimIdOf(record)} validated.`);
  }

  function generateLetter(record) {
    const timestamp = new Date().toISOString();
    updateRecord("std", record.id, {
      fourMonthLetterGeneratedAt: timestamp,
      letterHistory: [...(record.letterHistory || []), {
        generatedAt: timestamp,
        status: "Draft generated — PDF/email service not connected",
        recipients: [employeeFor(record, employees)?.email, "Robin", supervisorName(employeeFor(record, employees), employees)].filter(Boolean),
      }],
      auditHistory: [...(record.auditHistory || []), {
        action: "4-month letter draft generated",
        user: "Current HR user",
        timestamp,
        details: "Preview generated locally; PDF attachment and email delivery require backend integration.",
      }],
    });
    setLetterCaseId("");
    announce("Letter preview marked as generated. PDF/email delivery requires backend integration.");
  }

  function sortBy(key) {
    if (key === sortKey) setSortDirection((direction) => direction === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDirection("asc"); }
    setPage(1);
  }

  function setFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  return (
    <section className="page-content module-page fmla-page std-page">
      <PageHeader eyebrow="DISABILITY MANAGEMENT" title={title} subtitle={subtitle}
        actions={view === "notifications" ? null : <Button variant="primary" icon={Plus} onClick={openCreate}>New STD case</Button>} />

      <div className="fmla-connection-note" role="note"><AlertTriangle size={15} /><span><strong>Prototype mode</strong> · Data is stored in this browser. Prudential email monitoring, PDF generation, secure document storage, and outbound email require backend integrations.</span></div>
      {storageError && <div className="fmla-error fmla-storage-error" role="alert">{storageError}</div>}

      {view === "overview" && <>
        <StatGrid stats={stats} />
        <div className="fmla-overview-grid">
          <section className="panel fmla-overview-panel">
            <div className="panel-header"><div><h2 className="panel-title">Cases approaching milestones</h2><p className="panel-subtitle">Milestones calculated from each case start date.</p></div><button className="text-button" type="button" onClick={() => navigate("/std/cases")}>Open register</button></div>
            <div className="std-milestone-list">
              {[...approachingFour.map((record) => ({ record, label: "4-month letter" })), ...approachingFive.map((record) => ({ record, label: "5-month review" })), ...approachingLTD.map((record) => ({ record, label: "LTD transition" }))].slice(0, 6).map(({ record, label }) => (
                <button type="button" key={`${label}-${record.id}`} onClick={() => setDetailId(record.id)}><span><strong>{employeeName(employeeFor(record, employees))}</strong><small>{claimIdOf(record)} · {label}</small></span><time>{formatDate(label === "4-month letter" ? record.fourMonths : label === "5-month review" ? record.fiveMonths : record.transitionToLTD)}</time></button>
              ))}
              {!approachingFour.length && !approachingFive.length && !approachingLTD.length && <p className="fmla-empty-inline">No milestones are due within the next 30 days.</p>}
            </div>
          </section>
          <section className="panel fmla-overview-panel">
            <div className="panel-header"><div><h2 className="panel-title">Validation queue</h2><p className="panel-subtitle">Prudential submissions awaiting HR review.</p></div><button className="text-button" type="button" onClick={() => navigate("/std/validation")}>View queue ({pending.length})</button></div>
            <div className="fmla-overview-list">{pending.slice(0, 5).map((record) => <button type="button" key={record.id} onClick={() => setDetailId(record.id)}><span><strong>{employeeName(employeeFor(record, employees))}</strong><small>{claimIdOf(record)} · {record.employeeId}</small></span><span className="fmla-validation-badge"><AlertTriangle size={12} />Review</span></button>)}
              {!pending.length && <p className="fmla-empty-inline">No cases are awaiting validation.</p>}</div>
          </section>
        </div>
      </>}

      {view === "notifications" && <section className="panel fmla-notifications">
        <div className="panel-header"><div><h2 className="panel-title">STD alerts</h2><p className="panel-subtitle">Milestone and case alerts based on saved record dates.</p></div><span className="queue-count">{alerts.length} alerts</span></div>
        {alerts.length ? <div className="fmla-alert-list">{alerts.map((alert) => <button className={`fmla-alert fmla-alert--${alert.tone}`} type="button" key={alert.id} onClick={() => setDetailId(alert.recordId)}><AlertTriangle size={15} /><span><strong>{alert.title}</strong><small>{alert.detail}</small></span></button>)}</div> : <p className="fmla-empty-inline">No current alerts.</p>}
      </section>}

      {(view === "cases" || view === "validation") && <section className="panel fmla-register">
        <div className="panel-header fmla-register-header">
          <div><h2 className="panel-title">{view === "validation" ? "Cases awaiting validation" : "STD case register"}</h2><p className="panel-subtitle">{view === "validation" ? "Review imported case details, then validate." : "Search by claim, employee, department, or status. Export includes filtered cases."}</p></div>
          <div className="fmla-export-actions">
            <Button icon={ArrowDownToLine} onClick={() => { if (!filtered.length) return announce("No filtered cases to export."); exportCases(filtered); announce(`Exported ${filtered.length} filtered cases as CSV.`); }}>Export Excel (CSV)</Button>
            <Button icon={Printer} onClick={() => { if (!filtered.length) return announce("No filtered cases to print."); if (printCases(filtered)) announce("Print view opened. Choose Save as PDF."); else announce("Allow pop-ups to open the print view."); }}>Print / Save PDF</Button>
          </div>
        </div>
        <div className="fmla-filters">
          <label className="fmla-search"><Search size={16} /><input value={query} onChange={(event) => setFilter(setQuery, event.target.value)} aria-label="Search STD cases" placeholder="Search employee, ID, claim, status" /><button type="button" aria-label="Clear search" disabled={!query} onClick={() => setFilter(setQuery, "")}><X size={15} /></button></label>
          {view === "cases" && <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setFilter(setStatusFilter, event.target.value)}><option value="">All statuses</option>{STATUSES.map((status) => <option value={status} key={status}>{status}</option>)}</select>}
          <label className="fmla-date-filter"><span>Start date from</span><input type="date" value={dateFrom} onChange={(event) => setFilter(setDateFrom, event.target.value)} /></label>
          <label className="fmla-date-filter"><span>Start date to</span><input type="date" value={dateTo} onChange={(event) => setFilter(setDateTo, event.target.value)} /></label>
          <button className="text-button fmla-clear" type="button" onClick={() => { setQuery(""); setStatusFilter(""); setDateFrom(""); setDateTo(""); setPage(1); }}>Clear filters</button>
        </div>
        {error && <div className="fmla-error" role="alert">{error}</div>}
        <div className="table-wrap">
          <table className="fmla-table std-table">
            <thead><tr>{COLUMNS.map(({ key, label }) => <th key={key} aria-sort={sortKey === key ? sortDirection === "asc" ? "ascending" : "descending" : "none"}><button type="button" onClick={() => sortBy(key)}>{label}{sortKey === key && (sortDirection === "asc" ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}</button></th>)}</tr></thead>
            <tbody>{visible.map((record) => {
              const milestoneDates = milestones(record);
              const pendingValidation = isPendingValidation(record);
              return <tr key={record.id} className={pendingValidation ? "fmla-row--needs-validation" : ""}>
                <td><span className="std-claim-cell"><button className="fmla-record-link" type="button" onClick={() => setDetailId(record.id)}>{claimIdOf(record)}</button>{record.source?.toLowerCase().includes("prudential") ? <span className="std-source-badge">Prudential</span> : <span className="std-source-badge std-source-badge--manual">Manual</span>}</span></td>
                <td>{loaTypeOf(record)}</td>
                <td><span className="fmla-status-cell"><StatusPill status={statusOf(record)} />{pendingValidation ? <span className="fmla-validation-badge"><AlertTriangle size={12} />Pending Validation</span> : record.validationStatus === "Validated" ? <span className="fmla-validated-badge"><Check size={12} />Validated</span> : null}</span></td>
                <td>{formatDate(startDateOf(record))}</td><td>{formatDate(approvedDateOf(record))}</td><td>{formatDate(rtwDateOf(record))}</td>
                <td className={inWindow(milestoneDates.fourMonths) ? "std-milestone--near" : ""}>{formatDate(milestoneDates.fourMonths)}</td>
                <td className={inWindow(milestoneDates.fiveMonths) ? "std-milestone--near" : ""}>{formatDate(milestoneDates.fiveMonths)}</td>
                <td className={inWindow(milestoneDates.transitionToLTD) ? "std-milestone--urgent" : ""}>{formatDate(milestoneDates.transitionToLTD)}</td>
              </tr>;
            })}
              {!visible.length && <tr><td colSpan={COLUMNS.length}><div className="empty-state"><Search size={19} /><strong>{filtered.length || cases.length ? "No matching STD cases" : "No STD cases yet"}</strong>{filtered.length || cases.length ? "Adjust the search or filters." : "Create a case to start tracking disability leave."}</div></td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="table-footer fmla-table-footer"><span>Showing {visible.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} cases</span><div className="fmla-pagination"><button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer>
      </section>}

      {toast && <div className="toast-message fmla-toast" role="status">{toast}</div>}

      {formOpen && <Modal title={editingId ? "Edit STD case" : "New STD case"} subtitle="Calculated milestone dates are based on Start Date and cannot be manually changed." onClose={() => setFormOpen(false)}>
        <form className="fmla-form" onSubmit={saveCase}>
          <div className="fmla-form-grid">
            <section className="fmla-form-section"><h3>Employee information</h3><div className="fmla-fields">
              <Field label="Employee" value={draft.employeeId} required options={[{ value: "", label: "Select employee" }, ...employees.map((employee) => ({ value: employee.id, label: `${employeeName(employee)} · ${employee.id}` }))]} onChange={(id) => {
                const employee = employees.find((entry) => entry.id === id);
                setDraft((current) => ({ ...current, employeeId: id, department: employee?.department || "", position: employee?.jobTitle || employee?.positionTitle || "", supervisor: supervisorName(employee, employees), costCenter: employee?.costCenter || "", workLocation: employee?.location || employee?.plant || "", employmentStatus: employee?.status || "" }));
              }} />
              <Field label="Employee name" value={employeeName(employees.find((employee) => employee.id === draft.employeeId))} readOnly onChange={() => {}} />
              <Field label="Department" value={draft.department} onChange={(value) => setDraft((current) => ({ ...current, department: value }))} />
              <Field label="Position" value={draft.position} onChange={(value) => setDraft((current) => ({ ...current, position: value }))} />
              <Field label="Supervisor" value={draft.supervisor} onChange={(value) => setDraft((current) => ({ ...current, supervisor: value }))} />
              <Field label="Cost center" value={draft.costCenter} onChange={(value) => setDraft((current) => ({ ...current, costCenter: value }))} />
              <Field label="Work location" value={draft.workLocation} onChange={(value) => setDraft((current) => ({ ...current, workLocation: value }))} />
              <Field label="Employment status" value={draft.employmentStatus} onChange={(value) => setDraft((current) => ({ ...current, employmentStatus: value }))} />
            </div></section>
            <section className="fmla-form-section"><h3>STD case information</h3><div className="fmla-fields">
              <Field label="Claim ID" value={draft.claimId} required onChange={(value) => setDraft((current) => ({ ...current, claimId: value }))} />
              <Field label="LOA type" value={draft.loaType} required options={LOA_TYPES} onChange={(value) => setDraft((current) => ({ ...current, loaType: value }))} />
              <Field label="STD status" value={draft.status} required options={STATUSES.filter((status) => status !== "Transitioned to LTD")} onChange={(value) => setDraft((current) => ({ ...current, status: value }))} />
              <Field label="Prudential status" value={editingId ? draft.prudentialStatus || "Requested" : "Requested"} readOnly onChange={() => {}} help="Set automatically to Requested for manually created cases." />
              <Field label="Start date" type="date" value={draft.startDate} required onChange={(value) => setDraft((current) => ({ ...current, startDate: value }))} />
              <Field label="Approved through date" type="date" value={draft.approvedThroughDate} onChange={(value) => setDraft((current) => ({ ...current, approvedThroughDate: value }))} />
              <Field label="RTW date" type="date" value={draft.rtwDate} onChange={(value) => setDraft((current) => ({ ...current, rtwDate: value }))} />
              <Field label="4 months (calculated)" value={formatDate(addMonths(draft.startDate, 4))} readOnly onChange={() => {}} />
              <Field label="5 months (calculated)" value={formatDate(addMonths(draft.startDate, 5))} readOnly onChange={() => {}} />
              <Field label="Transition to LTD (calculated)" value={formatDate(addMonths(draft.startDate, 6))} readOnly onChange={() => {}} />
              <Field label="Leave reason" value={draft.leaveReason} onChange={(value) => setDraft((current) => ({ ...current, leaveReason: value }))} />
              <Field label="Notes" type="textarea" value={draft.notes} onChange={(value) => setDraft((current) => ({ ...current, notes: value }))} />
              <Field label="Comments" type="textarea" value={draft.comments} onChange={(value) => setDraft((current) => ({ ...current, comments: value }))} />
            </div></section>
            <section className="fmla-form-section"><h3>Documents</h3><p className="fmla-prototype-note">Prototype stores selected filenames only; secure file storage requires a backend.</p><div className="fmla-fields">
              <Field label="STD forms, medical documents, letters" type="file" multiple onChange={(names) => setDraft((current) => ({ ...current, documentNames: [...new Set([...(current.documentNames || []), ...names])] }))} />
              <div className="std-file-list">{draft.documentNames?.join(", ") || "No documents selected"}</div>
            </div></section>
          </div>
          {error && <div className="fmla-error" role="alert">{error}</div>}
          <footer className="fmla-dialog-actions"><Button type="button" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" variant="primary" icon={Check}>{editingId ? "Save changes" : "Create case"}</Button></footer>
        </form>
      </Modal>}

      {detail && <Modal title={claimIdOf(detail)} subtitle={`${employeeName(detailEmployee)} · ${detail.employeeId}`} onClose={() => setDetailId("")}>
        <div className="fmla-detail-body">
          <div className="fmla-detail-topline"><StatusPill status={statusOf(detail)} />{isPendingValidation(detail) ? <span className="fmla-validation-badge"><AlertTriangle size={12} />Pending Validation</span> : detail.validationStatus === "Validated" ? <span className="fmla-validated-badge"><Check size={12} />Validated</span> : null}<span className="fmla-source-label">Source: {detail.source || "Manual entry"}</span></div>
          <section className="fmla-detail-section"><h3>Employee information</h3><EmployeeFields employee={detailEmployee} employees={employees} /></section>
          <div className="fmla-detail-grid std-detail-grid">
            <section className="fmla-detail-section"><h3>STD information</h3><dl>
              <dt>Claim ID</dt><dd>{claimIdOf(detail)}</dd><dt>LOA type</dt><dd>{loaTypeOf(detail)}</dd><dt>STD status</dt><dd>{statusOf(detail)}</dd>
              <dt>Prudential status</dt><dd>{detail.prudentialStatus || "—"}</dd><dt>Start date</dt><dd>{formatDate(startDateOf(detail))}</dd>
              <dt>Approved through</dt><dd>{formatDate(approvedDateOf(detail))}</dd><dt>RTW date</dt><dd>{formatDate(rtwDateOf(detail))}</dd>
              <dt>4-month date</dt><dd>{formatDate(milestones(detail).fourMonths)}</dd><dt>5-month date</dt><dd>{formatDate(milestones(detail).fiveMonths)}</dd><dt>LTD transition</dt><dd>{formatDate(milestones(detail).transitionToLTD)}</dd>
              <dt>Leave reason</dt><dd>{detail.leaveReason || "—"}</dd><dt>Notes / comments</dt><dd>{[detail.notes, detail.comments].filter(Boolean).join(" · ") || "—"}</dd>
            </dl></section>
            <section className="fmla-detail-section"><h3>Prudential data</h3><dl>
              <dt>Import date</dt><dd>{formatDate(detail.importDate || detail.intakeDate)}</dd><dt>Import source</dt><dd>{detail.source || "Manual entry"}</dd>
              <dt>Email subject</dt><dd>{detail.originalEmailSubject || "Not available"}</dd><dt>Email body</dt><dd className="fmla-email-body">{detail.originalEmailBody || "Prudential email intake is not connected in this prototype."}</dd>
              <dt>Validation status</dt><dd>{detail.validationStatus || "Not required"}</dd><dt>Validated by</dt><dd>{detail.validatedBy || "—"}</dd><dt>Validation date</dt><dd>{detail.validatedAt ? new Date(detail.validatedAt).toLocaleString() : "—"}</dd>
            </dl></section>
            <section className="fmla-detail-section"><h3>Case timeline</h3><ol className="std-timeline">
              {[["Case start", startDateOf(detail)], ["4-month letter", milestones(detail).fourMonths], ["5-month review", milestones(detail).fiveMonths], ["Approved through", approvedDateOf(detail)], ["Return to work", rtwDateOf(detail)], ["LTD transition", milestones(detail).transitionToLTD]].filter(([, date]) => date).map(([label, date]) => <li key={label}><span /><div><strong>{label}</strong><small>{formatDate(date)}</small></div></li>)}
            </ol></section>
            <section className="fmla-detail-section"><h3>Documents & communication history</h3><p className="fmla-prototype-note">File references and delivery records are local metadata only.</p>
              <ul className="std-document-list">{(detail.documents || detail.documentNames || []).length ? (detail.documents || detail.documentNames).map((item) => <li key={item}><FileText size={13} />{typeof item === "string" ? item : item.name}</li>) : <li>No documents recorded</li>}</ul>
              <h4>Communications</h4>              {detail.communications?.length ? <ul className="std-communication-list">{detail.communications.map((entry, index) => <li key={`${entry.createdAt}-${index}`}><Mail size={13} /><span><strong>{entry.type}</strong><small>{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ""} · {entry.status}</small>{entry.subject && <small>Subject: {entry.subject}</small>}{entry.to?.length > 0 && <small>To: {entry.to.map((recipient) => `${recipient.name} <${recipient.email}>`).join("; ")}</small>}{entry.cc?.length > 0 && <small>CC: {entry.cc.map((recipient) => `${recipient.name} <${recipient.email}>`).join("; ")}</small>}{entry.body && <small>{entry.body}</small>}</span></li>)}</ul> : <p className="fmla-empty-inline">No communications recorded.</p>}
              {detail.letterHistory?.length > 0 && <p className="fmla-prototype-note">4-month letters generated: {detail.letterHistory.length}</p>}
            </section>
          </div>
          <section className="fmla-detail-section fmla-audit-section"><h3>Audit history</h3>{detail.auditHistory?.length ? <ol className="fmla-audit-list">{[...detail.auditHistory].reverse().map((entry, index) => <li key={`${entry.timestamp}-${index}`}><span className="fmla-audit-dot" /><div><strong>{entry.action}</strong><small>{entry.user || "HR user"} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "Time unavailable"}</small>{entry.details && <p>{entry.details}</p>}{entry.previousValue && <p>{entry.previousValue} → {entry.newValue}</p>}</div></li>)}</ol> : <p className="fmla-empty-inline">No audit history available.</p>}</section>
        </div>
        <footer className="fmla-dialog-actions">
          {isPendingValidation(detail) && <Button variant="primary" icon={ShieldCheck} onClick={() => validateCase(detail)}>Validate record</Button>}
          {detail.fourMonths && detail.fourMonths <= todayString && !detail.fourMonthLetterGeneratedAt && <Button icon={FileText} onClick={() => { setDetailId(""); setLetterCaseId(detail.id); }}>Preview 4-month letter</Button>}
          <Button onClick={() => openEdit(detail)}>Edit case</Button><Button onClick={() => setDetailId("")}>Close</Button>
        </footer>
      </Modal>}

      {letterCase && <Modal title="STD 4-Month Letter Preview" subtitle="Review the generated draft before any future delivery." onClose={() => setLetterCaseId("")}>
        <div className="std-letter-preview">
          <p>{employeeName(letterEmployee)} ({letterCase.employeeId})</p>
          <p>Position: {letterEmployee?.jobTitle || letterEmployee?.positionTitle || "—"}<br />Department: {letterEmployee?.department || "—"}</p>
          <p>STD Start Date: {formatDate(startDateOf(letterCase))}<br />Current STD Status: {statusOf(letterCase)}<br />Return To Work Date: {formatDate(rtwDateOf(letterCase))}<br />Case Number: {claimIdOf(letterCase)}</p>
          <p>This draft is generated as a local preview only. PDF creation and email delivery are not configured.</p>
        </div>
        <footer className="fmla-dialog-actions"><Button onClick={() => setLetterCaseId("")}>Close</Button><Button variant="primary" icon={Check} onClick={() => generateLetter(letterCase)}>Record draft generated</Button></footer>
      </Modal>}
    </section>
  );
}
