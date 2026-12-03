// Defines shared presentation components used throughout the HR application.
// Includes page headers, buttons, KPI cards, status pills, employee cells, and register tables.
import { ArrowDownToLine, ArrowUpRight, Plus, Search, Upload } from "lucide-react";

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      <div className="heading-actions">{actions}</div>
    </div>
  );
}

export function Button({ children, variant = "secondary", icon, type = "button", ...props }) {
  const Icon = icon;
  return (
    <button className={`button button--${variant}`} type={type} {...props}>
      {Icon && <Icon size={15} strokeWidth={1.8} />}
      {children}
    </button>
  );
}

export function StatGrid({ stats }) {
  return (
    <div className="stat-grid">
      {stats.map((stat) => (
        <article className={`stat-card${stat.tone ? ` stat-card--${stat.tone}` : ""}`} key={stat.label}>
          <div className="stat-label"><span>{stat.label}</span>{stat.icon && <stat.icon size={16} strokeWidth={1.6} />}</div>
          <div className="stat-value">{stat.value}</div>
          <div className="stat-foot">{stat.note}</div>
        </article>
      ))}
    </div>
  );
}

export function StatusPill({ status }) {
  const tone = status === "Active" || status === "Approved" || status === "In progress"
    ? "success"
    : status.includes("Pending") || status === "Upcoming" || status === "On leave"
      ? "warning"
      : status.includes("Action")
        ? "danger"
        : "neutral";
  return <span className={`status-pill status-pill--${tone}`}><span />{status}</span>;
}

export function PersonCell({ name, detail }) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <div className="person-cell">
      <span className="person-avatar">{initials}</span>
      <span className="person-copy"><strong>{name}</strong>{detail && <small>{detail}</small>}</span>
    </div>
  );
}

export function RegisterPanel({ title, subtitle, columns, rows, filter, onFilterChange, statuses, onExport, emptyMessage = "Try adjusting your search or filters." }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div><h2 className="panel-title">{title}</h2><p className="panel-subtitle">{subtitle}</p></div>
        <div className="panel-tools">
          {statuses.length > 0 && (
            <select className="filter-select" aria-label="Filter by status" value={filter} onChange={(event) => onFilterChange(event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          )}
          <button className="text-button" type="button" onClick={onExport}><ArrowDownToLine size={13} /> Export list</button>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
          <tbody>
            {rows.length ? rows : <tr><td colSpan={columns.length}><div className="empty-state"><Search size={19} /><strong>No matching records</strong>{emptyMessage}</div></td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span>Showing {rows.length} {rows.length === 1 ? "record" : "records"}</span><span className="table-footer-note">Updated in this browser</span></div>
    </section>
  );
}

export function SystemBanner({ title, children }) {
  return <div className="system-banner"><span className="banner-indicator" /><strong>{title}</strong><span>{children}</span></div>;
}

export function AddButton({ children, ...props }) {
  return <Button variant="primary" icon={Plus} {...props}>{children}</Button>;
}

export function ImportButton(props) {
  return <Button icon={Upload} {...props}>Import UKG CSV</Button>;
}

export function TextLinkButton({ children, ...props }) {
  return <button className="text-button" type="button" {...props}>{children}<ArrowUpRight size={13} /></button>;
}
