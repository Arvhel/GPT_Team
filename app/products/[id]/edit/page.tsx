import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getProductById,
  getProductCategories,
  updateProduct,
} from "@/app/actions/products";
import ProductRecordForm from "@/app/products/product-record-form";
import { requireProductPermission } from "@/utils/supabase/product-access";

type EditProductPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function EditProductPage({
  params,
  searchParams,
}: EditProductPageProps) {
  const access = await requireProductPermission("edit");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const categories = await getProductCategories();
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  return (
    <main className="products-page">
      <Link className="back-link" href={`/products/${product.id}`}>
        Back to product
      </Link>
      <p className="eyebrow">Product catalog</p>
      <h1>Edit product</h1>
      <p className="intro">Update {product.name} and its inventory.</p>
      <ProductRecordForm
        action={updateProduct.bind(null, product.id)}
        categories={categories}
        error={error}
        canDeleteProducts={access.canDeleteProducts}
        product={product}
      />
    </main>
  );
}
