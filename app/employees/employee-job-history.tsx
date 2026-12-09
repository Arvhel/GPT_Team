"use client";

import { useState, type FormEvent } from "react";
import {
  addEmployeeJobHistory,
  deleteEmployeeJobHistory,
  updateEmployeeJobHistory,
} from "@/app/actions/employee-job-history";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import {
  readEmployeeJobHistoryFormValues,
  validateEmployeeJobHistoryForm,
} from "@/app/employees/employee-job-history-validation";
import type { EmployeeJobHistoryRow } from "@/utils/supabase/database.types";

type JobOption = { id: string; title: string };
type DepartmentOption = { id: string; name: string };

type EmployeeJobHistoryProps = {
  employeeId: string;
  records: EmployeeJobHistoryRow[];
  jobs: JobOption[];
  departments: DepartmentOption[];
  currentJobId: string | null;
  currentDepartmentId: string | null;
  canViewHistory: boolean;
  canManage: boolean;
  message?: string;
  error?: string;
};

const messages: Record<string, string> = {
  created: "Job history entry added successfully.",
  updated: "Job history entry updated successfully.",
  deleted: "Job history entry deleted successfully.",
};

const errors: Record<string, string> = {
  "invalid-input":
    "Check the job and department selections, effective date, and notes.",
  "invalid-selection":
    "A selected job or department is no longer available. Refresh and try again.",
  "effective-date-exists":
    "An employee can have only one job history entry per effective date.",
  "check-failed":
    "Job history could not be verified. Refresh the page and try again.",
  forbidden: "You do not have permission to manage employee job history.",
  "add-failed": "The job history entry could not be added. Please try again.",
  "update-failed":
    "The job history entry could not be updated. Please try again.",
  "delete-failed":
    "The job history entry could not be deleted. Please try again.",
  "not-found":
    "The employee or job history entry could not be found. Refresh and try again.",
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}

function HistoryFields({
  jobs,
  departments,
  record,
  currentJobId,
  currentDepartmentId,
}: {
  jobs: JobOption[];
  departments: DepartmentOption[];
  record?: EmployeeJobHistoryRow;
  currentJobId: string | null;
  currentDepartmentId: string | null;
}) {
  const fallbackNewJobId =
    record?.new_job_id ??
    jobs.find(
      (job) => job.title.toLowerCase() === record?.job_title.toLowerCase(),
    )?.id ??
    "";

  return (
    <div className="hrm-form-grid employee-job-history-fields">
      <label>
        Previous job <span className="hrm-hint">(optional)</span>
        <select
          name="previous_job_id"
          defaultValue={
            record ? (record.previous_job_id ?? "") : (currentJobId ?? "")
          }
        >
          <option value="">Not recorded</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        New job
        <select
          name="new_job_id"
          required
          defaultValue={fallbackNewJobId}
        >
          <option value="">Select a job</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Previous department <span className="hrm-hint">(optional)</span>
        <select
          name="previous_department_id"
          defaultValue={
            record
              ? (record.previous_department_id ?? "")
              : (currentDepartmentId ?? "")
          }
        >
          <option value="">Not recorded</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        New department
        <select
          name="new_department_id"
          required
          defaultValue={
            record?.new_department_id ?? record?.department_id ?? ""
          }
        >
          <option value="">Select a department</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Effective date
        <input
          name="effective_date"
          type="date"
          required
          defaultValue={record?.effective_date ?? ""}
        />
      </label>
      <label>
        Notes <span className="hrm-hint">(optional)</span>
        <input
          name="notes"
          type="text"
          maxLength={2000}
          defaultValue={record?.notes ?? ""}
        />
      </label>
    </div>
  );
}

