// Implements the shared case-register experience used by the legacy FMLA, STD, and LTD module routes.
// Supplies common statistics, record forms, review actions, workflow panels, and filtered CSV exports.
import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CalendarClock, CheckCircle2, ClipboardList, FileClock, FileText, Mail, ShieldAlert, UsersRound } from "lucide-react";
import { moduleConfig, newRecordId } from "../data/initialRecords.js";
import { useRecords } from "../state/RecordsContext.jsx";
import LetterPreviewDialog from "./LetterPreviewDialog.jsx";
import RecordDialog from "./RecordDialog.jsx";
import { AddButton, Button, PageHeader, PersonCell, RegisterPanel, StatGrid, StatusPill, SystemBanner } from "./Primitives.jsx";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(date);
}

function getStats(module, records) {
  const today = new Date();
  const nextMonth = new Date(today);
  nextMonth.setDate(today.getDate() + 30);
  const inNext30Days = (date) => {
    const target = new Date(`${date}T00:00:00`);
    return !Number.isNaN(target.getTime()) && target >= today && target <= nextMonth;
  };
  if (module === "fmla") {
    return [
      { label: "Open cases", value: records.length, note: "Across all leave types", icon: ClipboardList },
      { label: "Pending review", value: records.filter((record) => record.status === "Pending review").length, note: "Needs HR validation", tone: "amber", icon: CalendarClock },
      { label: "Approved", value: records.filter((record) => record.status === "Approved").length, note: "Validated leave records", tone: "green", icon: CheckCircle2 },
      { label: "Prudential intake", value: records.filter((record) => record.source === "Prudential email").length, note: "Email-originated cases", icon: Mail },
    ];
  }
  if (module === "std") {
    return [
      { label: "Active claims", value: records.filter((record) => record.status === "Active").length, note: "Employees on STD", icon: FileClock },
      { label: "Pending review", value: records.filter((record) => record.status === "Pending review").length, note: "Claims to validate", tone: "amber", icon: ClipboardList },
      { label: "4-month milestones", value: records.filter((record) => inNext30Days(record.fourMonthDate)).length, note: "Next 30 days", tone: "green", icon: CalendarClock },
      { label: "LTD transitions", value: records.filter((record) => record.status !== "Closed").length, note: "5-month dates tracked", icon: ShieldAlert },
    ];
  }
  return [
    { label: "Open cases", value: records.filter((record) => record.status !== "Closed").length, note: "Employees on LTD", icon: ClipboardList },
    { label: "Action required", value: records.filter((record) => record.status === "Action required").length, note: "Needs HR attention", tone: "red", icon: ShieldAlert },
    { label: "Upcoming reminders", value: records.filter((record) => record.status !== "Closed" && inNext30Days(subtractOneDay(record.aggregationDate))).length, note: "Next 30 days", tone: "amber", icon: CalendarClock },
    { label: "Employee records", value: new Set(records.map((record) => record.employeeId)).size, note: "Linked to employee master", icon: UsersRound },
  ];
}

function subtractOneDay(dateString) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function employeeName(id, employees) {
  return employees.find((employee) => employee.id === id)?.name || "Employee not found";
}

function renderCell(module, key, record, employees) {
  if (key === "employee") return <PersonCell name={employeeName(record.employeeId, employees)} detail={record.employeeId} />;
  if (key === "status") return <StatusPill status={record.status} />;
  if (key === "notes") return <span className="notes-preview" title={record.notes}>{record.notes || "—"}</span>;
  if (key === "source") return <span className="source-label">{record.source}</span>;
  if (key === "id") return <span className="employee-id">{record.id}</span>;
  if (key === "reminderDate") return formatDate(record.reminderDate || subtractOneDay(record.aggregationDate));
  if (key.toLowerCase().includes("date") || key === "claimStart" || key === "leaveStart" || key === "lastDayWorked" || key === "expectedReturn") {
    return formatDate(record[key]);
  }
  if (key === "hoursApproved") return `${record[key]} hrs`;
  return record[key] || "—";
}

