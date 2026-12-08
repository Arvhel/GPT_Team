import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getCustomerById,
  updateCustomer,
} from "@/app/actions/customers";
import CustomerRecordForm from "@/app/customers/customer-record-form";
import { requireCustomerManager } from "@/utils/supabase/customer-access";

type EditCustomerPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function EditCustomerPage({
  params,
  searchParams,
}: EditCustomerPageProps) {
  await requireCustomerManager();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const customer = await getCustomerById(id);

  if (!customer) {
    notFound();
  }

  return (
    <main className="hrm-page">
      <Link
        className="hrm-back-link back-link"
        href={`/customers/${customer.id}`}
      >
        ← Customer profile
      </Link>
      <p className="eyebrow">Customer directory</p>
      <h1>Edit customer</h1>
      <p className="intro">Update {customer.name}’s profile and contact details.</p>
      <CustomerRecordForm
        customer={customer}
        action={updateCustomer.bind(null, customer.id)}
        error={error}
      />
    </main>
  );
}
