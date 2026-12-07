import { getCustomers } from "@/app/actions/customers";
import CustomerList from "@/app/customers/customer-list";
import { getCustomerAccess } from "@/utils/supabase/customer-access";

export default async function CustomersPage() {
  const [customers, access] = await Promise.all([
    getCustomers(),
    getCustomerAccess(),
  ]);

  return (
    <CustomerList
      customers={customers}
      canManageCustomers={access.canManageCustomers}
    />
  );
}
