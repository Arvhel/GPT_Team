"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CustomerStatus } from "@/utils/supabase/database.types";
import { throwSupabaseError } from "@/utils/supabase/action-errors";
import {
  requireCustomerPermission,
} from "@/utils/supabase/customer-access";
import {
  customerStatuses,
  validateCustomerForm,
} from "@/app/customers/customer-form-validation";

export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  status: CustomerStatus;
  created_at: string;
  updated_at: string;
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const customerFields =
  "id, name, email, phone, address, status, created_at, updated_at";

function isCustomerStatus(value: string): value is CustomerStatus {
  return customerStatuses.some((status) => status === value);
}

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : null;
}

function parseCustomerForm(formData: FormData) {
  const values = {
    name: readText(formData, "name") ?? "",
    email: readText(formData, "email") ?? "",
    phone: readText(formData, "phone") ?? "",
    address: readText(formData, "address") ?? "",
    status: readText(formData, "status") ?? "active",
  };

  if (
    Object.keys(validateCustomerForm(values)).length > 0 ||
    !isCustomerStatus(values.status)
  ) {
    return null;
  }

  return {
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone.trim() || null,
    address: values.address.trim() || null,
    status: values.status,
  };
}

function invalidCustomerForm(path: string): never {
  redirect(`${path}?error=invalid-input`);
}

export async function createCustomer(formData: FormData) {
  const { supabase, canDeleteCustomers } =
    await requireCustomerPermission("add");
  const path = "/customers/new";

  if (!canDeleteCustomers && formData.has("status")) {
    redirect(`${path}?error=forbidden-delete`);
  }

  const customer = parseCustomerForm(formData);
  if (!customer) {
    invalidCustomerForm(path);
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({
      ...customer,
      status: canDeleteCustomers ? customer.status : "active",
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      redirect(`${path}?error=duplicate`);
    }

    console.error("[customers.create] Supabase request failed.", error);
    redirect(`${path}?error=save-failed`);
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${data.id}`);
  redirect(`/customers/${data.id}?message=created`);
}

export async function updateCustomer(id: string, formData: FormData) {
  const { supabase, canDeleteCustomers } =
    await requireCustomerPermission("edit");

  if (!uuidPattern.test(id)) {
    redirect("/customers?error=not-found");
  }

  const path = `/customers/${encodeURIComponent(id)}/edit`;
  if (!canDeleteCustomers && formData.has("status")) {
    redirect(`${path}?error=forbidden-delete`);
  }

  const customer = parseCustomerForm(formData);

  if (!customer) {
    invalidCustomerForm(path);
  }

  const updateValues = canDeleteCustomers
    ? customer
    : {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
      };
  const { data, error } = await supabase
    .from("customers")
    .update(updateValues)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      redirect(`${path}?error=duplicate`);
    }

    console.error("[customers.update] Supabase request failed.", error);
    redirect(`${path}?error=save-failed`);
  }

  if (!data) {
    redirect("/customers?error=not-found");
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  redirect(`/customers/${id}?message=updated`);
}

async function setCustomerStatus(
  id: string,
  status: CustomerStatus,
  expectedStatus: CustomerStatus,
  operation: "archive" | "restore",
) {
  const { supabase } = await requireCustomerPermission("delete");

  if (!uuidPattern.test(id)) {
    redirect("/customers?error=not-found");
  }

  const { data, error } = await supabase
    .from("customers")
    .update({ status })
    .eq("id", id)
    .eq("status", expectedStatus)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error(`[customers.${operation}] Supabase request failed.`, error);
    redirect(`/customers?error=${operation}-failed`);
  }

  if (!data) {
    redirect("/customers?error=not-found");
  }

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  const message = operation === "archive" ? "archived" : "restored";
  redirect(`/customers?message=${message}`);
}

export async function archiveCustomer(id: string) {
  await setCustomerStatus(id, "archived", "active", "archive");
}

export async function restoreCustomer(id: string) {
  await setCustomerStatus(id, "active", "archived", "restore");
}

export async function getCustomers(
  searchQuery?: string,
  status?: string,
): Promise<{ customers: Customer[]; setupPending: boolean }> {
  const { supabase } = await requireCustomerPermission("view");
  const query = supabase
    .from("customers")
    .select(customerFields)
    .order("created_at", { ascending: false });
  const search = searchQuery?.trim().slice(0, 100);

  if (search) {
    const escapedSearch = search
      .replaceAll("\\", "\\\\")
      .replaceAll('"', '\\"')
      .replaceAll("%", "\\%")
      .replaceAll("_", "\\_");
    const pattern = `"%${escapedSearch}%"`;
    query.or(
      `name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern},address.ilike.${pattern}`,
    );
  }

  if (status && status !== "all") {
    if (!isCustomerStatus(status)) {
      throw new Error("Invalid customer status filter.");
    }

    query.eq("status", status);
  }

  const { data, error } = await query;

  if (error) {
    if (process.env.NODE_ENV === "development" && error.code === "PGRST205") {
      console.warn(
        "[customers.list] Customer table is not configured in development. Showing the empty workspace.",
      );
      return { customers: [], setupPending: true };
    }

    throwSupabaseError(
      "customers.list",
      error,
      "Customers could not be loaded. Please try again.",
    );
  }

  return { customers: data, setupPending: false };
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  const { supabase } = await requireCustomerPermission("view");

  if (!uuidPattern.test(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("customers")
    .select(customerFields)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throwSupabaseError(
      "customers.details",
      error,
      "Customer details could not be loaded. Please try again.",
    );
  }

  return data;
}
