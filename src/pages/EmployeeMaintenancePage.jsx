// Provides search-first employee maintenance with editable identity, contact, organization, and comments sections.
// Supports adding employees, UKG CSV import, record export, draft changes, and confirmed saves.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowDownToLine, ArrowLeft, Search, UsersRound, X } from "lucide-react";
import { useRecords } from "../state/RecordsContext.jsx";
import { maintenanceEditSections } from "../components/EmployeeEditDialog.jsx";
import { getEmployeeSearchMatches } from "../utils/employeeSearch.js";
import { mapEmployeeCsv } from "../utils/employeeImport.js";
import { moduleConfig } from "../data/initialRecords.js";
import RecordDialog from "../components/RecordDialog.jsx";
import { AddButton, Button, ImportButton, PageHeader } from "../components/Primitives.jsx";

const employeeConfig = moduleConfig.employees;

const maintenanceSections = [
  { title: "Employee Information", fields: [
    ["id", "Employee ID"], ["firstName", "First Name"], ["lastName", "Last Name"],
    ["hireDate", "Date of Hire"], ["shiftTitle", "Shift"], ["jobTitle", "Title"],
    ["leaderFlag", "Employee Is a Leader"],
  ] },
  { title: "Contact Information", fields: [
    ["homePhone", "Home Phone"], ["workAddress", "Address"], ["city", "City"], ["state", "State"],
    ["zipCode", "Zipcode"], ["workPhone", "Work Phone"], ["vmailNumber", "Vmail Number"],
    ["mobileNumber", "Cell Phone"], ["pagerNumber", "Pager Number"], ["typePager", "Type Pager"],
  ] },
  { title: "Organizational & Job Information", fields: [
    ["departmentNumber", "Department Number"], ["departmentLeader", "Leader"],
    ["departmentPosition", "Department Position"], ["craft", "Craft"], ["payGroup", "Pay Group"],
    ["scheduleType", "Schedule Type"], ["departmentSeniorityDate", "Departmental Seniority Date"],
    ["positionSeniorityDate", "Positional Seniority Date"],
    ["positionSeniorityTitle", "Positional Seniority Title"], ["status", "Active Status"],
    ["salariedStatus", "Salaried Status"], ["jobCodePayGrade", "Job Code/Paygrade"],
  ] },
  { title: "Comments", fields: [["comment1", "Comment 1"], ["comment2", "Comment 2"]] },
];

function getEmployeeName(employee) {
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.id;
}

function getInitials(employee) {
  return getEmployeeName(employee).split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
} // used when no picture available at the place (not so imp can be removed if not needed)

