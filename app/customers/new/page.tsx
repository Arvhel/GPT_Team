import Link from "next/link";
import { createCustomer } from "@/app/actions/customers";
import CustomerRecordForm from "@/app/customers/customer-record-form";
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
    <main className="hrm-page">
      <Link className="hrm-back-link back-link" href="/customers">
        ← All customers
      </Link>
      <p className="eyebrow">Customer directory</p>
      <h1>Add a customer</h1>
      <p className="intro">Enter the customer’s profile and contact details.</p>
      <CustomerRecordForm action={createCustomer} error={error} />
    </main>
  );
}
