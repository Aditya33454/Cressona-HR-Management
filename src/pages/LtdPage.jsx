// Provides the LTD dashboard, manual case register, exhaustion alerts, and calculation-rule management.
// Calculates exhaustion from STD start dates using the active seniority rule stored with each case.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowDownToLine, CalendarClock, Check, ChevronDown, ChevronUp, Clock3, FileText, Mail, Plus, Printer, Search, Settings2, ShieldCheck, X } from "lucide-react";
import { newRecordId } from "../data/initialRecords.js";
import { Button, PageHeader, StatGrid, StatusPill } from "../components/Primitives.jsx";
import { useRecords } from "../state/RecordsContext.jsx";

const PAGE_SIZE = 10;
const STATUSES = ["Active", "Approved", "Pending", "Under Review", "Returned to Work", "Exhausted", "Terminated", "Closed"];
const YES_NO = ["Yes", "No"];
const COLUMNS = [
  { key: "status", label: "LTD Status" },
  { key: "stdStartDate", label: "STD Start Date" },
  { key: "ltdStartDate", label: "LTD Start Date" },
  { key: "ltdApprovalThru", label: "LTD Approval Thru" },
  { key: "rtwDate", label: "RTW Date" },
  { key: "exhaustionDate", label: "LTD Exhaustion" },
  { key: "transitionEmailSent", label: "Transition Email to GBS/Benefits" },
  { key: "appointmentSet", label: "Appointment Set in Outlook for Term" },
  { key: "approvalLetterReceived", label: "Prudential LTD Approval Letter Received" },
];
const EMPTY_CASE = {
  employeeId: "",
  status: "Active",
  stdStartDate: "",
  ltdStartDate: "",
  ltdApprovalThru: "",
  rtwDate: "",
  transitionEmailSent: "No",
  transitionEmailDate: "",
  appointmentSet: "No",
  appointmentDate: "",
  appointmentNotes: "",
  approvalLetterReceived: "No",
  notes: "",
  documents: [],
};
const DEFAULT_RULE = {
  id: "LTD-RULE-01",
  minSeniorityYears: 0,
  maxSeniorityYears: 5,
  durationMonths: 12,
  ruleName: "1-Year LTD Rule (0–5 Years Seniority)",
  active: true,
};
const EXHAUSTION_TO_EMAIL = "Robin (HR administrator)";

function employeeName(employee) {
  if (!employee) return "Employee not found";
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.id;
}

function supervisor(employee, employees) {
  const id = employee?.supervisorEmployeeId || employee?.managerEmployeeId;
  const manager = employees.find((candidate) => candidate.id === id);
  return manager ? employeeName(manager) : employee?.managerName || employee?.supervisorName || "";
}

function dateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addMonths(value, months) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return "";
  const index = month - 1 + months;
  const targetYear = year + Math.floor(index / 12);
  const targetMonth = (index % 12 + 12) % 12;
  const endOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(Math.min(day, endOfMonth)).padStart(2, "0")}`;
}

function addDays(value, days) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + days);
  return dateString(date);
}

function completedYears(from, through) {
  if (!from || !through) return null;
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${through}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
  let years = end.getFullYear() - start.getFullYear();
  // Subtract one until the anniversary date has passed; seniority is completed years, not year-number difference.
  if (end.getMonth() < start.getMonth() || (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())) years--;
  return years;
}

function getStdStart(employeeId, stdRecords) {
  // Prefer the latest qualifying STD case when an employee has multiple historical claims.
  const matches = stdRecords.filter((record) => record.employeeId === employeeId
    && ["Approved", "Active", "Extended", "Returned to Work"].includes(record.status)
    && (record.startDate || record.leaveStart));
  matches.sort((a, b) => String(b.startDate || b.leaveStart).localeCompare(String(a.startDate || a.leaveStart)));
  return matches[0] || null;
}

function recordDates(record) {
  const employee = record.employee || null;
  const stdStartDate = record.stdStartDate || record.claimStart || "";
  const ltdStartDate = record.ltdStartDate || "";
  const seniorityDate = record.seniorityDate || employee?.departmentSeniorityDate || employee?.hireDate || "";
  const referenceDate = ltdStartDate;
  const seniorityYears = completedYears(seniorityDate, referenceDate);
  const rules = record.rules || [];
  // Rules are stored on the case as a calculation snapshot; both seniority bounds are inclusive.
  const rule = seniorityYears === null ? null : rules.find((item) => item.active !== false
    && seniorityYears >= Number(item.minSeniorityYears)
    && (item.maxSeniorityYears === "" || item.maxSeniorityYears === null || item.maxSeniorityYears === undefined || seniorityYears <= Number(item.maxSeniorityYears)));
  return {
    stdStartDate,
    ltdStartDate,
    seniorityDate,
    seniorityYears,
    rule,
    appliedRule: rule?.ruleName || "",
    // The selected duration is applied to the STD claim start, while eligibility uses seniority at LTD start.
    formula: rule && stdStartDate ? `${stdStartDate} + ${rule.durationMonths} months` : "",
    exhaustionDate: rule ? addMonths(stdStartDate, Number(rule.durationMonths)) : "",
  };
}

function statusOf(record) {
  if (record.status === "Upcoming") return "Active";
  if (record.status === "Action required") return "Active";
  return record.status || "Active";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(date);
}

function daysUntil(value, today) {
  if (!value) return null;
  const target = new Date(`${value}T00:00:00`);
  const now = new Date(`${today}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target - now) / 86400000);
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function exportCases(cases) {
  const rows = [
    COLUMNS.map((column) => csvCell(column.label)).join(","),
    ...cases.map((record) => COLUMNS.map(({ key }) => {
      if (key === "status") return csvCell(statusOf(record));
      if (key === "exhaustionDate") return csvCell(recordDates(record).exhaustionDate);
      return csvCell(record[key]);
    }).join(",")),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `ltd-filtered-cases-${dateString()}.csv`;
  anchor.click();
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
  const rows = cases.map((record) => `<tr>${COLUMNS.map(({ key }) => {
    const value = key === "status" ? statusOf(record) : key === "exhaustionDate" ? recordDates(record).exhaustionDate : record[key];
    return `<td>${escapeHtml(value || "—")}</td>`;
  }).join("")}</tr>`).join("");
  printWindow.document.write(`<!doctype html><html><head><title>LTD case register</title><style>body{font:12px Arial,sans-serif;color:#111;padding:24px}h1{font-size:20px}p{color:#555}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:7px;text-align:left}th{background:#eee}@media print{body{padding:0}}</style></head><body><h1>Long-Term Disability case register</h1><p>Filtered results · ${cases.length} cases · ${new Date().toLocaleDateString()}</p><table><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody></table><script>window.onload=()=>window.print();</script></body></html>`);
  printWindow.document.close();
  return true;
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="dialog-backdrop fmla-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog fmla-dialog fmla-dialog--wide" role="dialog" aria-modal="true" aria-label={title}>
        <header className="dialog-header"><div><h2>{title}</h2><p>{subtitle}</p></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></header>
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
        ? <textarea value={value ?? ""} onChange={(event) => onChange(event.target.value)} rows={3} />
        : <input type={type} value={type === "file" ? undefined : value ?? ""} onChange={(event) => onChange(type === "file" ? Array.from(event.target.files, (file) => file.name) : event.target.value)} required={required} readOnly={readOnly} multiple={multiple} />}
      {help && <small>{help}</small>}
    </label>
  );
}

