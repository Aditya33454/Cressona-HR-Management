// Displays one employee's detailed profile, grouped by the fields defined in employeeProfile.js.
// Supports profile edits and review of employee-linked application access.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CircleAlert, Edit3 } from "lucide-react";
import { employeeSections } from "../data/employeeProfile.js";
import { useRecords } from "../state/RecordsContext.jsx";
import EmployeeEditDialog from "../components/EmployeeEditDialog.jsx";
import { Button } from "../components/Primitives.jsx";

function formatDate(value) {
  if (!value || value === "—") return "—";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function displayValue(value, key, employee, employees) {
  if (key === "id") return employee.id;
  if (key === "managerEmployeeId") {
    const manager = employees.find((record) => record.id === value);
    return manager?.preferredName || manager?.name || employee.reportTo || employee.managerName || employee.supervisorName || value || "—";
  }
  if (key === "shiftTitle") return value || employee.shift || "—";
  if (key === "positionSeniorityTitle") return value || employee.positionTitle || "—";
  if (key === "status") return value || "—";
  if (["hireDate", "departmentSeniorityDate", "positionSeniorityDate"].includes(key)) return formatDate(value);
  return value ?? "—";
}

function ProfileSection({ section, employee, employees }) {
  return (
    <section className="profile-section-card" id={`section-${section.id}`}>
      <header className="profile-section-heading">
        <div><h2>{section.title}</h2><p>{section.description}</p></div>
        <span className="section-record-label">{section.fields.length} fields</span>
      </header>
      <dl className="profile-field-grid">
        {section.fields.map(([key, label]) => (
          <div className={`profile-field${key === "comment1" || key === "comment2" || key === "workAddress" ? " profile-field--full" : ""}`} key={key}>
            <dt>{label}</dt>
            <dd>{displayValue(employee[key], key, employee, employees)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function EmployeeProfilePage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const { records, updateRecord } = useRecords();
  const employee = records.employees.find((record) => record.id === employeeId);
  const [editOpen, setEditOpen] = useState(false);

  if (!employee) {
    return (
      <section className="page-content">
        <Link className="back-link" to="/employees"><ArrowLeft size={15} /> Employee master</Link>
        <section className="profile-section-card not-found">
          <CircleAlert size={20} />
          <h1>Employee not found</h1>
          <p>This employee ID is not in the current directory.</p>
          <Button variant="primary" onClick={() => navigate("/employees")}>Return to employee master</Button>
        </section>
      </section>
    );
  }

  function handleProfileSave(values) {
    updateRecord("employees", employee.id, {
      ...values,
      lastModifiedDate: new Date().toISOString().slice(0, 10),
      lastModifiedBy: "Robin Smith",
    });
    setEditOpen(false);
  }

  return (
    <section className="page-content employee-profile-page">
      <Link className="back-link" to="/employees"><ArrowLeft size={15} /> Employee master</Link>
      <header className="page-heading employee-profile-page-heading">
        <div>
          <span className="eyebrow">EMPLOYEE PROFILE</span>
          <h1>{employee.firstName} {employee.lastName}</h1>
          <p className="page-subtitle">Employee ID: {employee.id}</p>
        </div>
        <div className="heading-actions">
          <Button onClick={() => setEditOpen(true)} icon={Edit3}>Edit profile</Button>
        </div>
      </header>

      <div className="profile-details-grid">
        {employeeSections.map((section) => (
          <ProfileSection key={section.id} section={section} employee={employee} employees={records.employees} />
        ))}
      </div>

      {editOpen && (
        <EmployeeEditDialog
          employee={employee}
          employees={records.employees}
          onClose={() => setEditOpen(false)}
          onSubmit={handleProfileSave}
        />
      )}
    </section>
  );
}
