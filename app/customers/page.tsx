import { getCustomers } from "@/app/actions/customers";
import CustomerList from "@/app/customers/customer-list";
import { getCustomerAccess } from "@/utils/supabase/customer-access";

type CustomersPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
  }>;
};

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const [customers, access, query] = await Promise.all([
    getCustomers(),
    getCustomerAccess(),
    searchParams,
  ]);

  return (
    <CustomerList
      customers={customers}
      canManageCustomers={access.canManageCustomers}
      error={firstValue(query.error)}
      message={firstValue(query.message)}
    />
  );
}
