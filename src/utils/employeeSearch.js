function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function getEmployeeName(employee) {
  return employee.preferredName && employee.lastName
    ? `${employee.preferredName} ${employee.lastName}`
    : employee.name || [employee.firstName, employee.lastName].filter(Boolean).join(" ") || employee.preferredName || "Employee";
}

export function getEmployeeSearchMatches(employees, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return employees.map((employee) => ({ employee, manager: employees.find((candidate) => candidate.id === employee.managerEmployeeId), rank: 0 }));
  const queryTokens = normalized.split(/[^a-z0-9@.-]+/).filter(Boolean);

  return employees.map((employee) => {
    const manager = employees.find((candidate) => candidate.id === employee.managerEmployeeId);
    const searchable = [
      employee.id, employee.employeeNumber, employee.firstName, employee.middleName, employee.lastName,
      employee.preferredName, employee.name, employee.fullLegalName, employee.email, employee.workEmail,
      employee.personalEmail, employee.department, employee.departmentName, employee.departmentNumber, employee.jobTitle,
      employee.positionTitle, employee.location, employee.plant, employee.managerName,
      employee.supervisorName, manager && getEmployeeName(manager),
    ].filter(Boolean).map((value) => String(value).toLowerCase());
    const exact = searchable.some((value) => value === normalized);
    const partial = searchable.some((value) => value.includes(normalized));
    const tokens = searchable.flatMap((value) => value.split(/[^a-z0-9@.-]+/).filter(Boolean));
    const fuzzy = !partial && queryTokens.length > 0 && queryTokens.every((queryToken) => tokens.some((token) => (
      token.includes(queryToken) ||
      (queryToken.length >= 4 && editDistance(queryToken, token) <= Math.min(2, Math.floor(queryToken.length / 4)))
    )));
    if (!exact && !partial && !fuzzy) return null;
    return { employee, manager, rank: exact ? 0 : partial ? 1 : 2 };
  }).filter(Boolean).sort((left, right) => (
    left.rank - right.rank || getEmployeeName(left.employee).localeCompare(getEmployeeName(right.employee))
  ));
}
