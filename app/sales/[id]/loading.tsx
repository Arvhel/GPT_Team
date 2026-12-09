export default function SaleDetailsLoading() {
  return (
    <main className="hrm-page sales-page">
      <section
        className="sale-payments sale-payment-loading"
        aria-labelledby="sale-payments-loading-heading"
        aria-busy="true"
      >
        <p className="eyebrow">Transaction settlement</p>
        <h2 id="sale-payments-loading-heading">Payments</h2>
        <p role="status">Loading payment history…</p>
      </section>
    </main>
  );
}
