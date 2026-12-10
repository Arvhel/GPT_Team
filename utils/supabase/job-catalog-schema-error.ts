export class JobCatalogSchemaError extends Error {
  constructor() {
    super(
      "The job catalog schema is missing. Apply the HR job-management migration.",
    );
    this.name = "JobCatalogSchemaError";
  }
}

export function isJobCatalogSchemaError(
  error: unknown,
): error is JobCatalogSchemaError {
  return (
    error instanceof JobCatalogSchemaError ||
    (error instanceof Error && error.name === "JobCatalogSchemaError")
  );
}

export function isMissingJobCatalogSchema(error: {
  code: string;
  message: string;
}) {
  return (
    error.code === "42P01" ||
    ((error.code === "PGRST204" || error.code === "PGRST205") &&
      /(?:public\.)?jobs/i.test(error.message))
  );
}
