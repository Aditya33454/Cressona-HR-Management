function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

export function mapEmployeeCsv(text) {
  const [headerRow, ...rows] = parseCsv(text);
  if (!headerRow || rows.length === 0) throw new Error("The CSV is empty or has no employee rows.");
  const aliases = {
    employeeid: "id",
    id: "id",
    employeenumber: "employeeNumber",
    name: "name",
    fullname: "name",
    employeename: "name",
    firstname: "firstName",
    middlename: "middleName",
    lastname: "lastName",
    preferredname: "preferredName",
    email: "email",
    workemail: "email",
    personalemail: "personalEmail",
    workphone: "workPhone",
    mobilenumber: "mobileNumber",
    homephone: "homePhone",
    vmailnumber: "vmailNumber",
    voicemailnumber: "vmailNumber",
    typepager: "typePager",
    department: "department",
    departmentname: "department",
    departmentnumber: "departmentNumber",
    businessunit: "businessUnit",
    division: "division",
    costcenter: "costCenter",
    company: "company",
    plant: "plant",
    location: "location",
    worklocation: "location",
    hiredate: "hireDate",
    originalhiredate: "originalHireDate",
    terminationdate: "terminationDate",
    rehiredate: "rehireDate",
    status: "status",
    employeestatus: "status",
    workertype: "workerType",
    employmenttype: "employmentType",
    jobtitle: "jobTitle",
    jobcode: "jobCode",
    positionid: "positionId",
    positiontitle: "positionTitle",
    paygrade: "payGrade",
    paygroup: "payGroup",
    scheduletype: "scheduleType",
    shift: "shift",
    employmentclass: "employmentClass",
    craft: "craft",
    supervisorname: "supervisorName",
    supervisoremployeeid: "supervisorEmployeeId",
    managername: "managerName",
    manageremployeeid: "managerEmployeeId",
    supervisorid: "supervisorEmployeeId",
    managerid: "managerEmployeeId",
    departmentleader: "departmentLeader",
    director: "director",
    vp: "vp",
    executivesponsor: "executiveSponsor",
    region: "region",
    country: "country",
    functionalarea: "functionalArea",
    city: "city",
    state: "state",
    zipcode: "zipCode",
    workaddress: "workAddress",
    extension: "extension",
    hiringmanager: "hiringManager",
    recruiter: "recruiter",
    onboardingdate: "onboardingDate",
    probationenddate: "probationEndDate",
    confirmationdate: "confirmationDate",
    lastpromotiondate: "lastPromotionDate",
    lasttransferdate: "lastTransferDate",
    retirementelegibility: "retirementEligibility",
    retirementeligibility: "retirementEligibility",
    exitstatus: "exitStatus",
    sourcesystem: "sourceSystem",
    sourcerecordid: "sourceRecordId",
    datasyncstatus: "dataSyncStatus",
    lastukgsyncdate: "lastUKGSyncDate",
    access: "access",
    systemaccess: "access",
  };
  const columns = headerRow.map((header) => aliases[header.trim().toLowerCase().replace(/[\s_-]+/g, "")]);
  if ((!columns.includes("id") && !columns.includes("employeeNumber")) ||
      (!columns.includes("name") && !(columns.includes("firstName") && columns.includes("lastName")))) {
    throw new Error("CSV must include Employee ID or Employee Number, and a Name or First Name + Last Name.");
  }
  return rows.map((row) => {
    const employee = { status: "Active", access: "Employee" };
    columns.forEach((column, index) => {
      if (column && row[index] !== undefined) employee[column] = row[index].trim();
    });
    if (!employee.name) {
      employee.name = employee.preferredName || [employee.firstName, employee.lastName].filter(Boolean).join(" ");
    }
    if (!employee.id) employee.id = employee.employeeNumber;
    if (!employee.employeeNumber && employee.id) employee.employeeNumber = employee.id.replace(/\D/g, "");
    if (!employee.fullLegalName && employee.firstName && employee.lastName) {
      employee.fullLegalName = [employee.firstName, employee.middleName, employee.lastName].filter(Boolean).join(" ");
    }
    const syncedAt = new Date().toISOString().slice(0, 10);
    employee.sourceSystem ||= "UKG";
    employee.sourceRecordId ||= `UKG-${employee.employeeNumber || employee.id}`;
    employee.dataSyncStatus ||= "Synced";
    employee.lastUKGSyncDate ||= syncedAt;
    employee.createdDate ||= syncedAt;
    employee.createdBy ||= "UKG Import";
    employee.lastModifiedDate ||= syncedAt;
    employee.lastModifiedBy ||= "UKG Import";
    return employee;
  }).filter((employee) => employee.id && employee.name);
}
