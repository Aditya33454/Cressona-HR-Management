// Renders the Employee Master workforce dashboard with global search and filters.
// It derives workforce, leave, disability, organization, trends, and compliance summaries from shared records.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import {
  ArrowDownToLine, ArrowRight, BriefcaseBusiness, Building2, CalendarClock, CalendarDays,
  CheckCircle2, CircleAlert, Clock3, FileClock, HeartPulse, MapPin, Search, ShieldCheck,
  UsersRound, X,
} from "lucide-react";
import { moduleConfig } from "../data/initialRecords.js";
import { useRecords } from "../state/RecordsContext.jsx";
import { PageHeader, StatGrid } from "../components/Primitives.jsx";

const MONTHS_TO_SHOW = 6;
const CHART_COLORS = ["#7e94ad", "#91a990", "#c5a977", "#b68787", "#9588aa", "#6ea5a4"];

function getName(employee) {
  if (!employee) return "Employee not found";
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.id;
}

function getManagerId(employee) {
  return employee.supervisorEmployeeId || employee.managerEmployeeId || "";
}

function getManagerName(employee, employees) {
  const managerId = getManagerId(employee);
  const manager = employees.find((candidate) => candidate.id === managerId);
  return manager ? getName(manager) : employee.managerName || employee.supervisorName || "";
}

function todayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function validDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function addMonths(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(date.getDate(), lastDay));
  return next;
}

function dateOffset(value, today) {
  const target = validDate(value);
  const current = validDate(today);
  if (!target || !current) return null;
  return Math.round((target - current) / 86400000);
}

function statusGroup(employee) {
  const status = String(employee.status || "").toLowerCase();
  if (status.includes("terminat")) return "Terminated";
  if (status === "loa" || status.includes("leave")) return "On Leave";
  if (status === "active") return "Active";
  return "Inactive";
}

function caseStatus(record) {
  return record.status === "Pending review" ? "Pending Review" : record.status || "Active";
}

function caseIsOpen(record) {
  return !["closed", "denied", "expired", "returned to work", "transitioned to ltd", "exhausted", "terminated"].includes(caseStatus(record).toLowerCase());
}

function employeeMatches(employee, search, employees) {
  const manager = getManagerName(employee, employees);
  const searchable = [
    getName(employee), employee.id, employee.employeeNumber, employee.department,
    employee.jobTitle, employee.positionTitle, manager, getManagerId(employee),
  ].filter(Boolean).join(" ").toLowerCase();
  return searchable.includes(search.trim().toLowerCase());
}

function rangeContains(value, start, end) {
  if (!start && !end) return true;
  const date = validDate(value);
  if (!date) return false;
  // Date-only values are parsed at local midnight so inclusive filter bounds include the selected days.
  const stamp = date.getTime();
  return (!start || stamp >= validDate(start).getTime())
    && (!end || stamp <= validDate(end).getTime());
}

function recordStart(record) {
  return record.startDate || record.start || record.leaveStart || record.ltdStartDate || record.claimStart || "";
}

function dateLabel(value) {
  if (!value) return "—";
  const date = validDate(value);
  return date ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date) : value;
}

