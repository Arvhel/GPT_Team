import WorkspaceSidebar from "@/app/components/workspace-sidebar";

export default function DepartmentsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="workspace-module-shell">
      <WorkspaceSidebar active="people" />
      <div className="workspace-module-content">{children}</div>
    </div>
  );
}
