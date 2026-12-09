import Link from "next/link";
import { getSaleCreationOptions } from "@/app/actions/sales";
import SaleForm from "./SaleForm";

export default async function NewSalePage() {
  const { customers, products, salespeople } =
    await getSaleCreationOptions();
  const transactionDate = new Date().toISOString().slice(0, 10);

  return (
    <main className="hrm-page sales-page">
      <Link className="hrm-back-link back-link" href="/sales">
        ← All sales
      </Link>
      <p className="eyebrow">Sales</p>
      <h1>Create a sale</h1>
      <p className="intro">
        Select a customer and add products to create a transaction.
      </p>
      <SaleForm
        customers={customers}
        products={products}
        salespeople={salespeople}
        transactionDate={transactionDate}
      />
    </main>
  );
}