function WorkflowPanel({ module, records, employees, onReview, onPreviewLetter }) {
  const [selectedLetterId, setSelectedLetterId] = useState(records[0]?.id || "");
  if (module === "fmla") {
    const pending = records.filter((record) => record.status === "Pending review");
    return (
      <section className="workflow-panel">
        <div className="workflow-heading"><div><span className="eyebrow">HR REVIEW QUEUE</span><h2>Cases awaiting review</h2><p>Prudential email intake and manual cases remain pending until validated by HR.</p></div><span className="queue-count">{pending.length} pending</span></div>
        {pending.length ? <div className="review-list">{pending.map((record) => (
          <article className="review-item" key={record.id}>
            <PersonCell name={employeeName(record.employeeId, employees)} detail={`${record.id} · ${record.leaveType}`} />
            <span className="review-date">Received {formatDate(record.startDate)}</span>
            <button className="text-button review-action" type="button" onClick={() => onReview(record)}>Mark reviewed <span>→</span></button>
          </article>
        ))}</div> : <p className="workflow-empty">No FMLA submissions are waiting for review.</p>}
      </section>
    );
  }
  if (module === "std") {
    const claims = records.filter((record) => record.status !== "Closed");
    return (
      <section className="workflow-panel workflow-panel--compact">
        <div className="workflow-heading"><div><span className="eyebrow">DATE LOGIC</span><h2>STD milestone guide</h2><p>Milestones are calculated from the leave start date and can be verified before action.</p></div></div>
        <div className="milestone-steps"><div><span>01</span><strong>Leave begins</strong><small>Record the confirmed first day of leave.</small></div><div><span>02</span><strong>4-month review</strong><small>Prepare the four-month milestone letter.</small></div><div><span>03</span><strong>5-month transition</strong><small>Review LTD transition and notify the responsible team.</small></div></div>
        <div className="std-tools">
          <div className="std-letter-tool"><span className="workflow-tool-icon"><FileText size={16} /></span><span><strong>Four-month letter</strong><small>Prepare an editable draft for HR review.</small></span><select aria-label="Choose STD claim for letter preview" value={selectedLetterId} onChange={(event) => setSelectedLetterId(event.target.value)} disabled={!claims.length}>{claims.map((record) => <option value={record.id} key={record.id}>{employeeName(record.employeeId, employees)} · {record.id}</option>)}</select><Button icon={FileText} disabled={!claims.length} onClick={() => onPreviewLetter(selectedLetterId)}>Preview draft</Button></div>
          <div className="std-notification-note"><Mail size={15} /><span><strong>Transition notification preview</strong><small>A 5-month reminder is tracked in the claim register. Sending email requires a future integration.</small></span></div>
        </div>
      </section>
    );
  }
  return (
    <section className="workflow-panel workflow-panel--compact">
      <div className="workflow-heading"><div><span className="eyebrow">REMINDER PREVIEW</span><h2>Upcoming Robin follow-ups</h2><p>Reminder dates are one day before the aggregation date. Email delivery is not connected in this frontend.</p></div></div>
      <div className="reminder-list">
        {records.filter((record) => record.status !== "Closed").sort((left, right) => left.aggregationDate.localeCompare(right.aggregationDate)).slice(0, 3).map((record) => (
          <div className="reminder-item" key={record.id}><CalendarClock size={16} /><span><strong>{employeeName(record.employeeId, employees)}</strong><small>Aggregation {formatDate(record.aggregationDate)}</small></span><StatusPill status={record.status} /><span className="reminder-date">Remind {formatDate(subtractOneDay(record.aggregationDate))}</span></div>
        ))}
      </div>
    </section>
  );
}

export default function ModulePage({ module }) {
  const config = moduleConfig[module];
  const { records, addRecord, updateRecord } = useRecords();
  const { search } = useOutletContext();
  const [statusFilter, setStatusFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [letterRecord, setLetterRecord] = useState(null);
  const [toast, setToast] = useState("");
  const moduleRecords = records[module];
  const statuses = useMemo(() => [...new Set(moduleRecords.map((record) => record.status))], [moduleRecords]);
  const filteredRecords = useMemo(() => moduleRecords.filter((record) => {
    const name = employeeName(record.employeeId, records.employees);
    const matchesSearch = `${name} ${Object.values(record).join(" ")}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSearch && (!statusFilter || record.status === statusFilter);
  }), [moduleRecords, records.employees, search, statusFilter]);
  const rows = filteredRecords.map((record) => (
    <tr key={record.id}>
      {config.columns.map((column) => <td key={column.key}>{renderCell(module, column.key, record, records.employees)}</td>)}
    </tr>
  ));

  function notify(message) {
    setToast(message);
    window.clearTimeout(notify.timeout);
    notify.timeout = window.setTimeout(() => setToast(""), 3000);
  }

  function handleSubmit(values) {
    const id = newRecordId(module, records);
    addRecord(module, { ...values, id });
    setDialogOpen(false);
    notify(`${id} saved to the ${config.title} register.`);
  }

  function exportRecords() {
    if (!filteredRecords.length) return notify("There are no records to export.");
    const fields = Object.keys(filteredRecords[0]);
    const headers = fields.map((field) => field === "employeeId" ? "employeeName" : field);
    const csv = [
      headers.join(","),
      ...filteredRecords.map((record) => fields.map((field) => `"${String(field === "employeeId" ? `${employeeName(record.employeeId, records.employees)} (${record.employeeId})` : record[field] ?? "").replaceAll('"', '""')}"`).join(",")),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `Cressona-${module}-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify("Your filtered list has been exported.");
  }

  function reviewCase(record) {
    updateRecord(module, record.id, { status: "Approved" });
    notify(`${record.id} marked as reviewed.`);
  }

  return (
    <section className="page-content">
      <PageHeader eyebrow={config.eyebrow} title={config.title} subtitle={config.subtitle} actions={<AddButton onClick={() => setDialogOpen(true)}>{config.addLabel}</AddButton>} />
      {config.bannerTitle && <SystemBanner title={config.bannerTitle}>{config.bannerText}</SystemBanner>}
      <StatGrid stats={getStats(module, moduleRecords)} />
      <RegisterPanel
        title={config.registerTitle}
        subtitle={`${filteredRecords.length} ${filteredRecords.length === 1 ? "record" : "records"} · linked to employee master`}
        columns={config.columns}
        rows={rows}
        filter={statusFilter}
        onFilterChange={setStatusFilter}
        statuses={statuses}
        onExport={exportRecords}
      />
      <WorkflowPanel module={module} records={moduleRecords} employees={records.employees} onReview={reviewCase} onPreviewLetter={(recordId) => setLetterRecord(moduleRecords.find((record) => record.id === recordId) || null)} />
      {dialogOpen && <RecordDialog module={module} config={config} employees={records.employees} onClose={() => setDialogOpen(false)} onSubmit={handleSubmit} />}
      {letterRecord && <LetterPreviewDialog employee={records.employees.find((employee) => employee.id === letterRecord.employeeId) || { name: "Employee", email: "" }} record={letterRecord} onClose={() => setLetterRecord(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </section>
  );
}
