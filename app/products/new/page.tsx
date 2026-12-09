import Link from "next/link";
import { createProduct, getProductCategories } from "@/app/actions/products";
import ProductRecordForm from "@/app/products/product-record-form";
import { requireProductPermission } from "@/utils/supabase/product-access";

type NewProductPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function NewProductPage({
  searchParams,
}: NewProductPageProps) {
  const access = await requireProductPermission("add");
  const [categories, params] = await Promise.all([
    getProductCategories(),
    searchParams,
  ]);
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <main className="products-page">
      <Link className="back-link" href="/products">
        Back to products
      </Link>
      <p className="eyebrow">Product catalog</p>
      <h1>Add a product</h1>
      <p className="intro">Enter the product details and starting stock.</p>
      <ProductRecordForm
        action={createProduct}
        categories={categories}
        canDeleteProducts={access.canDeleteProducts}
        error={error}
      />
    </main>
  );
}
