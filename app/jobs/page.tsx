import Link from "next/link";
import { createJob, deleteJob, getJobs, updateJob } from "@/app/actions/jobs";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import JobRecordForm from "@/app/jobs/job-record-form";
import { demoJobs } from "@/app/people/demo-data";
import { getHrAccess } from "@/utils/supabase/hr-access";
import { isJobCatalogSchemaError } from "@/utils/supabase/job-catalog-schema-error";

type JobsPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
  }>;
};

const errors: Record<string, string> = {
  "invalid-input":
    "Enter a job title and check that all fields are within their limits.",
  "title-exists": "A job with that title already exists.",
  "not-found": "That job could not be found.",
  forbidden: "You don’t have permission to manage jobs.",
  "dependency-blocked":
    "This job is assigned to one or more employees. Reassign them before deleting the job.",
  "dependency-check-failed":
    "Employee assignments could not be checked, so the job was not deleted. Please try again.",
  "delete-failed": "The job could not be deleted. Please try again.",
  "save-failed": "The job could not be saved. Please try again.",
};

const messages: Record<string, string> = {
  created: "Job created successfully.",
  updated: "Job updated successfully.",
  deleted: "Job deleted successfully.",
};

export default async function JobsPage({ searchParams }: JobsPageProps) {
  const [jobResult, access, params] = await Promise.all([
    getJobs()
      .then((jobs) => ({ jobs, isDemoData: false }))
      .catch((error: unknown) => {
        if (
          process.env.NODE_ENV === "development" &&
          isJobCatalogSchemaError(error)
        ) {
          return { jobs: demoJobs, isDemoData: true };
        }

        throw error;
      }),
    getHrAccess(),
    searchParams,
  ]);
  const { jobs, isDemoData } = jobResult;
  const canManageJobs = access.canManageEmployees && !isDemoData;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const message = Array.isArray(params.message)
    ? params.message[0]
    : params.message;

  return (
    <main className="hrm-page">
      <div className="hrm-module-links">
        <Link className="hrm-back-link back-link" href="/employees">
          ← Employees
        </Link>
        <Link className="hrm-back-link back-link" href="/departments">
          Departments
        </Link>
      </div>
      <header className="hrm-header">
        <div>
          <p className="eyebrow">Employee directory</p>
          <h1>Jobs</h1>
          <p className="intro">Manage job titles available for employee assignments.</p>
        </div>
      </header>

      {error && errors[error] && (
        <p className="form-message form-error" role="alert">
          {errors[error]}
        </p>
      )}
      {message && messages[message] && (
        <p className="form-message form-notice" role="status">
          {messages[message]}
        </p>
      )}

      {isDemoData && (
        <p className="hrm-demo-notice" role="status">
          Demo data: the Supabase jobs table is missing. This list is read-only
          until the HR job-management migration is applied.
        </p>
      )}

      {canManageJobs && (
        <section className="hrm-job-create">
          <h2>Add a job</h2>
          <JobRecordForm action={createJob} />
        </section>
      )}

      <div className="hrm-job-list-heading">
        <div>
          <h2>Job list</h2>
          <p>
            {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
          </p>
        </div>
      </div>
      <div className="hrm-table-wrap">
        <table className="hrm-table">
          <thead>
            <tr>
              <th scope="col">Job title</th>
              <th scope="col">Description</th>
              {canManageJobs && (
                <th scope="col" className="hrm-actions-column">
                  <span className="visually-hidden">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id}>
                {canManageJobs ? (
                  <td colSpan={2} data-label="Job title">
                    <strong>{job.title}</strong>
                    <span className="hrm-description">
                      {job.description ?? "No description"}
                    </span>
                  </td>
                ) : (
                  <>
                    <td data-label="Job title">{job.title}</td>
                    <td data-label="Description">
                      {job.description ?? "—"}
                    </td>
                  </>
                )}
                {canManageJobs && (
                  <td className="hrm-job-actions" data-label="Actions">
                    <details className="hrm-job-edit">
                      <summary>Edit</summary>
                      <JobRecordForm
                        action={updateJob.bind(null, job.id)}
                        compact
                        job={job}
                      />
                    </details>
                    <RecordActionConfirmation
                      action={deleteJob.bind(null, job.id)}
                      triggerClassName="link-button hrm-danger-button"
                      triggerLabel="Delete"
                      title={`Delete ${job.title}?`}
                      description="This job cannot be deleted while employees are assigned to it."
                      confirmLabel="Delete job"
                    />
                  </td>
                )}
              </tr>
            ))}
            {jobs.length === 0 && (
              <tr>
                <td
                  className="hrm-empty"
                  colSpan={canManageJobs ? 3 : 2}
                >
                  <strong>No jobs yet.</strong>
                  <span>
                    {canManageJobs
                      ? "Add a job title before assigning jobs to employees."
                      : "Jobs will appear here once they are added."}
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
