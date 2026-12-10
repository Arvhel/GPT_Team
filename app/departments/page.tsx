import Link from "next/link";
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from "@/app/actions/departments";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import DepartmentRecordForm from "@/app/departments/department-record-form";
import { getHrAccess } from "@/utils/supabase/hr-access";

type DepartmentsPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
  }>;
};

const errors: Record<string, string> = {
  "invalid-input":
    "Enter a department name and check that all fields are within their limits.",
  "name-exists": "A department with that name already exists.",
  "not-found": "That department could not be found.",
  forbidden: "You don’t have permission to manage departments.",
  "dependency-blocked":
    "This department still has employees or job-history records assigned to it. Reassign or remove those records before deleting the department.",
  "dependency-check-failed":
    "Employee assignments could not be checked, so the department was not deleted. Please try again.",
  "delete-failed": "The department could not be deleted. Please try again.",
  "save-failed": "The department could not be saved. Please try again.",
};

const messages: Record<string, string> = {
  created: "Department created successfully.",
  updated: "Department updated successfully.",
  deleted: "Department deleted successfully.",
};

export default async function DepartmentsPage({
  searchParams,
}: DepartmentsPageProps) {
  const [departments, access, params] = await Promise.all([
    getDepartments(),
    getHrAccess(),
    searchParams,
  ]);
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const message = Array.isArray(params.message)
    ? params.message[0]
    : params.message;

  return (
    <div className="department-management-page">
      <main className="hrm-page">
        <div className="hrm-module-links">
          <Link className="hrm-back-link back-link" href="/employees">
            ← All employees
          </Link>
          <Link className="hrm-back-link back-link" href="/jobs">
            Jobs
          </Link>
        </div>
        <header className="hrm-header">
          <div>
            <p className="eyebrow">Employee directory</p>
            <h1>Departments</h1>
            <p className="intro">Manage the departments in your organization.</p>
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

        {access.canManageEmployees && (
          <section className="hrm-department-create">
            <h2>Add a department</h2>
            <DepartmentRecordForm action={createDepartment} />
          </section>
        )}

        <div className="hrm-department-list-heading">
          <div>
            <h2>Department list</h2>
            <p>
              {departments.length}{" "}
              {departments.length === 1 ? "department" : "departments"}
            </p>
          </div>
        </div>
        <div className="hrm-table-wrap">
          <table className="hrm-table">
            <thead>
              <tr>
                <th scope="col">Department</th>
                <th scope="col">Description</th>
                {access.canManageEmployees && (
                  <th scope="col" className="hrm-actions-column">
                    <span className="visually-hidden">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department.id}>
                  {access.canManageEmployees ? (
                    <td colSpan={2} data-label="Department">
                      <strong>{department.name}</strong>
                      <span className="hrm-description">
                        {department.description ?? "No description"}
                      </span>
                    </td>
                  ) : (
                    <>
                      <td data-label="Department">{department.name}</td>
                      <td data-label="Description">
                        {department.description ?? "—"}
                      </td>
                    </>
                  )}
                  {access.canManageEmployees && (
                    <td className="hrm-department-actions" data-label="Actions">
                      <details className="hrm-department-edit">
                        <summary>Edit</summary>
                        <DepartmentRecordForm
                          action={updateDepartment.bind(null, department.id)}
                          compact
                          department={department}
                        />
                      </details>
                      <RecordActionConfirmation
                        action={deleteDepartment.bind(null, department.id)}
                        triggerClassName="link-button hrm-danger-button"
                        triggerLabel="Delete"
                        title={`Delete ${department.name}?`}
                        description="This department will be permanently removed. Deletion is blocked while employee or job-history records depend on it."
                        confirmLabel="Delete department"
                      />
                    </td>
                  )}
                </tr>
              ))}
              {departments.length === 0 && (
                <tr>
                  <td
                    className="hrm-empty"
                    colSpan={access.canManageEmployees ? 3 : 2}
                  >
                    <strong>No departments yet.</strong>
                    <span>
                      {access.canManageEmployees
                        ? "Add a department to organize your employee directory."
                        : "Departments will appear here once they are added."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
