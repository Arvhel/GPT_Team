"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import type {
  ManagedProduct,
  ProductCategory,
} from "@/app/actions/products";
import type { ProductStatus } from "@/utils/supabase/database.types";

type ProductFilter = "all" | ProductStatus;
type IconName =
  | "grid"
  | "box"
  | "people"
  | "chart"
  | "search"
  | "plus"
  | "down"
  | "sparkle"
  | "refresh"
  | "close"
  | "leaf";

type ProductListProps = {
  products: ManagedProduct[];
  categories: ProductCategory[];
  canManageProducts: boolean;
  message?: string;
  error?: string;
};

const productStatuses: readonly ProductStatus[] = [
  "active",
  "draft",
  "out_of_stock",
  "archived",
];
const artVariants = ["clay", "sage", "lilac", "butter", "blue"] as const;
const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

const messages: Record<string, string> = {
  saved: "Product saved. Sales options now reflect the current catalog and stock.",
  created: "Product created successfully.",
  updated: "Product updated successfully.",
  archived: "Product archived.",
};

const errors: Record<string, string> = {
  forbidden: "You don’t have permission to manage products.",
  "invalid-input": "Check the product name, SKU, price, stock, and status, then try again.",
  "sku-exists": "That SKU is already in use. Choose a unique SKU.",
  "save-failed": "The product could not be saved. Please try again.",
  "not-found": "This product could not be found. Refresh the catalog and try again.",
};

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    box: (
      <>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v8.5" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.5V20" />
      </>
    ),
    chart: (
      <>
        <path d="M4 20V11M10 20V5M16 20v-7M22 20H2" />
        <path d="m3 8 6-4 6 6 6-5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    down: <path d="m7 10 5 5 5-5" />,
    sparkle: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.5 9A7 7 0 0 1 17 6.5L20 12M4 12l3 5.5A7 7 0 0 0 18.5 15" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    leaf: (
      <>
        <path d="M20 4C10 4 5 7.5 5 14a6 6 0 0 0 6 6c6.5 0 9-6 9-16Z" />
        <path d="M4 21c2-5 5-8 11-11" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="product-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function formatStatus(status: ProductStatus) {
  return status.replaceAll("_", " ");
}