function exportEmployee(employee) { // to download emp profile 
  const exportedRecord = Object.fromEntries(maintenanceSections.flatMap(({ fields }) => fields).map(([key, label]) => {
    if (key === "jobCodePayGrade") return [label, [employee.jobCode, employee.payGrade].filter(Boolean).join(" / ")];
    if (key === "departmentPosition") return [label, employee.departmentPosition || employee.positionTitle || ""];
    if (key === "shiftTitle") return [label, employee.shiftTitle || employee.shift || ""];
    return [label, employee[key] ?? ""];
  }));
  const columns = Object.keys(exportedRecord);
  const csv = [
    columns.join(","),
    columns.map((key) => `"${String(exportedRecord[key] ?? "").replaceAll('"', '""')}"`).join(","),
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${employee.id.toLowerCase()}-employee-record.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function getDraftValues(employee) { //to never actaul record directly , instead save as draft and update then 
  if (!employee) return {};
  // Present legacy schema aliases in the form's canonical fields without mutating the stored record.
  return {
    ...employee,
    shiftTitle: employee.shiftTitle || employee.shift || "",
    salariedStatus: employee.salariedStatus || (employee.employmentClass === "Exempt" ? "Salaried" : employee.employmentClass === "Non-exempt" ? "Hourly" : ""),
    positionSeniorityTitle: employee.positionSeniorityTitle || employee.positionTitle || "",
  };
}

function getEditableFieldValue(draft, field) { // fixes feild mapping (used when database is connected so that no can can go wrong or we can see the actaul error )
  // These UI fields may be stored under older profile names; read either representation consistently.
  if (field.name === "departmentPosition") return draft.departmentPosition || draft.positionTitle || "";
  if (field.name === "jobCode") return draft.jobCode || "";
  if (field.name === "payGrade") return draft.payGrade || "";
  return draft[field.name] ?? "";
}

export default function EmployeeMaintenancePage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { records, updateRecord, addRecord, importEmployees } = useRecords();
  const [employeeSearch, setEmployeeSearch] = useState(""); // to search emp by name or id
  const [searchFocused, setSearchFocused] = useState(false);// to check if search input is focused or not
  const [supervisorSearch, setSupervisorSearch] = useState("");// to search supervisor by name or id
  const [supervisorSearchFocused, setSupervisorSearchFocused] = useState(false);// to check if supervisor search input is focused or not
  const [toast, setToast] = useState(null);// to show toast message when emp is saved or error occurs
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);// to show confirm save modal when user clicks on save changes button
  const [dialogOpen, setDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [draft, setDraft] = useState(() => getDraftValues(records.employees.find((record) => record.id === employeeId)));// to store the draft values of the employee record being edited
  const toastTimer = useRef(null);// to clear the toast message after 3.5 seconds
  const employeeSearchInput = useRef(null);// to focus the employee search input when the page loads
  const fileInput = useRef(null);
  const employee = records.employees.find((record) => record.id === employeeId);//
  const maintenanceFields = useMemo(
    () => maintenanceEditSections.flatMap((section) => section.fields),// combines all feilds 
    [],
  );
  const savedDraft = useMemo(() => getDraftValues(employee), [employee]);// current saved version 
  const hasUnsavedChanges = Boolean(employee) && maintenanceFields.some((field) => ( // this function is for saved chnages if there is any change the chnage button will be visible 
    // Compare normalized display values so aliases and null/empty values do not create false edits.
    String(getEditableFieldValue(draft, field) ?? "") !== String(getEditableFieldValue(savedDraft, field) ?? "")
  ));
  const employeeMatches = useMemo( // serach filter for with local storage data or cache upto 7 results
    () => getEmployeeSearchMatches(records.employees, employeeSearch).slice(0, 7),
    [records.employees, employeeSearch],
  );
  const supervisorMatches = useMemo( // simar to employee search but for supervisor and also checks if the supervisor has direct reports or not
    () => getEmployeeSearchMatches(records.employees, supervisorSearch).filter(({ employee: match }) => (
      match.supervisorFlag || records.employees.some((record) => (
        (record.supervisorEmployeeId || record.managerEmployeeId) === match.id
      ))
    )).slice(0, 7),
    [records.employees, supervisorSearch],
  );
  useEffect(() => { // when the employeeId changes, update the draft values and close the confirm save modal
    setDraft(getDraftValues(employee));
    setConfirmSaveOpen(false);
  }, [employee]);

  function chooseEmployee(id) {// when user clicks on employee from search results or from the list, navigate to that employee's maintenance page and reset the search input and focus
    setEmployeeSearch("");// reset the search input
    setSearchFocused(false);// reset the search input focus
    navigate(`/employees/maintenance/${encodeURIComponent(id)}`, {// navigate to the employee maintenance page
      state: { ...location.state, from: location.state?.from || `${location.pathname}${location.search}` },// pass the current location as the "from" state so that we can go back to it later
    });
  }

  function chooseSupervisor(id) {// when user clicks on supervisor from search results, navigate to the employee directory page with the supervisor filter applied and reset the search input and focus
    setSupervisorSearchFocused(false);
    setSupervisorSearch("");
    navigate(`/employees/directory?supervisor=${encodeURIComponent(id)}`, {
      state: { from: `${location.pathname}${location.search}` },
    });
  }

  function goBack() { // when user clicks on the back button, navigate to the previous page or to the employee directory page if there is no previous page
    if (location.state?.from) {
      navigate(location.state.from, {
        state: {
          employeeListState: location.state.employeeListState,
          directoryState: location.state.directoryState,
          globalSearch: location.state.globalSearch,
        },
      });
    } else {
      navigate("/employees/list");
    }
  }

  function handleSave() {// when user clicks on the save changes button, update the employee record with the draft values and show a toast message
    try {
      // Save only editable fields, then synchronize related schema aliases and audit metadata.
      const changes = Object.fromEntries(maintenanceFields
        .filter((field) => field.name !== "id")
        .map((field) => [field.name, getEditableFieldValue(draft, field)]));
      const firstName = String(changes.firstName || "").trim();
      const lastName = String(changes.lastName || "").trim();
      const previousFirstName = employee.firstName || employee.preferredName || "";
      const preferredName = employee.preferredName === previousFirstName
        ? firstName
        : employee.preferredName;
      const fullLegalName = [firstName, employee.middleName, lastName].filter(Boolean).join(" ");
      updateRecord("employees", employee.id, {
        ...changes,
        departmentPosition: changes.departmentPosition,
        positionTitle: changes.positionSeniorityTitle,
        shift: changes.shiftTitle,
        name: [preferredName || firstName, lastName].filter(Boolean).join(" "),
        preferredName,
        fullLegalName,
        employmentClass: changes.salariedStatus === "Salaried" ? "Exempt" : changes.salariedStatus === "Hourly" ? "Non-exempt" : employee.employmentClass,
        lastModifiedDate: new Date().toISOString().slice(0, 10),
        lastModifiedBy: "Robin Smith",
      });
      setConfirmSaveOpen(false);
      notify(`${getEmployeeName(employee)}’s employee record was saved.`);
    } catch (error) {
      console.error("Employee record could not be updated.", error);
      notify("Save failed. The employee record could not be updated.", "error");
    }
  }

  function handleAddEmployee(values) {
    const employeeIdValue = values.id.trim();
    const employeeName = values.name.trim();
    if (records.employees.some((record) => record.id.toLowerCase() === employeeIdValue.toLowerCase())) {
      notify(`Employee ID ${employeeIdValue} already exists.`, "error");
      return;
    }
    const [firstName = "", ...lastParts] = employeeName.split(/\s+/);
    const lastName = lastParts.pop() || "";
    const middleName = lastParts.join(" ");
    const today = new Date().toISOString().slice(0, 10);
    addRecord("employees", {
      ...values,
      id: employeeIdValue,
      employeeNumber: employeeIdValue.replace(/\D/g, ""),
      name: employeeName,
      firstName,
      middleName,
      lastName,
      preferredName: firstName,
      fullLegalName: employeeName,
      managerEmployeeId: "",
      supervisorEmployeeId: "",
      sourceSystem: "Manual",
      sourceRecordId: employeeIdValue,
      dataSyncStatus: "Not synced",
      lastUKGSyncDate: "",
      createdDate: today,
      createdBy: "Robin Smith",
      lastModifiedDate: today,
      lastModifiedBy: "Robin Smith",
      email: values.email.trim(),
    });
    setDialogOpen(false);
    setEmployeeSearch("");
    navigate(`/employees/maintenance/${encodeURIComponent(employeeIdValue)}`, {
      state: { ...location.state, from: location.state?.from || `${location.pathname}${location.search}` },
    });
    notify(`${employeeName} added to the employee directory.`);
  }

  async function handleImport(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    setImporting(true);
    notify("Reading employee import file…");
    try {
      const imported = mapEmployeeCsv(await file.text());
      if (!imported.length) throw new Error("No valid employee rows were found.");
      // Collapse duplicate IDs for the confirmation summary; the shared import action merges rows by employee ID.
      const uniqueImported = [...new Map(imported.map((record) => [record.id.toLowerCase(), record])).values()];
      const existingIds = new Set(records.employees.map((record) => record.id.toLowerCase()));
      const updateCount = uniqueImported.filter((record) => existingIds.has(record.id.toLowerCase())).length;
      const addCount = uniqueImported.length - updateCount;
      const confirmed = window.confirm(
        `Import ${uniqueImported.length} employee ${uniqueImported.length === 1 ? "record" : "records"}?\n\n${addCount} new records will be added and ${updateCount} existing records will be updated.`,
      );
      if (!confirmed) {
        notify("Import cancelled. No employee records were changed.");
        return;
      }
      importEmployees(imported);
      notify(`Import complete: ${addCount} new and ${updateCount} updated employee records.`);
    } catch (error) {
      notify(error.message ? `Import failed: ${error.message}` : "Import failed. The employee CSV could not be imported.", "error");
    } finally {
      setImporting(false);
    }
  }

  function notify(message, type = "status") {
    setToast({ message, type });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }

  function updateDraftField(field, value) {// when user edits a field, update the draft values and mark the field 

    setDraft((current) => ({ ...current, [field]: value }));// update the draft values with the new value for the specified field
  }

  function getOptions(field) {// get the options for a select field based on the current draft values and the records in state
    if (field.options) return [...new Set([...(field.options || []), ...records.employees.map((record) => record[field.name])].filter(Boolean))];
    const sourceField = field.name === "positionSeniorityTitle" ? "positionTitle" : field.name;
    const fallbackField = field.name === "shiftTitle" ? "shift" : sourceField;
    return [...new Set([
      getEditableFieldValue(draft, field),
      ...records.employees.map((record) => record[sourceField] || record[fallbackField]),
    ].filter(Boolean))];
  }

  function renderEditableField(field) {
    const value = getEditableFieldValue(draft, field);
    const controlId = `maintenance-edit-${field.name}`;
    const className = `maintenance-inline-control${field.fullWidth ? " maintenance-inline-control--full" : ""}`;
    if (field.type === "checkbox") {
      return <label className="maintenance-inline-checkbox" htmlFor={controlId}>
        <input id={controlId} type="checkbox" checked={Boolean(value)} disabled={!employee} onChange={(event) => updateDraftField(field.name, event.target.checked)} />
        <span>{field.label}</span>
      </label>;
    }
    if (field.name === "id") return <input id={controlId} className={className} value={value || ""} readOnly aria-readonly="true" placeholder={employee ? "" : "Select an employee above"} />;
    if (field.name === "jobCodePayGrade") return null;
    if (field.name === "jobCode" || field.name === "payGrade") {
      const current = field.name === "jobCode" ? draft.jobCode || "" : draft.payGrade || "";
      return <input id={controlId} className={className} value={current} disabled={!employee} onChange={(event) => updateDraftField(field.name, event.target.value)} />;
    }
    if (field.type === "select") {
      return <select id={controlId} className={className} value={value || ""} disabled={!employee} onChange={(event) => updateDraftField(field.name, event.target.value)}>
        {!employee && <option value="">Select an employee above</option>}
        {employee && <option value="">Select...</option>}
        {getOptions(field).map((option) => <option key={option} value={option}>{option}</option>)}
      </select>;
    }
    if (field.type === "textarea") {
      return <textarea id={controlId} className={className} rows={2} value={value || ""} disabled={!employee} placeholder={employee ? "" : "Select an employee above"} onChange={(event) => updateDraftField(field.name, event.target.value)} />;
    }
    return <input
      id={controlId}
      className={className}
      type={field.type === "date" ? "date" : "text"}
      value={value || ""}
      disabled={!employee}
      placeholder={employee ? "" : "Select an employee above"}
      onChange={(event) => updateDraftField(field.name, event.target.value)}
    />;
  }

  function handleExport() {
    if (!employee) return;
    try {
      exportEmployee(employee);
      notify(`${getEmployeeName(employee)}’s employee report was exported.`);
    } catch (error) {
      console.error("Employee report export failed.", error);
      notify("Export failed. The employee report could not be created.", "error");
    }
  }

  const pageHeader = (
    <PageHeader
      eyebrow="EMPLOYEE MASTER"
      title="Employee Maintenance"
      subtitle={employee ? "Review and update employee information." : "Search for an employee to view their record."}
      actions={<div className="maintenance-header-actions">
        <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={handleImport} />
        <ImportButton onClick={() => fileInput.current?.click()} disabled={importing} aria-busy={importing} />
        {importing && <span role="status">Importing…</span>}
        <AddButton onClick={() => setDialogOpen(true)}>{employeeConfig.addLabel}</AddButton>
        <Button onClick={goBack} icon={ArrowLeft}>Back</Button>
        {employee && <Button onClick={handleExport} icon={ArrowDownToLine}>Report</Button>}
        {employee && hasUnsavedChanges && <Button variant="primary" onClick={() => setConfirmSaveOpen(true)}>Save changes</Button>}
      </div>}
    />
  );

  const searchControls = (
    <div className="maintenance-search-grid">
      <div className="maintenance-search-wrap">
        <div className="maintenance-search-title">Search Employee</div>
        <label className="maintenance-search-field">
          <Search size={16} />
          <input
            ref={employeeSearchInput}
            type="search"
            value={employeeSearch}
            onChange={(event) => setEmployeeSearch(event.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && employeeMatches[0]) chooseEmployee(employeeMatches[0].employee.id);
              if (event.key === "Escape") setSearchFocused(false);
            }}
            placeholder="Search by name, employee ID, email, or department"
            aria-label="Search employees by name, ID, email, or department"
            aria-autocomplete="list"
            aria-expanded={searchFocused && Boolean(employeeSearch.trim())}
            aria-controls={employeeSearch.trim() ? "maintenance-employee-search-results" : undefined}
          />
          {employeeSearch && <button type="button" aria-label="Clear employee search" onClick={() => setEmployeeSearch("")}><X size={14} /></button>}
        </label>
        {searchFocused && employeeSearch.trim() && <div className="maintenance-search-results" id="maintenance-employee-search-results" role="listbox" aria-label="Employee search results">
          {employeeMatches.length ? employeeMatches.map(({ employee: match, manager }) => (
            <button type="button" role="option" aria-selected="false" className="maintenance-search-result" key={match.id} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseEmployee(match.id)}>
              <span className="directory-avatar">{getInitials(match)}</span>
              <span><strong>{getEmployeeName(match)}</strong><small>{match.id} · {match.jobTitle || match.positionTitle || "Job title not set"} · {match.department || "Department not set"}</small></span>
              <span className="maintenance-search-status">{match.status || "Unknown"}{manager ? ` · Reports to ${getEmployeeName(manager)}` : ""}</span>
            </button>
          )) : <div className="employee-search-empty">No employees match “{employeeSearch}”.</div>}
        </div>}
      </div>
      <div className="maintenance-search-wrap">
        <div className="maintenance-search-title">Search Supervisor</div>
        <label className="maintenance-search-field">
          <UsersRound size={16} />
          <input
            type="search"
            value={supervisorSearch}
            onChange={(event) => setSupervisorSearch(event.target.value)}
            onFocus={() => setSupervisorSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSupervisorSearchFocused(false), 150)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && supervisorMatches[0]) chooseSupervisor(supervisorMatches[0].employee.id);
              if (event.key === "Escape") setSupervisorSearchFocused(false);
            }}
            placeholder="Search by supervisor name or ID"
            aria-label="Search supervisors by name or employee ID"
            aria-autocomplete="list"
            aria-expanded={supervisorSearchFocused && Boolean(supervisorSearch.trim())}
            aria-controls={supervisorSearch.trim() ? "maintenance-supervisor-search-results" : undefined}
          />
          {supervisorSearch && <button type="button" aria-label="Clear supervisor search" onClick={() => setSupervisorSearch("")}><X size={14} /></button>}
        </label>
        {supervisorSearchFocused && supervisorSearch.trim() && <div className="maintenance-search-results" id="maintenance-supervisor-search-results" role="listbox" aria-label="Supervisor search results">
          {supervisorMatches.length ? supervisorMatches.map(({ employee: match }) => {
            const directReports = records.employees.filter((record) => (
              (record.supervisorEmployeeId || record.managerEmployeeId) === match.id
            )).length;
            return <button type="button" role="option" aria-selected="false" className="maintenance-search-result" key={match.id} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseSupervisor(match.id)}>
              <span className="directory-avatar">{getInitials(match)}</span>
              <span><strong>{getEmployeeName(match)}</strong><small>{match.id} · {match.jobTitle || match.positionTitle || "Job title not set"} · {match.department || "Department not set"}</small></span>
              <span className="maintenance-search-status">{directReports} direct reports</span>
            </button>;
          }) : <div className="employee-search-empty">No supervisors match “{supervisorSearch}”.</div>}
        </div>}
      </div>
    </div>
  );

  return (
    <section className="page-content employee-maintenance-page employee-maintenance-simple">
      {pageHeader}
      {searchControls}
      {!employee && (
        <div className={`maintenance-empty-prompt${employeeId ? " maintenance-empty-prompt--error" : ""}`} role={employeeId ? "alert" : "status"}>
          <Search size={16} />
          <span>
            <strong>{employeeId ? "Employee record not found" : "Search for an employee to begin"}</strong>
            {employeeId
              ? `Employee ID ${employeeId} is unavailable. Use Search Employee above to select a record.`
              : "The maintenance form is ready below. Search Employee and select a result to load editable employee information."}
          </span>
        </div>
      )}
      <div className="maintenance-sections maintenance-simple-sections">
        {maintenanceSections.map((section) => {
          const schemaSection = maintenanceEditSections.find((candidate) => candidate.title === section.title);
          return <section className="profile-section-card" key={section.title}>
          <header className="profile-section-heading"><h2>{section.title}</h2></header>
          <div className="profile-field-grid">{section.fields.map(([key, label]) => {
            const field = schemaSection?.fields.find((candidate) => candidate.name === key)
              || (key === "jobCodePayGrade" ? null : { name: key, label });
            if (key === "jobCodePayGrade") {
              return <div className="profile-field" key={key} id={`maintenance-field-${key}`}>
                <span className="maintenance-field-label">{label}</span>
                <div className="maintenance-job-code-fields">
                  {renderEditableField({ name: "jobCode", label: "Job Code" })}
                  <span aria-hidden="true">/</span>
                  {renderEditableField({ name: "payGrade", label: "Paygrade" })}
                </div>
              </div>;
            }
            return <div className={`profile-field${key === "comment1" || key === "comment2" || key === "workAddress" ? " profile-field--full" : ""}`} key={key} id={`maintenance-field-${key}`}>
              {field.type === "checkbox"
                ? renderEditableField(field)
                : <><label className="maintenance-field-label" htmlFor={`maintenance-edit-${field.name}`}>{label}</label>{renderEditableField(field)}</>}
            </div>;
          })}</div>
        </section>;
        })}
      </div>
      {confirmSaveOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmSaveOpen(false); }}>
        <section className="modal maintenance-save-confirmation" role="dialog" aria-modal="true" aria-labelledby="maintenance-save-title" aria-describedby="maintenance-save-description">
          <div className="modal-heading"><div><span className="eyebrow">EMPLOYEE MASTER</span><h2 id="maintenance-save-title">Save employee changes?</h2></div>
            <button className="icon-button close-modal" type="button" aria-label="Close confirmation" onClick={() => setConfirmSaveOpen(false)}><X size={18} /></button>
          </div>
          <p className="modal-description" id="maintenance-save-description">Save the updates to {getEmployeeName(employee)}’s employee record? This will replace the current saved values.</p>
          <div className="modal-footer">
            <Button onClick={() => setConfirmSaveOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Confirm save</Button>
          </div>
        </section>
      </div>}
      {dialogOpen && <RecordDialog module="employees" config={employeeConfig} employees={records.employees} onClose={() => setDialogOpen(false)} onSubmit={handleAddEmployee} />}
      {toast && <div className="toast" role={toast.type === "error" ? "alert" : "status"}>{toast.message}</div>}
    </section>
  );
}
