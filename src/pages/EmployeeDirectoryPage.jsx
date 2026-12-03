// Presents employees as searchable cards or a table with department, manager, supervisor, and other filters.
// Maintains URL/state-backed navigation so directory filters can be restored after viewing maintenance records.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { ArrowDownToLine, Building2, ChevronLeft, ChevronRight, LayoutGrid, List, MapPin, Search, UsersRound } from "lucide-react";
import { useRecords } from "../state/RecordsContext.jsx"; //Gets employee data globally.
import { getEmployeeSearchMatches } from "../utils/employeeSearch.js"; //Instead of writing search code inside component, it is moved to separate file.
import { Button, PageHeader, StatusPill } from "../components/Primitives.jsx";

function getEmployeeName(employee) { // create proper employee name  
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.preferredName || "Employee";
}

function getManager(employee, employees) { //Finds the manager/supervisor object for an employee
  return employees.find((candidate) => candidate.id === (employee.supervisorEmployeeId || employee.managerEmployeeId));
}

function exportEmployees(employees, allEmployees) { // Export filtered employee records to CSV file
  if (!employees.length) return false; // stops when no records found 
  const columns = ["Employee ID", "First Name", "Last Name", "Department", "Job Title", "Manager", "Location", "Shift", "Pay Group", "Status", "Date of Hire", "Work Email"]; // CSV column headers
  const rows = employees.map((employee) => { //Convert employee objects into CSV rows
    const manager = getManager(employee, allEmployees); // find manager 
    return [
      employee.id, employee.firstName, employee.lastName, employee.department, employee.jobTitle || employee.positionTitle,
      manager ? getEmployeeName(manager) : employee.managerName || employee.supervisorName,
      employee.location || employee.plant, employee.shiftTitle || employee.shift, employee.payGroup, employee.status,
      employee.hireDate, employee.email,
    ];
  });
  const csv = [
    columns.join(","),
    ...rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")),  // Escape special characters before export
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); // Create temporary downloadable file
  const anchor = document.createElement("a");
  anchor.href = url; // trigger download 
  anchor.download = `employee-directory-filtered-${new Date().toISOString().slice(0, 10)}.csv`; //// Dynamic filename
  anchor.click();// cleanup memory
  URL.revokeObjectURL(url);
  return true;
}

