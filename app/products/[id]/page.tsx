import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductById } from "@/app/actions/products";
import { getProductPriceHistory } from "@/app/actions/product-price-history";
import ProductPriceHistory from "@/app/products/product-price-history";
import ProductStatusAction from "@/app/products/product-status-action";
import { getProductAccess } from "@/utils/supabase/product-access";
import type { ProductStatus } from "@/utils/supabase/database.types";

type ProductDetailsPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    priceMessage?: string | string[];
    priceError?: string | string[];
  }>;
};

function formatStatus(status: ProductStatus) {
  return status.replaceAll("_", " ");
}

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProductDetailsPage({
  params,
  searchParams,
}: ProductDetailsPageProps) {
  const { id } = await params;
  const asOf = new Date().toISOString();
  const [product, priceHistory, access, query] = await Promise.all([
    getProductById(id, asOf),
    getProductPriceHistory(id),
    getProductAccess(),
    searchParams,
  ]);

  if (!product) {
    notFound();
  }

  const currentPriceRecord = priceHistory
    .filter((record) => Date.parse(record.effective_at) <= Date.parse(asOf))
    .reduce<(typeof priceHistory)[number] | null>((current, record) => {
      if (!current) return record;
      const currentTime = Date.parse(current.effective_at);
      const recordTime = Date.parse(record.effective_at);
      return recordTime > currentTime ||
        (recordTime === currentTime &&
          Date.parse(record.created_at) > Date.parse(current.created_at))
        ? record
        : current;
    }, null);

  return (
    <main className="products-page">
      <Link className="back-link" href="/products">
        ← All products
      </Link>
      <header className="products-header product-details-header">
        <div>
          <p className="eyebrow">{product.sku}</p>
          <h1>{product.name}</h1>
          <p className="intro">{product.description || "No description provided."}</p>
        </div>
        <span className={`product-status status-${product.status}`}>
          {formatStatus(product.status)}
        </span>
      </header>

      <dl className="product-details">
        <div>
          <dt>Price</dt>
          <dd>${product.unit_price.toFixed(2)}</dd>
        </div>
        <div>
          <dt>Cost price</dt>
          <dd>
            {product.cost_price === null
              ? "Not set"
              : `$${product.cost_price.toFixed(2)}`}
          </dd>
        </div>
        <div>
          <dt>Stock</dt>
          <dd>{product.stock_quantity}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>
            <time dateTime={product.created_at}>
              {new Date(product.created_at).toLocaleDateString()}
            </time>
          </dd>
        </div>
      </dl>

      <ProductPriceHistory
        productId={product.id}
        records={priceHistory}
        currentPriceHistoryId={currentPriceRecord?.id ?? null}
        asOf={asOf}
        canAddPrices={access.canAddPrices}
        canEditPrices={access.canEditPrices}
        canDeletePrices={access.canDeletePrices}
        defaultEffectiveAt={asOf.slice(0, 16)}
        message={firstParam(query.priceMessage)}
        error={firstParam(query.priceError)}
      />

      {(access.canEditProducts || access.canDeleteProducts) && (
        <div className="product-form-actions">
          {access.canEditProducts && (
            <Link
              className="link-button"
              href={`/products/${product.id}/edit`}
            >
              Edit product
            </Link>
          )}
          {access.canDeleteProducts && (
            <ProductStatusAction
              productId={product.id}
              productName={product.name}
              status={product.status}
            />
          )}
        </div>
      )}
    </main>
  );
}
