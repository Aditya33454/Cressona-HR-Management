# Employee Management system

Frontend prototype for a centralized HR workspace built with React, Vite, and SCSS. The replaceable sidebar logo is stored at `public/images/employee-management-logo.jpg`; its square browser-tab icon is `public/images/employee-management-favicon.png`.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Create a production build with `npm run build`.

## Module routes

- `/employees` — searchable, sortable employee management grid with configurable columns, bulk selection/export, UKG Active Employee CSV import/export, and access governance reports.
- `/employees/directory` — searchable directory with card/list layouts, advanced HR filters, supervisor-scoped direct reports, and one-click employee record access.
- `/employees/maintenance` — find and maintain an employee master record, including linked application access.
- `/employees/maintenance/:employeeId` — employee 360 profile with quick actions, collapsible information sections, reporting hierarchy, and linked access assignments.
- `/employees/:employeeId` — focused employee profile showing the requested identity, contact, employment, organization, payroll, schedule, and seniority fields.
- `/fmla` — intermittent and continuous leave register, review queue, and manual case entry.
- `/std` — short-term disability register with four- and five-month milestones calculated from leave start and a downloadable letter-draft preview.
- `/ltd` — long-term disability register and a reminder date one day before aggregation.

Shared employee and supervisor type-ahead search is available on all Employee Master pages. Shared design tokens and components live in `src/styles/` and `src/components/`. Employee access assignments are stored as separate employee-linked records, allowing one employee to have multiple application grants. Demo records are saved in browser local storage.

This is a frontend-only prototype. UKG, Prudential email ingestion, outbound email notifications, authentication, and shared server-side storage are not connected. Reminder and milestone dates are UI calculations for HR validation, not policy determinations.
