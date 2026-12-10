import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export async function getSuperadminAccess() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    console.error("[superadmin] Unable to verify the current user.", authError);
    throw new Error("Unable to verify your account. Please try again.");
  }

  if (!authData.user) {
    redirect("/login");
  }

  const { data: isSuperadmin, error: accessError } = await supabase.rpc(
    "is_current_user_superadmin",
  );

  if (accessError) {
    console.error(
      "[superadmin] Unable to check the current user's role.",
      accessError,
    );
    throw new Error("Your permissions could not be checked. Please try again.");
  }

  return {
    supabase,
    user: authData.user,
    isSuperadmin,
  };
}

export async function requireSuperadmin() {
  const access = await getSuperadminAccess();

  if (!access.isSuperadmin) {
    redirect("/dashboard");
  }

  return access;
}
