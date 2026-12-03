// Builds the shared application frame: sidebar navigation, global search, theme switch, and page outlet.
// Keeps navigation and appearance preferences in local storage and shows the pending FMLA indicator.
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, CircleUserRound, FileClock, Menu, Moon, ShieldCheck, Sun, UsersRound, X } from "lucide-react";
import { moduleConfig } from "../data/initialRecords.js";
import { useRecords } from "../state/RecordsContext.jsx";

const THEME_STORAGE_KEY = "Cressona-hr-theme";
const SIDEBAR_STORAGE_KEY = "Cressona-hr-sidebar-collapsed";

function readPreference(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ?? fallback;
  } catch (error) {
    console.error(`The ${key} preference could not be read from browser storage.`, error);
    return fallback;
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.error(`The ${key} preference could not be saved to browser storage.`, error);
  }
}

const navigation = [
  { key: "employees", label: "Employee Master", icon: UsersRound, children: [
    { label: "View List", path: "/employees/list" },
    { label: "Employee Directory", path: "/employees/directory" },
    { label: "Employee Maintenance", path: "/employees/maintenance" },
  ] },
  { key: "fmla", label: "Intermittent FMLA", icon: CalendarDays, children: [
    { label: "Overview", path: "/fmla" },
    { label: "Case Register", path: "/fmla/cases" },
    { label: "Validation Queue", path: "/fmla/validation" },
    { label: "Notifications", path: "/fmla/notifications" },
  ] },
  { key: "std", label: "Short-term disability", icon: FileClock, children: [
    { label: "Overview", path: "/std" },
    { label: "Case Register", path: "/std/cases" },
    { label: "Validation Queue", path: "/std/validation" },
    { label: "Notifications", path: "/std/notifications" },
  ] },
  { key: "ltd", label: "Long-term disability", icon: ShieldCheck, children: [
    { label: "Overview", path: "/ltd" },
    { label: "Case Register", path: "/ltd/cases" },
    { label: "Exhaustion Alerts", path: "/ltd/alerts" },
    { label: "Exhaustion Rules", path: "/ltd/rules" },
  ] },
];