function countBy(items, getKey) {
  const counts = new Map();
  items.forEach((item) => {
    const key = getKey(item) || "Not specified";
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function exportEmployees(employees) {
  const fields = [
    ["id", "Employee ID"], ["employeeNumber", "Employee Number"], ["name", "Employee Name"],
    ["department", "Department"], ["jobTitle", "Job Title"], ["location", "Location"],
    ["status", "Status"], ["hireDate", "Hire Date"], ["email", "Email"],
    ["supervisorName", "Supervisor"],
  ];
  const csvEscape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const lines = [
    fields.map(([, label]) => csvEscape(label)).join(","),
    ...employees.map((employee) => fields.map(([key]) => csvEscape(key === "supervisorName" ? employee.managerName || employee.supervisorName : employee[key])).join(",")),
  ];
  const url = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `cressona-workforce-${todayString()}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="workforce-filter">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} aria-label={`Filter by ${label.toLowerCase()}`}>
        <option value="">All {label.toLowerCase()}s</option>
        {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function HorizontalBars({ rows, emptyMessage = "No data available." }) {
  // Scale every bar against the largest visible category; a small minimum keeps zero/tiny values legible.
  const maximum = Math.max(1, ...rows.map(([, count]) => count));
  if (!rows.length) return <p className="workforce-empty">{emptyMessage}</p>;
  return (
    <div className="workforce-bars">
      {rows.map(([label, count], index) => (
        <div className="workforce-bar-row" key={label} title={`${label}: ${count}`}>
          <span className="workforce-bar-label">{label}</span>
          <span className="workforce-bar-track"><span style={{ width: `${Math.max(2, count / maximum * 100)}%`, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} /></span>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ title, rows }) {
  const total = rows.reduce((sum, [, count]) => sum + count, 0);
  let cursor = 0;
  // Convert each category into a cumulative percentage interval for the CSS conic-gradient.
  const segments = rows.map(([label, count], index) => {
    const start = cursor;
    cursor += total ? count / total * 100 : 0;
    return { label, count, color: CHART_COLORS[index % CHART_COLORS.length], start, end: cursor };
  });
  const gradient = total
    ? `conic-gradient(${segments.map(({ color, start, end }) => `${color} ${start}% ${end}%`).join(", ")})`
    : "conic-gradient(var(--theme-c-35363b) 0% 100%)";
  return (
    <div className="workforce-donut-layout">
      <div className="workforce-donut" role="img" aria-label={`${title}: ${rows.map(([label, count]) => `${label} ${count}`).join(", ") || "no data"}`} style={{ background: gradient }}>
        <span><strong>{total}</strong><small>Total</small></span>
      </div>
      <div className="workforce-legend">
        {segments.map(({ label, count, color }) => (
          <div className="workforce-legend-row" key={label} title={`${label}: ${count}`}>
            <i style={{ backgroundColor: color }} /><span>{label}</span><strong>{count}</strong>
          </div>
        ))}
        {!rows.length && <span className="workforce-empty">No data available.</span>}
      </div>
    </div>
  );
}

function TrendChart({ series, title }) {
  const width = 620;
  const height = 190;
  const padding = { top: 14, right: 12, bottom: 30, left: 28 };
  const values = series.flatMap(({ points }) => points.map((point) => point.value));
  // Share one Y-axis scale across all series so their monthly counts are directly comparable.
  const max = Math.max(1, ...values);
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const x = (index) => padding.left + index * (plotWidth / Math.max(1, MONTHS_TO_SHOW - 1));
  const y = (value) => padding.top + plotHeight - value / max * plotHeight;
  const pathFor = (points) => points.map((point, index) => `${index ? "L" : "M"} ${x(index)} ${y(point.value)}`).join(" ");

  return (
    <div className="workforce-trend-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        {[0, 0.5, 1].map((step) => {
          const lineY = padding.top + plotHeight * step;
          return <line key={step} x1={padding.left} x2={width - padding.right} y1={lineY} y2={lineY} className="workforce-grid-line" />;
        })}
        {series.map(({ name, color, points }) => (
          <g key={name}>
            <path
              d={`${pathFor(points)} L ${x(points.length - 1)} ${padding.top + plotHeight} L ${x(0)} ${padding.top + plotHeight} Z`}
              fill={color}
              opacity=".08"
            />
            <path d={pathFor(points)} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((point, index) => <circle key={`${name}-${point.label}`} cx={x(index)} cy={y(point.value)} r="3.5" fill={color}><title>{`${name} · ${point.label}: ${point.value}`}</title></circle>)}
          </g>
        ))}
        {series[0]?.points.map((point, index) => (
          <text key={point.label} x={x(index)} y={height - 7} className="workforce-axis-label" textAnchor="middle">{point.label}</text>
        ))}
      </svg>
      <div className="workforce-trend-legend">{series.map(({ name, color }) => <span key={name}><i style={{ backgroundColor: color }} />{name}</span>)}</div>
    </div>
  );
}

function SectionHeading({ title, subtitle, action }) {
  return (
    <div className="workforce-section-heading">
      <div><h2>{title}</h2><p>{subtitle}</p></div>
      {action}
    </div>
  );
}

export default function EmployeePage() {
  const { records } = useRecords();
  const navigate = useNavigate();
  const { search: appSearch } = useOutletContext();
  const employees = records.employees;
  const today = todayString();
  const [search, setSearch] = useState(appSearch || "");
  const [searchOpen, setSearchOpen] = useState(false);
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [supervisor, setSupervisor] = useState("");
  const [manager, setManager] = useState("");
  const [status, setStatus] = useState("");
  const [shift, setShift] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    setSearch(appSearch || "");
  }, [appSearch]);

  const employeeById = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees]);
  const employeesWithReports = useMemo(() => new Set(employees.map(getManagerId).filter(Boolean)), [employees]);
  const supervisorOptions = useMemo(() => employees
    .filter((employee) => employee.supervisorFlag || employeesWithReports.has(employee.id))
    .map((employee) => ({ value: employee.id, label: `${getName(employee)} · ${employee.id}` })), [employees, employeesWithReports]);
  const managerOptions = useMemo(() => employees
    .filter((employee) => /manager|director|head|vp|president/i.test(`${employee.jobTitle || ""} ${employee.positionTitle || ""}`)
      || employeesWithReports.has(employee.id))
    .map((employee) => ({ value: employee.id, label: `${getName(employee)} · ${employee.id}` })), [employees, employeesWithReports]);
  const globalMatches = useMemo(() => search.trim()
    ? employees.filter((employee) => employeeMatches(employee, search, employees)).slice(0, 6)
    : [], [employees, search]);

  const filteredEmployees = useMemo(() => employees.filter((employee) => {
    const employeeStatus = statusGroup(employee);
    const managerId = getManagerId(employee);
    const employeeShift = employee.shift || employee.shiftTitle || employee.scheduleType || "";
    return (!search.trim() || employeeMatches(employee, search, employees))
      && (!department || employee.department === department)
      && (!location || (employee.location || employee.plant || "") === location)
      && (!supervisor || managerId === supervisor)
      && (!manager || managerId === manager)
      && (!status || employeeStatus === status)
      && (!shift || employeeShift === shift)
      && rangeContains(employee.hireDate, dateFrom, dateTo);
  }), [employees, search, department, location, supervisor, manager, status, shift, dateFrom, dateTo]);
  const filteredEmployeeIds = useMemo(() => new Set(filteredEmployees.map((employee) => employee.id)), [filteredEmployees]);
  // Apply the workforce selection to case records by employee ID, then apply the same date window to case start dates.
  const belongsToFilters = (record) => filteredEmployeeIds.has(record.employeeId)
    && rangeContains(recordStart(record), dateFrom, dateTo);
  const fmlaRecords = records.fmla.filter(belongsToFilters);
  const stdRecords = records.std.filter(belongsToFilters);
  const ltdRecords = records.ltd.filter(belongsToFilters);
  const allLeaveRecords = [...fmlaRecords, ...stdRecords, ...ltdRecords];

  const departments = countBy(filteredEmployees, (employee) => employee.department || "Unassigned");
  const allLocations = countBy(filteredEmployees, (employee) => employee.location || employee.plant || "Not specified");
  const locations = allLocations.length > 6
    // Keep the donut readable by grouping all locations after the top five into one segment.
    ? [...allLocations.slice(0, 5), ["Other", allLocations.slice(5).reduce((sum, [, count]) => sum + count, 0)]]
    : allLocations;
  const shifts = countBy(filteredEmployees, (employee) => employee.shift || employee.shiftTitle || employee.scheduleType || "Not specified");
  const statusCounts = ["Active", "Inactive", "On Leave", "Terminated"]
    .map((label) => [label, filteredEmployees.filter((employee) => statusGroup(employee) === label).length])
    .filter(([, count]) => count > 0);
  const fmlaOpen = fmlaRecords.filter(caseIsOpen);
  const fmlaClosed = fmlaRecords.filter((record) => !caseIsOpen(record));
  const pendingApprovals = allLeaveRecords.filter((record) => /pending|review/i.test(caseStatus(record))).length;
  const pendingReview = allLeaveRecords.filter((record) => /pending|review/i.test(caseStatus(record)) || record.validationRequired).length;
  const expiringFmla = fmlaOpen.filter((record) => {
    const due = record.certificationDue || record.endDate || record.certificationExpirationDate;
    const offset = dateOffset(due, today);
    return offset !== null && offset >= 0 && offset <= 30;
  }).length;
  const intermittentRecords = fmlaOpen.filter((record) => /intermittent/i.test(record.leaveType || record.frequency || ""));
  const intermittentEmployees = new Set(intermittentRecords.map((record) => record.employeeId)).size;
  const activeStd = stdRecords.filter((record) => !["closed", "denied", "returned to work", "transitioned to ltd"].includes(caseStatus(record).toLowerCase()));
  const activeLtd = ltdRecords.filter((record) => !["closed", "terminated", "returned to work", "exhausted"].includes(caseStatus(record).toLowerCase()));
  const pendingLtdReview = ltdRecords.filter((record) => /pending|review|action required/i.test(caseStatus(record))).length;
  const upcomingReturns = [...stdRecords, ...ltdRecords].filter((record) => {
    const value = record.rtwDate || record.expectedReturn;
    const offset = dateOffset(value, today);
    return offset !== null && offset >= 0 && offset <= 30;
  });
  const supervisorsCount = new Set([
    ...filteredEmployees.filter((employee) => employee.supervisorFlag).map((employee) => employee.id),
    ...filteredEmployees.map(getManagerId).filter((managerId) => managerId && filteredEmployeeIds.has(managerId)),
  ]).size;
  const managerCount = new Set(filteredEmployees.filter((employee) =>
    /manager|director|head|vp|president/i.test(`${employee.jobTitle || ""} ${employee.positionTitle || ""}`)
      || filteredEmployees.some((report) => getManagerId(report) === employee.id),
  ).map((employee) => employee.id)).size;
  const reportsBySupervisor = countBy(filteredEmployees.filter((employee) => getManagerId(employee)), (employee) => getManagerId(employee));
  const withoutSupervisor = filteredEmployees.filter((employee) => !getManagerId(employee)).length;
  const withoutDepartment = filteredEmployees.filter((employee) => !employee.department).length;
  const missingIds = filteredEmployees.filter((employee) => !employee.id || !employee.employeeNumber).length;
  const missingJobTitles = filteredEmployees.filter((employee) => !(employee.jobTitle || employee.positionTitle)).length;
  const expiredAccessReviews = filteredEmployees.filter((employee) => {
    const review = employee.lastAccessReviewDate || employee.lastReviewDate;
    const offset = dateOffset(review, today);
    return offset === null || offset < -90;
  }).length;
  const missingDocumentation = allLeaveRecords.filter((record) => (
    record.documentationStatus === "Pending"
    || record.documentsPending
    || (record.source?.toLowerCase().includes("prudential") && record.validationRequired)
  )).length;
  const retirementAlerts = filteredEmployees.filter((employee) => {
    const offset = dateOffset(employee.retirementEligibility, today);
    return offset !== null && offset >= 0 && offset <= 365;
  }).length;
  const openCompliance = expiredAccessReviews + missingDocumentation + expiringFmla
    + missingIds + missingJobTitles + withoutDepartment + retirementAlerts;

  const hires = filteredEmployees.filter((employee) => rangeContains(employee.hireDate, dateFrom, dateTo)).length;
  const terminations = filteredEmployees.filter((employee) => statusGroup(employee) === "Terminated" || Boolean(employee.terminationDate)).length;
  const inactive = filteredEmployees.filter((employee) => statusGroup(employee) === "Inactive").length;
  const newHireWindow = dateFrom || dateTo ? hires : filteredEmployees.filter((employee) => {
    const offset = dateOffset(employee.hireDate, today);
    return offset !== null && offset >= 0 && offset <= 90;
  }).length;
  const transfers = filteredEmployees.filter((employee) => rangeContains(employee.lastTransferDate, dateFrom, dateTo)
    && Boolean(employee.lastTransferDate)).length;
  const openLeaveRequests = allLeaveRecords.filter(caseIsOpen).length;
  const fmlaPending = fmlaRecords.filter((record) => /pending|review/i.test(caseStatus(record)) || record.validationRequired).length;
  const avgLtdDuration = activeLtd.length
    ? Math.round(activeLtd.reduce((sum, record) => {
      const start = validDate(record.ltdStartDate || record.claimStart || record.startDate);
      return sum + (start ? Math.max(0, Math.round((validDate(today) - start) / 86400000)) : 0);
    }, 0) / activeLtd.length)
    : 0;
  const avgStdDuration = activeStd.length
    ? Math.round(activeStd.reduce((sum, record) => {
      const start = validDate(record.startDate || record.leaveStart);
      return sum + (start ? Math.max(0, Math.round((validDate(today) - start) / 86400000)) : 0);
    }, 0) / activeStd.length)
    : 0;
  const leaveDepartmentImpact = countBy(
    allLeaveRecords.filter(caseIsOpen),
    (record) => employeeById.get(record.employeeId)?.department || "Unassigned",
  )[0];

  const trends = useMemo(() => {
    // Anchor the six displayed months to the selected end date (or today) and bucket events by calendar month.
    const ending = validDate(dateTo || today) || new Date();
    const months = Array.from({ length: MONTHS_TO_SHOW }, (_, index) => {
      const date = addMonths(new Date(ending.getFullYear(), ending.getMonth(), 1), index - MONTHS_TO_SHOW + 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: new Intl.DateTimeFormat("en-US", { month: "short" }).format(date),
      };
    });
    const countForDate = (dateValue) => {
      const date = validDate(dateValue);
      if (!date || !rangeContains(dateValue, dateFrom, dateTo)) return -1;
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    };
    const seriesConfig = [
      { name: "Hires", color: CHART_COLORS[0], records: filteredEmployees, date: (item) => item.hireDate },
      { name: "Exits", color: CHART_COLORS[3], records: filteredEmployees, date: (item) => item.terminationDate },
      { name: "Transfers", color: CHART_COLORS[2], records: filteredEmployees, date: (item) => item.lastTransferDate },
      { name: "FMLA cases", color: CHART_COLORS[1], records: fmlaRecords, date: recordStart },
      { name: "STD cases", color: CHART_COLORS[4], records: stdRecords, date: recordStart },
      { name: "LTD cases", color: CHART_COLORS[5], records: ltdRecords, date: recordStart },
    ];
    return seriesConfig.map(({ name, color, records: source, date }) => ({
      name,
      color,
      points: months.map((month) => ({
        label: month.label,
        value: source.filter((item) => countForDate(date(item)) === month.key).length,
      })),
    }));
  }, [filteredEmployees, fmlaRecords, stdRecords, ltdRecords, dateFrom, dateTo, today]);

  const workforceStats = [
    { label: "Total employees", value: filteredEmployees.length, note: "In selected workforce", icon: UsersRound },
    { label: "Active employees", value: filteredEmployees.filter((employee) => statusGroup(employee) === "Active").length, note: "Currently active", tone: "green", icon: CheckCircle2 },
    { label: "Inactive employees", value: inactive, note: "Not currently active", icon: CircleAlert },
    { label: "Employees on leave", value: filteredEmployees.filter((employee) => statusGroup(employee) === "On Leave").length, note: "LOA / leave status", tone: "amber", icon: CalendarClock },
    { label: "New hires", value: newHireWindow, note: dateFrom || dateTo ? "Within selected date range" : "Last 90 days", icon: BriefcaseBusiness },
    { label: "Terminations", value: terminations, note: "In selected workforce/range", tone: terminations ? "red" : undefined, icon: X },
  ];
  const leaveStats = [
    { label: "FMLA cases", value: fmlaRecords.length, note: `${fmlaOpen.length} open · ${fmlaClosed.length} closed`, icon: CalendarDays },
    { label: "On intermittent leave", value: intermittentEmployees, note: `${intermittentRecords.length} currently open cases`, icon: CalendarClock },
    { label: "Short-term disability", value: activeStd.length, note: `${stdRecords.length} total cases`, icon: FileClock },
    { label: "Long-term disability", value: activeLtd.length, note: `${ltdRecords.length} total cases`, icon: ShieldCheck },
    { label: "Open leave requests", value: openLeaveRequests, note: "Across FMLA, STD & LTD", tone: "amber", icon: HeartPulse },
    { label: "Pending approvals", value: pendingApprovals, note: `${pendingReview} require review`, tone: pendingApprovals ? "red" : "green", icon: CircleAlert },
  ];
  const organizationStats = [
    { label: "Departments", value: new Set(filteredEmployees.map((employee) => employee.department).filter(Boolean)).size, note: "Represented in selection", icon: Building2 },
    { label: "Supervisors", value: supervisorsCount, note: "With supervisory flag/reports", icon: UsersRound },
    { label: "Managers", value: managerCount, note: "Managerial roles / direct reports", icon: BriefcaseBusiness },
    { label: "Leaders", value: filteredEmployees.filter((employee) => employee.leaderFlag).length, note: "Leader flag assigned", icon: ShieldCheck },
    { label: "Locations", value: new Set(filteredEmployees.map((employee) => employee.location || employee.plant).filter(Boolean)).size, note: "Sites in selection", icon: MapPin },
  ];

  function resetFilters() {
    setDepartment("");
    setLocation("");
    setSupervisor("");
    setManager("");
    setStatus("");
    setShift("");
    setDateFrom("");
    setDateTo("");
  }

  function changeSearch(value) {
    setSearch(value);
    setSearchOpen(true);
  }

  function applySearchResult(employee) {
    setSearchOpen(false);
    navigate(`/employees/maintenance/${encodeURIComponent(employee.id)}`);
  }

  const filtersActive = Boolean(department || location || supervisor || manager || status || shift || dateFrom || dateTo);
  const statusOptions = [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" },
    { value: "On Leave", label: "On Leave" },
    { value: "Terminated", label: "Terminated" },
  ];

  return (
    <section className="page-content workforce-dashboard">
      <PageHeader
        eyebrow="EMPLOYEE MASTER · WORKFORCE INTELLIGENCE"
        title="Workforce Dashboard"
        subtitle="An executive overview of employee demographics, leave programs, disability cases, organizational health, and workforce activity."
        actions={<button className="button" type="button" onClick={() => exportEmployees(filteredEmployees)}><ArrowDownToLine size={15} />Export workforce</button>}
      />

      <section className="panel workforce-control-panel">
        <div className="workforce-search-wrap">
          <label className="workforce-search">
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 160)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && globalMatches[0]) applySearchResult(globalMatches[0]);
                if (event.key === "Escape") setSearchOpen(false);
              }}
              placeholder="Search employee, ID, supervisor, department, or job title"
              aria-label="Search workforce"
              aria-expanded={searchOpen && globalMatches.length > 0}
            />
            {search && <button type="button" aria-label="Clear workforce search" onClick={() => setSearch("")}><X size={14} /></button>}
          </label>
          {searchOpen && search.trim() && <div className="workforce-search-results" role="listbox" aria-label="Employee search suggestions">
            {globalMatches.length ? globalMatches.map((employee) => (
              <button type="button" role="option" key={employee.id} onMouseDown={(event) => event.preventDefault()} onClick={() => applySearchResult(employee)}>
                <span><strong>{getName(employee)}</strong><small>{employee.id} · {employee.department || "No department"} · {employee.jobTitle || employee.positionTitle || "No job title"}</small></span>
                <ArrowRight size={14} />
              </button>
            )) : <p>No employees match this search.</p>}
          </div>}
        </div>
        <div className="workforce-filter-heading">
          <span>Dashboard filters</span>
          {filtersActive && <button className="workforce-clear-filters" type="button" onClick={resetFilters}>Clear filters</button>}
        </div>
        <div className="workforce-filter-grid">
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={[...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort().map((value) => ({ value, label: value }))} />
          <FilterSelect label="Location" value={location} onChange={setLocation} options={[...new Set(employees.map((employee) => employee.location || employee.plant).filter(Boolean))].sort().map((value) => ({ value, label: value }))} />
          <FilterSelect label="Supervisor" value={supervisor} onChange={setSupervisor} options={supervisorOptions} />
          <FilterSelect label="Manager" value={manager} onChange={setManager} options={managerOptions} />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={statusOptions} />
          <FilterSelect label="Shift" value={shift} onChange={setShift} options={[...new Set(employees.map((employee) => employee.shift || employee.shiftTitle || employee.scheduleType).filter(Boolean))].sort().map((value) => ({ value, label: value }))} />
          <label className="workforce-filter"><span>From date</span><input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} aria-label="Filter from date" /></label>
          <label className="workforce-filter"><span>To date</span><input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} aria-label="Filter to date" /></label>
        </div>
        <div className="workforce-filter-footnote">Filters apply to employee metrics, case summaries, and charts. Date range uses hire dates and case start dates.</div>
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Executive workforce summary" subtitle="Current workforce counts and recent movement." />
        <StatGrid stats={workforceStats} />
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Leave & disability portfolio" subtitle="Program-wide cases linked to employees in the selected workforce." />
        <StatGrid stats={leaveStats} />
        <div className="workforce-leave-insights">
          <article className="panel workforce-insight-card">
            <span className="workforce-insight-icon"><CalendarDays size={16} /></span>
            <div><strong>FMLA case health</strong><small>{expiringFmla} certification or end dates within 30 days · {fmlaPending} pending reviews</small></div>
            <Link to="/fmla/cases">Review FMLA <ArrowRight size={13} /></Link>
          </article>
          <article className="panel workforce-insight-card">
            <span className="workforce-insight-icon"><Building2 size={16} /></span>
            <div><strong>Intermediate leave impact</strong><small>{leaveDepartmentImpact ? `${leaveDepartmentImpact[0]} has the highest open leave volume (${leaveDepartmentImpact[1]} cases)` : "No open leave cases in the current selection"}</small></div>
            <Link to="/fmla/cases">View records <ArrowRight size={13} /></Link>
          </article>
          <article className="panel workforce-insight-card">
            <span className="workforce-insight-icon"><Clock3 size={16} /></span>
            <div><strong>STD duration & return outlook</strong><small>{avgStdDuration} average days open · {upcomingReturns.length} expected RTW dates in the next 30 days</small></div>
            <Link to="/std/cases">Review cases <ArrowRight size={13} /></Link>
          </article>
          <article className="panel workforce-insight-card">
            <span className="workforce-insight-icon"><ShieldCheck size={16} /></span>
            <div><strong>LTD case health</strong><small>{avgLtdDuration} average days open · {pendingLtdReview} pending review</small></div>
            <Link to="/ltd/cases">Review LTD <ArrowRight size={13} /></Link>
          </article>
        </div>
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Workforce distribution" subtitle={`Breakdown for ${filteredEmployees.length} employees matching the selected filters.`} />
        <div className="workforce-chart-grid">
          <article className="panel workforce-chart-card workforce-chart-card--wide">
            <div className="panel-header"><div><h3 className="panel-title">Employees by department</h3><p className="panel-subtitle">Headcount across the largest organizational groups.</p></div></div>
            <HorizontalBars rows={departments.slice(0, 8)} />
          </article>
          <article className="panel workforce-chart-card">
            <div className="panel-header"><div><h3 className="panel-title">Employees by location</h3><p className="panel-subtitle">Workforce distribution by site.</p></div></div>
            <DonutChart title="Employees by location" rows={locations} />
          </article>
          <article className="panel workforce-chart-card">
            <div className="panel-header"><div><h3 className="panel-title">Employees by status</h3><p className="panel-subtitle">Employment status overview.</p></div></div>
            <DonutChart title="Employees by status" rows={statusCounts} />
          </article>
          <article className="panel workforce-chart-card workforce-chart-card--wide">
            <div className="panel-header"><div><h3 className="panel-title">Employees by shift</h3><p className="panel-subtitle">Headcount by shift, crew, or schedule type.</p></div></div>
            <HorizontalBars rows={shifts.slice(0, 8)} />
          </article>
        </div>
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Workforce trends" subtitle="Monthly hires, exits, transfers, and leave-case starts over the latest six months." />
        <article className="panel workforce-trends-card">
          <TrendChart series={trends} title="Six-month workforce trends for hires, exits, transfers, and leave cases" />
        </article>
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Organizational insights & compliance" subtitle="Leadership coverage, workforce data quality, and operational risk indicators." />
        <StatGrid stats={organizationStats} />
        <div className="workforce-insights-grid">
          <article className="panel workforce-insights-panel">
            <div className="panel-header"><div><h3 className="panel-title">Organizational health</h3><p className="panel-subtitle">Reporting coverage and largest supervisory groups.</p></div></div>
            <div className="workforce-risk-list">
              <div><span>Employees without supervisor</span><strong>{withoutSupervisor}</strong></div>
              <div><span>Employees without department</span><strong>{withoutDepartment}</strong></div>
              {reportsBySupervisor.slice(0, 4).map(([id, count]) => <div key={id}><span>Largest reporting group · {employeeById.has(id) ? getName(employeeById.get(id)) : id}</span><strong>{count}</strong></div>)}
            </div>
          </article>
          <article className="panel workforce-insights-panel">
            <div className="panel-header"><div><h3 className="panel-title">Compliance & risk indicators</h3><p className="panel-subtitle">Follow-up metrics from current employee and leave records.</p></div></div>
            <div className="workforce-risk-list">
              <div><span>Missing employee IDs / numbers</span><strong>{missingIds}</strong></div>
              <div><span>Missing job titles</span><strong>{missingJobTitles}</strong></div>
              <div><span>Access reviews overdue / missing</span><strong>{expiredAccessReviews}</strong></div>
              <div><span>Pending leave documentation</span><strong>{missingDocumentation}</strong></div>
              <div><span>Expiring leave certifications (30 days)</span><strong>{expiringFmla}</strong></div>
              <div><span>Employees nearing retirement</span><strong>{retirementAlerts}</strong></div>
              <div className="workforce-risk-total"><span>Open data / compliance flags</span><strong>{openCompliance}</strong></div>
            </div>
          </article>
        </div>
      </section>

      <section className="workforce-dashboard-section">
        <SectionHeading title="Quick actions" subtitle="Go directly to common employee and leave-management tasks." />
        <div className="workforce-quick-actions">
          <Link to="/employees/list"><UsersRound size={16} /><span><strong>View employee list</strong><small>Search, filter, and export records</small></span><ArrowRight size={14} /></Link>
          <Link to="/employees/directory"><Building2 size={16} /><span><strong>Employee directory</strong><small>Browse people and reporting lines</small></span><ArrowRight size={14} /></Link>
          <Link to="/employees/maintenance"><BriefcaseBusiness size={16} /><span><strong>Employee maintenance</strong><small>Update employee master data</small></span><ArrowRight size={14} /></Link>
          <Link to="/employees/list"><ArrowDownToLine size={16} /><span><strong>Reports & exports</strong><small>Open workforce tables and exports</small></span><ArrowRight size={14} /></Link>
          <Link to="/fmla/cases"><CalendarDays size={16} /><span><strong>FMLA / intermediate leave</strong><small>Open leave case register</small></span><ArrowRight size={14} /></Link>
          <Link to="/std/cases"><FileClock size={16} /><span><strong>STD cases</strong><small>Review disability claims</small></span><ArrowRight size={14} /></Link>
          <Link to="/ltd/cases"><ShieldCheck size={16} /><span><strong>LTD cases</strong><small>Review exhaustion and status</small></span><ArrowRight size={14} /></Link>
        </div>
      </section>
    </section>
  );
}
