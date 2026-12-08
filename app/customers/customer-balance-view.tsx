import Link from "next/link";
import type { CustomerBalanceSummary } from "@/app/actions/sales";

type CustomerBalanceViewProps = {
  balance: CustomerBalanceSummary;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const paymentStatusLabels = {
  paid: "Paid",
  partially_paid: "Partially paid",
  unpaid: "Unpaid",
} as const;

function formatSaleNumber(transactionNumber: number) {
  return `SALE-${String(transactionNumber).padStart(6, "0")}`;
}

export default function CustomerBalanceView({
  balance,
}: CustomerBalanceViewProps) {
  return (
    <section
      className="customer-balance"
      aria-labelledby="customer-balance-heading"
    >
      <header className="customer-balance-heading">
        <div>
          <p className="eyebrow">Sales history</p>
          <h2 id="customer-balance-heading">Transaction balances</h2>
        </div>
        <span>{balance.sales.length} transactions</span>
      </header>

      <dl className="customer-balance-totals">
        <div>
          <dt>Total billed</dt>
          <dd>{currency.format(balance.total_billed)}</dd>
        </div>
        <div>
          <dt>Total paid</dt>
          <dd>{currency.format(balance.total_paid)}</dd>
        </div>
        <div className="customer-balance-outstanding">
          <dt>Overall outstanding</dt>
          <dd>{currency.format(balance.outstanding_balance)}</dd>
        </div>
      </dl>

      {balance.sales.length === 0 ? (
        <div className="customer-balance-empty" role="status">
          <h3>No sales transactions</h3>
          <p>This customer does not have any transactions yet.</p>
        </div>
      ) : (
        <div className="customer-balance-table-wrap">
          <table className="customer-balance-table">
            <thead>
              <tr>
                <th scope="col">Transaction</th>
                <th scope="col">Date</th>
                <th scope="col">Sale status</th>
                <th scope="col">Total billed</th>
                <th scope="col">Amount paid</th>
                <th scope="col">Balance due</th>
                <th scope="col">Payment status</th>
              </tr>
            </thead>
            <tbody>
              {balance.sales.map((sale) => (
                <tr key={sale.id}>
                  <td data-label="Transaction">
                    <Link href={`/sales/${sale.id}`}>
                      {formatSaleNumber(sale.transaction_number)}
                    </Link>
                  </td>
                  <td data-label="Date">
                    <time dateTime={sale.created_at}>
                      {new Date(sale.created_at).toLocaleDateString()}
                    </time>
                  </td>
                  <td data-label="Sale status">{sale.status}</td>
                  <td data-label="Total billed">
                    {currency.format(sale.total_amount)}
                  </td>
                  <td data-label="Amount paid">
                    {currency.format(sale.amount_paid)}
                  </td>
                  <td data-label="Balance due">
                    {currency.format(sale.outstanding_balance)}
                  </td>
                  <td data-label="Payment status">
                    <span
                      className={`customer-payment-status customer-payment-${sale.payment_status}`}
                    >
                      {paymentStatusLabels[sale.payment_status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
