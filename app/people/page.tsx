"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  getPeopleDashboardData,
  type PeopleDashboardDepartment,
  type PeopleDashboardEmployee,
  type PeopleDashboardJob,
} from "@/app/actions/people-dashboard";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import PeopleJobTimeline from "@/app/people/people-job-timeline";
import "./people.css";
import "../dashboard/dashboard-theme.css";

type Employee = PeopleDashboardEmployee & {
  name: string;
  color: string;
};
type Department = PeopleDashboardDepartment & { color: string };
type DataState = "loading" | "ready" | "unconfigured" | "error";
type PeopleView = "overview" | "employees" | "departments";

const avatarColors = ["lilac", "sage", "peach", "butter", "blue", "rose", "mint"];

function getEmployeeName(employee: PeopleDashboardEmployee) {
  return (
    [employee.first_name, employee.last_name].filter(Boolean).join(" ") ||
    employee.email ||
    employee.employee_code ||
    "Name not recorded"
  );
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getEmployeeStatus(employee: Employee) {
  return employee.status === "archived"
    ? "Archived"
    : formatLabel(employee.employment_status);
}

function getEmptyPeopleMessage(state: DataState) {
  if (state === "loading") return "Loading employee records…";
  if (state === "unconfigured") {
    return "Supabase is not configured. No sample people are shown.";
  }
  if (state === "error") return "Employee records could not be loaded.";
  return "No employee records have been added yet.";
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    box: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v8.5" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.5V20" /></>,
    chart: <><path d="M4 20V11M10 20V5M16 20v-7M22 20H2" /><path d="m3 8 6-4 6 6 6-5" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    down: <path d="m7 10 5 5 5-5" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    leaf: <><path d="M20 4C10 4 5 7.5 5 14a6 6 0 0 0 6 6c6.5 0 9-6 9-16Z" /><path d="M4 21c2-5 5-8 11-11" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    heart: <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10S3.2 13 3.2 8.8A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8.8 1.8Z" />,
    dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };
  return <svg aria-hidden="true" className="people-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] ?? paths.spark}</svg>;
}

