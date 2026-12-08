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

  if (!access.canManageProducts) {
    return (
      <main className="products-page">
        <p className="eyebrow">Product management</p>
        <h1>Products</h1>
        <p className="form-message form-error" role="alert">
          You don’t have permission to manage products. Contact an administrator
          if you need access.
        </p>
        <Link className="back-link" href="/dashboard">
          ← Back to dashboard
        </Link>
      </main>
    );
  }

  const { products, categories } = await getProducts();
  const metadataName = access.user.user_metadata.full_name;
  const metadataFullName =
    typeof metadataName === "string" ? metadataName.trim() : "";
  const accountEmail = access.user.email ?? "Signed in";
  const emailName = accountEmail.includes("@")
    ? accountEmail.slice(0, accountEmail.indexOf("@"))
    : accountEmail;
  const fallbackName = emailName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const accountName =
    (metadataFullName && metadataFullName !== "Development User"
      ? metadataFullName
      : "") ||
    fallbackName ||
    accountEmail;
  const initialsSource = accountName.includes("@")
    ? accountName.slice(0, accountName.indexOf("@")).replace(/[._-]+/g, " ")
    : accountName;
  const accountInitials =
    initialsSource
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U";

  return (
    <ProductList
      products={products}
      categories={categories}
      canManageProducts={access.canManageProducts}
      account={{
        name: accountName,
        email: accountEmail,
        initials: accountInitials,
      }}
      message={message}
      error={error}
    />
  );
}