export default function AppShell() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => readPreference(SIDEBAR_STORAGE_KEY, "false") === "true");
  const [employeeMenuOpen, setEmployeeMenuOpen] = useState(() => location.pathname.startsWith("/employees"));
  const [fmlaMenuOpen, setFmlaMenuOpen] = useState(() => location.pathname.startsWith("/fmla"));
  const [stdMenuOpen, setStdMenuOpen] = useState(() => location.pathname.startsWith("/std"));
  const [ltdMenuOpen, setLtdMenuOpen] = useState(() => location.pathname.startsWith("/ltd"));
  const [theme, setTheme] = useState(() => {
    const preference = readPreference(THEME_STORAGE_KEY, "light");
    return preference === "dark" ? "dark" : "light";
  });
  const [search, setSearch] = useState("");
  const { records } = useRecords();
  const activeModule = Object.keys(moduleConfig).find((key) => location.pathname === moduleConfig[key].path || location.pathname.startsWith(`${moduleConfig[key].path}/`)) || "employees";
  const config = moduleConfig[activeModule];
  const isEmployeeArea = location.pathname.startsWith("/employees");
  const pageTitle = location.pathname.startsWith("/fmla/") || location.pathname.startsWith("/std/") || location.pathname.startsWith("/ltd/")
    ? navigation.find(({ key }) => location.pathname.startsWith(`/${key}/`))?.children?.find((item) => item.path === location.pathname)?.label || config.title
    : location.pathname === "/employees/directory"
    ? "Employee Directory"
    : location.pathname === "/employees/list"
      ? "View List"
    : location.pathname.startsWith("/employees/maintenance")
      ? "Employee Maintenance"
      : location.pathname.startsWith("/employees/")
        ? "Employee Profile"
        : config.title;
  useEffect(() => {
    document.title = `Employee Management system | ${pageTitle}`;
    setSidebarOpen(false);
    setSearch(location.state?.globalSearch || "");
  }, [pageTitle, location.pathname, location.state]);

  useEffect(() => {
    if (isEmployeeArea) setEmployeeMenuOpen(true);
    else setEmployeeMenuOpen(false);
    setFmlaMenuOpen(location.pathname.startsWith("/fmla"));
    setStdMenuOpen(location.pathname.startsWith("/std"));
    setLtdMenuOpen(location.pathname.startsWith("/ltd"));
  }, [isEmployeeArea, location.pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === "light" ? "#f5f6f8" : "#111214";
  }, [theme]);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    savePreference(THEME_STORAGE_KEY, nextTheme);
  }

  function toggleSidebar() {
    const nextCollapsed = !sidebarCollapsed;
    setSidebarCollapsed(nextCollapsed);
    savePreference(SIDEBAR_STORAGE_KEY, String(nextCollapsed));
  }

  const pendingFmla = records.fmla.filter((record) => (
    record.status === "Pending review"
    || record.status === "Pending Validation"
    || record.validationRequired
  )).length;

  return (
    <div className={`app-shell${sidebarCollapsed ? " app-shell--sidebar-collapsed" : ""}`}>
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar-brand-row">
          <NavLink className="brand" to="/employees" aria-label="Employee Management system home">
            <img className="brand-logo" src="/images/employee-management-logo.jpg" alt="" />
            <span className="brand-copy"><strong>Employee Management</strong><small>system</small></span>
          </NavLink>
        </div>
        <button
          className="sidebar-collapse-toggle"
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={sidebarCollapsed}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ key, label, icon: Icon, children }) => (
            <div className={`nav-group${children && (key === "employees" ? isEmployeeArea : location.pathname.startsWith(`/${key}`)) ? " nav-group--active" : ""}`} key={key}>
              {children ? <>
                <div className="nav-parent-row">
                  <NavLink className={({ isActive }) => `nav-link${isActive ? " nav-link--active" : ""}`} to={moduleConfig[key].path} title={label}>
                    <Icon size={17} strokeWidth={1.7} />
                    <span>{label}</span>
                  </NavLink>
                  {key === "employees" ? <>
                  <button
                    className={`nav-group-toggle${employeeMenuOpen ? " nav-group-toggle--open" : ""}`}
                    type="button"
                    aria-label={`${employeeMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    aria-expanded={employeeMenuOpen}
                    aria-controls="employee-master-submenu"
                    title={`${employeeMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    onClick={() => setEmployeeMenuOpen((open) => !open)}
                  >
                    <ChevronRight size={15} />
                  </button>
                  </> : key === "fmla" ? <button
                    className={`nav-group-toggle${fmlaMenuOpen ? " nav-group-toggle--open" : ""}`}
                    type="button"
                    aria-label={`${fmlaMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    aria-expanded={fmlaMenuOpen}
                    aria-controls="fmla-submenu"
                    title={`${fmlaMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    onClick={() => setFmlaMenuOpen((open) => !open)}
                  >
                    <ChevronRight size={15} />
                  </button> : key === "std" ? <button
                    className={`nav-group-toggle${stdMenuOpen ? " nav-group-toggle--open" : ""}`}
                    type="button"
                    aria-label={`${stdMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    aria-expanded={stdMenuOpen}
                    aria-controls="std-submenu"
                    title={`${stdMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    onClick={() => setStdMenuOpen((open) => !open)}
                  >
                    <ChevronRight size={15} />
                  </button> : <button
                    className={`nav-group-toggle${ltdMenuOpen ? " nav-group-toggle--open" : ""}`}
                    type="button"
                    aria-label={`${ltdMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    aria-expanded={ltdMenuOpen}
                    aria-controls="ltd-submenu"
                    title={`${ltdMenuOpen ? "Collapse" : "Expand"} ${label} submenu`}
                    onClick={() => setLtdMenuOpen((open) => !open)}
                  >
                    <ChevronRight size={15} />
                  </button>}
                </div>
                {key === "employees" ? (
                <div
                  className={`nav-submenu${employeeMenuOpen ? " nav-submenu--open" : ""}`}
                  id="employee-master-submenu"
                  aria-label={`${label} pages`}
                  aria-hidden={!employeeMenuOpen}
                  inert={!employeeMenuOpen}
                >
                  {children.map(({ label: childLabel, path }) => (
                    <NavLink key={path} end={path === "/employees"} tabIndex={employeeMenuOpen ? undefined : -1} className={({ isActive }) => `nav-sublink${isActive ? " nav-sublink--active" : ""}`} to={path} title={childLabel}>
                      <span>{childLabel}</span>
                    </NavLink>
                  ))}
                </div>
                ) : key === "fmla" ? (
                <div
                  className={`nav-submenu${fmlaMenuOpen ? " nav-submenu--open" : ""}`}
                  id="fmla-submenu"
                  aria-label={`${label} pages`}
                  aria-hidden={!fmlaMenuOpen}
                  inert={!fmlaMenuOpen}
                >
                  {children.map(({ label: childLabel, path }) => (
                    <NavLink key={path} end className={({ isActive }) => `nav-sublink${isActive ? " nav-sublink--active" : ""}`} to={path} title={childLabel}>
                      <span>{childLabel}</span>
                    </NavLink>
                  ))}
                </div>
                ) : key === "std" ? (
                <div
                  className={`nav-submenu${stdMenuOpen ? " nav-submenu--open" : ""}`}
                  id="std-submenu"
                  aria-label={`${label} pages`}
                  aria-hidden={!stdMenuOpen}
                  inert={!stdMenuOpen}
                >
                  {children.map(({ label: childLabel, path }) => (
                    <NavLink key={path} end className={({ isActive }) => `nav-sublink${isActive ? " nav-sublink--active" : ""}`} to={path} title={childLabel}>
                      <span>{childLabel}</span>
                    </NavLink>
                  ))}
                </div>
                ) : (
                <div
                  className={`nav-submenu${ltdMenuOpen ? " nav-submenu--open" : ""}`}
                  id="ltd-submenu"
                  aria-label={`${label} pages`}
                  aria-hidden={!ltdMenuOpen}
                  inert={!ltdMenuOpen}
                >
                  {children.map(({ label: childLabel, path }) => (
                    <NavLink key={path} end className={({ isActive }) => `nav-sublink${isActive ? " nav-sublink--active" : ""}`} to={path} title={childLabel}>
                      <span>{childLabel}</span>
                    </NavLink>
                  ))}
                </div>
                )}
              </> : <NavLink className={({ isActive }) => `nav-link${isActive ? " nav-link--active" : ""}`} to={moduleConfig[key].path} title={label}>
                <Icon size={17} strokeWidth={1.7} />
                <span>{label}</span>
              </NavLink>}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className="profile-button" type="button" title="Signed in as Robin Smith">
            <span className="avatar">RS</span>
            <span className="profile-copy"><strong>Robin Smith</strong><small>HR administrator</small></span>
            <ChevronDown size={15} className="profile-more" />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" type="button" aria-label={sidebarOpen ? "Close navigation" : "Open navigation"} onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <div className="breadcrumbs"><span>People operations</span><span className="crumb-divider">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" type="button" aria-label={`${pendingFmla} FMLA cases pending review`} title={`${pendingFmla} FMLA cases pending review`}>
              <Bell size={17} />
              {pendingFmla > 0 && <span className="notification-dot" />}
            </button>
            <button
              className="icon-button theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              aria-pressed={theme === "light"}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <span className="topbar-divider" />
            <span className="topbar-avatar"><CircleUserRound size={17} /></span>
          </div>
        </header>
        <Outlet context={{ search }} />
      </main>
    </div>
  );
}