export default function ProductList({
  products,
  categories,
  canManageProducts,
  message,
  error,
}: ProductListProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductFilter>("active");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const searchTerm = search.trim().toLowerCase();

  const visibleProducts = useMemo(
    () =>
      products.filter((product) => {
        const categoryName = product.category_name ?? "uncategorized";
        const matchesSearch =
          !searchTerm ||
          [
            product.name,
            product.sku,
            product.description,
            categoryName,
          ].some((value) => value?.toLowerCase().includes(searchTerm));
        const matchesStatus =
          statusFilter === "all" || product.status === statusFilter;
        const matchesCategory =
          categoryFilter === "all" ||
          (categoryFilter === "uncategorized"
            ? product.category_id === null
            : product.category_id === categoryFilter);

        return matchesSearch && matchesStatus && matchesCategory;
      }),
    [products, searchTerm, statusFilter, categoryFilter],
  );

  const activeCount = products.filter(
    (product) => product.status === "active",
  ).length;
  const archivedCount = products.filter(
    (product) => product.status === "archived",
  ).length;
  const outOfStockCount = products.filter(
    (product) => product.status === "out_of_stock",
  ).length;
  const latestUpdate = products.reduce(
    (latest, product) => Math.max(latest, Date.parse(product.updated_at)),
    0,
  );
  const hasFilters =
    Boolean(search.trim()) ||
    statusFilter !== "active" ||
    categoryFilter !== "all";

  function clearFilters() {
    setSearch("");
    setStatusFilter("active");
    setCategoryFilter("all");
  }

  return (
    <main className="products-app">
      <aside className="products-sidebar">
        <Link className="products-brand" href="/" aria-label="Hope home">
          <span className="products-mark">
            <Icon name="leaf" />
          </span>
          <span>
            hope<span>, inc.</span>
          </span>
        </Link>
        <div className="sidebar-workspace">
          <span className="workspace-avatar">H</span>
          <span>
            <b>Hope Studio</b>
            <small>Workspace</small>
          </span>
          <Icon name="down" />
        </div>
        <span className="sidebar-label">YOUR WORKSPACE</span>
        <nav className="products-nav" aria-label="Workspace navigation">
          <Link href="/dashboard">
            <Icon name="grid" />
            Overview
          </Link>
          <Link className="active" href="/products" aria-current="page">
            <Icon name="box" />
            Products
            <span className="nav-count">{products.length}</span>
          </Link>
          <Link href="/people">
            <Icon name="people" />
            People
          </Link>
          <Link href="/sales">
            <Icon name="chart" />
            Sales
          </Link>
          <Link href="/customers">
            <Icon name="sparkle" />
            Customers
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span>✳</span>
            <b>A thoughtful catalog makes every handoff easier.</b>
            <p>Keep product details and inventory in sync with your team.</p>
          </div>
          <Link href="/" className="sidebar-back">
            ← Back to Hope home
          </Link>
        </div>
      </aside>

      <section className="products-main">
        <header className="products-topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <i>/</i>
            <b>Product management</b>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">CATALOG AND INVENTORY</span>
            <span className="topbar-avatar">H</span>
          </div>
        </header>

        <div className="products-content">
          <div className="products-heading">
            <div>
              <span className="products-eyebrow">
                THE DETAILS BEHIND EVERY GOOD DELIVERY
              </span>
              <h1>
                Product management<span className="heading-period">.</span>
              </h1>
              <p>Search and organize the products your team works with.</p>
            </div>
            {canManageProducts && (
              <Link
                className="products-primary-button add-product-button"
                href="/products/new"
              >
                <Icon name="plus" />
                Add product
              </Link>
            )}
          </div>

          {message && messages[message] && (
            <p className="form-message form-notice" role="status">
              {messages[message]}
            </p>
          )}
          {error && errors[error] && (
            <p className="form-message form-error" role="alert">
              {errors[error]}
            </p>
          )}

          <section className="products-overview" aria-label="Product overview">
            <article className="overview-card overview-total">
              <span>
                REGISTERED PRODUCTS <i>✳</i>
              </span>
              <strong>{products.length.toString().padStart(2, "0")}</strong>
              <small>In the catalog</small>
              <b className="overview-decoration" aria-hidden="true">
                01
              </b>
            </article>
            <article className="overview-card">
              <span>ACTIVE CATALOG</span>
              <strong>{activeCount.toString().padStart(2, "0")}</strong>
              <small>
                <i className="overview-dot dot-green" />
                Available products
              </small>
            </article>
            <article className="overview-card">
              <span>ARCHIVED</span>
              <strong>{archivedCount.toString().padStart(2, "0")}</strong>
              <small>Not shown in the active view</small>
            </article>
            <article className="overview-card overview-value">
              <span>INVENTORY ATTENTION</span>
              <strong>{outOfStockCount.toString().padStart(2, "0")}</strong>
              <small>Marked out of stock</small>
              <i className="value-spark" aria-hidden="true">
                ⌁
              </i>
            </article>
          </section>

          <section
            className="product-list-section"
            aria-labelledby="product-list-title"
          >
            <div className="list-heading">
              <div>
                <span className="products-eyebrow">
                  YOUR CATALOG, CLEAR AT A GLANCE
                </span>
                <h2 id="product-list-title">
                  Product list <span>{visibleProducts.length}</span>
                </h2>
              </div>
              <button
                className="text-refresh"
                type="button"
                onClick={() => router.refresh()}
              >
                <Icon name="refresh" />
                Refresh list
              </button>
            </div>

            <div className="product-toolbar">
              <label className="product-search">
                <Icon name="search" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, SKU, description, or category"
                  aria-label="Search products by name, SKU, description, or category"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear product search"
                    onClick={() => setSearch("")}
                  >
                    <Icon name="close" />
                  </button>
                )}
              </label>
              <div className="toolbar-filters">
                <label className="filter-select">
                  <span className="visually-hidden">Filter products by status</span>
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as ProductFilter)
                    }
                  >
                    <option value="active">Active products</option>
                    <option value="all">All statuses</option>
                    {productStatuses
                      .filter((status) => status !== "active")
                      .map((status) => (
                        <option key={status} value={status}>
                          {formatStatus(status)}
                        </option>
                      ))}
                  </select>
                  <Icon name="down" />
                </label>
                <label className="filter-select">
                  <span className="visually-hidden">
                    Filter products by category
                  </span>
                  <select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                  >
                    <option value="all">All categories</option>
                    <option value="uncategorized">Uncategorized</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <Icon name="down" />
                </label>
                {hasFilters && (
                  <button
                    className="products-secondary-button"
                    type="button"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {products.length === 0 ? (
              <div className="product-state-panel">
                <span className="state-illustration">
                  <Icon name="box" />
                </span>
                <h3>No products in the catalog yet.</h3>
                <p>Add a product to start building your catalog.</p>
                {canManageProducts && (
                  <Link className="products-primary-button" href="/products/new">
                    <Icon name="plus" />
                    Add product
                  </Link>
                )}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="product-state-panel">
                <span className="state-illustration">
                  <Icon name="search" />
                </span>
                <h3>No products match these filters.</h3>
                <p>Try a different search or update your selected filters.</p>
                <div className="product-empty-actions">
                  {statusFilter === "active" && archivedCount > 0 && (
                    <button
                      className="products-secondary-button"
                      type="button"
                      onClick={() => setStatusFilter("archived")}
                    >
                      View archived products
                    </button>
                  )}
                  {hasFilters && (
                    <button
                      className="products-primary-button"
                      type="button"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="product-table-wrap">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th scope="col">Product / SKU</th>
                      <th scope="col">Category</th>
                      <th scope="col">Unit price</th>
                      <th scope="col">Cost price</th>
                      <th scope="col">Stock</th>
                      <th scope="col">Status</th>
                      <th scope="col">Updated</th>
                      <th scope="col">
                        <span className="visually-hidden">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map((product, index) => (
                      <tr key={product.id}>
                        <td data-label="Product / SKU">
                          <Link
                            className="product-name-button"
                            href={`/products/${product.id}`}
                          >
                            <span
                              className={`product-art product-art-${artVariants[index % artVariants.length]}`}
                            >
                              <Icon name="box" />
                            </span>
                            <span className="product-name-copy">
                              <b>{product.name}</b>
                              <small>{product.sku}</small>
                            </span>
                          </Link>
                        </td>
                        <td data-label="Category">
                          <span className="category-name">
                            {product.category_name ?? "Uncategorized"}
                          </span>
                        </td>
                        <td className="product-price" data-label="Unit price">
                          {currencyFormatter.format(product.unit_price)}
                        </td>
                        <td data-label="Cost price">
                          {product.cost_price === null
                            ? "—"
                            : currencyFormatter.format(product.cost_price)}
                        </td>
                        <td data-label="Stock">
                          <strong className="stock-value">
                            {product.stock_quantity.toLocaleString()}
                          </strong>
                          <small className="stock-unit">units</small>
                        </td>
                        <td data-label="Status">
                          <span
                            className={`product-status status-${product.status}`}
                          >
                            <i />
                            {formatStatus(product.status)}
                          </span>
                        </td>
                        <td className="updated-cell" data-label="Updated">
                          <time dateTime={product.updated_at}>
                            {dateFormatter.format(new Date(product.updated_at))}
                          </time>
                        </td>
                        <td data-label="Actions">
                          <div className="product-row-actions">
                            <Link href={`/products/${product.id}`}>View</Link>
                            {canManageProducts && (
                              <Link href={`/products/${product.id}/edit`}>
                                Edit
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {visibleProducts.length > 0 && (
              <div className="table-foot">
                <span>
                  Showing <b>{visibleProducts.length}</b> of{" "}
                  <b>{products.length}</b> products
                </span>
                <span>
                  {latestUpdate
                    ? `Latest update ${dateFormatter.format(new Date(latestUpdate))}`
                    : "Catalog ready"}
                </span>
              </div>
            )}
          </section>

          <footer className="products-footer">
            <span>HOPE, INC. &nbsp;·&nbsp; MADE FOR THE WAY TEAMS REALLY WORK</span>
            <Link href="/">
              A little more in sync <Icon name="leaf" />
            </Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
