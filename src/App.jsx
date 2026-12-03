// Defines the URL map for the HR application, including employee, FMLA, STD, and LTD pages.
// The root and unknown URLs return users to the Employee Master workforce dashboard.
import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell.jsx";
import EmployeePage from "./pages/EmployeePage.jsx";
import EmployeeListPage from "./pages/EmployeeListPage.jsx";
import EmployeeDirectoryPage from "./pages/EmployeeDirectoryPage.jsx";
import EmployeeMaintenancePage from "./pages/EmployeeMaintenancePage.jsx";
import EmployeeProfilePage from "./pages/EmployeeProfilePage.jsx";
import FmlaPage from "./pages/FmlaPage.jsx";
import StdPage from "./pages/StdPage.jsx";
import LtdPage from "./pages/LtdPage.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/employees" replace />} />
        <Route path="/employees" element={<EmployeePage />} />
        <Route path="/employees/list" element={<EmployeeListPage />} />
        <Route path="/employees/directory" element={<EmployeeDirectoryPage />} />
        <Route path="/employees/maintenance" element={<EmployeeMaintenancePage />} />
        <Route path="/employees/maintenance/:employeeId" element={<EmployeeMaintenancePage />} />
        <Route path="/employees/:employeeId" element={<EmployeeProfilePage />} />
        <Route path="/fmla" element={<FmlaPage />} />
        <Route path="/fmla/cases" element={<FmlaPage />} />
        <Route path="/fmla/validation" element={<FmlaPage />} />
        <Route path="/fmla/notifications" element={<FmlaPage />} />
        <Route path="/std" element={<StdPage />} />
        <Route path="/std/cases" element={<StdPage />} />
        <Route path="/std/validation" element={<StdPage />} />
        <Route path="/std/notifications" element={<StdPage />} />
        <Route path="/ltd" element={<LtdPage />} />
        <Route path="/ltd/cases" element={<LtdPage />} />
        <Route path="/ltd/alerts" element={<LtdPage />} />
        <Route path="/ltd/rules" element={<LtdPage />} />
        <Route path="/ltd/cases" element={<LtdPage />} />
        <Route path="/ltd/alerts" element={<LtdPage />} />
        <Route path="/ltd/rules" element={<LtdPage />} />
        <Route path="*" element={<Navigate to="/employees" replace />} />
      </Route>
    </Routes>
  );
}