export default function EmployeeJobHistory({
  employeeId,
  records,
  jobs,
  departments,
  currentJobId,
  currentDepartmentId,
  canViewHistory,
  canManage,
  message,
  error,
}: EmployeeJobHistoryProps) {
  const [validationError, setValidationError] = useState("");

  function validateForm(
    event: FormEvent<HTMLFormElement>,
    editingRecordId?: string,
  ) {
    const values = readEmployeeJobHistoryFormValues(
      new FormData(event.currentTarget),
    );
    const fieldErrors = validateEmployeeJobHistoryForm(
      values,
      records,
      editingRecordId,
    );

    if (Object.keys(fieldErrors).length > 0) {
      event.preventDefault();
      setValidationError(
        fieldErrors.effective_date ??
          fieldErrors.new_job_id ??
          fieldErrors.new_department_id ??
          "Check the job history fields and try again.",
      );
      return;
    }

    setValidationError("");
  }

  const jobName = (id: string | null, fallback?: string | null) =>
    jobs.find((job) => job.id === id)?.title ?? fallback ?? "Not recorded";
  const departmentName = (id: string | null) =>
    departments.find((department) => department.id === id)?.name ??
    "Not recorded";

  if (!canViewHistory) {
    return (
      <section
        className="employee-job-history"
        aria-labelledby="employee-job-history-heading"
      >
        <h2 id="employee-job-history-heading">Job timeline</h2>
        <p className="hrm-restricted-message" role="note">
          Job history is restricted to HR roles and the employee on this profile.
        </p>
      </section>
    );
  }

  return (
    <section
      className="employee-job-history"
      aria-labelledby="employee-job-history-heading"
    >
      <div className="employee-job-history-heading">
        <div>
          <p className="eyebrow">EMPLOYEE DEVELOPMENT</p>
          <h2 id="employee-job-history-heading">Job timeline</h2>
        </div>
        <p>Promotions and transfers are shown chronologically by effective date.</p>
      </div>

      {message && messages[message] && (
        <p className="form-message form-notice" role="status">
          {messages[message]}
        </p>
      )}
      {error && errors[error] && (
        <p className="form-message form-error" role="alert">
          {errors[error]}
        </p>
      )}
      {validationError && (
        <p className="form-message form-error" role="alert">
          {validationError}
        </p>
      )}

      {canManage && (
        <details className="employee-job-history-add">
          <summary>Add job history entry</summary>
          <form
            action={addEmployeeJobHistory.bind(null, employeeId)}
            className="employee-job-history-form"
            onSubmit={(event) => validateForm(event)}
          >
            <HistoryFields
              jobs={jobs}
              departments={departments}
              currentJobId={currentJobId}
              currentDepartmentId={currentDepartmentId}
            />
            <button className="link-button" type="submit">
              Add entry
            </button>
          </form>
        </details>
      )}

      {records.length === 0 ? (
        <div className="employee-job-history-empty">
          <h3>No job timeline entries yet</h3>
          <p>Promotions and transfers recorded for this employee will appear here.</p>
        </div>
      ) : (
        <ol className="employee-job-history-list">
          {records.map((record) => (
            <li className="employee-job-history-record" key={record.id}>
              <div className="employee-job-history-record-heading">
                <strong>
                  {jobName(record.new_job_id, record.job_title)}
                  {" · "}
                  {departmentName(
                    record.new_department_id ?? record.department_id,
                  )}
                </strong>
                <time dateTime={record.effective_date}>
                  Effective {formatDate(record.effective_date)}
                </time>
              </div>
              <dl className="employee-job-history-details">
                <div>
                  <dt>Job change</dt>
                  <dd>
                    {jobName(record.previous_job_id)}
                    <span aria-hidden="true"> → </span>
                    {jobName(record.new_job_id, record.job_title)}
                  </dd>
                </div>
                <div>
                  <dt>Department change</dt>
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
                    <dt>Notes</dt>
                    <dd>{record.notes}</dd>
                  </div>
                )}
              </dl>
              {canManage && (
                <div className="employee-job-history-actions">
                  <details className="employee-job-history-edit">
                    <summary>Edit entry</summary>
                    <form
                      action={updateEmployeeJobHistory.bind(
                        null,
                        employeeId,
                        record.id,
                      )}
                      className="employee-job-history-form"
                      onSubmit={(event) => validateForm(event, record.id)}
                    >
                      <HistoryFields
                        record={record}
                        jobs={jobs}
                        departments={departments}
                        currentJobId={currentJobId}
                        currentDepartmentId={currentDepartmentId}
                      />
                      <button className="link-button" type="submit">
                        Save changes
                      </button>
                    </form>
                  </details>
                  <RecordActionConfirmation
                    action={deleteEmployeeJobHistory.bind(
                      null,
                      employeeId,
                      record.id,
                    )}
                    triggerClassName="danger-button"
                    triggerLabel="Delete entry"
                    title="Delete this job history entry?"
                    description="This entry will be permanently removed. The employee record and other history entries will remain."
                    confirmLabel="Delete entry"
                  />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
