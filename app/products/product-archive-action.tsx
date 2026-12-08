"use client";

import { deleteOrArchiveProduct } from "@/app/actions/products";
import RecordActionConfirmation from "@/app/components/record-action-confirmation";

export default function ProductArchiveAction({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  return (
    <RecordActionConfirmation
      action={deleteOrArchiveProduct.bind(null, productId)}
      triggerClassName="danger-button"
      triggerLabel="Archive product"
      title="Archive this product?"
      description={`${productName} will be removed from the active catalog. You can restore it later by changing its status.`}
      confirmLabel="Archive product"
    />
  );
}
