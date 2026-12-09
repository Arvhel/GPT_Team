import { notFound } from "next/navigation";
import {
  getCustomerById,
  updateCustomer,
} from "@/app/actions/customers";
import CustomerRecordForm from "@/app/customers/customer-record-form";
import CustomerRecordPage from "@/app/customers/customer-record-page";
import { requireCustomerPermission } from "@/utils/supabase/customer-access";

type EditCustomerPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function EditCustomerPage({
  params,
  searchParams,
}: EditCustomerPageProps) {
  const access = await requireCustomerPermission("edit");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const customer = await getCustomerById(id);

  if (!customer) {
    notFound();
  }

  return (
    <CustomerRecordPage
      backHref={`/customers/${customer.id}`}
      backLabel="Customer profile"
      title="Edit customer"
      description={`Update ${customer.name}’s profile and contact details.`}
    >
      <CustomerRecordForm
        customer={customer}
        action={updateCustomer.bind(null, customer.id)}
        canChangeStatus={access.canDeleteCustomers}
        error={error}
      />
    </CustomerRecordPage>
  );
}
