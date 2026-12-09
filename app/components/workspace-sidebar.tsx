import Link from "next/link";

const navigation = [
  { key: "overview", href: "/dashboard", label: "Overview" },
  { key: "people", href: "/people", label: "People & HR" },
  { key: "customers", href: "/customers", label: "Customers" },
  { key: "sales", href: "/sales", label: "Sales" },
  { key: "products", href: "/products", label: "Products" },
  { key: "reports", href: "/reports", label: "Reports" },
] as const;

const auditNavigation = {
  key: "audit-logs",
  href: "/audit-logs",
  label: "Audit Logs",
} as const;

type WorkspaceSection = (typeof navigation)[number]["key"] | "audit-logs";

function NavigationIcon({ section }: { section: WorkspaceSection }) {
  const paths = {
    overview: (
      <>
        <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
        <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
        <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
        <rect x="14" y="14" width="6.5" height="6.5" rx="1" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 2.5 4.5V20" />
      </>
    ),
    customers: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
      </>
    ),
    sales: (
      <>
        <path d="M4 20V11M10 20V5M16 20v-7M22 20H2" />
        <path d="m3 8 6-4 6 6 6-5" />
      </>
    ),
    products: (
      <>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.7 7.5 4.2 7.5-4.2M12 12v8.5" />
      </>
    ),
    reports: (
      <>
        <path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5Z" />
        <path d="M14 3.5V8h4M9 12h6M9 15.5h6" />
      </>
    ),
    "audit-logs": (
      <>
        <path d="M5 4.5h14v15H5z" />
        <path d="M8 8h8M8 11.5h8M8 15h5" />
        <path d="m15.5 16.5 1.5 1.5 3-3" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="workspace-sidebar-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[section]}
    </svg>
  );
}

export default function WorkspaceSidebar({
  active,
  peopleCount,
  isSuperadmin = false,
}: {
  active: WorkspaceSection;
  peopleCount?: number;
  isSuperadmin?: boolean;
}) {
  const navigationItems = isSuperadmin
    ? [...navigation, auditNavigation]
    : navigation;

  return (
    <aside className="workspace-sidebar" aria-label="Workspace navigation">
      <Link
        className="workspace-sidebar-brand"
        href="/dashboard"
        aria-label="HOPE, Inc. dashboard"
      >
        <span className="workspace-sidebar-mark" aria-hidden="true">H</span>
        <span>
          <strong>HOPE, INC.</strong>
          <small>Enterprise workspace</small>
        </span>
      </Link>

      <p className="workspace-sidebar-label">WORKSPACE</p>
      <nav className="workspace-sidebar-nav">
        {navigationItems.map((item) => {
          const isActive = item.key === active;

          return (
            <Link
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "workspace-sidebar-link is-active"
                  : "workspace-sidebar-link"
              }
              href={item.href}
              key={item.key}
            >
              <NavigationIcon section={item.key} />
              <span>{item.label}</span>
              {item.key === "people" && peopleCount !== undefined && (
                <span className="workspace-sidebar-count">{peopleCount}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="workspace-sidebar-note">
        <span aria-hidden="true">✳</span>
        <strong>A little more in sync.</strong>
        <p>Your people, products, and customer work in one place.</p>
      </div>
    </aside>
  );
}
