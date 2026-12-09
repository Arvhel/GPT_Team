"use client";

import { archiveProduct, restoreProduct } from "@/app/actions/products";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";
import type { ProductStatus } from "@/utils/supabase/database.types";

export default function ProductStatusAction({
  productId,
  productName,
  status,
}: {
  productId: string;
  productName: string;
  status: ProductStatus;
}) {
  const isArchived = status === "archived";

  return (
    <RecordActionConfirmation
      action={(isArchived ? restoreProduct : archiveProduct).bind(
        null,
        productId,
      )}
      triggerClassName={isArchived ? "secondary-button" : "danger-button"}
      triggerLabel={isArchived ? "Restore product" : "Archive product"}
      title={`${isArchived ? "Restore" : "Archive"} this product?`}
      description={
        isArchived
          ? `${productName} will return to the active product list.`
          : `${productName} will be removed from the active catalog. You can restore it later.`
      }
      confirmLabel={`${isArchived ? "Restore" : "Archive"} product`}
    />
  );
}
