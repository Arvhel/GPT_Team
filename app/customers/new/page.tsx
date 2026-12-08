import { createCustomer } from "@/app/actions/customers";
import CustomerRecordForm from "@/app/customers/customer-record-form";
import CustomerRecordPage from "@/app/customers/customer-record-page";
import { requireCustomerManager } from "@/utils/supabase/customer-access";

type NewCustomerPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function NewCustomerPage({
  searchParams,
}: NewCustomerPageProps) {
  await requireCustomerManager();
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <CustomerRecordPage
      backHref="/customers"
      backLabel="All customers"
      title="Add a customer"
      description="Enter the customer’s profile and contact details."
    >
      <CustomerRecordForm action={createCustomer} error={error} />
    </CustomerRecordPage>
  );
}