export default function EmployeeDirectoryPage() {
  // Fetch employee records from Context API
  const { records } = useRecords();

  // Global search value provided by parent route/layout
  const { search } = useOutletContext();

  // Programmatic navigation
  const navigate = useNavigate();

  // Current route information
  const routeLocation = useLocation();

  // Read/write URL query parameters
  const [searchParams, setSearchParams] =
    useSearchParams();
    // Restore filters/page state when user returns
  // from employee maintenance page
  const restoredDirectoryState = routeLocation.state?.directoryState;
  // Employee status filter
  const [status, setStatus] = useState(
    () => restoredDirectoryState?.status || ""
  );

  // Department filter
  const [department, setDepartment] = useState(
    () => restoredDirectoryState?.department || ""
  );

  // Job title filter
  const [jobTitle, setJobTitle] = useState(
    () => restoredDirectoryState?.jobTitle || ""
  );

  // Location filter
  const [location, setLocation] = useState(
    () => restoredDirectoryState?.location || ""
  );

  // Shift filter
  const [shift, setShift] = useState(
    () => restoredDirectoryState?.shift || ""
  );

  // Pay Group filter
  const [payGroup, setPayGroup] = useState(
    () => restoredDirectoryState?.payGroup || ""
  );

  // Manager filter
  const [managerId, setManagerId] = useState(
    () => restoredDirectoryState?.managerId || ""
  );

  // Supervisor filter
  const [supervisorFilterId,
    setSupervisorFilterId] = useState(
      () =>
        restoredDirectoryState?.supervisorFilterId || ""
    );

  // Hire date start filter
  const [hireAfter, setHireAfter] = useState(
    () => restoredDirectoryState?.hireAfter || ""
  );

  // Hire date end filter
  const [hireBefore, setHireBefore] = useState(
    () => restoredDirectoryState?.hireBefore || ""
  );

  // Sort selection
  const [sort, setSort] = useState(
    () => restoredDirectoryState?.sort || "name"
  );

  // Layout selection
  // cards | list
  const [view, setView] = useState(
    () => restoredDirectoryState?.view || "cards"
  );

  // Current page number
  const [page, setPage] = useState(
    () => restoredDirectoryState?.page || 1
  );

  // Toast notification state
  const [toast, setToast] = useState(null);

  // Store timeout reference
  const toastTimer = useRef(null);

  // Number of records shown per page
  const pageSize = 12;
  const supervisorId = searchParams.get("supervisor") || "";
  const supervisor = records.employees.find((employee) => employee.id === supervisorId);
  const options = (key, fallbackKey = key) => [...new Set(records.employees.map((employee) => employee[key] || employee[fallbackKey]).filter(Boolean))].sort();
  const matchingIds = useMemo(() => new Set(
    getEmployeeSearchMatches(records.employees, search).map((match) => match.employee.id),
  ), [records.employees, search]);

// Filter and sort employees only when filter values change
const employees = useMemo(() =>

  // Apply all selected filters
  records.employees.filter((employee) => {

    return (

      // Employee must match the global search
      matchingIds.has(employee.id)

      // Filter by supervisor from URL (if selected)
      && (!supervisorId ||
        (employee.supervisorEmployeeId || employee.managerEmployeeId) === supervisorId)

      // Filter by status
      && (!status || employee.status === status)

      // Filter by department
      && (!department || employee.department === department)

      // Filter by job title
      && (!jobTitle ||
        (employee.jobTitle || employee.positionTitle) === jobTitle)

      // Filter by location
      && (!location ||
        (employee.location || employee.plant) === location)

      // Filter by shift
      && (!shift ||
        (employee.shiftTitle || employee.shift) === shift)

      // Filter by pay group
      && (!payGroup || employee.payGroup === payGroup)

      // Filter by manager
      && (!managerId ||
        employee.managerEmployeeId === managerId)

      // Filter by supervisor
      && (!supervisorFilterId ||
        employee.supervisorEmployeeId === supervisorFilterId)

      // Employees hired after selected date
      && (!hireAfter ||
        employee.hireDate >= hireAfter)

      // Employees hired before selected date
      && (!hireBefore ||
        employee.hireDate <= hireBefore)
    );
  })

  // Sort filtered employees
  .sort((left, right) => {

    // Get value to sort by
    const leftValue =
      sort === "department"
        ? left.department
        : sort === "hireDate"
          ? left.hireDate
          : getEmployeeName(left);

    const rightValue =
      sort === "department"
        ? right.department
        : sort === "hireDate"
          ? right.hireDate
          : getEmployeeName(right);

    // Sort alphabetically
    return String(leftValue || "").localeCompare(
      String(rightValue || ""),
      undefined,
      {
        numeric: true,
        sensitivity: "base"
      }
    );
  }),

  // Recalculate only when these values change
  [
    records.employees,
    matchingIds,
    supervisorId,
    status,
    department,
    jobTitle,
    location,
    shift,
    payGroup,
    managerId,
    supervisorFilterId,
    hireAfter,
    hireBefore,
    sort
  ]
);

// Calculate total pages
const pages = Math.max(
  1,
  Math.ceil(employees.length / pageSize)
);

// Prevent page number from exceeding total pages
const currentPage = Math.min(page, pages);

// Employees visible on current page
const visibleEmployees = employees.slice(
  (currentPage - 1) * pageSize,
  currentPage * pageSize
);
  const directoryState = {
    status, department, jobTitle, location, shift, payGroup, managerId, supervisorFilterId,
    hireAfter, hireBefore, sort, view, page: currentPage, scrollY: window.scrollY,
  };
  const filterOptions = {
    department: options("department"),
    jobTitle: options("jobTitle", "positionTitle"),
    status: options("status"),
    location: [...new Set(records.employees.map((employee) => employee.location || employee.plant).filter(Boolean))].sort(),
    shift: [...new Set(records.employees.map((employee) => employee.shiftTitle || employee.shift).filter(Boolean))].sort(),
    payGroup: options("payGroup"),
  };
  const managers = records.employees.filter((employee) => employee.managerEmployeeId || records.employees.some((candidate) => candidate.managerEmployeeId === employee.id));
  const supervisors = records.employees.filter((employee) => employee.supervisorEmployeeId || records.employees.some((candidate) => candidate.supervisorEmployeeId === employee.id));
  const clearSupervisor = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("supervisor");
    setSearchParams(next);
    setPage(1);
  };
  const setFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  useEffect(() => {
    if (!restoredDirectoryState) return undefined;
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, restoredDirectoryState.scrollY || 0));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function notify(message, type = "status") {
    setToast({ message, type });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }

  function handleExport() {
    if (!employees.length) {
      notify("Export unavailable: there are no employees matching the current search and filters.", "error");
      return;
    }
    try {
      exportEmployees(employees, records.employees);
      notify(`Export complete: ${employees.length} filtered directory records exported.`);
    } catch (error) {
      console.error("Employee directory export failed.", error);
      notify("Export failed. The directory CSV could not be created.", "error");
    }
  }

  return (
    <section className="page-content">
      <PageHeader
        eyebrow="EMPLOYEE MASTER · DIRECTORY"
        title="Employee Directory"
        actions={<>
          <div className="view-switch" role="group" aria-label="Directory layout">
            <button type="button" className={view === "cards" ? "view-switch-active" : ""} onClick={() => setView("cards")} aria-pressed={view === "cards"}><LayoutGrid size={14} /> Cards</button>
            <button type="button" className={view === "list" ? "view-switch-active" : ""} onClick={() => setView("list")} aria-pressed={view === "list"}><List size={14} /> List</button>
          </div>
          <Button icon={ArrowDownToLine} title={`Export ${employees.length} employees matching current search and filters`} onClick={handleExport}>Export filtered ({employees.length})</Button>
        </>}
      />
      {supervisor && <div className="directory-supervisor-banner"><UsersRound size={15} /><span>Direct reports for <strong>{getEmployeeName(supervisor)}</strong> · {employees.length} employees</span><button className="text-button" type="button" onClick={clearSupervisor}>Clear</button></div>}
      <section className="panel directory-toolbar directory-advanced-toolbar">
        <div className="directory-global-search-hint"><Search size={16} /><span>Global search supports employee name, ID, email, department, job title, supervisor, and location.</span></div>
        <div className="directory-advanced-filters">
          <label>Department<select className="filter-select" value={department} onChange={setFilter(setDepartment)}><option value="">All departments</option>{filterOptions.department.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Job title<select className="filter-select" value={jobTitle} onChange={setFilter(setJobTitle)}><option value="">All job titles</option>{filterOptions.jobTitle.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Status<select className="filter-select" value={status} onChange={setFilter(setStatus)}><option value="">All statuses</option>{filterOptions.status.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Location<select className="filter-select" value={location} onChange={setFilter(setLocation)}><option value="">All locations</option>{filterOptions.location.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Shift<select className="filter-select" value={shift} onChange={setFilter(setShift)}><option value="">All shifts</option>{filterOptions.shift.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Pay group<select className="filter-select" value={payGroup} onChange={setFilter(setPayGroup)}><option value="">All pay groups</option>{filterOptions.payGroup.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Manager<select className="filter-select" value={managerId} onChange={setFilter(setManagerId)}><option value="">All managers</option>{managers.map((value) => <option key={value.id} value={value.id}>{getEmployeeName(value)}</option>)}</select></label>
          <label>Supervisor<select className="filter-select" value={supervisorFilterId} onChange={setFilter(setSupervisorFilterId)}><option value="">All supervisors</option>{supervisors.map((value) => <option key={value.id} value={value.id}>{getEmployeeName(value)}</option>)}</select></label>
          <label>Hired from<input type="date" className="filter-select" value={hireAfter} onChange={setFilter(setHireAfter)} /></label>
          <label>Hired to<input type="date" className="filter-select" value={hireBefore} onChange={setFilter(setHireBefore)} /></label>
          <label>Sort<select className="filter-select" value={sort} onChange={setFilter(setSort)}><option value="name">Name</option><option value="department">Department</option><option value="hireDate">Date of hire</option></select></label>
        </div>
      </section>
      {view === "cards" ? <div className="employee-directory-grid">
        {visibleEmployees.map((employee) => {
          const manager = getManager(employee, records.employees);
          const reports = records.employees.filter((candidate) => (candidate.supervisorEmployeeId || candidate.managerEmployeeId) === employee.id).length;
          const displayName = getEmployeeName(employee);
          return (
            <Link className="employee-directory-card directory-card-link" key={employee.id} state={{ from: `${routeLocation.pathname}${routeLocation.search}`, directoryState, globalSearch: search }} to={`/employees/maintenance/${encodeURIComponent(employee.id)}`}>
              <div className="directory-card-top">
                {employee.photoUrl || employee.profilePhoto || employee.photo
                  ? <img className="directory-avatar directory-photo" src={employee.photoUrl || employee.profilePhoto || employee.photo} alt={`${displayName} profile`} />
                  : <span className="directory-avatar" aria-hidden="true">{displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>}
                <StatusPill status={employee.status === "LOA" ? "On leave" : employee.status || "Unknown"} />
              </div>
              <h2>{displayName}</h2>
              <p className="directory-job-title">{employee.jobTitle || employee.positionTitle || "Position not set"}</p>
              <dl className="directory-card-details">
                <div><dt>Employee ID</dt><dd>{employee.id}</dd></div>
                <div><dt><Building2 size={12} /> Department</dt><dd>{employee.department || "—"}</dd></div>
                <div><dt><MapPin size={12} /> Location</dt><dd>{employee.location || employee.plant || "—"}</dd></div>
                <div><dt><UsersRound size={12} /> Supervisor</dt><dd>{manager ? getEmployeeName(manager) : employee.managerName || employee.supervisorName || "—"}</dd></div>
                <div><dt>Direct reports</dt><dd>{reports}</dd></div>
              </dl>
              <span className="directory-card-open">Open employee record <ChevronRight size={14} /></span>
            </Link>
          );
        })}
      </div> : <div className="panel table-wrap directory-list-wrap">
        <table className="directory-list-table"><thead><tr>{["Employee ID", "Employee", "Job Title", "Department", "Supervisor", "Location", "Status", "Date of Hire"].map((label) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{visibleEmployees.map((employee) => {
            const manager = getManager(employee, records.employees);
            return <tr key={employee.id} className="directory-list-row" role="link" tabIndex={0} onClick={() => navigate(`/employees/maintenance/${encodeURIComponent(employee.id)}`, { state: { from: `${routeLocation.pathname}${routeLocation.search}`, directoryState, globalSearch: search } })} onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                navigate(`/employees/maintenance/${encodeURIComponent(employee.id)}`, { state: { from: `${routeLocation.pathname}${routeLocation.search}`, directoryState, globalSearch: search } });
              }
            }}>
              <td><strong>{employee.id}</strong></td>
              <td>{getEmployeeName(employee)}</td><td>{employee.jobTitle || employee.positionTitle || "—"}</td><td>{employee.department || "—"}</td>
              <td>{manager ? getEmployeeName(manager) : employee.managerName || employee.supervisorName || "—"}</td><td>{employee.location || employee.plant || "—"}</td>
              <td><StatusPill status={employee.status === "LOA" ? "On leave" : employee.status || "Unknown"} /></td><td>{employee.hireDate || "—"}</td>
            </tr>;
          })}{!visibleEmployees.length && <tr><td colSpan="8"><div className="empty-state"><Search size={18} /><strong>No employees found</strong>Adjust your search or filters.</div></td></tr>}</tbody>
        </table>
      </div>}
      {!visibleEmployees.length && view === "cards" && <div className="panel"><div className="empty-state"><Search size={18} /><strong>No employees found</strong>Adjust your search or filters.</div></div>}
      <div className="directory-pagination"><span>{employees.length} employees · page {currentPage} of {pages}</span>
        <div><button className="icon-button" type="button" aria-label="Previous directory page" disabled={currentPage <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={16} /></button>
          <button className="icon-button" type="button" aria-label="Next directory page" disabled={currentPage >= pages} onClick={() => setPage((current) => Math.min(pages, current + 1))}><ChevronRight size={16} /></button></div>
      </div>
      {toast && <div className="toast" role={toast.type === "error" ? "alert" : "status"}>{toast.message}</div>}
    </section>
  );
}
