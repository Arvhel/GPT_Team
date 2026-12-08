import { getCustomers } from "@/app/actions/customers";
import CustomerList from "@/app/customers/customer-list";
import { getCustomerAccess } from "@/utils/supabase/customer-access";

type CustomersPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
    preview?: string | string[];
  }>;
};

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const query = await searchParams;

  if (process.env.NODE_ENV === "development" && query.preview === "empty") {
    return <CustomerList customers={[]} canManageCustomers />;
  }

  const [customerData, access] = await Promise.all([
    getCustomers(),
    getCustomerAccess(),
  ]);

  return (
    <CustomerList
      customers={customerData.customers}
      canManageCustomers={access.canManageCustomers}
      setupPending={customerData.setupPending}
      error={firstValue(query.error)}
      message={firstValue(query.message)}
    />
  );
}