function EmployeeSummary({ employee, employees }) {
  const values = [
    ["Employee ID", employee?.id],
    ["Employee Number", employee?.employeeNumber],
    ["First Name", employee?.firstName || employee?.preferredName],
    ["Last Name", employee?.lastName],
    ["Department", employee?.department],
    ["Position", employee?.jobTitle || employee?.positionTitle],
    ["Supervisor", supervisor(employee, employees)],
    ["Cost Center", employee?.costCenter],
    ["Hire Date", formatDate(employee?.hireDate)],
    ["Seniority Date", formatDate(employee?.departmentSeniorityDate || employee?.hireDate)],
    ["Employment Status", employee?.status],
  ];
  return <dl className="std-employee-fields ltd-employee-summary">{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>;
}

export default function LtdPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { records, storageError, addRecord, updateRecord } = useRecords();
  const employees = records.employees;
  const allRules = records.ltdRules?.length ? records.ltdRules : [DEFAULT_RULE];
  const savedFilters = records.ltdSavedFilters || [];
  const today = dateString();
  const cases = useMemo(() => records.ltd.map((record) => {
    const employee = employees.find((item) => item.id === record.employeeId);
    const linkedStd = getStdStart(record.employeeId, records.std);
    const stdStartDate = record.stdStartDate || linkedStd?.startDate || linkedStd?.leaveStart || record.claimStart || "";
    const dates = recordDates({ ...record, stdStartDate, employee, rules: allRules });
    return { ...record, employee, ...dates, status: statusOf(record) };
  }), [records.ltd, records.std, employees, allRules]);
  const view = location.pathname === "/ltd/cases" ? "cases"
    : location.pathname === "/ltd/alerts" ? "alerts"
      : location.pathname === "/ltd/rules" ? "rules"
        : "overview";
  const viewTitles = {
    overview: ["Long-Term Disability", "Manually manage LTD cases and monitor benefit exhaustion deadlines."],
    cases: ["LTD Case Register", "Search, update, and track employee LTD cases."],
    alerts: ["LTD Exhaustion Alerts", "Review cases approaching or reaching their calculated exhaustion dates."],
    rules: ["LTD Exhaustion Rules", "Maintain the seniority bands and exhaustion durations used by the calculator."],
  };
  const [title, subtitle] = viewTitles[view];
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [letterFilter, setLetterFilter] = useState("");
  const [transitionFilter, setTransitionFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [positionFilter, setPositionFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [savedFilterId, setSavedFilterId] = useState("");
  const [sortKey, setSortKey] = useState("exhaustionDate");
  const [sortDirection, setSortDirection] = useState("asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState(EMPTY_CASE);
  const [detailId, setDetailId] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [ruleDraft, setRuleDraft] = useState(null);
  const [ruleError, setRuleError] = useState("");

  const exhaustionNear30 = cases.filter((record) => {
    const days = daysUntil(record.exhaustionDate, today);
    return days !== null && days >= 0 && days <= 30 && !["Returned to Work", "Closed", "Terminated"].includes(record.status);
  });
  const exhaustionNear7 = exhaustionNear30.filter((record) => daysUntil(record.exhaustionDate, today) <= 7);
  const stats = [
    { label: "Total LTD cases", value: cases.length, note: "All manually managed records", icon: FileText },
    { label: "Active LTD cases", value: cases.filter((record) => ["Active", "Approved"].includes(record.status)).length, note: "Current LTD cases", tone: "green", icon: ShieldCheck },
    { label: "Pending review", value: cases.filter((record) => ["Pending", "Under Review"].includes(record.status)).length, note: "Awaiting HR action", tone: "amber", icon: AlertTriangle },
    { label: "Returning to work", value: cases.filter((record) => record.status === "Returned to Work" || record.rtwDate).length, note: "RTW date recorded", tone: "blue", icon: Check },
    { label: "Exhausting within 30 days", value: exhaustionNear30.length, note: "Upcoming exhaustion dates", tone: "amber", icon: CalendarClock },
    { label: "Exhausting within 7 days", value: exhaustionNear7.length, note: "Urgent HR review", tone: "red", icon: Clock3 },
    { label: "LTD exhausted", value: cases.filter((record) => record.status === "Exhausted" || (record.exhaustionDate && record.exhaustionDate < today && !["Closed", "Terminated", "Returned to Work"].includes(record.status))).length, note: "Benefits exhausted", tone: "red", icon: AlertTriangle },
    { label: "Closed cases", value: cases.filter((record) => record.status === "Closed").length, note: "Closed LTD records", icon: Check },
  ];

  const alerts = exhaustionNear30.map((record) => {
    const days = daysUntil(record.exhaustionDate, today);
    return {
      id: `exhaustion-${record.id}`,
      recordId: record.id,
      severity: days <= 7 ? "danger" : "warning",
      title: days === 0 ? `${employeeName(record.employee)} exhausts today` : days === 1 ? `${employeeName(record.employee)} exhausts tomorrow` : `${employeeName(record.employee)} exhausts in ${days} days`,
      detail: `${record.employeeId} · ${formatDate(record.exhaustionDate)} · ${record.appliedRule || "No matching rule"}`,
    };
  });

  useEffect(() => {
    records.ltd.forEach((record) => {
      const employee = employees.find((item) => item.id === record.employeeId);
      const linkedStd = getStdStart(record.employeeId, records.std);
      const stdStartDate = record.stdStartDate || linkedStd?.startDate || linkedStd?.leaveStart || record.claimStart || "";
      const seniorityDate = record.seniorityDate || employee?.departmentSeniorityDate || employee?.hireDate || "";
      const calculated = recordDates({ ...record, stdStartDate, seniorityDate, employee, rules: allRules });
      const changed = calculated.stdStartDate !== (record.stdStartDate || "")
        || calculated.seniorityDate !== (record.seniorityDate || "")
        || calculated.seniorityYears !== (record.seniorityYears ?? null)
        || calculated.appliedRule !== (record.appliedRule || "")
        || calculated.exhaustionDate !== (record.exhaustionDate || "")
        || calculated.formula !== (record.formula || "");
      if (!changed) return;
      const timestamp = new Date().toISOString();
      updateRecord("ltd", record.id, {
        stdStartDate: calculated.stdStartDate,
        seniorityDate,
        seniorityYears: calculated.seniorityYears,
        appliedRule: calculated.appliedRule,
        exhaustionDate: calculated.exhaustionDate,
        formula: calculated.formula,
        auditHistory: [...(record.auditHistory || []), {
          action: "Exhaustion date recalculated",
          user: "System",
          timestamp,
          previousValue: record.exhaustionDate || "",
          newValue: calculated.exhaustionDate || "",
          details: calculated.appliedRule || "No active rule matches seniority.",
        }],
      });
    });
  }, [records.ltd, records.std, employees, allRules, updateRecord]);

  useEffect(() => {
    cases.forEach((record) => {
      if (!record.exhaustionDate || record.exhaustionDate !== addDays(today, 1)) return;
      if (["Returned to Work", "Closed", "Terminated", "Exhausted"].includes(record.status)) return;
      const alreadyNotified = record.notifications?.some((notification) => notification.type === "LTD exhaustion reminder" && notification.exhaustionDate === record.exhaustionDate);
      if (alreadyNotified) return;
      const timestamp = new Date().toISOString();
      const message = {
        type: "LTD exhaustion reminder",
        createdAt: timestamp,
        status: "Prepared — email integration required",
        deliverySuccess: false,
        to: EXHAUSTION_TO_EMAIL,
        subject: `URGENT: LTD Exhaustion Reached Tomorrow - ${employeeName(record.employee)} (${record.employeeId})`,
        body: [
          "Employee Details",
          `Employee Name: ${employeeName(record.employee)}`,
          `Employee ID: ${record.employeeId}`,
          `Department: ${record.employee?.department || "—"}`,
          `Position: ${record.employee?.jobTitle || record.employee?.positionTitle || "—"}`,
          `Manager: ${record.employee ? supervisor(record.employee, employees) : "—"}`,
          `STD Start Date: ${formatDate(record.stdStartDate)}`,
          `LTD Start Date: ${formatDate(record.ltdStartDate)}`,
          `LTD Exhaustion Date: ${formatDate(record.exhaustionDate)}`,
          `Current LTD Status: ${record.status}`,
          `Prudential Approval Letter Received: ${record.approvalLetterReceived || "No"}`,
          `Transition Email Sent: ${record.transitionEmailSent || "No"}`,
          `Appointment Scheduled: ${record.appointmentSet || "No"}`,
          "",
          "This employee's LTD benefits are scheduled to reach exhaustion tomorrow.",
          "Please review the employee's case and take any required HR, benefits, payroll, employment, or termination actions.",
          "",
          "Thank you,",
          "HR Management System",
        ].join("\n"),
      };
      updateRecord("ltd", record.id, {
        reminderDate: today,
        notifications: [...(record.notifications || []), message],
        auditHistory: [...(record.auditHistory || []), {
          action: "Reminder email prepared",
          user: "System (browser prototype)",
          timestamp,
          details: "Reminder is prepared for Robin; email delivery is not connected.",
          previousValue: "",
          newValue: message.status,
        }],
      });
    });
  }, [cases, today, employees, updateRecord]);

  const filtered = useMemo(() => cases.filter((record) => {
    if (view === "alerts" && !alerts.some((alert) => alert.recordId === record.id)) return false;
    const needle = query.trim().toLowerCase();
    const employee = record.employee;
    const text = [
      record.employeeId, employee?.employeeNumber, employeeName(employee), employee?.department,
      employee?.jobTitle, employee?.positionTitle, supervisor(employee, employees), statusOf(record),
      record.exhaustionDate, record.approvalLetterReceived, record.transitionEmailSent,
    ].filter(Boolean).join(" ").toLowerCase();
    return (!needle || text.includes(needle))
      && (!statusFilter || record.status === statusFilter)
      && (!dateFrom || record.exhaustionDate && record.exhaustionDate >= dateFrom)
      && (!dateTo || record.exhaustionDate && record.exhaustionDate <= dateTo)
      && (!letterFilter || record.approvalLetterReceived === letterFilter)
      && (!transitionFilter || record.transitionEmailSent === transitionFilter)
      && (!departmentFilter || employee?.department === departmentFilter)
      && (!positionFilter || (employee?.jobTitle || employee?.positionTitle) === positionFilter)
      && (!managerFilter || supervisor(employee, employees) === managerFilter);
  }).sort((a, b) => {
    const left = sortKey === "status" ? a.status : sortKey === "exhaustionDate" ? a.exhaustionDate : a[sortKey] || "";
    const right = sortKey === "status" ? b.status : sortKey === "exhaustionDate" ? b.exhaustionDate : b[sortKey] || "";
    const compare = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
    return sortDirection === "asc" ? compare : -compare;
  }), [cases, employees, view, alerts, query, statusFilter, dateFrom, dateTo, letterFilter, transitionFilter, departmentFilter, positionFilter, managerFilter, sortKey, sortDirection]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const detail = cases.find((record) => record.id === detailId);
  const detailEmployee = detail?.employee;
  const draftEmployee = employees.find((employee) => employee.id === draft.employeeId);
  const linkedStd = getStdStart(draft.employeeId, records.std);
  const calculation = recordDates({ ...draft, employee: draftEmployee, rules: allRules });

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  }

  function saveCase(event) {
    event.preventDefault();
    setError("");
    if (!draft.employeeId || !draftEmployee) return setError("Select an employee from the employee directory.");
    if (!draft.ltdStartDate) return setError("Enter the LTD Start Date.");
    if (draft.ltdApprovalThru && draft.ltdApprovalThru < draft.ltdStartDate) return setError("LTD Approval Thru cannot be earlier than LTD Start Date.");
    if (draft.rtwDate && draft.rtwDate < draft.ltdStartDate) return setError("RTW Date cannot be earlier than LTD Start Date.");
    const timestamp = new Date().toISOString();
    const previous = records.ltd.find((record) => record.id === editingId);
    const selectedStd = getStdStart(draft.employeeId, records.std);
    const stdStartDate = selectedStd ? selectedStd.startDate || selectedStd.leaveStart : draft.stdStartDate;
    const seniorityDate = draft.seniorityDate || draftEmployee.departmentSeniorityDate || draftEmployee.hireDate || "";
    const calculated = recordDates({ ...draft, stdStartDate, ltdStartDate: draft.ltdStartDate, seniorityDate, employee: draftEmployee, rules: allRules });
    const next = {
      ...draft,
      employeeName: employeeName(draftEmployee),
      employeeNumber: draftEmployee.employeeNumber || "",
      stdStartDate,
      claimStart: stdStartDate,
      seniorityDate,
      hireDate: draftEmployee.hireDate || "",
      status: draft.status,
      exhaustionDate: calculated.exhaustionDate,
      appliedRule: calculated.rule?.ruleName || "",
      seniorityYears: calculated.seniorityYears,
      formula: calculated.rule ? `${stdStartDate} + ${calculated.rule.durationMonths} months` : "",
      updatedAt: timestamp,
      source: "Manual entry",
    };
    if (editingId) {
      const changedKeys = [...new Set([...Object.keys(draft), "exhaustionDate", "appliedRule", "seniorityYears"])]
        .filter((key) => JSON.stringify(previous?.[key] ?? "") !== JSON.stringify(next[key] ?? ""));
      const history = changedKeys.map((key) => ({
        action: key === "status" ? "Status changed" : key === "documents" ? "Document uploaded" : key === "exhaustionDate" ? "Exhaustion date recalculated" : "Record updated",
        user: "Current HR user",
        timestamp,
        previousValue: String(previous?.[key] ?? ""),
        newValue: String(next[key] ?? ""),
        details: key,
      }));
      updateRecord("ltd", editingId, {
        ...next,
        auditHistory: [...(previous.auditHistory || []), ...history],
        statusHistory: draft.status !== previous.status
          ? [...(previous.statusHistory || []), { from: previous.status, to: draft.status, changedBy: "Current HR user", changedAt: timestamp }]
          : previous.statusHistory || [],
      });
      notify(`LTD case for ${employeeName(draftEmployee)} updated.`);
    } else {
      const id = newRecordId("ltd", records);
      addRecord("ltd", {
        ...next,
        id,
        createdAt: timestamp,
        transitionEmailSent: draft.transitionEmailSent || "No",
        appointmentSet: draft.appointmentSet || "No",
        approvalLetterReceived: draft.approvalLetterReceived || "No",
        documents: draft.documents || [],
        notifications: [],
        communications: [],
        statusHistory: [{ from: "", to: draft.status, changedBy: "Current HR user", changedAt: timestamp }],
        auditHistory: [{ action: "Record created", user: "Current HR user", timestamp, previousValue: "", newValue: draft.status }],
      });
      notify(`LTD case for ${employeeName(draftEmployee)} created.`);
    }
    setFormOpen(false);
  }

  function openCreate() {
    setDraft({ ...EMPTY_CASE });
    setEditingId("");
    setError("");
    setFormOpen(true);
  }

  function openEdit(record) {
    setDraft({
      ...EMPTY_CASE,
      ...record,
      status: statusOf(record),
      stdStartDate: record.stdStartDate || record.claimStart || "",
      documents: (record.documents || record.documentNames || []).map((document) => typeof document === "string" ? { name: document, category: "Other document" } : document),
    });
    setEditingId(record.id);
    setDetailId("");
    setError("");
    setFormOpen(true);
  }

  function toggleSort(key) {
    if (key === sortKey) setSortDirection((direction) => direction === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDirection("asc"); }
    setPage(1);
  }

  function saveCurrentFilter() {
    const label = window.prompt("Name this saved filter:");
    if (!label?.trim()) return;
    addRecord("ltdSavedFilters", {
      id: `LTD-FILTER-${Date.now()}`,
      label: label.trim(),
      filters: { query, statusFilter, dateFrom, dateTo, letterFilter, transitionFilter, departmentFilter, positionFilter, managerFilter },
    });
    notify(`Saved filter "${label.trim()}".`);
  }

  function applySavedFilter(id) {
    setSavedFilterId(id);
    const saved = savedFilters.find((item) => item.id === id);
    if (!saved) return;
    setQuery(saved.filters.query || "");
    setStatusFilter(saved.filters.statusFilter || "");
    setDateFrom(saved.filters.dateFrom || "");
    setDateTo(saved.filters.dateTo || "");
    setLetterFilter(saved.filters.letterFilter || "");
    setTransitionFilter(saved.filters.transitionFilter || "");
    setDepartmentFilter(saved.filters.departmentFilter || "");
    setPositionFilter(saved.filters.positionFilter || "");
    setManagerFilter(saved.filters.managerFilter || "");
    setPage(1);
  }

  function saveRule(event) {
    event.preventDefault();
    setRuleError("");
    const min = Number(ruleDraft.minSeniorityYears);
    const max = ruleDraft.maxSeniorityYears === "" ? null : Number(ruleDraft.maxSeniorityYears);
    const months = Number(ruleDraft.durationMonths);
    if (!ruleDraft.ruleName.trim() || !Number.isInteger(min) || min < 0 || (max !== null && (!Number.isInteger(max) || max < min)) || !Number.isInteger(months) || months < 1) {
      return setRuleError("Enter a rule name, valid whole-year seniority range, and duration of at least one month.");
    }
    const overlap = allRules.some((rule) => rule.id !== ruleDraft.id && rule.active !== false
      && min <= (rule.maxSeniorityYears === "" || rule.maxSeniorityYears === null || rule.maxSeniorityYears === undefined ? Infinity : Number(rule.maxSeniorityYears))
      && (max ?? Infinity) >= Number(rule.minSeniorityYears));
    if (ruleDraft.active && overlap) return setRuleError("Active seniority ranges cannot overlap.");
    const nextRule = { ...ruleDraft, minSeniorityYears: min, maxSeniorityYears: max, durationMonths: months };
    const nextRules = [...allRules.filter((rule) => rule.id !== ruleDraft.id), nextRule];
    if (allRules.some((rule) => rule.id === ruleDraft.id)) {
      updateRecord("ltdRules", ruleDraft.id, nextRule);
    } else {
      addRecord("ltdRules", nextRule);
    }
    records.ltd.forEach((record) => {
      const employee = employees.find((item) => item.id === record.employeeId);
      const calculated = recordDates({ ...record, employee, rules: nextRules });
      if (calculated.exhaustionDate === (record.exhaustionDate || "") && calculated.appliedRule === (record.appliedRule || "")) return;
      const timestamp = new Date().toISOString();
      updateRecord("ltd", record.id, {
        exhaustionDate: calculated.exhaustionDate,
        appliedRule: calculated.appliedRule,
        seniorityYears: calculated.seniorityYears,
        formula: calculated.formula,
        auditHistory: [...(record.auditHistory || []), {
          action: "Exhaustion date recalculated",
          user: "Current HR user",
          timestamp,
          previousValue: record.exhaustionDate || "",
          newValue: calculated.exhaustionDate || "",
          details: calculated.appliedRule || "No active rule matches seniority.",
        }],
      });
    });
    setRuleDraft(null);
    notify("Exhaustion rule saved.");
  }

  function deleteRule(rule) {
    if (!window.confirm(`Delete the "${rule.ruleName}" exhaustion rule?`)) return;
    updateRecord("ltdRules", rule.id, { active: false });
    notify("Rule deactivated. Historical case records are unchanged.");
  }

  const setFilter = (setter) => (value) => { setter(value); setPage(1); };

  return (
    <section className="page-content module-page fmla-page ltd-page">
      <PageHeader eyebrow="DISABILITY MANAGEMENT" title={title} subtitle={subtitle}
        actions={view !== "alerts" && view !== "rules" ? <Button variant="primary" icon={Plus} onClick={openCreate}>New LTD case</Button> : null} />
      <div className="fmla-connection-note" role="note"><AlertTriangle size={15} /><span><strong>Manual LTD records</strong> · No Prudential email ingestion. Reminder emails are prepared in this browser; reliable scheduled delivery requires a backend service.</span></div>
      {storageError && <div className="fmla-error fmla-storage-error" role="alert">{storageError}</div>}

      {view === "overview" && <>
        <StatGrid stats={stats} />
        <div className="fmla-overview-grid">
          <section className="panel fmla-overview-panel">
            <div className="panel-header"><div><h2 className="panel-title">LTD exhaustion approaching</h2><p className="panel-subtitle">Cases nearing the calculated exhaustion date.</p></div><button className="text-button" type="button" onClick={() => navigate("/ltd/alerts")}>View alerts ({alerts.length})</button></div>
            <div className="std-milestone-list">{exhaustionNear30.slice(0, 5).map((record) => {
              const days = daysUntil(record.exhaustionDate, today);
              return <button type="button" key={record.id} onClick={() => setDetailId(record.id)}><span><strong>{employeeName(record.employee)}</strong><small>{record.employeeId} · {record.appliedRule || "No rule configured"}</small></span><time className={days <= 7 ? "ltd-text-danger" : "ltd-text-warning"}>{formatDate(record.exhaustionDate)}</time></button>;
            })}{!exhaustionNear30.length && <p className="fmla-empty-inline">No LTD cases exhaust within 30 days.</p>}</div>
          </section>
          <section className="panel fmla-overview-panel">
            <div className="panel-header"><div><h2 className="panel-title">Cases missing an exhaustion rule</h2><p className="panel-subtitle">Set seniority bands in Exhaustion Rules to calculate.</p></div><button className="text-button" type="button" onClick={() => navigate("/ltd/rules")}>Manage rules</button></div>
            <div className="fmla-overview-list">{cases.filter((record) => !record.exhaustionDate).slice(0, 5).map((record) => <button type="button" key={record.id} onClick={() => setDetailId(record.id)}><span><strong>{employeeName(record.employee)}</strong><small>{record.employeeId} · {record.seniorityYears === null ? "Missing seniority date" : `${record.seniorityYears} years seniority`}</small></span><span className="fmla-validation-badge"><Settings2 size={12} />Rule needed</span></button>)}{cases.every((record) => record.exhaustionDate) && <p className="fmla-empty-inline">All cases have a configured exhaustion calculation.</p>}</div>
          </section>
        </div>
      </>}

      {view === "alerts" && <section className="panel fmla-notifications">
        <div className="panel-header"><div><h2 className="panel-title">Exhaustion reminder alerts</h2><p className="panel-subtitle">Reminder draft is prepared one day before exhaustion; no email is sent from the browser.</p></div><span className="queue-count">{alerts.length} alerts</span></div>
        {alerts.length ? <div className="fmla-alert-list">{alerts.map((alert) => <button type="button" key={alert.id} className={`fmla-alert fmla-alert--${alert.severity}`} onClick={() => setDetailId(alert.recordId)}><AlertTriangle size={15} /><span><strong>{alert.title}</strong><small>{alert.detail}</small></span></button>)}</div> : <p className="fmla-empty-inline">No active exhaustion alerts.</p>}
      </section>}

      {view === "rules" && <section className="panel ltd-rules-panel">
        <div className="panel-header"><div><h2 className="panel-title">Exhaustion calculation rules</h2><p className="panel-subtitle">Rules match completed seniority years on the LTD Start Date. Exhaustion is STD Start Date plus the configured number of months.</p></div><Button icon={Plus} onClick={() => { setRuleError(""); setRuleDraft({ id: `LTD-RULE-${Date.now()}`, minSeniorityYears: "", maxSeniorityYears: "", durationMonths: 12, ruleName: "", active: true }); }}>Add rule</Button></div>
        <div className="ltd-rule-warning"><AlertTriangle size={15} />Only the stated 0–5 year / 12-month rule is configured. The spreadsheet was not present in the workspace; add its remaining seniority bands before relying on calculations outside this range.</div>
        <div className="table-wrap"><table className="ltd-rules-table"><thead><tr><th>Rule</th><th>Minimum seniority years</th><th>Maximum seniority years</th><th>Exhaustion duration (months)</th><th>Status</th><th>Actions</th></tr></thead><tbody>{allRules.map((rule) => <tr key={rule.id}><td><strong>{rule.ruleName}</strong></td><td>{rule.minSeniorityYears}</td><td>{rule.maxSeniorityYears ?? "No maximum"}</td><td>{rule.durationMonths}</td><td>{rule.active === false ? "Inactive" : "Active"}</td><td><button className="text-button" type="button" onClick={() => { setRuleError(""); setRuleDraft({ ...rule, maxSeniorityYears: rule.maxSeniorityYears ?? "" }); }}>Edit</button>{rule.active !== false ? <button className="text-button ltd-delete-rule" type="button" onClick={() => deleteRule(rule)}>Deactivate</button> : <button className="text-button" type="button" onClick={() => { const maxOf = (value) => value === "" || value === null || value === undefined ? Infinity : Number(value); const overlap = allRules.some((candidate) => candidate.id !== rule.id && candidate.active !== false && Number(rule.minSeniorityYears) <= maxOf(candidate.maxSeniorityYears) && maxOf(rule.maxSeniorityYears) >= Number(candidate.minSeniorityYears)); if (overlap) { notify("This rule overlaps another active seniority range."); return; } updateRecord("ltdRules", rule.id, { active: true }); notify("Rule activated."); }}>Activate</button>}</td></tr>)}</tbody></table></div>
        <div className="ltd-rule-footnote">Changing a rule recalculates a case when it is next saved. Existing records keep the applied rule and calculation details recorded at their last save until recalculated.</div>
      </section>}

      {(view === "cases" || view === "alerts") && <section className="panel fmla-register">
        <div className="panel-header fmla-register-header"><div><h2 className="panel-title">{view === "alerts" ? "Cases requiring attention" : "LTD case register"}</h2><p className="panel-subtitle">Search employees, managers, status, and approval tracking. Export includes filtered results.</p></div>
          <div className="fmla-export-actions"><Button icon={ArrowDownToLine} onClick={() => { if (!filtered.length) return notify("No filtered cases to export."); exportCases(filtered); notify(`Exported ${filtered.length} filtered LTD cases as CSV.`); }}>Export Excel (CSV)</Button><Button icon={Printer} onClick={() => { if (!filtered.length) return notify("No filtered cases to print."); if (printCases(filtered)) notify("Print view opened. Choose Save as PDF."); else notify("Allow pop-ups to open the print view."); }}>Print / Save PDF</Button></div>
        </div>
        <div className="fmla-filters">
          <label className="fmla-search"><Search size={16} /><input value={query} aria-label="Search LTD cases" placeholder="Search employee, ID, department, manager" onChange={(event) => setFilter(setQuery)(event.target.value)} /><button type="button" disabled={!query} aria-label="Clear search" onClick={() => setFilter(setQuery)("")}><X size={15} /></button></label>
          <select aria-label="Filter by LTD status" value={statusFilter} onChange={(event) => setFilter(setStatusFilter)(event.target.value)}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select>
          <select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setFilter(setDepartmentFilter)(event.target.value)}><option value="">All departments</option>{[...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort().map((department) => <option key={department} value={department}>{department}</option>)}</select>
          <select aria-label="Filter by position" value={positionFilter} onChange={(event) => setFilter(setPositionFilter)(event.target.value)}><option value="">All positions</option>{[...new Set(employees.map((employee) => employee.jobTitle || employee.positionTitle).filter(Boolean))].sort().map((position) => <option key={position} value={position}>{position}</option>)}</select>
          <select aria-label="Filter by manager" value={managerFilter} onChange={(event) => setFilter(setManagerFilter)(event.target.value)}><option value="">All managers</option>{[...new Set(employees.map((employee) => supervisor(employee, employees)).filter(Boolean))].sort().map((manager) => <option key={manager} value={manager}>{manager}</option>)}</select>
          <label className="fmla-date-filter"><span>Exhaustion from</span><input type="date" value={dateFrom} onChange={(event) => setFilter(setDateFrom)(event.target.value)} /></label>
          <label className="fmla-date-filter"><span>Exhaustion to</span><input type="date" value={dateTo} onChange={(event) => setFilter(setDateTo)(event.target.value)} /></label>
          <select aria-label="Approval letter received filter" value={letterFilter} onChange={(event) => setFilter(setLetterFilter)(event.target.value)}><option value="">Any approval letter</option>{YES_NO.map((value) => <option key={value} value={value}>Letter: {value}</option>)}</select>
          <select aria-label="Transition email filter" value={transitionFilter} onChange={(event) => setFilter(setTransitionFilter)(event.target.value)}><option value="">Any transition email</option>{YES_NO.map((value) => <option key={value} value={value}>Transition: {value}</option>)}</select>
          <select aria-label="Saved filters" value={savedFilterId} onChange={(event) => applySavedFilter(event.target.value)}><option value="">Saved filters</option>{savedFilters.map((filter) => <option value={filter.id} key={filter.id}>{filter.label}</option>)}</select>
          <button className="text-button" type="button" onClick={saveCurrentFilter}>Save filter</button>
          <button className="text-button fmla-clear" type="button" onClick={() => { setQuery(""); setStatusFilter(""); setDateFrom(""); setDateTo(""); setLetterFilter(""); setTransitionFilter(""); setDepartmentFilter(""); setPositionFilter(""); setManagerFilter(""); setSavedFilterId(""); setPage(1); }}>Clear filters</button>
        </div>
        <div className="table-wrap"><table className="fmla-table ltd-table"><thead><tr>{COLUMNS.map(({ key, label }) => <th key={key} aria-sort={sortKey === key ? sortDirection === "asc" ? "ascending" : "descending" : "none"}><button type="button" onClick={() => toggleSort(key)}>{label}{sortKey === key && (sortDirection === "asc" ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}</button></th>)}</tr></thead>
          <tbody>{visible.map((record) => {
            const remaining = daysUntil(record.exhaustionDate, today);
            const tone = record.status === "Exhausted" || remaining !== null && remaining <= 7 ? "ltd-row--danger"
              : remaining !== null && remaining <= 30 ? "ltd-row--warning"
                : record.status === "Returned to Work" ? "ltd-row--returned"
                  : ["Active", "Approved"].includes(record.status) ? "ltd-row--active" : "";
            return <tr key={record.id} className={tone}>
              <td><span className="ltd-status-cell"><StatusPill status={record.status} /><button className="fmla-record-link" type="button" onClick={() => setDetailId(record.id)}>{employeeName(record.employee)}</button><small className="ltd-employee-id">{record.employeeId}</small></span></td>
              <td>{formatDate(record.stdStartDate)}</td><td>{formatDate(record.ltdStartDate)}</td><td>{formatDate(record.ltdApprovalThru)}</td><td>{formatDate(record.rtwDate)}</td>
              <td><span className="ltd-exhaustion-cell">{formatDate(record.exhaustionDate)}{record.appliedRule && <small>{record.appliedRule}</small>}{!record.exhaustionDate && <small className="ltd-rule-missing">No matching rule</small>}</span></td>
              <td>{record.transitionEmailSent || "No"}</td><td>{record.appointmentSet || "No"}</td><td>{record.approvalLetterReceived || "No"}</td>
            </tr>;
          })}
            {!visible.length && <tr><td colSpan={COLUMNS.length}><div className="empty-state"><Search size={19} /><strong>{filtered.length || cases.length ? "No matching LTD cases" : "No LTD cases yet"}</strong>{filtered.length || cases.length ? "Adjust the search or filters." : "Create a case to begin tracking LTD."}</div></td></tr>}
          </tbody>
        </table></div>
        <footer className="table-footer fmla-table-footer"><span>Showing {visible.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} cases</span><div className="fmla-pagination"><button type="button" disabled={currentPage <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" disabled={currentPage >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer>
      </section>}

      {toast && <div className="toast-message fmla-toast" role="status">{toast}</div>}

      {formOpen && <Modal title={editingId ? "Edit LTD case" : "Create LTD case"} subtitle="Exhaustion is calculated from the linked or manually entered STD Start Date and configured seniority rule." onClose={() => setFormOpen(false)}>
        <form className="fmla-form" onSubmit={saveCase}>
          <div className="fmla-form-grid">
            <section className="fmla-form-section"><h3>Employee information</h3><div className="fmla-fields">
              <Field label="Employee" value={draft.employeeId} required options={[{ value: "", label: "Select employee" }, ...employees.map((employee) => ({ value: employee.id, label: `${employeeName(employee)} · ${employee.id}` }))]} onChange={(id) => {
                const employee = employees.find((item) => item.id === id);
                const std = getStdStart(id, records.std);
                setDraft((current) => ({ ...current, employeeId: id, stdStartDate: std ? std.startDate || std.leaveStart : "", seniorityDate: employee?.departmentSeniorityDate || employee?.hireDate || "" }));
              }} />
              <Field label="Employee number" value={draftEmployee?.employeeNumber || ""} readOnly onChange={() => {}} />
              <Field label="Department" value={draftEmployee?.department || ""} readOnly onChange={() => {}} />
              <Field label="Position" value={draftEmployee?.jobTitle || draftEmployee?.positionTitle || ""} readOnly onChange={() => {}} />
              <Field label="Supervisor" value={supervisor(draftEmployee, employees)} readOnly onChange={() => {}} />
              <Field label="Cost center" value={draftEmployee?.costCenter || ""} readOnly onChange={() => {}} />
              <Field label="Hire date" value={draftEmployee?.hireDate || ""} readOnly onChange={() => {}} />
              <Field label="Seniority date" value={draft.seniorityDate || draftEmployee?.departmentSeniorityDate || draftEmployee?.hireDate || ""} readOnly onChange={() => {}} />
              <Field label="Employment status" value={draftEmployee?.status || ""} readOnly onChange={() => {}} />
            </div></section>
            <section className="fmla-form-section"><h3>LTD information</h3><div className="fmla-fields">
              <Field label="LTD status" value={draft.status} required options={STATUSES} onChange={(value) => setDraft((current) => ({ ...current, status: value }))} />
              <Field label="STD Start Date" type="date" value={draft.stdStartDate} readOnly={Boolean(linkedStd)} help={linkedStd ? `Inherited from STD case ${linkedStd.claimId || linkedStd.id}.` : "No approved STD case found; enter the date manually."} onChange={(value) => setDraft((current) => ({ ...current, stdStartDate: value }))} />
              <Field label="LTD Start Date" type="date" value={draft.ltdStartDate} required onChange={(value) => setDraft((current) => ({ ...current, ltdStartDate: value }))} />
              <Field label="LTD Approval Thru" type="date" value={draft.ltdApprovalThru} onChange={(value) => setDraft((current) => ({ ...current, ltdApprovalThru: value }))} />
              <Field label="RTW Date" type="date" value={draft.rtwDate} onChange={(value) => setDraft((current) => ({ ...current, rtwDate: value }))} />
              <Field label="LTD Exhaustion (calculated)" value={formatDate(calculation.exhaustionDate)} readOnly onChange={() => {}} help={calculation.rule?.ruleName || "No active rule matches this seniority. Configure rules before relying on this date."} />
              <Field label="Transition email to GBS / Benefits" value={draft.transitionEmailSent} options={YES_NO} onChange={(value) => setDraft((current) => ({ ...current, transitionEmailSent: value, transitionEmailDate: value === "Yes" ? current.transitionEmailDate || new Date().toISOString() : "" }))} />
              <Field label="Email sent date" value={draft.transitionEmailDate ? new Date(draft.transitionEmailDate).toLocaleString() : ""} readOnly onChange={() => {}} />
              <Field label="Appointment set in Outlook for term" value={draft.appointmentSet} options={YES_NO} onChange={(value) => setDraft((current) => ({ ...current, appointmentSet: value, appointmentDate: value === "Yes" ? current.appointmentDate || today : "" }))} />
              <Field label="Appointment date" type="date" value={draft.appointmentDate} onChange={(value) => setDraft((current) => ({ ...current, appointmentDate: value }))} />
              <Field label="Prudential LTD approval letter received" value={draft.approvalLetterReceived} options={YES_NO} onChange={(value) => setDraft((current) => ({ ...current, approvalLetterReceived: value }))} />
              <Field label="HR notes" type="textarea" value={draft.notes} onChange={(value) => setDraft((current) => ({ ...current, notes: value }))} />
              <Field label="Appointment notes" type="textarea" value={draft.appointmentNotes} onChange={(value) => setDraft((current) => ({ ...current, appointmentNotes: value }))} />
            </div></section>
            <section className="fmla-form-section"><h3>Documents</h3><p className="fmla-prototype-note">Browser prototype stores filenames only. Use backend document storage for sensitive records.</p><div className="fmla-fields">
              {["Prudential Approval Letter", "Medical Documentation", "Benefit Documentation", "HR Notes", "Return-to-Work Documents"].map((category) => <Field key={category} label={category} type="file" multiple onChange={(names) => setDraft((current) => ({ ...current, documents: [...(current.documents || []), ...names.map((name) => ({ name, category }))] }))} />)}
              <div className="std-file-list">{draft.documents?.length ? draft.documents.map((document, index) => `${document.category}: ${document.name}`).join(" · ") : "No documents selected"}</div>
            </div></section>
          </div>
          {error && <div className="fmla-error" role="alert">{error}</div>}
          <footer className="fmla-dialog-actions"><Button type="button" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" variant="primary" icon={Check}>{editingId ? "Save changes" : "Create LTD case"}</Button></footer>
        </form>
      </Modal>}

      {detail && <Modal title={employeeName(detailEmployee)} subtitle={`${detail.employeeId} · ${detail.employeeNumber || detailEmployee?.employeeNumber || "Employee number unavailable"}`} onClose={() => setDetailId("")}>
        <div className="fmla-detail-body">
          <div className="fmla-detail-topline"><StatusPill status={detail.status} /><span className="ltd-exhaustion-prominent">LTD Exhaustion: {formatDate(detail.exhaustionDate)}</span></div>
          <section className="fmla-detail-section"><h3>Employee information & employment information</h3><EmployeeSummary employee={detailEmployee} employees={employees} /></section>
          <div className="fmla-detail-grid ltd-detail-grid">
            <section className="fmla-detail-section"><h3>LTD information</h3><dl>
              <dt>LTD status</dt><dd>{detail.status}</dd><dt>STD Start Date</dt><dd>{formatDate(detail.stdStartDate)}</dd><dt>LTD Start Date</dt><dd>{formatDate(detail.ltdStartDate)}</dd><dt>LTD Approval Thru</dt><dd>{formatDate(detail.ltdApprovalThru)}</dd><dt>RTW Date</dt><dd>{formatDate(detail.rtwDate)}</dd>
              <dt>Transition email</dt><dd>{detail.transitionEmailSent || "No"}</dd><dt>Outlook appointment</dt><dd>{detail.appointmentSet || "No"}</dd><dt>Approval letter received</dt><dd>{detail.approvalLetterReceived || "No"}</dd><dt>Notes</dt><dd>{detail.notes || "—"}</dd>
            </dl></section>
            <section className="fmla-detail-section"><h3>Calculation details</h3><dl>
              <dt>Hire date</dt><dd>{formatDate(detailEmployee?.hireDate)}</dd><dt>Seniority date</dt><dd>{formatDate(detail.seniorityDate)}</dd><dt>Seniority value</dt><dd>{detail.seniorityYears === null ? "Unavailable" : `${detail.seniorityYears} completed years`}</dd>
              <dt>Rule applied</dt><dd>{detail.rule?.ruleName || "No matching active rule"}</dd><dt>Formula used</dt><dd>{detail.formula || (detail.rule ? `${detail.stdStartDate} + ${detail.rule.durationMonths} months` : "Not calculated")}</dd><dt>LTD Exhaustion</dt><dd>{formatDate(detail.exhaustionDate)}</dd>
            </dl></section>
            <section className="fmla-detail-section"><h3>Communication tracking</h3><dl>
              <dt>Transition email sent</dt><dd>{detail.transitionEmailSent || "No"}</dd><dt>Email sent date</dt><dd>{detail.transitionEmailDate ? new Date(detail.transitionEmailDate).toLocaleString() : "—"}</dd>
              <dt>Recipient details</dt><dd>{detail.transitionEmailRecipients || "GBS HR North America; Benefits Team (manual tracking)"}</dd>
            </dl>{detail.notifications?.length ? <ul className="std-communication-list">{detail.notifications.map((notice, index) => <li key={`${notice.createdAt}-${index}`}><Mail size={13} /><span><strong>{notice.type}</strong><small>{notice.createdAt ? new Date(notice.createdAt).toLocaleString() : ""} · {notice.status}</small><small>To: {notice.to}</small><small>Subject: {notice.subject}</small><small className="ltd-message-body">{notice.body}</small></span></li>)}</ul> : <p className="fmla-empty-inline">No reminder emails prepared.</p>}</section>
            <section className="fmla-detail-section"><h3>Outlook tracking & documents</h3><dl><dt>Appointment created</dt><dd>{detail.appointmentSet || "No"}</dd><dt>Appointment date</dt><dd>{formatDate(detail.appointmentDate)}</dd><dt>Appointment notes</dt><dd>{detail.appointmentNotes || "—"}</dd></dl>
              <ul className="std-document-list">{detail.documents?.length ? detail.documents.map((document, index) => <li key={`${document.name || document}-${index}`}><FileText size={13} /><span><strong>{document.category || "Document"}</strong><small>{document.name || document}</small></span></li>) : <li>No documents recorded</li>}</ul></section>
          </div>
          <section className="fmla-detail-section fmla-audit-section"><h3>Audit history</h3>{detail.auditHistory?.length ? <ol className="fmla-audit-list">{[...detail.auditHistory].reverse().map((entry, index) => <li key={`${entry.timestamp}-${index}`}><span className="fmla-audit-dot" /><div><strong>{entry.action}</strong><small>{entry.user || "HR user"} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "Time unavailable"}</small>{entry.details && <p>{entry.details}</p>}{entry.previousValue && <p>{entry.previousValue} → {entry.newValue}</p>}</div></li>)}</ol> : <p className="fmla-empty-inline">No audit history available.</p>}</section>
        </div>
        <footer className="fmla-dialog-actions"><Button onClick={() => openEdit(detail)}>Edit case</Button><Button onClick={() => setDetailId("")}>Close</Button></footer>
      </Modal>}

      {ruleDraft && <Modal title={allRules.some((rule) => rule.id === ruleDraft.id) ? "Edit exhaustion rule" : "Add exhaustion rule"} subtitle="Seniority ranges use inclusive completed years at the LTD Start Date." onClose={() => setRuleDraft(null)}>
        <form className="fmla-form" onSubmit={saveRule}><div className="fmla-fields ltd-rule-fields">
          <Field label="Rule name" value={ruleDraft.ruleName} required onChange={(value) => setRuleDraft((current) => ({ ...current, ruleName: value }))} />
          <Field label="Minimum seniority years" type="number" value={ruleDraft.minSeniorityYears} required onChange={(value) => setRuleDraft((current) => ({ ...current, minSeniorityYears: value }))} />
          <Field label="Maximum seniority years (blank = no maximum)" type="number" value={ruleDraft.maxSeniorityYears} onChange={(value) => setRuleDraft((current) => ({ ...current, maxSeniorityYears: value }))} />
          <Field label="LTD duration in months" type="number" value={ruleDraft.durationMonths} required onChange={(value) => setRuleDraft((current) => ({ ...current, durationMonths: value }))} />
        </div>
          {ruleError && <div className="fmla-error" role="alert">{ruleError}</div>}
          <footer className="fmla-dialog-actions"><Button type="button" onClick={() => setRuleDraft(null)}>Cancel</Button><Button type="submit" variant="primary" icon={Check}>Save rule</Button></footer>
        </form>
      </Modal>}
    </section>
  );
}
