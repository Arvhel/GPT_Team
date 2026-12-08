"use client";

import { type FormEvent } from "react";
import { archiveCustomer, restoreCustomer } from "@/app/actions/customers";
import type { CustomerStatus } from "@/utils/supabase/database.types";

type CustomerStatusActionProps = {
  customerId: string;
  customerName: string;
  status: CustomerStatus;
};

export default function CustomerStatusAction({
  customerId,
  customerName,
  status,
}: CustomerStatusActionProps) {
  const isArchived = status === "archived";
  const action = isArchived ? restoreCustomer : archiveCustomer;

  function confirmArchive(event: FormEvent<HTMLFormElement>) {
    if (
      !isArchived &&
      !window.confirm(
        `Archive ${customerName}? The customer record and its history will be kept.`,
      )
    ) {
      event.preventDefault();
    }
  }

  return (
    <form action={action.bind(null, customerId)} onSubmit={confirmArchive}>
      <button
        className={`customer-status-action ${isArchived ? "restore" : "archive"}`}
        type="submit"
      >
        {isArchived ? "Restore" : "Archive"}
      </button>
    </form>
  );
}
