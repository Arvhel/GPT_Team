import Link from "next/link";
import { getProductAccess } from "@/utils/supabase/product-access";
import { getProducts } from "@/app/actions/products";
import ProductList from "@/app/products/product-list";

type ProductsPageProps = {
  searchParams: Promise<{
    message?: string | string[];
    error?: string | string[];
  }>;
};

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const [params, access] = await Promise.all([
    searchParams,
    getProductAccess(),
  ]);
  const message = firstParam(params.message);
  const error = firstParam(params.error);

  if (!access.canViewProducts) {
    return (
      <main className="products-page">
        <p className="eyebrow">Product management</p>
        <h1>Products</h1>
        <p className="form-message form-error" role="alert">
          You don’t have permission to view products. Contact an administrator
          if you need access.
        </p>
        <Link className="back-link" href="/dashboard">
          ← Back to dashboard
        </Link>
      </main>
    );
  }

  const { products, categories } = await getProducts();

  return (
    <ProductList
      products={products}
      categories={categories}
      canAddProducts={access.canAddProducts}
      canEditProducts={access.canEditProducts}
      message={message}
      error={error}
    />
  );
}
