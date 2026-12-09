export class EmployeeDirectorySchemaError extends Error {
  constructor() {
    super(
      "The employee directory schema is missing required columns. Apply the HR employee-directory migration.",
    );
    this.name = "EmployeeDirectorySchemaError";
  }
}

export function isEmployeeDirectorySchemaError(
  error: unknown,
): error is EmployeeDirectorySchemaError {
  return (
    error instanceof EmployeeDirectorySchemaError ||
    (error instanceof Error && error.name === "EmployeeDirectorySchemaError")
  );
}
