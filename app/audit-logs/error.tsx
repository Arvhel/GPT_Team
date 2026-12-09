"use client";

import { ModuleError } from "@/app/components/module-states";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ModuleError
      module="Audit Logs"
      href="/dashboard"
      error={error}
      reset={reset}
    />
  );
}
