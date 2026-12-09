"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import { getHrAccess, requireJobManager } from "@/utils/supabase/hr-access";
import {
  isMissingJobCatalogSchema,
  JobCatalogSchemaError,
} from "@/utils/supabase/job-catalog-schema-error";
import type { JobRow } from "@/utils/supabase/database.types";

export type Job = JobRow;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jobFields = "id, title, description, created_at, updated_at";

function parseJobForm(formData: FormData) {
  const rawTitle = formData.get("title");
  const rawDescription = formData.get("description");
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  const description =
    typeof rawDescription === "string" ? rawDescription.trim() : "";

  if (!title || title.length > 150 || description.length > 2000) {
    return null;
  }

  return { title, description: description || null };
}

function invalidJobForm(): never {
  redirect("/jobs?error=invalid-input");
}

function revalidateJobPages() {
  revalidatePath("/jobs");
  revalidatePath("/employees");
  revalidatePath("/employees/new");
  revalidatePath("/employees/[id]", "page");
  revalidatePath("/employees/[id]/edit", "page");
}

export async function getJobs(): Promise<Job[]> {
  const { supabase } = await getHrAccess();
  const { data, error } = await supabase
    .from("jobs")
    .select(jobFields)
    .order("title");

  if (error) {
    if (isMissingJobCatalogSchema(error)) {
      console.error("[jobs.list] Job catalog schema is missing.", error);
      throw new JobCatalogSchemaError();
    }

    throwSupabaseError(
      "jobs.list",
      error,
      "Jobs could not be loaded. Please try again.",
    );
  }

  return data;
}

export async function createJob(formData: FormData) {
  const { supabase } = await requireJobManager();
  const job = parseJobForm(formData);
  if (!job) {
    invalidJobForm();
  }

  const { error } = await supabase.from("jobs").insert(job);

  if (error) {
    if (error.code === "23505") {
      redirect("/jobs?error=title-exists");
    }
    if (error.code === "42501") {
      redirect("/jobs?error=forbidden");
    }

    console.error("[jobs.create] Supabase request failed.", error);
    redirect("/jobs?error=save-failed");
  }

  revalidateJobPages();
  redirect("/jobs?message=created");
}

export async function updateJob(id: string, formData: FormData) {
  const { supabase } = await requireJobManager();
  if (!uuidPattern.test(id)) {
    redirect("/jobs?error=not-found");
  }

  const job = parseJobForm(formData);
  if (!job) {
    invalidJobForm();
  }

  const { data, error } = await supabase
    .from("jobs")
    .update({ ...job, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      redirect("/jobs?error=title-exists");
    }
    if (error.code === "42501") {
      redirect("/jobs?error=forbidden");
    }

    console.error("[jobs.update] Supabase request failed.", error);
    redirect("/jobs?error=save-failed");
  }
  if (!data) {
    redirect("/jobs?error=not-found");
  }

  revalidateJobPages();
  redirect("/jobs?message=updated");
}

export async function deleteJob(id: string, _formData: FormData) {
  const { supabase } = await requireJobManager();
  if (!uuidPattern.test(id)) {
    redirect("/jobs?error=not-found");
  }

  const { count, error: dependencyError } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("job_id", id);

  if (dependencyError) {
    console.error("[jobs.delete] Unable to check employee dependencies.", dependencyError);
    redirect("/jobs?error=dependency-check-failed");
  }
  if ((count ?? 0) > 0) {
    redirect("/jobs?error=dependency-blocked");
  }

  const { data, error } = await supabase
    .from("jobs")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23503") {
      redirect("/jobs?error=dependency-blocked");
    }
    if (error.code === "42501") {
      redirect("/jobs?error=forbidden");
    }

    console.error("[jobs.delete] Supabase request failed.", error);
    redirect("/jobs?error=delete-failed");
  }
  if (!data) {
    redirect("/jobs?error=not-found");
  }

  revalidateJobPages();
  redirect("/jobs?message=deleted");
}
