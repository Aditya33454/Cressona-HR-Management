// Renders add-record dialogs from the field configuration supplied by each module.
// Applies module defaults and recalculates STD milestones or LTD reminder dates as dates change.
import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { Button } from "./Primitives.jsx";

function addMonths(dateString, months) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  if (!year || !month || !day) return "";
  const targetMonth = month - 1 + months;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  // Clamp month-end dates (for example, Jan 31 + 1 month) to the last valid target-month day.
  const finalDay = Math.min(day, new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate());
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(finalDay).padStart(2, "0")}`;
}

function subtractDays(dateString, days) {
  if (!dateString) return "";
  const date = new Date(`${dateString}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export default function RecordDialog({ module, config, employees, initialValues, onClose, onSubmit }) {
  const initialForm = useMemo(() => {
    const values = Object.fromEntries(config.fields.map((field) => [field.name, initialValues?.[field.name] ?? field.defaultValue ?? ""]));
    if (module === "fmla") {
      values.status ||= "Pending review";
      values.source ||= "Manual entry";
    }
    if (module === "std") {
      values.status ||= "Pending review";
      values.source ||= "Manual entry";
    }
    if (module === "ltd") values.status ||= "Upcoming";
    return values;
  }, [config.fields, initialValues, module]);
  const [values, setValues] = useState(initialForm);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  useEffect(() => {
    // Keep derived milestones in sync with the editable start dates rather than accepting manual values.
    if (module === "std" && values.leaveStart) {
      setValues((current) => ({
        ...current,
        fourMonthDate: addMonths(current.leaveStart, 4),
        fiveMonthDate: addMonths(current.leaveStart, 5),
      }));
    }
    if (module === "ltd" && values.aggregationDate) {
      setValues((current) => ({ ...current, reminderDate: subtractDays(current.aggregationDate, 1) }));
    }
  }, [module, values.leaveStart, values.aggregationDate]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-description">
        <div className="modal-heading">
          <div><span className="eyebrow">{config.eyebrow}</span><h2 id="modal-title">{config.addLabel}</h2></div>
          <button className="icon-button close-modal" type="button" aria-label="Close dialog" onClick={onClose}><X size={18} /></button>
        </div>
        <p className="modal-description" id="modal-description">
          {module === "employees"
            ? "Add an employee to the centralized directory. Their unique ID connects employee information to all leave modules."
            : "Create a centralized case linked to an employee record. Calculated dates are shown for planning and should be validated by HR."}
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {config.fields.map((field, index) => (
              <div className={`form-field${field.fullWidth ? " form-field--full" : ""}`} key={field.name}>
                <label htmlFor={`field-${field.name}`}>{field.label}{field.required && <span className="required-mark"> *</span>}</label>
                {field.type === "textarea" ? (
                  <textarea id={`field-${field.name}`} name={field.name} value={values[field.name]} onChange={handleChange} placeholder="Add relevant details..." rows={3} autoFocus={index === 0} />
                ) : field.type === "select" ? (
                  <select id={`field-${field.name}`} name={field.name} value={values[field.name]} onChange={handleChange} required={field.required} autoFocus={index === 0}>
                    <option value="" disabled>Select {field.label.toLowerCase()}</option>
                    {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : field.type === "employee" ? (
                  <select id={`field-${field.name}`} name={field.name} value={values[field.name]} onChange={handleChange} required={field.required} autoFocus={index === 0}>
                    <option value="" disabled>Select employee</option>
                    {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name} · {employee.id}</option>)}
                  </select>
                ) : (
                  <input
                    id={`field-${field.name}`}
                    name={field.name}
                    type={field.type || "text"}
                    value={values[field.name]}
                    onChange={handleChange}
                    placeholder={field.placeholder || ""}
                    required={field.required}
                    min={field.min}
                    readOnly={field.readOnly}
                    autoFocus={index === 0}
                  />
                )}
                {field.readOnly && <small className="field-hint">Calculated automatically from the date above.</small>}
              </div>
            ))}
          </div>
          <div className="modal-footer">
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit">Save {module === "employees" ? "employee" : "case"} <span aria-hidden="true">→</span></Button>
          </div>
        </form>
      </section>
    </div>
  );
}