function Initials({ name, color, size = "" }: { name: string; color: string; size?: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <span className={`people-avatar avatar-${color} ${size ? `avatar-${size}` : ""}`} aria-hidden="true">{initials}</span>;
}

function EmployeeProfile({
  employee,
  jobs,
  departments,
  canManageEmployees,
  onClose,
}: {
  employee: Employee;
  jobs: PeopleDashboardJob[];
  departments: Department[];
  canManageEmployees: boolean;
  onClose: () => void;
}) {
  const started = new Date(`${employee.hire_date}T00:00:00`).toLocaleDateString(
    "en-US",
    { month: "long", day: "numeric", year: "numeric" },
  );
  const status = getEmployeeStatus(employee);
  return (
    <div className="people-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="people-modal people-profile-modal" role="dialog" aria-modal="true" aria-labelledby="employee-profile-title">
        <button className="people-modal-close" type="button" onClick={onClose} aria-label="Close profile"><Icon name="close" /></button>
        <div className="profile-cover"><span>GOOD WORK, GROWING TOGETHER</span><i>✳</i></div>
        <div className="profile-identity"><Initials name={employee.name} color={employee.color} size="large" /><span className={`people-status status-${status.toLowerCase().replace(" ", "-")}`}><i />{status}</span></div>
        <h2 id="employee-profile-title">{employee.name}</h2>
        <p className="profile-role">{employee.position ?? "Role not recorded"} <span>·</span> {employee.department_name ?? "Department not assigned"}</p>
        {employee.email ? <a className="profile-email" href={`mailto:${employee.email}`}><Icon name="mail" />{employee.email}</a> : <p className="profile-email"><Icon name="mail" />Work email not recorded</p>}
        <div className="profile-details-grid">
          <span><i><Icon name="pin" /></i><small>LOCATION</small><b>Not recorded</b></span>
          <span><i><Icon name="calendar" /></i><small>STARTED HERE</small><b>{started}</b></span>
          <span><i><Icon name="people" /></i><small>TEAM</small><b>{employee.department_name ?? "Not assigned"}</b></span>
          <span><i><Icon name="spark" /></i><small>WORK STYLE</small><b>{formatLabel(employee.employment_type)}</b></span>
        </div>
        <PeopleJobTimeline
          employeeId={employee.id}
          jobs={jobs}
          departments={departments}
        />
        {canManageEmployees && (
          <Link
            className="people-button-primary profile-edit-button"
            href={`/employees/${employee.id}/edit`}
          >
            Edit teammate<Icon name="arrow" />
          </Link>
        )}
      </section>
    </div>
  );
}

export default function PeoplePage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [jobs, setJobs] = useState<PeopleDashboardJob[]>([]);
  const [canManageEmployees, setCanManageEmployees] = useState(false);
  const [dataState, setDataState] = useState<DataState>("loading");
  const [view, setView] = useState<PeopleView>("overview");
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All departments");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    getPeopleDashboardData()
      .then((result) => {
        if (!active) return;
        if (result.status === "unconfigured") {
          setDataState("unconfigured");
          return;
        }

        setEmployees(
          result.employees.map((employee, index) => ({
            ...employee,
            name: getEmployeeName(employee),
            color: avatarColors[index % avatarColors.length],
          })),
        );
        setDepartments(
          result.departments.map((department, index) => ({
            ...department,
            color: avatarColors[index % avatarColors.length],
          })),
        );
        setJobs(result.jobs);
        setCanManageEmployees(result.canManageEmployees);
        setDataState("ready");
      })
      .catch((error: unknown) => {
        console.error("[people] Supabase records could not be loaded.", error);
        if (!active) return;
        setLoadError("Supabase employee records could not be loaded.");
        setDataState("error");
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleEmployees = useMemo(() => employees.filter((employee) => {
    const matchesQuery = `${employee.name} ${employee.email ?? ""} ${employee.position ?? ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesDepartment = departmentFilter === "All departments" || employee.department_name === departmentFilter;
    const matchesStatus = statusFilter === "All statuses" || getEmployeeStatus(employee) === statusFilter;
    return matchesQuery && matchesDepartment && matchesStatus;
  }), [employees, query, departmentFilter, statusFilter]);
  const activeCount = employees.filter(
    (employee) =>
      employee.status === "active" &&
      employee.employment_status === "active",
  ).length;
  const displayCount = (value: number) =>
    dataState === "ready" ? value.toString().padStart(2, "0") : "—";

  const views: { id: PeopleView; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "employees", label: "People" },
    { id: "departments", label: "Departments" },
  ];

  return (
    <main className="people-app">
      <WorkspaceSidebar
        active="people"
        peopleCount={dataState === "ready" ? employees.length : undefined}
      />

      <section className="people-main">
        <div className="people-content">
          <div className="people-welcome">
            <div><span className="people-eyebrow">A THOUGHTFUL VIEW OF YOUR TEAM</span><h1>People & culture<span>.</span></h1><p>Take care of the people who make the good work happen.</p></div>
            <div className="people-welcome-actions"><span className="team-together-note"><Icon name="heart" />Made for people, always</span>{canManageEmployees && <Link className="people-button-primary" href="/employees/new"><Icon name="plus" />Add teammate</Link>}</div>
          </div>

          <nav className="people-view-tabs" aria-label="People workspace pages">
            {views.map((item) => <button key={item.id} type="button" className={view === item.id ? "selected" : ""} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined}>{item.label}{item.id === "employees" && <span>{displayCount(employees.length)}</span>}</button>)}
            <span className="people-tab-caption">A little more in sync <i>✳</i></span>
          </nav>
          {dataState === "error" && <p className="people-data-error" role="alert">{loadError}</p>}

          {view === "overview" && (
            <>
              <section className="people-stats" aria-label="Team overview">
                <article className="people-stat-card people-stat-headcount"><div><span>OUR PEOPLE</span><i><Icon name="people" /></i></div><strong>{displayCount(employees.length)}</strong><small>Good humans, one team</small><span className="stat-decoration">P</span></article>
                <article className="people-stat-card"><div><span>HERE & GROWING</span><i><Icon name="spark" /></i></div><strong>{displayCount(activeCount)}</strong><small><i className="stat-dot stat-dot-green" />Active teammates</small></article>
                <article className="people-stat-card"><div><span>OUR LITTLE CORNERS</span><i><Icon name="grid" /></i></div><strong>{displayCount(departments.length)}</strong><small>Connected departments</small></article>
                <article className="people-stat-card people-stat-remote"><div><span>LOCATION INFO</span><i><Icon name="pin" /></i></div><strong>—</strong><small>Not stored in employee records</small><span className="remote-orbit" aria-hidden="true">⌁</span></article>
              </section>

              <div className="people-overview-grid">
                <section className="people-team-panel" aria-labelledby="team-panel-title">
                  <div className="people-panel-heading"><div><span className="people-eyebrow">THE PEOPLE BEHIND THE GOOD WORK</span><h2 id="team-panel-title">Meet the team <span>{displayCount(employees.length)}</span></h2></div><button type="button" className="people-text-link" onClick={() => setView("employees")}>Everyone <Icon name="arrow" /></button></div>
                  <div className="people-mini-list">
                    {employees.length === 0 ? (
                      <p className="people-inline-empty" role={dataState === "error" ? "alert" : "status"}>{getEmptyPeopleMessage(dataState)}</p>
                    ) : employees.slice(0, 5).map((employee) => {
                      const status = getEmployeeStatus(employee);
                      return <button className="people-mini-row" type="button" key={employee.id} onClick={() => setSelectedEmployee(employee)}><Initials name={employee.name} color={employee.color} /><span className="people-mini-identity"><b>{employee.name}</b><small>{employee.position ?? "Role not recorded"}</small></span><span className="people-mini-department">{employee.department_name ?? "Not assigned"}</span><span className={`people-presence ${employee.employment_status === "on_leave" || employee.status === "archived" ? "presence-away" : ""}`} title={status} /></button>;
                    })}
                  </div>
                  <button className="people-view-everyone" type="button" onClick={() => setView("employees")}>A closer look at everyone <Icon name="arrow" /></button>
                </section>

                <aside className="people-side-stack">
                  <section className="people-note-card">
                    <span className="people-note-eyebrow">A MOMENT TO NOTICE</span><i className="people-note-flower">✳</i>
                    <h2>Good work<br /><em>grows together.</em></h2>
                    <p>Every point of view makes this team a little stronger.</p>
                    {employees.length > 0 && <div className="people-note-avatars">{employees.slice(0, 5).map((employee) => <Initials key={employee.id} name={employee.name} color={employee.color} />)}{employees.length > 5 && <span>+{employees.length - 5}</span>}</div>}
                    <span className="people-note-footer">ONE TEAM, MANY GOOD IDEAS</span>
                  </section>
                  <section className="people-upcoming-card"><div className="people-upcoming-icon"><Icon name="calendar" /></div><div><span className="people-eyebrow">COMING UP NEXT</span><h3>No events scheduled</h3><p>No team events are available.</p></div></section>
                </aside>
              </div>

              <section className="people-department-strip">
                <div className="people-department-strip-heading">
                  <div>
                    <span className="people-eyebrow">GOOD WORK, DIFFERENT CORNERS</span>
                    <h2>Our departments</h2>
                  </div>
                  <div className="people-department-strip-actions">
                    <button type="button" className="people-text-link" onClick={() => setView("departments")}>
                      Explore teams <Icon name="arrow" />
                    </button>
                    {canManageEmployees && (
                      <Link className="people-button-primary" href="/departments">
                        <Icon name="plus" />
                        Add department
                      </Link>
                    )}
                  </div>
                </div>
                {departments.length === 0 ? <p className="people-inline-empty">{dataState === "ready" ? "No department records have been added yet." : getEmptyPeopleMessage(dataState)}</p> : <div className="people-department-chips">{departments.map((department) => <button key={department.id} type="button" className="people-department-chip" onClick={() => { setDepartmentFilter(department.name); setView("employees"); }}><span className={`department-chip-icon chip-${department.color}`}><Icon name="spark" /></span><span><b>{department.name}</b><small>{employees.filter((employee) => employee.department_name === department.name).length} teammates</small></span><Icon name="arrow" /></button>)}</div>}
              </section>
            </>
          )}

          {view === "employees" && (
            <section className="people-directory" aria-labelledby="directory-title">
              <div className="people-panel-heading directory-heading"><div><span className="people-eyebrow">EVERY PERSON, RIGHT WHERE THEY BELONG</span><h2 id="directory-title">The team directory <span>{displayCount(visibleEmployees.length)}</span></h2></div>{canManageEmployees && <Link className="people-button-secondary" href="/employees/new"><Icon name="plus" />Add teammate</Link>}</div>
              <div className="people-directory-toolbar">
                <label className="people-search"><Icon name="search" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a teammate, role, or email" aria-label="Search teammates" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><Icon name="close" /></button>}</label>
                <label className="people-filter"><span className="sr-only">Filter by department</span><select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option>All departments</option>{departments.map((department) => <option key={department.id}>{department.name}</option>)}</select><Icon name="down" /></label>
                <label className="people-filter"><span className="sr-only">Filter by employment status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{Array.from(new Set(employees.map(getEmployeeStatus))).map((status) => <option key={status}>{status}</option>)}</select><Icon name="down" /></label>
              </div>
              <div className="people-directory-table-wrap">
                {visibleEmployees.length === 0 ? <div className="people-empty"><span><Icon name="people" /></span><h3>{employees.length === 0 || dataState !== "ready" ? "No employee records to show." : "No employees match these filters."}</h3><p>{employees.length === 0 || dataState !== "ready" ? getEmptyPeopleMessage(dataState) : "Try a different search or clear your filters."}</p>{employees.length > 0 && <button className="people-button-secondary" type="button" onClick={() => { setQuery(""); setDepartmentFilter("All departments"); setStatusFilter("All statuses"); }}>Clear filters</button>}</div> : (
                  <table className="people-table"><thead><tr><th scope="col">TEAMMATE</th><th scope="col">ROLE</th><th scope="col">DEPARTMENT</th><th scope="col">LOCATION</th><th scope="col">STATUS</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>{visibleEmployees.map((employee) => {
                      const status = getEmployeeStatus(employee);
                      return <tr key={employee.id}>
                        <td><button className="people-table-person" type="button" onClick={() => setSelectedEmployee(employee)}><Initials name={employee.name} color={employee.color} /><span><b>{employee.name}</b><small>{employee.email ?? "Work email not recorded"}</small></span></button></td>
                        <td>{employee.position ?? "Role not recorded"}</td><td><span className="people-table-department">{employee.department_name ?? "Not assigned"}</span></td><td><span className="people-location"><Icon name="pin" />Not recorded</span></td>
                        <td><span className={`people-status status-${status.toLowerCase().replace(" ", "-")}`}><i />{status}</span></td>
                        <td>{canManageEmployees && <Link className="people-row-action" href={`/employees/${employee.id}/edit`} aria-label={`Edit ${employee.name}`}><Icon name="dots" /></Link>}</td>
                      </tr>;
                    })}</tbody>
                  </table>
                )}
              </div>
              {visibleEmployees.length > 0 && <div className="people-table-foot"><span>Showing <b>{visibleEmployees.length}</b> of <b>{employees.length}</b> teammates</span><span>Good people, doing good things <i>✳</i></span></div>}
            </section>
          )}

          {view === "departments" && (
            <section className="people-departments-view">
              <div className="people-panel-heading directory-heading"><div><span className="people-eyebrow">SMALL TEAMS, BIG-HEARTED WORK</span><h2>Where the good work happens <span>{displayCount(departments.length)}</span></h2></div>{canManageEmployees && <Link className="people-button-primary" href="/departments"><Icon name="plus" />Manage departments</Link>}</div>
              <p className="departments-intro">Every department brings its own point of view. Together, they make the whole thing work.</p>
              {departments.length === 0 ? (
                <div className="people-empty"><span><Icon name="grid" /></span><h3>No department records to show.</h3><p>{dataState === "ready" ? "Departments from Supabase will appear here once they have been added." : getEmptyPeopleMessage(dataState)}</p></div>
              ) : (
                <div className="people-department-cards">{departments.map((department) => {
                  const members = employees.filter((employee) => employee.department_name === department.name);
                  return <article className={`people-department-card department-${department.color}`} key={department.id}>
                    <div className="department-card-head"><span className={`department-icon icon-${department.color}`}><Icon name="spark" /></span>{canManageEmployees && <Link className="people-row-action" href="/departments" aria-label={`Manage ${department.name}`}><Icon name="dots" /></Link>}</div>
                    <span className="people-eyebrow">DEPARTMENT</span><h3>{department.name}</h3>
                    <p className="department-location"><Icon name="pin" />Location not recorded</p>
                    <div className="department-card-foot"><div className="department-avatars">{members.slice(0, 4).map((employee) => <Initials key={employee.id} name={employee.name} color={employee.color} />)}{members.length > 4 && <span>+{members.length - 4}</span>}</div><span>{members.length} {members.length === 1 ? "teammate" : "teammates"}</span></div>
                    <div className="department-lead"><span>DESCRIPTION</span><b>{department.description ?? "Not recorded"}</b></div>
                    <button className="department-open-button" type="button" onClick={() => { setDepartmentFilter(department.name); setView("employees"); }}>Meet this team <Icon name="arrow" /></button>
                  </article>;
                })}</div>
              )}
              <div className="people-department-footnote"><Icon name="heart" /><span>Good teams are built on good conversations. Make space for one this week.</span></div>
            </section>
          )}

          <footer className="people-footer"><span>HOPE, INC. &nbsp;·&nbsp; MADE FOR THE WAY TEAMS REALLY WORK</span><a href="/">A little more in sync <Icon name="leaf" /></a></footer>
        </div>
      </section>
      {selectedEmployee && <EmployeeProfile employee={employees.find((employee) => employee.id === selectedEmployee.id) ?? selectedEmployee} jobs={jobs} departments={departments} canManageEmployees={canManageEmployees} onClose={() => setSelectedEmployee(null)} />}
    </main>
  );
}
