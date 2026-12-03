// Provides the operational employee-management table under Employee Master > View List.
// Includes sorting, filters, bulk selection, CSV export, employee navigation, and access governance reports.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useOutletContext, useSearchParams } from "react-router-dom";
import { ArrowDownToLine, ArrowUpDown, Building2, CircleCheck, ChevronLeft, ChevronRight, CircleAlert, ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { moduleConfig } from "../data/initialRecords.js";
import { getEmployeeSearchMatches } from "../utils/employeeSearch.js";
import { useRecords } from "../state/RecordsContext.jsx";
import { Button, PageHeader, PersonCell, StatGrid, StatusPill, SystemBanner } from "../components/Primitives.jsx";

const config = moduleConfig["employees"];

function formatDate(value) { // Format a date string (YYYY-MM-DD) as "MMM DD, YYYY" for display in the employee list table.
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);// Use noon to avoid timezone issues that could shift the date to the previous day.
  if (Number.isNaN(date.getTime())) return value;// If the date is invalid, return the original value.
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" }).format(date);// Format the date as "MMM DD, YYYY" (e.g., "Jan 01, 2020").
}

function downloadCsv(records, columns, scope, allEmployees) {
  if (records.length === 0) return false;
  const valuesFor = (employee, key) => {
    if (key === "firstName") return employee.firstName || employee.preferredName || employee.name?.split(" ")[0] || "";
    if (key === "lastName") return employee.lastName || employee.name?.split(" ").slice(1).join(" ") || "";
    if (key === "jobTitle") return employee.jobTitle || employee.positionTitle || "";
    if (key === "manager") return allEmployees.find((candidate) => candidate.id === employee.managerEmployeeId)?.name || employee.managerName || employee.supervisorName || "";
    if (key === "location") return employee.location || employee.plant || "";
    return employee[key] ?? "";
  };
  const csv = [
    columns.map(([, label]) => label).join(","),
    ...records.map((record) => columns.map(([key]) => `"${String(valuesFor(record, key)).replaceAll('"', '""')}"`).join(",")),
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `Cressona-employees-${scope}-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export default function EmployeePage() { 
  const { records } = useRecords();// Access the employee records from the global state using the custom hook.
  const { search } = useOutletContext();// Access the current search term from the parent context, which is used to filter the employee list.
  const routeLocation = useLocation();//
  const [searchParams, setSearchParams] = useSearchParams();// Access the URL search parameters, which can be used to manage state like filters and selections in the employee list.
  const restoredListState = routeLocation.state?.employeeListState; 
  const [statusFilter, setStatusFilter] = useState(() => restoredListState?.statusFilter || "");// Initialize the status filter state, restoring it from the previous state if available, or defaulting to an empty string (no filter).
  const [departmentFilter, setDepartmentFilter] = useState(() => restoredListState?.departmentFilter || "");
  const [locationFilter, setLocationFilter] = useState(() => restoredListState?.locationFilter || "");
  const [jobTitleFilter, setJobTitleFilter] = useState(() => restoredListState?.jobTitleFilter || "");
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [sort, setSort] = useState(() => restoredListState?.sort || { key: "lastName", direction: "asc" });
  const [page, setPage] = useState(() => restoredListState?.page || 1);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState(() => new Set(restoredListState?.selectedEmployeeIds || []));
  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => new Set(restoredListState?.visibleColumnKeys || ["id", "firstName", "lastName", "department", "jobTitle", "manager", "location", "status", "hireDate", "email"]));
  const pageSize = 10; // Define the number of employees to display per page.
  const employees = records.employees;
  const matchingIds = useMemo(() => new Set(
    getEmployeeSearchMatches(employees, search).map((match) => match.employee.id),// Use the utility function to get the IDs of employees that match the current search term, and store them in a Set for efficient lookup.
  ), [employees, search]);
  const filtered = useMemo(() => employees// Filter the employees based on the search matches and the current filter criteria (status, department, location, job title), and then sort them according to the current sort state.
    .filter((employee) => matchingIds.has(employee.id)
      && (!statusFilter || employee.status === statusFilter)
      && (!departmentFilter || employee.department === departmentFilter)
      && (!locationFilter || (employee.location || employee.plant) === locationFilter)
      && (!jobTitleFilter || (employee.jobTitle || employee.positionTitle) === jobTitleFilter))
    .sort((left, right) => {// Sort the filtered employees based on the current sort key and direction. If sorting by manager, it retrieves the manager's name for comparison; otherwise, it compares the values of the specified key directly.
    const leftValue = sort.key === "manager" ? employees.find((candidate) => candidate.id === left.managerEmployeeId)?.name || left.managerName || "" : left[sort.key] || "";
    const rightValue = sort.key === "manager" ? employees.find((candidate) => candidate.id === right.managerEmployeeId)?.name || right.managerName || "" : right[sort.key] || "";
    const comparison = String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true, sensitivity: "base" });
    return sort.direction === "asc" ? comparison : -comparison;
    }), [employees, matchingIds, statusFilter, departmentFilter, locationFilter, jobTitleFilter, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleEmployees = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectAllRequested = searchParams.get("selectAll") === "true";
  const employeeListState = {
    statusFilter,
    departmentFilter,
    locationFilter,
    jobTitleFilter,
    sort,
    page: currentPage,
    selectedEmployeeIds: [...selectedEmployeeIds],
    visibleColumnKeys: [...visibleColumnKeys],
    scrollY: window.scrollY,
  };

  useEffect(() => { 
    if (!selectAllRequested) return;// If the "selectAll" parameter is not present in the URL, do nothing.
    const previous = selectedEmployeeIds;// Store the current selection of employee IDs before making changes, so that it can be restored if the user undoes the action.
    setSelectedEmployeeIds(new Set(filtered.map((employee) => employee.id)));
    notify(`Selected all ${filtered.length} employees matching the current search and filters.`, () => setSelectedEmployeeIds(previous));
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("selectAll");
    setSearchParams(nextParams, { replace: true });
  }, [filtered, searchParams, selectAllRequested, setSearchParams]);

  useEffect(() => {
    if (!restoredListState) return undefined;// If there is no restored state, do nothing.
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, restoredListState.scrollY || 0));// Use requestAnimationFrame to scroll the window to the saved scroll position from the restored state, ensuring that the scroll happens after the DOM has been updated.
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const activeCount = employees.filter((employee) => employee.status === "Active").length;
  const leaveCount = employees.filter((employee) => ["On leave", "LOA"].includes(employee.status)).length;
  const hrUsers = employees.filter((employee) => employee.access !== "Employee").length;

  function notify(message, onUndo, type = "status") {
    setToast({ message, onUndo, type });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), onUndo ? 6500 : 3500);
  }

  const listColumns = [ // Define the columns to display in the employee list table, including the key used for sorting and the label displayed in the table header.
    ["id", "Employee ID"], ["firstName", "First Name"], ["lastName", "Last Name"],
    ["department", "Department"], ["jobTitle", "Job Title"], ["manager", "Manager"],
    ["location", "Location"], ["status", "Status"], ["hireDate", "Date of Hire"], ["email", "Work Email"],
  ];

  function toggleSort(key) {// Toggle the sorting of the employee list based on the specified key. If the current sort key is the same as the new key, it toggles the direction between ascending and descending; otherwise, it sets the direction to ascending for the new key. It also resets the current page to 1 to ensure that the user sees the first page of results after changing the sort order.
    setSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" }));
    setPage(1);
  }

  function handleExport(recordsToExport = filtered, scope = "filtered") {// Handle the export of employee records to a CSV file. It checks if there are any records to export and notifies the user if there are none. If there are records, it attempts to generate and download the CSV file using the `downloadCsv` function, and notifies the user of the success or failure of the export operation.
    const description = scope === "selected" ? "selected employee records" : "filtered employee records";
    if (!recordsToExport.length) {
      notify(`Export unavailable: there are no ${description} to export.`);
      return;
    }
    try {
      downloadCsv(recordsToExport, listColumns.filter(([key]) => visibleColumnKeys.has(key)), scope, employees);
      notify(`Export complete: ${recordsToExport.length} ${description} exported.`);
    } catch (error) {
      console.error("Employee CSV export failed.", error);
      notify("Export failed. The employee CSV could not be created.", undefined, "error");
    }
  }

  function toggleEmployeeSelection(employeeId) { // Toggle the selection of an individual employee by their ID. If the employee is already selected, it removes them from the selection; if they are not selected, it adds them to the selection. This function updates the `selectedEmployeeIds` state accordingly. 
    setSelectedEmployeeIds((current) => {
      const next = new Set(current);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  }

  function toggleVisibleEmployeeSelection() {
    const visibleIds = visibleEmployees.map((employee) => employee.id);
    const previous = selectedEmployeeIds;
    const next = new Set(selectedEmployeeIds);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => next.has(id));
    visibleIds.forEach((id) => allSelected ? next.delete(id) : next.add(id));
    setSelectedEmployeeIds(next);
    notify(`${allSelected ? "Removed" : "Selected"} ${visibleIds.length} employees on this page.`, () => setSelectedEmployeeIds(previous));
  }

  function selectAllFilteredEmployees() {
    if (!filtered.length) {
      notify("No filtered employees are available to select.");
      return;
    }
    const previous = selectedEmployeeIds;
    setSelectedEmployeeIds(new Set(filtered.map((employee) => employee.id)));
    notify(`Selected all ${filtered.length} employees matching the current search and filters.`, () => setSelectedEmployeeIds(previous));
  }

  function exportSelectedEmployees() {
    const selected = employees.filter((employee) => selectedEmployeeIds.has(employee.id));
    handleExport(selected, "selected");
  }

  function clearSelection() {
    const previous = selectedEmployeeIds;
    setSelectedEmployeeIds(new Set());
    notify(`Cleared selection of ${previous.size} employees.`, () => setSelectedEmployeeIds(previous));
  }

  return (
    <section className="page-content">
      <PageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        subtitle={config.subtitle}
      />
      <StatGrid stats={[
        { label: "Total employees", value: employees.length, note: "Across all locations", icon: UsersRound },
        { label: "Active employees", value: activeCount, note: "Currently employed", tone: "green", icon: CircleCheck },
        { label: "On leave", value: leaveCount, note: "Across leave modules", tone: "amber", icon: UserRound },
        { label: "HR access", value: hrUsers, note: "Authorized HR users", icon: Building2 },
      ]} />
      <section className="panel employee-list-panel">
        <div className="panel-header">
          <div><h2 className="panel-title">Employee List</h2><p className="panel-subtitle">{filtered.length} employees · Select All selects every filtered result; the table checkbox selects this page.</p></div>
          <div className="panel-tools employee-list-tools">
            <Button onClick={selectAllFilteredEmployees} title="Select all employees matching the current search and filters">Select All</Button>
            <Button type="button">Absences</Button>
            <Button type="button">Appraisals</Button>
            <Button type="button">Vacation/PH/APH</Button>
            <details className="column-picker">
              <summary className="button">Columns</summary>
              <div className="column-picker-menu">{listColumns.map(([key, label]) => <label key={key}><input type="checkbox" checked={visibleColumnKeys.has(key)} onChange={() => setVisibleColumnKeys((current) => {
                const next = new Set(current);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
              })} />{label}</label>)}</div>
            </details>
            <select className="filter-select" aria-label="Filter by status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              {[...new Set(employees.map((employee) => employee.status).filter(Boolean))].map((status) => <option key={status}>{status}</option>)}
            </select>
            <select className="filter-select" aria-label="Filter by department" value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setPage(1); }}>
              <option value="">All departments</option>
              {[...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort().map((department) => <option key={department}>{department}</option>)}
            </select>
            <select className="filter-select" aria-label="Filter by job title" value={jobTitleFilter} onChange={(event) => { setJobTitleFilter(event.target.value); setPage(1); }}>
              <option value="">All job titles</option>
              {[...new Set(employees.map((employee) => employee.jobTitle || employee.positionTitle).filter(Boolean))].sort().map((title) => <option key={title}>{title}</option>)}
            </select>
            <select className="filter-select" aria-label="Filter by location" value={locationFilter} onChange={(event) => { setLocationFilter(event.target.value); setPage(1); }}>
              <option value="">All locations</option>
              {[...new Set(employees.map((employee) => employee.location || employee.plant).filter(Boolean))].sort().map((location) => <option key={location}>{location}</option>)}
            </select>
            {selectedEmployeeIds.size > 0 && <>
              <button className="text-button" type="button" title="Export all selected employees, including selections outside current filters" onClick={exportSelectedEmployees}><ArrowDownToLine size={13} /> Export selected ({selectedEmployeeIds.size})</button>
              <button className="text-button" type="button" onClick={clearSelection}>Clear selection</button>
            </>}
            <button className="text-button" type="button" title="Export all employees matching the current search and filters" onClick={() => handleExport(filtered, "filtered")}><ArrowDownToLine size={13} /> Export filtered ({filtered.length})</button>
          </div>
        </div>
        <div className="table-wrap">
          <table className="employee-list-table">
            <thead><tr><th><input type="checkbox" aria-label="Select all employees on this page" checked={visibleEmployees.length > 0 && visibleEmployees.every((employee) => selectedEmployeeIds.has(employee.id))} onChange={toggleVisibleEmployeeSelection} /></th>{listColumns.filter(([key]) => visibleColumnKeys.has(key)).map(([key, label]) => <th key={key}><button className="sort-button" type="button" onClick={() => toggleSort(key)}>{label}<ArrowUpDown size={11} /></button></th>)}</tr></thead>
            <tbody>{visibleEmployees.length ? visibleEmployees.map((employee) => {
              const managerName = employees.find((candidate) => candidate.id === employee.managerEmployeeId)?.name || employee.managerName || employee.supervisorName || "—";
              const cellValues = {
                id: <Link className="employee-id-link" state={{ from: `${routeLocation.pathname}${routeLocation.search}`, employeeListState, globalSearch: search }} to={`/employees/maintenance/${encodeURIComponent(employee.id)}`}>{employee.id}</Link>,
                firstName: employee.firstName || employee.preferredName || employee.name?.split(" ")[0] || "—",
                lastName: employee.lastName || employee.name?.split(" ").slice(1).join(" ") || "—",
                department: employee.department || "—",
                jobTitle: employee.jobTitle || employee.positionTitle || "—",
                manager: managerName,
                location: employee.location || employee.plant || "—",
                status: <StatusPill status={employee.status === "LOA" ? "On leave" : employee.status || "Unknown"} />,
                hireDate: formatDate(employee.hireDate),
                email: employee.email || "—",
              };
              return <tr key={employee.id}>
                <td><input type="checkbox" aria-label={`Select ${employee.name || employee.id}`} checked={selectedEmployeeIds.has(employee.id)} onChange={() => toggleEmployeeSelection(employee.id)} /></td>
                {listColumns.filter(([key]) => visibleColumnKeys.has(key)).map(([key]) => <td key={key}>{cellValues[key]}</td>)}
              </tr>;
            }) : <tr><td colSpan={visibleColumnKeys.size + 1}><div className="empty-state"><CircleAlert size={18} /><strong>No matching employees</strong>Try changing the search or status filter.</div></td></tr>}</tbody>
          </table>
        </div>
        <div className="table-footer employee-list-pagination">
          <span>Showing {filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}</span>
          <div><button className="icon-button" aria-label="Previous page" type="button" disabled={currentPage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={15} /></button><span>Page {currentPage} of {pageCount}</span><button className="icon-button" aria-label="Next page" type="button" disabled={currentPage >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight size={15} /></button></div>
        </div>
      </section>
      <AccessGovernanceReports employees={employees} accessRecords={records.accessRecords} notify={notify} />
      {toast && <div className="toast" role={toast.type === "error" ? "alert" : "status"}>{toast.message}{toast.onUndo && <button className="text-button" type="button" onClick={() => { toast.onUndo(); setToast(null); }}>Undo</button>}</div>}
    </section>
  );
}

function AccessGovernanceReports({ employees, accessRecords, notify }) {
  const [report, setReport] = useState("all-access");
  const definitions = [
    ["all-access", "All access by employee"],
    ["by-application", "Employees by application"],
    ["privileged", "Privileged access report"],
    ["orphaned", "Orphaned access report"],
    ["reviews", "Access review report"],
    ["terminated", "Terminated employee access"],
  ];

  function exportReport() {
    const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
    const records = accessRecords.filter((access) => {
      const owner = employeeById.get(access.employeeId);
      if (report === "privileged") return access.status === "Active" && (["Elevated", "Privileged"].includes(access.permissionLevel) || /admin|owner|production/i.test(`${access.role} ${access.roleDescription}`));
      if (report === "orphaned") return !owner;
      if (report === "reviews") return access.status === "Pending review" || !access.lastReviewDate || Date.now() - new Date(`${access.lastReviewDate}T00:00:00`).getTime() > 90 * 86400000;
      if (report === "terminated") return owner && (["Inactive", "Terminated"].includes(owner.status) || Boolean(owner.terminationDate));
      return true;
    }).map((access) => ({
      employeeId: access.employeeId,
      employeeName: employeeById.get(access.employeeId)?.name || "Orphaned access",
      applicationName: access.applicationName,
      applicationId: access.applicationId,
      category: access.category,
      role: access.role,
      permissionLevel: access.permissionLevel,
      assignedBy: access.assignedBy,
      approvalBy: access.approvalBy,
      status: access.status,
      lastReviewDate: access.lastReviewDate,
      expiryDate: access.expiryDate,
    }));
    if (!records.length) return notify("No records match this report.");
    const keys = Object.keys(records[0]);
    const csv = [keys.join(","), ...records.map((record) => keys.map((key) => `"${String(record[key] ?? "").replaceAll('"', '""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `Cressona-${report}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify(`${definitions.find(([key]) => key === report)?.[1]} exported (${records.length} rows).`);
  }

  return (
    <section className="panel governance-reports">
      <div className="panel-header"><div><h2 className="panel-title">Access governance reports</h2><p className="panel-subtitle">Export auditable views across employee and system access records.</p></div></div>
      <div className="governance-report-tools"><div className="governance-report-copy"><ShieldCheck size={17} /><span><strong>Cross-application reporting</strong><small>Reports use the employee-linked access register in this browser.</small></span></div><div className="governance-report-actions"><select className="filter-select" aria-label="Select access governance report" value={report} onChange={(event) => setReport(event.target.value)}>{definitions.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><Button icon={ArrowDownToLine} onClick={exportReport}>Export report</Button></div></div>
    </section>
  );
}
