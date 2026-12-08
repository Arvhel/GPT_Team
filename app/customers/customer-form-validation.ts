import type { CustomerStatus } from "@/utils/supabase/database.types";

export type CustomerFormValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
  status: string;
};

export type CustomerFormField = keyof CustomerFormValues;
export type CustomerFormErrors = Partial<Record<CustomerFormField, string>>;

export const customerStatuses: readonly CustomerStatus[] = [
  "active",
  "archived",
];

export function validateCustomerForm(
  values: CustomerFormValues,
): CustomerFormErrors {
  const errors: CustomerFormErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const address = values.address.trim();

  if (!name) {
    errors.name = "Enter a customer name.";
  } else if (name.length > 200) {
    errors.name = "Customer names must be 200 characters or fewer.";
  }

  if (!email) {
    errors.email = "Enter an email address.";
  } else if (email.length > 254) {
    errors.email = "Email addresses must be 254 characters or fewer.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (phone.length > 30) {
    errors.phone = "Phone numbers must be 30 characters or fewer.";
  }

  if (address.length > 1000) {
    errors.address = "Addresses must be 1,000 characters or fewer.";
  }

  if (!customerStatuses.some((status) => status === values.status)) {
    errors.status = "Choose a valid customer status.";
  }

  return errors;
}
