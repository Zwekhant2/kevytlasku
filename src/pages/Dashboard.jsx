import { isOutstanding } from '../lib/receivables'
import { Link } from 'react-router-dom'
import InvoiceTable from '../components/InvoiceTable'
import { useMemo } from 'react'
import { useInvoices } from '../context/InvoiceContext'
import { useCountUp } from '../hooks/useCountUp'
import { invoiceTotals, monthlyTotals } from '../lib/calc'
import { formatCurrency, formatMonthLabel, isSameMonth } from '../lib/format'
import SummaryCard from '../components/SummaryCard'
import RevenueChart from '../components/RevenueChart'
import ErrorMessage from '../components/ErrorMessage'

const STATUS_ORDER = ['draft', 'sent', 'paid', 'overdue']

export default function Dashboard() {
  const { invoices, loading, error, refresh } = useInvoices()

  const summary = useMemo(() => {
    const counts = { draft: 0, sent: 0, paid: 0, overdue: 0 }
    let outstanding = 0
    let paidThisMonth = 0

    for (const invoice of invoices) {
      counts[invoice.status] = (counts[invoice.status] ?? 0) + 1
      const { gross } = invoiceTotals(invoice)

      if (isOutstanding(invoice)) {
        outstanding += gross
      }
      // Paid-this-month is approximated from issueDate, since the data model
      // doesn't track a separate "paid on" date — see the README.
      if (invoice.status === 'paid' && isSameMonth(invoice.issueDate)) {
        paidThisMonth += gross
      }
    }

    return { counts, outstanding, paidThisMonth }
  }, [invoices])

  const recent = useMemo(() => [...invoices]
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
    .slice(0, 5), [invoices])

  const monthly = useMemo(() => monthlyTotals(invoices), [invoices])

  // Hooks must run unconditionally every render, so these sit above the
  // loading/error early returns below — each is a fixed, named value rather
  // than a loop over STATUS_ORDER, since calling a hook inside a .map() is
  // an easy way to break the rules of hooks even when the array length
  // never changes.
  const animatedOutstanding = useCountUp(summary.outstanding)
  const animatedPaidThisMonth = useCountUp(summary.paidThisMonth)
  const animatedCounts = {
    draft: useCountUp(summary.counts.draft),
    sent: useCountUp(summary.counts.sent),
    paid: useCountUp(summary.counts.paid),
    overdue: useCountUp(summary.counts.overdue),
  }

  if (error) {
    return <ErrorMessage message={`Couldn't load invoices: ${error}`} onRetry={refresh} />
  }

  return (
    <section className="page-enter">
      <h1>Dashboard</h1>

      {loading ? (
        <>
          <div className="hero-balance hero-balance--skeleton skeleton" aria-hidden="true" />
          <div className="revenue-chart-card revenue-chart-card--skeleton skeleton" aria-hidden="true" />
          <div className="summary-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="summary-card" key={i} aria-hidden="true">
                <div className="skeleton skeleton-text" style={{ width: '60%', height: 12 }} />
                <div className="skeleton skeleton-text" style={{ width: '80%', height: 26, marginTop: 10 }} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="overview">
            <div className="hero-balance">
              <svg className="waves" viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true">
                {Array.from({ length: 28 }, (_, i) => (
                  <path key={i} d={`M100 260 C350 ${260-i*4} 220 ${150-i*7} 430 ${120-i*7}`} />
                ))}
              </svg>
              <p className="hero-balance-label">Outstanding</p>
              <p className="hero-balance-value">{formatCurrency(animatedOutstanding)}</p>
              <Link className="hero-balance-hint" to="/receivables">Review receivables →</Link>
              <div className="hero-balance-stats">
                <span>Paid · issued in {formatMonthLabel()}</span>
                <strong>{formatCurrency(animatedPaidThisMonth)}</strong>
              </div>
            </div>
            <RevenueChart months={monthly} />
          </div>

          <div className="summary-grid">
            {STATUS_ORDER.map((status) => (
              <SummaryCard
                key={status}
                status={status}
                value={Math.round(animatedCounts[status])}
              />
            ))}
          </div>
          <div className="recent-header">
            <h2>Recent invoices</h2>
            <Link to="/invoices">View all →</Link>
          </div>
          {recent.length ? <InvoiceTable invoices={recent} /> : (
            <p>No invoices yet. <Link to="/invoices/new">Create your first invoice</Link></p>
          )}
        </>
      )}
    </section>
  )
}
