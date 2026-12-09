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
    return (
      <CustomerList
        customers={[]}
        canAddCustomers
        canEditCustomers
        canDeleteCustomers
      />
    );
  }

  const access = await getCustomerAccess();
  const error = firstValue(query.error);
  if (!access.canViewCustomers) {
    return (
      <CustomerList
        customers={[]}
        canAddCustomers={false}
        canEditCustomers={false}
        canDeleteCustomers={false}
        error={error ?? "forbidden-view"}
        message={firstValue(query.message)}
      />
    );
  }

  const customerData = await getCustomers();

  return (
    <CustomerList
      customers={customerData.customers}
      canAddCustomers={access.canAddCustomers}
      canEditCustomers={access.canEditCustomers}
      canDeleteCustomers={access.canDeleteCustomers}
      setupPending={customerData.setupPending}
      error={error}
      message={firstValue(query.message)}
    />
  );
}
