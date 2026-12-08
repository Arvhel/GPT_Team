"use client";

import { type FormEvent } from "react";
import {
  archiveCustomer,
  restoreCustomer,
} from "@/app/actions/customers";
import type { CustomerStatus } from "@/utils/supabase/database.types";

type CustomerStatusActionProps = {
  customerId: string;
  customerName: string;
  status: CustomerStatus;
  variant?: "inline" | "button";
};

export default function CustomerStatusAction({
  customerId,
  customerName,
  status,
  variant = "inline",
}: CustomerStatusActionProps) {
  const isArchived = status === "archived";
  const action = isArchived
    ? restoreCustomer.bind(null, customerId)
    : archiveCustomer.bind(null, customerId);

  function confirmStatusChange(event: FormEvent<HTMLFormElement>) {
    const confirmation = isArchived
      ? `Restore ${customerName} to the active customer list?`
      : `Archive ${customerName}? You can restore this customer later.`;

    if (!window.confirm(confirmation)) {
      event.preventDefault();
    }
  }

  const buttonClass =
    variant === "inline"
      ? `customer-inline-action customer-${isArchived ? "restore" : "archive"}-action`
      : `customer-status-action-button ${isArchived ? "restore" : "archive"}`;
  const buttonLabel = isArchived ? "Restore" : "Archive";

  return (
    <form action={action} onSubmit={confirmStatusChange}>
      <button className={buttonClass} type="submit">
        {variant === "inline" ? buttonLabel : `${buttonLabel} customer`}
      </button>
    </form>
  );
}
