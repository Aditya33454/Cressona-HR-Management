// Defines the employee profile's displayed sections and the fields allowed in profile-edit forms.
// Also supplies application-access categories, form fields, and unique access-record ID generation.
export const employeeSections = [
  {
    id: "employee-information",
    title: "Employee Information",
    description: "Core employee identity and history.",
    fields: [
      ["id", "Employee ID"], ["firstName", "First Name"], ["lastName", "Last Name"], ["hireDate", "Date of Hire"],
      ["shiftTitle", "Shift Title"], ["absences", "Absences"], ["appraisals", "Appraisals"],
      ["managerEmployeeId", "Report To"], ["comment1", "Comment 1"], ["comment2", "Comment 2"],
    ],
  },
  {
    id: "contact-information",
    title: "Contact Information",
    description: "Employee contact and address details.",
    fields: [
      ["homePhone", "Home Phone"], ["workAddress", "Address"], ["city", "City"], ["state", "State"], ["zipCode", "ZIP Code"],
      ["workPhone", "Work Phone"], ["email", "Email"], ["mobileNumber", "Cell Phone Number"], ["pagerNumber", "Pager Number"],
    ],
  },
  {
    id: "employment-details",
    title: "Employment Details",
    description: "Current employment status and compensation details.",
    fields: [
      ["status", "Active Status"], ["salariedStatus", "Salaried Status"], ["jobCode", "Job Code"], ["payRate", "Pay Rate"],
    ],
  },
  {
    id: "organizational-information",
    title: "Organizational Information",
    description: "Employee department, leader, position, and craft.",
    fields: [
      ["departmentNumber", "Department Number"], ["departmentLeader", "Leader"], ["department", "Department"],
      ["positionTitle", "Position"], ["craft", "Craft"],
    ],
  },
  {
    id: "payroll-schedule",
    title: "Payroll & Schedule Information",
    description: "Payroll group and employee schedule.",
    fields: [
      ["payGroup", "Pay Group"], ["scheduleType", "Schedule Type"],
    ],
  },
  {
    id: "seniority-information",
    title: "Seniority Information",
    description: "Department and position seniority.",
    fields: [
      ["departmentSeniorityDate", "Departmental Seniority Date"], ["positionSeniorityDate", "Positional Seniority Date"],
      ["positionSeniorityTitle", "Positional Seniority Title"],
    ],
  },
];

const profileFieldOptions = {
  shiftTitle: ["1st", "2nd", "3rd", "Day", "Night"],
  status: ["Active", "Inactive", "LOA"],
  salariedStatus: ["Salaried", "Hourly"],
};

const profileFieldTypes = {
  id: "text",
  hireDate: "date",
  shiftTitle: "select",
  absences: "number",
  appraisals: "number",
  managerEmployeeId: "select",
  comment1: "textarea",
  comment2: "textarea",
  status: "select",
  salariedStatus: "select",
  payRate: "number",
  departmentNumber: "select",
  departmentLeader: "select",
  department: "select",
  positionTitle: "select",
  craft: "select",
  payGroup: "select",
  scheduleType: "select",
  departmentSeniorityDate: "date",
  positionSeniorityDate: "date",
  positionSeniorityTitle: "select",
};

export const profileEditFields = employeeSections.map((section) => ({
  ...section,
  fields: section.fields.map(([name, label]) => ({
    name,
    label,
    type: profileFieldTypes[name] || "text",
    options: profileFieldOptions[name],
    required: ["id", "firstName", "lastName"].includes(name),
    readOnly: name === "id",
    fullWidth: name === "comment1" || name === "comment2" || name === "workAddress",
  })),
}));

export const accessCategories = ["Business Access", "Technical Access", "Security Access", "Reporting Access"];

export const accessFields = [
  { name: "applicationName", label: "Application name", type: "select", options: ["SAP", "SAP BW", "SAP ECC", "SAP HANA", "UKG", "ServiceNow", "Azure Portal", "Azure DevOps", "Jira", "Confluence", "SharePoint", "OneDrive", "Power BI", "Microsoft Teams", "Salesforce", "Active Directory", "Microsoft Entra ID", "Oracle", "Workday", "Other"], required: true },
  { name: "applicationId", label: "Application ID", type: "text", required: true },
  { name: "resource", label: "Resource / folder", type: "text" },
  { name: "category", label: "Access category", type: "select", options: accessCategories, required: true },
  { name: "role", label: "Access role", type: "text", required: true },
  { name: "roleDescription", label: "Role description", type: "text" },
  { name: "securityGroup", label: "Security group", type: "text" },
  { name: "permissionLevel", label: "Permission level", type: "select", options: ["Read Only", "Standard", "Elevated", "Privileged"], required: true },
  { name: "accessType", label: "Access type", type: "select", options: ["Role-based", "Group", "Direct", "Privileged"], required: true },
  { name: "assignedDate", label: "Assigned date", type: "date", required: true },
  { name: "assignedBy", label: "Assigned by", type: "text", required: true },
  { name: "approvalBy", label: "Approved by", type: "text" },
  { name: "expiryDate", label: "Expiry date", type: "date" },
  { name: "status", label: "Access status", type: "select", options: ["Active", "Pending review", "Revoked", "Expired"], required: true },
  { name: "lastReviewDate", label: "Last review date", type: "date" },
];

export function newAccessId(accessRecords) {
  const highest = accessRecords.reduce((max, record) => {
    const number = Number(record.id?.split("-")[1]);
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);
  return `ACC-${String(highest + 1).padStart(5, "0")}`;
}
