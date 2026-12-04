// Holds the sample workforce, access assignments, FMLA/STD/LTD cases, and default LTD calculation rule.
// Defines module form/table metadata, the localStorage key, and sequential leave-case ID generation.
export const STORAGE_KEY = "Cressona-hr-records-v2";
export const SITE_PLANT = "Cressona";
export const SITE_LOCATION = "Cressona, PA";

export const initialRecords = {
  employees: [
    { id: "HY-0998", employeeNumber: "00998", firstName: "Caroline", middleName: "Mae", lastName: "Foster", preferredName: "Caroline", fullLegalName: "Caroline Mae Foster", email: "caroline.foster@Cressona.com", personalEmail: "caroline.foster@example.com", workPhone: "570-555-0182", mobileNumber: "570-555-0112", homePhone: "", extension: "2182", department: "Operations", departmentNumber: "CAST-02", businessUnit: "Manufacturing", division: "Primary Metals", costCenter: "CC-4102", company: "Hydro Extrusions USA, LLC", plant: "Cressona", location: "Cressona, PA", region: "North America", country: "United States", functionalArea: "Casting Operations", hireDate: "2017-05-08", originalHireDate: "2017-05-08", terminationDate: "", rehireDate: "", status: "LOA", workerType: "FT", employmentType: "Regular", jobTitle: "Operations Manager", jobCode: "OPS-MGR-04", positionId: "POS-4102", positionTitle: "Casting Operations Manager", positionStatus: "Active", positionSeniorityDate: "2020-01-15", departmentSeniorityDate: "2019-03-01", payGrade: "M4", payGroup: "Salaried Monthly", scheduleType: "Day", shift: "1st", employmentClass: "Exempt", craft: "Management", leaderFlag: true, supervisorFlag: true, managerEmployeeId: "HY-1001", supervisorEmployeeId: "HY-1001", departmentLeader: "Elena Vasquez", director: "Patrick O'Neil", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 2, workAddress: "1 Corporate Drive", city: "Cressona", state: "PA", zipCode: "17929", hiringManager: "Patrick O'Neil", recruiter: "Jamie Cole", onboardingDate: "2017-05-08", probationEndDate: "2017-08-08", confirmationDate: "2017-08-09", lastPromotionDate: "2020-01-15", lastTransferDate: "2019-03-01", retirementEligibility: "2032-05-08", exitStatus: "Leave of absence", access: "Employee", createdDate: "2017-05-01", createdBy: "UKG Import", lastModifiedDate: "2026-11-29", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-00998", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-10-15", reviewerName: "Robin Smith", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "Quarterly access review completed." },
    { id: "HY-1042", employeeNumber: "01042", firstName: "Alyssa", middleName: "Jane", lastName: "Morgan", preferredName: "Alyssa", fullLegalName: "Alyssa Jane Morgan", email: "alyssa.morgan@Cressona.com", personalEmail: "alyssa.morgan@example.com", workPhone: "570-555-0142", mobileNumber: "570-555-0104", homePhone: "", extension: "2142", department: "Operations", departmentNumber: "CAST-02", businessUnit: "Manufacturing", division: "Primary Metals", costCenter: "CC-4102", company: "Hydro Extrusions USA, LLC", plant: "Cressona", location: "Cressona, PA", region: "North America", country: "United States", functionalArea: "Casting Operations", hireDate: "2021-06-14", originalHireDate: "2021-06-14", terminationDate: "", rehireDate: "", status: "Active", workerType: "FT", employmentType: "Regular", jobTitle: "Operations Supervisor", jobCode: "OPS-SUP-02", positionId: "POS-4217", positionTitle: "Casting Operations Supervisor", positionStatus: "Active", positionSeniorityDate: "2023-02-01", departmentSeniorityDate: "2021-06-14", payGrade: "S3", payGroup: "Salaried Biweekly", scheduleType: "Rotating", shift: "2nd", employmentClass: "Exempt", craft: "Operations", leaderFlag: true, supervisorFlag: true, managerEmployeeId: "HY-0998", supervisorEmployeeId: "HY-0998", departmentLeader: "Elena Vasquez", director: "Patrick O'Neil", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 4, workAddress: "1 Corporate Drive", city: "Cressona", state: "PA", zipCode: "17929", hiringManager: "Caroline Foster", recruiter: "Jamie Cole", onboardingDate: "2021-06-14", probationEndDate: "2021-09-14", confirmationDate: "2021-09-15", lastPromotionDate: "2023-02-01", lastTransferDate: "", retirementEligibility: "2036-06-14", exitStatus: "—", access: "Employee", createdDate: "2021-06-01", createdBy: "UKG Import", lastModifiedDate: "2026-11-29", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01042", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-10-15", reviewerName: "Robin Smith", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "No open compliance findings." },
    { id: "HY-1038", employeeNumber: "01038", firstName: "Marcus", middleName: "Lee", lastName: "Bennett", preferredName: "Marcus", fullLegalName: "Marcus Lee Bennett", email: "marcus.bennett@Cressona.com", personalEmail: "marcus.bennett@example.com", workPhone: "570-555-0138", mobileNumber: "570-555-0108", homePhone: "", extension: "2138", department: "Manufacturing", departmentNumber: "MFG-11", businessUnit: "Manufacturing", division: "Extrusions", costCenter: "CC-5110", company: "Hydro Extrusions USA, LLC", plant: "Cressona", location: "Cressona, PA", region: "North America", country: "United States", functionalArea: "Extrusion", hireDate: "2019-03-25", originalHireDate: "2019-03-25", terminationDate: "", rehireDate: "", status: "Active", workerType: "FT", employmentType: "Regular", jobTitle: "Production Team Lead", jobCode: "MFG-TL-03", positionId: "POS-5118", positionTitle: "Extrusion Team Lead", positionStatus: "Active", positionSeniorityDate: "2022-04-04", departmentSeniorityDate: "2019-03-25", payGrade: "T3", payGroup: "Hourly Biweekly", scheduleType: "Rotating", shift: "3rd", employmentClass: "Non-exempt", craft: "Extrusion", leaderFlag: true, supervisorFlag: false, managerEmployeeId: "HY-1042", supervisorEmployeeId: "HY-1042", departmentLeader: "Elena Vasquez", director: "Patrick O'Neil", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 0, workAddress: "1 Corporate Drive", city: "Cressona", state: "PA", zipCode: "17929", hiringManager: "Caroline Foster", recruiter: "Jamie Cole", onboardingDate: "2019-03-25", probationEndDate: "2019-06-25", confirmationDate: "2019-06-26", lastPromotionDate: "2022-04-04", lastTransferDate: "2020-07-12", retirementEligibility: "2034-03-25", exitStatus: "—", access: "Employee", createdDate: "2019-03-20", createdBy: "UKG Import", lastModifiedDate: "2026-11-28", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01038", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-09-22", reviewerName: "Robin Smith", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "" },
    { id: "HY-1024", employeeNumber: "01024", firstName: "Elena", middleName: "Marie", lastName: "Rodriguez", preferredName: "Elena", fullLegalName: "Elena Marie Rodriguez", email: "elena.rodriguez@Cressona.com", personalEmail: "elena.rodriguez@example.com", workPhone: "570-555-0124", mobileNumber: "570-555-0120", homePhone: "", extension: "2124", department: "Human Resources", departmentNumber: "HR-01", businessUnit: "Corporate", division: "People & Culture", costCenter: "CC-2100", company: "Hydro Extrusions USA, LLC", plant: "Remote", location: "Remote", region: "North America", country: "United States", functionalArea: "Human Resources", hireDate: "2020-11-02", originalHireDate: "2020-11-02", terminationDate: "", rehireDate: "", status: "LOA", workerType: "FT", employmentType: "Regular", jobTitle: "HR Business Partner", jobCode: "HR-BP-03", positionId: "POS-2104", positionTitle: "Human Resources Business Partner", positionStatus: "Active", positionSeniorityDate: "2020-11-02", departmentSeniorityDate: "2020-11-02", payGrade: "P4", payGroup: "Salaried Biweekly", scheduleType: "Standard", shift: "Day", employmentClass: "Exempt", craft: "Human Resources", leaderFlag: false, supervisorFlag: false, managerEmployeeId: "HY-1003", supervisorEmployeeId: "HY-1003", departmentLeader: "Robin Smith", director: "Avery James", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 0, workAddress: "", city: "Remote", state: "PA", zipCode: "", hiringManager: "Robin Smith", recruiter: "Jamie Cole", onboardingDate: "2020-11-02", probationEndDate: "2021-02-02", confirmationDate: "2021-02-03", lastPromotionDate: "", lastTransferDate: "", retirementEligibility: "2035-11-02", exitStatus: "Leave of absence", access: "HR team", createdDate: "2020-10-15", createdBy: "UKG Import", lastModifiedDate: "2026-11-29", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01024", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-10-01", reviewerName: "Robin Smith", reviewResult: "Pending", auditStatus: "Review due", sodConflictFlag: true, complianceNotes: "Review role separation for HR and payroll duties." },
    { id: "HY-1019", employeeNumber: "01019", firstName: "David", middleName: "Wei", lastName: "Chen", preferredName: "David", fullLegalName: "David Wei Chen", email: "david.chen@Cressona.com", personalEmail: "david.chen@example.com", workPhone: "570-555-0119", mobileNumber: "570-555-0119", homePhone: "", extension: "2119", department: "Engineering", departmentNumber: "ENG-07", businessUnit: "Manufacturing", division: "Technology", costCenter: "CC-7204", company: "Hydro Extrusions USA, LLC", plant: "Cressona", location: "Cressona, PA", region: "North America", country: "United States", functionalArea: "Business Systems", hireDate: "2022-01-10", originalHireDate: "2022-01-10", terminationDate: "", rehireDate: "", status: "Active", workerType: "FT", employmentType: "Regular", jobTitle: "Business Systems Analyst", jobCode: "ENG-BA-04", positionId: "POS-7204", positionTitle: "Business Systems Analyst", positionStatus: "Active", positionSeniorityDate: "2022-01-10", departmentSeniorityDate: "2022-01-10", payGrade: "P3", payGroup: "Salaried Biweekly", scheduleType: "Standard", shift: "Day", employmentClass: "Exempt", craft: "Technology", leaderFlag: false, supervisorFlag: false, managerEmployeeId: "HY-1005", supervisorEmployeeId: "HY-1005", departmentLeader: "Elena Vasquez", director: "Alex Carter", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 0, workAddress: "1 Corporate Drive", city: "Cressona", state: "PA", zipCode: "17929", hiringManager: "Alex Carter", recruiter: "Jamie Cole", onboardingDate: "2022-01-10", probationEndDate: "2022-04-10", confirmationDate: "2022-04-11", lastPromotionDate: "", lastTransferDate: "", retirementEligibility: "2037-01-10", exitStatus: "—", access: "Employee", createdDate: "2022-01-03", createdBy: "UKG Import", lastModifiedDate: "2026-11-28", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01019", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-08-15", reviewerName: "David Chen", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "" },
    { id: "HY-1013", employeeNumber: "01013", firstName: "Jordan", middleName: "Avery", lastName: "Williams", preferredName: "Jordan", fullLegalName: "Jordan Avery Williams", email: "jordan.williams@Cressona.com", personalEmail: "jordan.williams@example.com", workPhone: "570-555-0113", mobileNumber: "570-555-0113", homePhone: "", extension: "2113", department: "Operations", departmentNumber: "CAST-02", businessUnit: "Manufacturing", division: "Primary Metals", costCenter: "CC-4102", company: "Hydro Extrusions USA, LLC", plant: "Cressona", location: "Cressona, PA", region: "North America", country: "United States", functionalArea: "Casting Operations", hireDate: "2018-08-20", originalHireDate: "2018-08-20", terminationDate: "", rehireDate: "", status: "Active", workerType: "FT", employmentType: "Regular", jobTitle: "Production Operator", jobCode: "OPS-OP-02", positionId: "POS-4120", positionTitle: "Casting Line Operator", positionStatus: "Active", positionSeniorityDate: "2018-08-20", departmentSeniorityDate: "2018-08-20", payGrade: "O2", payGroup: "Hourly Biweekly", scheduleType: "Rotating", shift: "2nd", employmentClass: "Non-exempt", craft: "Casting", leaderFlag: false, supervisorFlag: false, managerEmployeeId: "HY-1042", supervisorEmployeeId: "HY-1042", departmentLeader: "Elena Vasquez", director: "Patrick O'Neil", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 0, workAddress: "1 Corporate Drive", city: "Cressona", state: "PA", zipCode: "17929", hiringManager: "Caroline Foster", recruiter: "Jamie Cole", onboardingDate: "2018-08-20", probationEndDate: "2018-11-20", confirmationDate: "2018-11-21", lastPromotionDate: "", lastTransferDate: "", retirementEligibility: "2033-08-20", exitStatus: "—", access: "Employee", createdDate: "2018-08-10", createdBy: "UKG Import", lastModifiedDate: "2026-11-28", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01013", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-09-20", reviewerName: "Robin Smith", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "" },
    { id: "HY-1007", employeeNumber: "01007", firstName: "Priya", middleName: "Rao", lastName: "Patel", preferredName: "Priya", fullLegalName: "Priya Rao Patel", email: "priya.patel@Cressona.com", personalEmail: "priya.patel@example.com", workPhone: "570-555-0107", mobileNumber: "570-555-0107", homePhone: "", extension: "2107", department: "Finance", departmentNumber: "FIN-02", businessUnit: "Corporate", division: "Finance", costCenter: "CC-2200", company: "Hydro Extrusions USA, LLC", plant: "Remote", location: "Remote", region: "North America", country: "United States", functionalArea: "Financial Planning", hireDate: "2023-02-06", originalHireDate: "2023-02-06", terminationDate: "", rehireDate: "", status: "Active", workerType: "FT", employmentType: "Regular", jobTitle: "Financial Analyst", jobCode: "FIN-FA-03", positionId: "POS-2208", positionTitle: "Financial Analyst", positionStatus: "Active", positionSeniorityDate: "2023-02-06", departmentSeniorityDate: "2023-02-06", payGrade: "P3", payGroup: "Salaried Biweekly", scheduleType: "Standard", shift: "Day", employmentClass: "Exempt", craft: "Finance", leaderFlag: false, supervisorFlag: false, managerEmployeeId: "HY-1006", supervisorEmployeeId: "HY-1006", departmentLeader: "Avery James", director: "Alex Carter", vp: "Morgan Reed", executiveSponsor: "Taylor Brooks", directReports: 0, workAddress: "", city: "Remote", state: "PA", zipCode: "", hiringManager: "Alex Carter", recruiter: "Jamie Cole", onboardingDate: "2023-02-06", probationEndDate: "2023-05-06", confirmationDate: "2023-05-07", lastPromotionDate: "", lastTransferDate: "", retirementEligibility: "2038-02-06", exitStatus: "—", access: "HR team", createdDate: "2023-02-01", createdBy: "UKG Import", lastModifiedDate: "2026-11-28", lastModifiedBy: "Robin Smith", sourceSystem: "UKG", sourceRecordId: "UKG-01007", dataSyncStatus: "Synced", lastUKGSyncDate: "2026-11-30", lastAccessReviewDate: "2026-10-10", reviewerName: "Robin Smith", reviewResult: "Approved", auditStatus: "Complete", sodConflictFlag: false, complianceNotes: "" },
  ],
  accessRecords: [
    { id: "ACC-00421", employeeId: "HY-1042", applicationName: "SAP ECC", applicationId: "SAP-ECC", category: "Business Access", role: "SAP Buyer", roleDescription: "Create and maintain purchase requisitions", securityGroup: "SG-SAP-BUYER", permissionLevel: "Standard", accessType: "Role-based", assignedDate: "2021-06-14", assignedBy: "UKG Onboarding", approvalBy: "Caroline Foster", expiryDate: "", status: "Active", lastReviewDate: "2026-10-15" },
    { id: "ACC-00422", employeeId: "HY-1042", applicationName: "Microsoft 365", applicationId: "M365", category: "Business Access", role: "Operations User", roleDescription: "Standard operations collaboration tools", securityGroup: "SG-M365-OPS", permissionLevel: "Standard", accessType: "Group", assignedDate: "2021-06-14", assignedBy: "UKG Onboarding", approvalBy: "Caroline Foster", expiryDate: "", status: "Active", lastReviewDate: "2026-10-15" },
    { id: "ACC-00423", employeeId: "HY-1042", applicationName: "Power BI", applicationId: "PBI", category: "Reporting Access", role: "Power BI Viewer", roleDescription: "View operations performance reports", securityGroup: "SG-PBI-OPS-VIEW", permissionLevel: "Read Only", accessType: "Group", assignedDate: "2022-03-02", assignedBy: "Robin Smith", approvalBy: "Caroline Foster", expiryDate: "", status: "Active", lastReviewDate: "2026-10-15" },
    { id: "ACC-00424", employeeId: "HY-1042", applicationName: "Azure Portal", applicationId: "AZURE", category: "Technical Access", role: "Azure Contributor", roleDescription: "Manage assigned development resources", securityGroup: "SG-AZ-OPS-CONTRIB", permissionLevel: "Elevated", accessType: "Privileged", assignedDate: "2024-02-11", assignedBy: "ServiceNow", approvalBy: "Alex Carter", expiryDate: "2026-12-20", status: "Active", lastReviewDate: "2026-07-15" },
    { id: "ACC-00425", employeeId: "HY-1042", applicationName: "SharePoint", applicationId: "SPO", category: "Business Access", role: "Operations Site Member", roleDescription: "Contribute to operations team sites", securityGroup: "SG-SPO-OPS", permissionLevel: "Standard", accessType: "Group", assignedDate: "2021-06-14", assignedBy: "UKG Onboarding", approvalBy: "Caroline Foster", expiryDate: "", status: "Active", lastReviewDate: "2026-10-15" },
    { id: "ACC-00510", employeeId: "HY-1024", applicationName: "UKG", applicationId: "UKG-PRO", category: "Business Access", role: "HR Business Partner", roleDescription: "View and maintain assigned employee records", securityGroup: "SG-UKG-HRBP", permissionLevel: "Elevated", accessType: "Role-based", assignedDate: "2020-11-02", assignedBy: "UKG Onboarding", approvalBy: "Robin Smith", expiryDate: "", status: "Active", lastReviewDate: "2026-10-01" },
    { id: "ACC-00511", employeeId: "HY-1024", applicationName: "SAP", applicationId: "SAP-ERP", category: "Business Access", role: "SAP HR User", roleDescription: "Maintain HR organizational data", securityGroup: "SG-SAP-HR", permissionLevel: "Elevated", accessType: "Role-based", assignedDate: "2021-01-12", assignedBy: "ServiceNow", approvalBy: "Robin Smith", expiryDate: "", status: "Active", lastReviewDate: "2026-10-01" },
    { id: "ACC-00512", employeeId: "HY-1024", applicationName: "Microsoft Entra ID", applicationId: "ENTRA", category: "Security Access", role: "User Administrator", roleDescription: "Manage selected user account attributes", securityGroup: "SG-ENTRA-USER-ADMIN", permissionLevel: "Privileged", accessType: "Privileged", assignedDate: "2024-04-08", assignedBy: "ServiceNow", approvalBy: "Avery James", expiryDate: "2026-12-05", status: "Active", lastReviewDate: "2026-04-01" },
    { id: "ACC-00513", employeeId: "HY-1024", applicationName: "Power BI", applicationId: "PBI", category: "Reporting Access", role: "Power BI Contributor", roleDescription: "Publish HR analytics reports", securityGroup: "SG-PBI-HR-CONTRIB", permissionLevel: "Elevated", accessType: "Group", assignedDate: "2022-09-16", assignedBy: "Robin Smith", approvalBy: "Robin Smith", expiryDate: "", status: "Pending review", lastReviewDate: "2025-10-01" },
    { id: "ACC-00514", employeeId: "HY-1024", applicationName: "ServiceNow", applicationId: "SNOW", category: "Business Access", role: "HR Case Fulfiller", roleDescription: "Triage HR service requests", securityGroup: "SG-SNOW-HR", permissionLevel: "Standard", accessType: "Role-based", assignedDate: "2021-03-14", assignedBy: "ServiceNow", approvalBy: "Robin Smith", expiryDate: "", status: "Active", lastReviewDate: "2026-10-01" },
    { id: "ACC-00601", employeeId: "HY-1019", applicationName: "Azure Portal", applicationId: "AZURE", category: "Technical Access", role: "Azure Owner", roleDescription: "Manage business systems resource group", securityGroup: "SG-AZ-BIZSYS-OWNER", permissionLevel: "Privileged", accessType: "Privileged", assignedDate: "2023-05-18", assignedBy: "ServiceNow", approvalBy: "Alex Carter", expiryDate: "2026-12-01", status: "Active", lastReviewDate: "2026-05-18" },
    { id: "ACC-00602", employeeId: "HY-1019", applicationName: "Jira", applicationId: "JIRA", category: "Technical Access", role: "Project Member", roleDescription: "Contribute to assigned engineering projects", securityGroup: "SG-JIRA-ENG", permissionLevel: "Standard", accessType: "Group", assignedDate: "2022-01-10", assignedBy: "UKG Onboarding", approvalBy: "Alex Carter", expiryDate: "", status: "Active", lastReviewDate: "2026-08-15" },
    { id: "ACC-00603", employeeId: "HY-1019", applicationName: "SAP BW", applicationId: "SAP-BW", category: "Reporting Access", role: "SAP BW Analyst", roleDescription: "Read engineering operational reports", securityGroup: "SG-SAPBW-ENG", permissionLevel: "Read Only", accessType: "Role-based", assignedDate: "2022-06-20", assignedBy: "ServiceNow", approvalBy: "Alex Carter", expiryDate: "", status: "Active", lastReviewDate: "2026-08-15" },
    { id: "ACC-00604", employeeId: "HY-1019", applicationName: "Confluence", applicationId: "CONF", category: "Technical Access", role: "Engineering Space Member", roleDescription: "Access engineering documentation", securityGroup: "SG-CONF-ENG", permissionLevel: "Standard", accessType: "Group", assignedDate: "2022-01-10", assignedBy: "UKG Onboarding", approvalBy: "Alex Carter", expiryDate: "", status: "Active", lastReviewDate: "2026-08-15" },
    { id: "ACC-00701", employeeId: "HY-1007", applicationName: "SAP ECC", applicationId: "SAP-ECC", category: "Business Access", role: "SAP Finance User", roleDescription: "View finance reports and post approved journals", securityGroup: "SG-SAP-FIN", permissionLevel: "Elevated", accessType: "Role-based", assignedDate: "2023-02-06", assignedBy: "UKG Onboarding", approvalBy: "Avery James", expiryDate: "", status: "Active", lastReviewDate: "2026-10-10" },
    { id: "ACC-00702", employeeId: "HY-1007", applicationName: "Oracle", applicationId: "ORACLE", category: "Business Access", role: "Oracle Financial Analyst", roleDescription: "Analyze assigned finance cost centers", securityGroup: "SG-ORACLE-FIN-ANALYST", permissionLevel: "Standard", accessType: "Role-based", assignedDate: "2023-04-01", assignedBy: "ServiceNow", approvalBy: "Avery James", expiryDate: "", status: "Active", lastReviewDate: "2026-10-10" },
    { id: "ACC-00703", employeeId: "HY-1007", applicationName: "Power BI", applicationId: "PBI", category: "Reporting Access", role: "Power BI Contributor", roleDescription: "Build and publish finance dashboards", securityGroup: "SG-PBI-FIN-CONTRIB", permissionLevel: "Elevated", accessType: "Group", assignedDate: "2023-04-12", assignedBy: "Robin Smith", approvalBy: "Avery James", expiryDate: "2026-12-31", status: "Active", lastReviewDate: "2026-10-10" },
  ],
  fmla: [
    { id: "FMLA-0241", employeeId: "HY-1024", leaveType: "Intermittent", reason: "Employee medical", startDate: "2026-10-14", endDate: "", frequency: "2 days / week", hoursApproved: "16", certificationDue: "2026-12-10", status: "Pending review", source: "Prudential email", notes: "New certification received for HR review." },
    { id: "FMLA-0238", employeeId: "HY-1038", leaveType: "Intermittent", reason: "Family care", startDate: "2026-11-03", endDate: "2027-05-03", frequency: "4 hours / week", hoursApproved: "8", certificationDue: "2027-01-15", status: "Approved", source: "Manual entry", notes: "" },
    { id: "FMLA-0234", employeeId: "HY-1013", leaveType: "Intermittent", reason: "Employee medical", startDate: "2026-11-17", endDate: "2027-05-17", frequency: "1 day / week", hoursApproved: "8", certificationDue: "2026-12-20", status: "Pending review", source: "Prudential email", notes: "" },
    { id: "FMLA-0229", employeeId: "HY-1007", leaveType: "Continuous", reason: "Family care", startDate: "2026-09-28", endDate: "2026-12-28", frequency: "Continuous leave", hoursApproved: "480", certificationDue: "2026-12-01", status: "Approved", source: "Manual entry", notes: "" },
  ],
  std: [
    { id: "STD-0118", employeeId: "HY-1042", disabilityType: "Non-occupational", leaveStart: "2026-08-10", lastDayWorked: "2026-08-07", fourMonthDate: "2026-12-10", fiveMonthDate: "2027-01-10", expectedReturn: "2026-12-07", status: "Active", source: "Manual entry", notes: "" },
    { id: "STD-0114", employeeId: "HY-1024", disabilityType: "Non-occupational", leaveStart: "2026-09-21", lastDayWorked: "2026-09-18", fourMonthDate: "2027-01-21", fiveMonthDate: "2027-02-21", expectedReturn: "2027-01-18", status: "Active", source: "Prudential email", notes: "Review return-to-work estimate." },
    { id: "STD-0110", employeeId: "HY-1019", disabilityType: "Non-occupational", leaveStart: "2026-11-02", lastDayWorked: "2026-10-30", fourMonthDate: "2027-03-02", fiveMonthDate: "2027-04-02", expectedReturn: "2027-03-01", status: "Pending review", source: "Prudential email", notes: "" },
  ],
  ltd: [
    { id: "LTD-0042", employeeId: "HY-0998", claimStart: "2026-06-17", aggregationDate: "2026-12-14", reminderDate: "2026-12-13", status: "Action required", notes: "Review transition eligibility and next steps." },
    { id: "LTD-0039", employeeId: "HY-1042", claimStart: "2026-08-10", aggregationDate: "2027-02-06", reminderDate: "2027-02-05", status: "Upcoming", notes: "" },
    { id: "LTD-0034", employeeId: "HY-1019", claimStart: "2026-11-02", aggregationDate: "2027-05-01", reminderDate: "2027-04-30", status: "Upcoming", notes: "" },
  ],
  ltdRules: [
    { id: "LTD-RULE-01", minSeniorityYears: 0, maxSeniorityYears: 5, durationMonths: 12, ruleName: "1-Year LTD Rule (0–5 Years Seniority)", active: true },
  ],
  ltdSavedFilters: [],
};

