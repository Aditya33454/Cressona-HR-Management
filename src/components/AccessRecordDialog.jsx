// Presents the form for assigning an application, role, permission level, and review dates to an employee.
// Derives an application code from its selected name and submits the completed access record to its caller.
import { useState } from "react";
import { X } from "lucide-react";
import { accessFields } from "../data/employeeProfile.js";
import { Button } from "./Primitives.jsx";

function applicationCode(name) {
  const codes = {
    "Azure Portal": "AZURE", "Azure DevOps": "AZDO", "Microsoft Entra ID": "ENTRA",
    "Microsoft Teams": "TEAMS", "Active Directory": "AD", "SAP HANA": "SAP-HANA",
    "SAP ECC": "SAP-ECC", "SAP BW": "SAP-BW", "Power BI": "PBI", "ServiceNow": "SNOW",
  };
  return codes[name] || name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function AccessRecordDialog({ employee, onClose, onSubmit }) {
  const [values, setValues] = useState({
    applicationName: "", applicationId: "", resource: "", category: "Business Access", role: "",
    roleDescription: "", securityGroup: "", permissionLevel: "Standard", accessType: "Role-based",
    assignedDate: new Date().toISOString().slice(0, 10), assignedBy: "Robin Smith",
    approvalBy: "", expiryDate: "", status: "Active", lastReviewDate: "",
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({
      ...current,
      [name]: value,
      ...(name === "applicationName" ? { applicationId: applicationCode(value) } : {}),
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="access-dialog-title">
        <div className="modal-heading"><div><span className="eyebrow">ACCESS MANAGEMENT</span><h2 id="access-dialog-title">Assign application access</h2></div><button className="icon-button close-modal" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
        <p className="modal-description">Create an auditable access assignment for {employee.preferredName || employee.name} ({employee.id}).</p>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {accessFields.map((field, index) => (
              <div className="form-field" key={field.name}>
                <label htmlFor={`access-${field.name}`}>{field.label}{field.required && <span className="required-mark"> *</span>}</label>
                {field.type === "select" ? (
                  <select id={`access-${field.name}`} name={field.name} value={values[field.name]} onChange={handleChange} required={field.required} autoFocus={index === 0}>
                    <option value="" disabled>Select {field.label.toLowerCase()}</option>
                    {field.options.map((option) => <option value={option} key={option}>{option}</option>)}
                  </select>
                ) : (
                  <input id={`access-${field.name}`} name={field.name} type={field.type || "text"} value={values[field.name]} onChange={handleChange} required={field.required} autoFocus={index === 0} />
                )}
              </div>
            ))}
          </div>
          <div className="modal-footer"><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit">Save access record</Button></div>
        </form>
      </section>
    </div>
  );
}
