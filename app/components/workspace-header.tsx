"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { logout } from "@/app/actions/auth";

const modules = [
  { href: "/products", label: "Products" },
  { href: "/people", label: "People / HR" },
  { href: "/customers", label: "Customers" },
  { href: "/sales", label: "Sales" },
];

type WorkspaceAccount =
  | { status: "loading" | "signed-out" | "error" }
  | { status: "signed-in"; email: string; name: string; initials: string };

function getSignedInAccount(
  user: User,
): Extract<WorkspaceAccount, { status: "signed-in" }> {
  const email = user.email ?? "Signed in";
  const metadataName =
    typeof user.user_metadata.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata.name === "string"
        ? user.user_metadata.name.trim()
        : "";
  const emailName = email.includes("@")
    ? email.slice(0, email.indexOf("@"))
    : email;
  const fallbackName = emailName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const name =
    metadataName && metadataName !== "Development User"
      ? metadataName
      : fallbackName || email;
  const initialsSource = name.includes("@")
    ? name.slice(0, name.indexOf("@")).replace(/[._-]+/g, " ")
    : name;
  const initials =
    initialsSource
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U";

  return { status: "signed-in", email, name, initials };
}

function getWorkspaceContext(pathname: string) {
  const [section, recordId, action] = pathname.split("/").filter(Boolean);

  switch (section) {
    case "dashboard":
      return { label: "Overview", kicker: "WORKSPACE OVERVIEW" };
    case "products":
      if (recordId === "new") {
        return { label: "Add product", kicker: "CATALOG AND INVENTORY" };
      }
      if (action === "edit") {
        return { label: "Edit product", kicker: "CATALOG AND INVENTORY" };
      }
      if (recordId) {
        return { label: "Product details", kicker: "CATALOG AND INVENTORY" };
      }
      return { label: "Product management", kicker: "CATALOG AND INVENTORY" };
    case "customers":
      if (recordId === "new") {
        return { label: "Add customer", kicker: "CUSTOMER RELATIONSHIPS" };
      }
      if (action === "edit") {
        return { label: "Edit customer", kicker: "CUSTOMER RELATIONSHIPS" };
      }
      if (recordId) {
        return { label: "Customer profile", kicker: "CUSTOMER RELATIONSHIPS" };
      }
      return { label: "Customer management", kicker: "CUSTOMER RELATIONSHIPS" };
    case "sales":
      if (recordId === "new") {
        return { label: "Create sale", kicker: "SALES AND TRANSACTIONS" };
      }
      if (recordId) {
        return { label: "Sale details", kicker: "SALES AND TRANSACTIONS" };
      }
      return { label: "Sales", kicker: "SALES AND TRANSACTIONS" };
    case "people":
      return { label: "People & culture", kicker: "PEOPLE AND CULTURE" };
    case "employees":
      if (recordId === "new") {
        return { label: "Add employee", kicker: "PEOPLE AND CULTURE" };
      }
      if (action === "edit") {
        return { label: "Edit employee", kicker: "PEOPLE AND CULTURE" };
      }
      if (recordId) {
        return { label: "Employee profile", kicker: "PEOPLE AND CULTURE" };
      }
      return { label: "Employee directory", kicker: "PEOPLE AND CULTURE" };
    case "departments":
      return { label: "Departments", kicker: "PEOPLE AND CULTURE" };
    default:
      return { label: "Workspace", kicker: "HOPE, INC." };
  }
}

export default function WorkspaceHeader() {
  const pathname = usePathname();
  const [account, setAccount] = useState<WorkspaceAccount>({ status: "loading" });
  const isWorkspace = [
    "/products",
    "/people",
    "/employees",
    "/departments",
    "/customers",
    "/sales",
    "/dashboard",
  ].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const context = getWorkspaceContext(pathname);

  useEffect(() => {
    if (!isWorkspace) return;

    const supabase = createClient();
    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAccount(
        session?.user
          ? getSignedInAccount(session.user)
          : { status: "signed-out" },
      );
    });

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error("[workspace-header] Unable to check the current session.", error);
        setAccount({ status: "error" });
        return;
      }
      setAccount(
        data.user
          ? getSignedInAccount(data.user)
          : { status: "signed-out" },
      );
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [isWorkspace]);

  if (!isWorkspace) return null;

  return (
    <>
      <header className="workspace-header">
        <Link className="workspace-brand" href="/dashboard" aria-label="HOPE, Inc. dashboard">
          hope<span>, inc.</span>
        </Link>
        <nav className="workspace-nav" aria-label="Main navigation">
          {modules.map((module) => {
            const active =
              pathname === module.href ||
              pathname.startsWith(`${module.href}/`) ||
              (module.href === "/people" &&
                (pathname === "/employees" || pathname.startsWith("/employees/")));
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={active ? "workspace-nav-link is-active" : "workspace-nav-link"}
                href={module.href}
                key={module.href}
              >
                {module.label}
              </Link>
            );
          })}
          <Link
            aria-current={pathname.startsWith("/departments") ? "page" : undefined}
            className={
              pathname.startsWith("/departments")
                ? "workspace-nav-link is-active"
                : "workspace-nav-link"
            }
            href="/departments"
          >
            Departments
          </Link>
        </nav>
        <div className="workspace-account">
          <span
            className={`workspace-account-indicator is-${account.status}`}
            aria-hidden="true"
          />
          <span className="workspace-account-label">
            {account.status === "signed-in"
              ? account.email
              : account.status === "signed-out"
                ? "Not signed in"
                : account.status === "error"
                  ? "Session unavailable"
                  : "Checking session"}
          </span>
          {account.status === "signed-in" ? (
            <form action={logout}>
              <button className="workspace-account-action" type="submit">
                Sign out
              </button>
            </form>
          ) : account.status === "signed-out" ? (
            <Link className="workspace-account-action" href="/login">
              Sign in
            </Link>
          ) : null}
        </div>
      </header>
      <div className="workspace-context-bar">
        <nav className="workspace-context-breadcrumb" aria-label="Breadcrumb">
          <Link href="/dashboard">Workspace</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{context.label}</span>
        </nav>
        <div className="workspace-context-profile">
          <span className="workspace-context-kicker">{context.kicker}</span>
          <span className="workspace-context-identity">
            <span className="workspace-context-copy">
              <strong>
                {account.status === "signed-in"
                  ? account.name
                  : account.status === "signed-out"
                    ? "Not signed in"
                    : account.status === "error"
                      ? "Session unavailable"
                      : "Checking session"}
              </strong>
              <small>{account.status === "signed-in" ? account.email : "Hope workspace"}</small>
            </span>
            <span className="workspace-context-avatar" aria-hidden="true">
              {account.status === "signed-in" ? account.initials : "H"}
            </span>
          </span>
        </div>
      </div>
    </>
  );
}