export const moduleConfig = {
  employees: {
    path: "/employees",
    title: "Employee master",
    eyebrow: "EMPLOYEE DIRECTORY",
    addLabel: "Add employee",
    registerTitle: "Employee directory",
    columns: [
      { key: "employee", label: "Employee" },
      { key: "id", label: "Employee ID" },
      { key: "department", label: "Department" },
      { key: "location", label: "Location" },
      { key: "hireDate", label: "Hire date" },
      { key: "status", label: "Status" },
      { key: "access", label: "System access" },
    ],
    fields: [
      { name: "name", label: "Full name", required: true },
      { name: "id", label: "Employee ID", required: true },
      { name: "email", label: "Work email", type: "email", required: true },
      { name: "hireDate", label: "Date of hire", type: "date", required: true },
      { name: "workerType", label: "Worker type", type: "select", options: ["FT", "PT", "Contractor"], required: true },
      { name: "employmentType", label: "Employment type", type: "select", options: ["Regular", "Temporary", "Seasonal", "Intern", "Contract"], required: true },
      { name: "department", label: "Department", required: true },
      { name: "location", label: "Work location", defaultValue: SITE_LOCATION, readOnly: true, required: true },
      { name: "status", label: "Employment status", type: "select", options: ["Active", "LOA", "Inactive"], required: true },
      { name: "access", label: "System access", type: "select", options: ["Employee", "HR team", "Administrator"], required: true },
    ],
  },
  fmla: {
    path: "/fmla",
    title: "Intermittent FMLA",
    eyebrow: "FAMILY & MEDICAL LEAVE",
    subtitle: "Manage leave requests, review Prudential intake, and keep approved schedules in one place.",
    addLabel: "Add FMLA case",
    registerTitle: "FMLA case register",
    columns: [
      { key: "employee", label: "Employee" },
      { key: "id", label: "Case ID" },
      { key: "leaveType", label: "Leave type" },
      { key: "reason", label: "Leave reason" },
      { key: "startDate", label: "Start date" },
      { key: "endDate", label: "End date" },
      { key: "frequency", label: "Approved schedule" },
      { key: "hoursApproved", label: "Approved hours" },
      { key: "certificationDue", label: "Certification due" },
      { key: "status", label: "Status" },
      { key: "source", label: "Source" },
    ],
    fields: [
      { name: "employeeId", label: "Employee", type: "employee", required: true },
      { name: "leaveType", label: "Leave type", type: "select", options: ["Intermittent", "Continuous"], required: true },
      { name: "reason", label: "Leave reason", type: "select", options: ["Employee medical", "Family care", "Other"], required: true },
      { name: "startDate", label: "Leave start date", type: "date", required: true },
      { name: "endDate", label: "Leave end date", type: "date" },
      { name: "frequency", label: "Expected frequency", placeholder: "e.g. 2 days / week", required: true },
      { name: "hoursApproved", label: "Approved hours", type: "number", min: 0 },
      { name: "certificationDue", label: "Certification due", type: "date" },
      { name: "status", label: "Case status", type: "select", options: ["Pending review", "Approved", "Closed"], required: true },
      { name: "source", label: "Record source", type: "select", options: ["Manual entry", "Prudential email"], required: true },
      { name: "notes", label: "HR notes", type: "textarea", fullWidth: true },
    ],
  },
  std: {
    path: "/std",
    title: "Short-term disability",
    eyebrow: "STD CASE MANAGEMENT",
    subtitle: "Track disability claims, calculated four- and five-month milestones, and return-to-work plans.",
    addLabel: "Add STD case",
    registerTitle: "STD claim register",
    bannerTitle: "CLAIM MILESTONES",
    bannerText: "Four- and five-month dates calculate automatically from leave start",
    columns: [
      { key: "employee", label: "Employee" },
      { key: "id", label: "Claim ID" },
      { key: "disabilityType", label: "Disability type" },
      { key: "leaveStart", label: "Leave start" },
      { key: "lastDayWorked", label: "Last day worked" },
      { key: "fourMonthDate", label: "4-month milestone" },
      { key: "fiveMonthDate", label: "5-month / LTD transition" },
      { key: "expectedReturn", label: "Expected return" },
      { key: "status", label: "Status" },
      { key: "source", label: "Source" },
    ],
    fields: [
      { name: "employeeId", label: "Employee", type: "employee", required: true },
      { name: "disabilityType", label: "Disability type", type: "select", options: ["Non-occupational", "Occupational", "Other"], required: true },
      { name: "leaveStart", label: "Leave start date", type: "date", required: true },
      { name: "lastDayWorked", label: "Last day worked", type: "date", required: true },
      { name: "fourMonthDate", label: "4-month milestone", type: "date", readOnly: true },
      { name: "fiveMonthDate", label: "5-month / LTD transition", type: "date", readOnly: true },
      { name: "expectedReturn", label: "Expected return date", type: "date" },
      { name: "status", label: "Claim status", type: "select", options: ["Pending review", "Active", "Closed"], required: true },
      { name: "source", label: "Record source", type: "select", options: ["Manual entry", "Prudential email"], required: true },
      { name: "notes", label: "HR notes", type: "textarea", fullWidth: true },
    ],
  },
  ltd: {
    path: "/ltd",
    title: "Long-term disability",
    eyebrow: "LTD CASE MANAGEMENT",
    subtitle: "Monitor aggregation dates and prepare timely follow-up for every LTD case.",
    addLabel: "Add LTD case",
    registerTitle: "LTD claim register",
    bannerTitle: "REMINDER MONITORING",
    bannerText: "Robin reminder date is calculated one day before aggregation",
    columns: [
      { key: "employee", label: "Employee" },
      { key: "id", label: "Claim ID" },
      { key: "claimStart", label: "Claim start" },
      { key: "aggregationDate", label: "Aggregation date" },
      { key: "reminderDate", label: "Robin reminder" },
      { key: "status", label: "Status" },
      { key: "notes", label: "HR notes" },
    ],
    fields: [
      { name: "employeeId", label: "Employee", type: "employee", required: true },
      { name: "claimStart", label: "Claim start date", type: "date", required: true },
      { name: "aggregationDate", label: "Aggregation date", type: "date", required: true },
      { name: "reminderDate", label: "Robin reminder (one day before)", type: "date", readOnly: true },
      { name: "status", label: "Claim status", type: "select", options: ["Upcoming", "Action required", "In progress", "Closed"], required: true },
      { name: "notes", label: "HR notes / follow-up", type: "textarea", fullWidth: true },
    ],
  },
};

export function newRecordId(module, records) {
  const prefix = { fmla: "FMLA", std: "STD", ltd: "LTD" }[module];
  if (!prefix) return "";
  // Use the largest existing numeric suffix so deleted IDs are not reused.
  const highest = records[module].reduce((max, record) => {
    const number = Number(record.id?.split("-")[1]);
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);
  return `${prefix}-${String(highest + 1).padStart(4, "0")}`;
}
