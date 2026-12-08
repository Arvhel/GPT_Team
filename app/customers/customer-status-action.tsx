"use client";

import {
  archiveCustomer,
  restoreCustomer,
} from "@/app/actions/customers";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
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

  const buttonClass =
    variant === "inline"
      ? `customer-inline-action customer-${isArchived ? "restore" : "archive"}-action`
      : `customer-status-action-button ${isArchived ? "restore" : "archive"}`;
  const buttonLabel = isArchived ? "Restore" : "Archive";

  return (
    <RecordActionConfirmation
      action={action}
      triggerClassName={buttonClass}
      triggerLabel={variant === "inline" ? buttonLabel : `${buttonLabel} customer`}
      title={`${isArchived ? "Restore" : "Archive"} this customer?`}
      description={
        isArchived
          ? `${customerName} will return to the active customer list.`
          : `${customerName} will be moved out of the active customer list. You can restore this customer later.`
      }
      confirmLabel={`${isArchived ? "Restore" : "Archive"} customer`}
    />
  );
}
