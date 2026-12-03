// Defines the editable employee field groups and renders the profile/maintenance edit dialog.
// Builds select options from known employee values while keeping identity and profile modes consistent.
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { profileEditFields } from "../data/employeeProfile.js";
import { Button } from "./Primitives.jsx";

export const maintenanceEditSections = [
  { id: "identity", title: "Employee Information", fields: [
    { name: "id", label: "Employee ID", readOnly: true, required: true },
    ...["firstName:First Name", "lastName:Last Name"].map((item) => {
      const [name, label] = item.split(":");
      return { name, label };
    }),
    { name: "hireDate", label: "Date of Hire", type: "date" },
    { name: "shiftTitle", label: "Shift", type: "select", options: ["1st", "2nd", "3rd", "Day", "Night"] },
    { name: "jobTitle", label: "Title" },
    { name: "leaderFlag", label: "Employee Is a Leader", type: "checkbox" },
  ] },
  { id: "contact", title: "Contact Information", fields: [
    ...["homePhone:Home Phone", "workAddress:Address", "city:City", "state:State", "zipCode:Zipcode", "workPhone:Work Phone", "vmailNumber:Vmail Number", "mobileNumber:Cell Phone", "pagerNumber:Pager Number", "typePager:Type Pager"].map((item) => {
      const [name, label] = item.split(":");
      return { name, label, fullWidth: name === "workAddress" };
    }),
  ] },
  { id: "organization", title: "Organizational & Job Information", fields: [
    { name: "departmentNumber", label: "Department Number", type: "select" },
    { name: "departmentLeader", label: "Leader", type: "select" },
    { name: "departmentPosition", label: "Department Position", type: "select" },
    { name: "craft", label: "Craft", type: "select" },
    { name: "payGroup", label: "Pay Group", type: "select" },
    { name: "scheduleType", label: "Schedule Type", type: "select" },
    { name: "departmentSeniorityDate", label: "Departmental Seniority Date", type: "date" },
    { name: "positionSeniorityDate", label: "Positional Seniority Date", type: "date" },
    { name: "positionSeniorityTitle", label: "Positional Seniority Title", type: "select" },
    { name: "status", label: "Active Status", type: "select", options: ["Active", "Inactive", "LOA"] },
    { name: "salariedStatus", label: "Salaried Status", type: "select", options: ["Salaried", "Hourly"] },
    { name: "jobCode", label: "Job Code" },
    { name: "payGrade", label: "Paygrade" },
  ] },
  { id: "comments", title: "Comments", fields: [
    { name: "comment1", label: "Comment 1", type: "textarea", fullWidth: true },
    { name: "comment2", label: "Comment 2", type: "textarea", fullWidth: true },
  ] },
];

export default function EmployeeEditDialog({ employee, employees, onClose, onSubmit, mode = "profile" }) {
  const sections = mode === "maintenance" ? maintenanceEditSections : profileEditFields;
  const [values, setValues] = useState({
    ...employee,
    shiftTitle: employee.shiftTitle || employee.shift || "",
    salariedStatus: employee.salariedStatus || (employee.employmentClass === "Exempt" ? "Salaried" : employee.employmentClass === "Non-exempt" ? "Hourly" : ""),
    positionSeniorityTitle: employee.positionSeniorityTitle || employee.positionTitle || "",
  });
  const distinctValues = (field, fallback = []) => [...new Set([
    ...employees.map((record) => record[field]),
    ...fallback,
  ].filter((value) => typeof value === "string" && value.trim()))];

  function fieldOptions(field) {
    if (field.options) return distinctValues(field.name, field.options);
    if (["departmentNumber", "departmentLeader", "departmentPosition", "craft", "payGroup", "scheduleType", "positionSeniorityTitle"].includes(field.name)) {
      const sourceField = field.name === "positionSeniorityTitle" ? "positionTitle" : field.name;
      return distinctValues(sourceField, values[field.name] ? [values[field.name]] : []);
    }
    if (field.name === "shiftTitle") return distinctValues("shiftTitle", [...employees.map((record) => record.shift), "1st", "2nd", "3rd", "Day", "Night"]);
    return [];
  }

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  function handleChange(event) {
    const { name, type, value, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const firstName = values.firstName?.trim() || "";
    const middleName = values.middleName?.trim() || "";
    const lastName = values.lastName?.trim() || "";
    const name = values.preferredName?.trim() || [firstName, lastName].filter(Boolean).join(" ");
    onSubmit({
      ...values,
      firstName,
      middleName,
      lastName,
      name,
      fullLegalName: [firstName, middleName, lastName].filter(Boolean).join(" "),
    });
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal profile-edit-modal" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title">
        <div className="modal-heading"><div><span className="eyebrow">EMPLOYEE MASTER</span><h2 id="profile-edit-title">{mode === "maintenance" ? "Edit employee master record" : "Edit employee profile"}</h2></div><button className="icon-button close-modal" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
        <p className="modal-description">Update the centralized employee record. Source-system synchronization is not connected in this prototype.</p>
        <form onSubmit={handleSubmit}>
          <div className="profile-edit-sections">
            {sections.map((section) => (
              <fieldset className="profile-edit-section" key={section.id}>
                <legend>{section.title}</legend>
                <div className="form-grid">
                  {section.fields.map((field) => (
                    <div className={`form-field${field.type === "checkbox" ? " form-field--checkbox" : ""}${field.fullWidth ? " form-field--full" : ""}`} key={field.name}>
                      {field.type === "checkbox" ? (
                        <label className="checkbox-label"><input type="checkbox" name={field.name} checked={Boolean(values[field.name])} onChange={handleChange} />{field.label}</label>
                      ) : (
                        <>
                          <label htmlFor={`profile-${field.name}`}>{field.label}{field.required && <span className="required-mark"> *</span>}</label>
                          {field.type === "select" ? (
                            <select id={`profile-${field.name}`} name={field.name} value={values[field.name] || ""} onChange={handleChange} required={field.required}>
                              <option value="">Select...</option>
                              {field.name === "managerEmployeeId" || field.name === "supervisorEmployeeId"
                                ? <>
                                  {values[field.name] && !employees.some((candidate) => candidate.id === values[field.name]) && (
                                    <option value={values[field.name]}>{employee.managerName || employee.supervisorName || values[field.name]}</option>
                                  )}
                                  {employees.filter((candidate) => candidate.id !== employee.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{[candidate.preferredName || candidate.firstName, candidate.lastName].filter(Boolean).join(" ") || candidate.name} · {candidate.id}</option>)}
                                </>
                                : fieldOptions(field).map((option) => <option key={option}>{option}</option>)}
                            </select>
                          ) : field.type === "textarea" ? (
                            <textarea id={`profile-${field.name}`} name={field.name} value={values[field.name] || ""} onChange={handleChange} rows={3} required={field.required} />
                          ) : (
                            <input id={`profile-${field.name}`} name={field.name} type={field.type || "text"} value={values[field.name] ?? ""} onChange={handleChange} required={field.required} readOnly={field.readOnly} />
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="modal-footer"><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit">{mode === "maintenance" ? "Save employee record" : "Save employee profile"}</Button></div>
        </form>
      </section>
    </div>
  );
}
