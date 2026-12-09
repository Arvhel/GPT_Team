import Link from "next/link";
import type { ReactNode } from "react";
import WorkspaceSidebar from "@/app/components/workspace-sidebar";
import "../dashboard/dashboard-theme.css";
import "./customers.css";

type CustomerRecordPageProps = {
  backHref: string;
  backLabel: string;
  title: string;
  description: string;
  children: ReactNode;
};

export default function CustomerRecordPage({
  backHref,
  backLabel,
  title,
  description,
  children,
}: CustomerRecordPageProps) {
  return (
    <main className="customers-app">
      <WorkspaceSidebar active="customers" />
      <section className="customers-main">
        <div className="customers-content customer-form-page">
          <Link className="customer-form-back-link" href={backHref}>
            <span aria-hidden="true">←</span>
            {backLabel}
          </Link>
          <header className="customer-form-heading">
            <span className="customers-eyebrow">CUSTOMER DIRECTORY</span>
            <h1>
              {title}
              <span>.</span>
            </h1>
            <p>{description}</p>
          </header>
          {children}
          <footer className="customers-footer customer-form-footer">
            <span>HOPE, INC. · MADE FOR THE WAY TEAMS REALLY WORK</span>
            <Link href="/customers">Customer workspace</Link>
          </footer>
        </div>
      </section>
    </main>
  );
}
