"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import {
  getHrAccess,
  requireDepartmentManager,
} from "@/utils/supabase/hr-access";

export type Department = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const departmentFields = "id, name, description, created_at";

function parseDepartmentForm(formData: FormData) {
  const rawName = formData.get("name");
  const rawDescription = formData.get("description");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const description =
    typeof rawDescription === "string" ? rawDescription.trim() : "";

  if (!name || name.length > 120 || description.length > 2000) {
    return null;
  }

  return { name, description: description || null };
}

function invalidDepartmentForm(): never {
  redirect("/departments?error=invalid-input");
}

function revalidateDepartmentPages() {
  revalidatePath("/departments");
  revalidatePath("/employees");
  revalidatePath("/employees/new");
}

export async function getDepartments(): Promise<Department[]> {
  const { supabase } = await getHrAccess();
  const { data, error } = await supabase
    .from("departments")
    .select(departmentFields)
    .order("name");

  if (error) {
    throwSupabaseError(
      "departments.list",
      error,
      "Departments could not be loaded. Please try again.",
    );
  }

  return data;
}

export async function createDepartment(formData: FormData) {
  const { supabase } = await requireDepartmentManager();
  const department = parseDepartmentForm(formData);
  if (!department) {
    invalidDepartmentForm();
  }

  const { error } = await supabase.from("departments").insert(department);

  if (error) {
    if (error.code === "23505") {
      redirect("/departments?error=name-exists");
    }
    if (error.code === "42501") {
      redirect("/departments?error=forbidden");
    }

    console.error("[departments.create] Supabase request failed.", error);
    redirect("/departments?error=save-failed");
  }

  revalidateDepartmentPages();
  redirect("/departments?message=created");
}

export async function updateDepartment(id: string, formData: FormData) {
  const { supabase } = await requireDepartmentManager();
  if (!uuidPattern.test(id)) {
    redirect("/departments?error=not-found");
  }

  const department = parseDepartmentForm(formData);
  if (!department) {
    invalidDepartmentForm();
  }

  const { data, error } = await supabase
    .from("departments")
    .update(department)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      redirect("/departments?error=name-exists");
    }
    if (error.code === "42501") {
      redirect("/departments?error=forbidden");
    }

    console.error("[departments.update] Supabase request failed.", error);
    redirect("/departments?error=save-failed");
  }
  if (!data) {
    redirect("/departments?error=not-found");
  }

  revalidateDepartmentPages();
  redirect("/departments?message=updated");
}

export async function deleteDepartment(id: string, _formData: FormData) {
  const { supabase } = await requireDepartmentManager();
  if (!uuidPattern.test(id)) {
    redirect("/departments?error=not-found");
  }

  const { count, error: dependencyError } = await supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("department_id", id);

  if (dependencyError) {
    console.error(
      "[departments.delete] Unable to check employee dependencies.",
      dependencyError,
    );
    redirect("/departments?error=dependency-check-failed");
  }
  if ((count ?? 0) > 0) {
    redirect("/departments?error=dependency-blocked");
  }

  const { data, error } = await supabase
    .from("departments")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23503") {
      redirect("/departments?error=dependency-blocked");
    }
    if (error.code === "42501") {
      redirect("/departments?error=forbidden");
    }

    console.error("[departments.delete] Supabase request failed.", error);
    redirect("/departments?error=delete-failed");
  }
  if (!data) {
    redirect("/departments?error=not-found");
  }

  revalidateDepartmentPages();
  redirect("/departments?message=deleted");
}
