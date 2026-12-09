"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getEmployeeJobHistory } from "@/app/actions/employee-job-history";
import type { PeopleDashboardDepartment, PeopleDashboardJob } from "@/app/actions/people-dashboard";
import type { EmployeeJobHistoryRow } from "@/utils/supabase/database.types";

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function PeopleJobTimeline({
  employeeId,
  jobs,
  departments,
}: {
  employeeId: string;
  jobs: PeopleDashboardJob[];
  departments: PeopleDashboardDepartment[];
}) {
  const [historyState, setHistoryState] = useState<
    | {
        employeeId: string;
        status: "ready";
        records: EmployeeJobHistoryRow[];
      }
    | { employeeId: string; status: "error" }
    | null
  >(null);
  const headingId = `people-job-timeline-${employeeId}`;

  useEffect(() => {
    let active = true;

    getEmployeeJobHistory(employeeId)
      .then((history) => {
        if (active) {
          setHistoryState({ employeeId, status: "ready", records: history });
        }
      })
      .catch((error: unknown) => {
        console.error("[people] Employee development history could not be loaded.", error);
        if (active) setHistoryState({ employeeId, status: "error" });
      });

    return () => {
      active = false;
    };
  }, [employeeId]);

  const currentHistoryState =
    historyState?.employeeId === employeeId ? historyState : null;
  const jobName = (id: string | null, fallback?: string | null) =>
    jobs.find((job) => job.id === id)?.title ?? fallback ?? "Not recorded";
  const departmentName = (id: string | null) =>
    departments.find((department) => department.id === id)?.name ??
    "Not recorded";

  return (
    <section
      className="people-job-timeline"
      aria-labelledby={headingId}
    >
      <div className="people-job-timeline-heading">
        <div>
          <span className="people-eyebrow">EMPLOYEE DEVELOPMENT</span>
          <h3 id={headingId}>Job timeline</h3>
          <p>History recorded for this employee.</p>
        </div>
      </div>

      {currentHistoryState?.status === "error" ? (
        <div className="people-job-timeline-empty" role="alert">
          <strong>Employee development history could not be loaded.</strong>
          <p>
            <Link href={`/employees/${employeeId}`}>Open the employee record</Link>
            {" "}to review access and history.
          </p>
        </div>
      ) : currentHistoryState === null ? (
        <div className="people-job-timeline-empty" role="status">
          <strong>Loading employee development history…</strong>
        </div>
      ) : currentHistoryState.records.length === 0 ? (
        <div className="people-job-timeline-empty" role="note">
          <strong>No employee development records yet.</strong>
          <p>History will appear here after it is recorded in Supabase.</p>
        </div>
      ) : (
        <ol
          className="people-job-timeline-list"
          aria-label="Employee job history, oldest to newest"
        >
          {currentHistoryState.records.map((record) => (
            <li className="people-job-timeline-item" key={record.id}>
              <span
                className="people-job-timeline-marker marker-initial"
                aria-hidden="true"
              >
                •
              </span>
              <article className="people-job-timeline-card">
                <div className="people-job-timeline-card-head">
                  <div className="people-job-timeline-copy">
                    <strong>
                      {jobName(record.new_job_id, record.job_title)}
                    </strong>
                    <span>
                      {departmentName(
                        record.new_department_id ?? record.department_id,
                      )}
                    </span>
                  </div>
                  <time dateTime={record.effective_date}>
                    Effective {formatDate(record.effective_date)}
                  </time>
                </div>
                <dl className="people-job-timeline-details">
                  <div>
                    <dt>JOB CHANGE</dt>
                    <dd>
                      {jobName(record.previous_job_id)}
                      <span aria-hidden="true"> → </span>
                      {jobName(record.new_job_id, record.job_title)}
                    </dd>
                  </div>
                  <div>
                    <dt>DEPARTMENT CHANGE</dt>
                    <dd>
                      {departmentName(record.previous_department_id)}
                      <span aria-hidden="true"> → </span>
                      {departmentName(
                        record.new_department_id ?? record.department_id,
                      )}
                    </dd>
                  </div>
                  {record.notes && (
                    <div>
                      <dt>NOTES</dt>
                      <dd>{record.notes}</dd>
                    </div>
                  )}
                </dl>
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
