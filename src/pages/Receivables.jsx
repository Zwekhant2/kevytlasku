import { Link, useSearchParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import { useInvoices } from '../context/InvoiceContext'
import { receivables, toCsv } from '../lib/receivables'
import { formatCurrency, formatDate, todayIso } from '../lib/format'

function download(group, today) {
  const file = new Blob(['\uFEFF', toCsv(group.items)], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = `receivables-${group.id}-${today}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function Receivables() {
  const { invoices, loading, error, refresh } = useInvoices()
  const [params, setParams] = useSearchParams()
  if (loading) return <p role="status">Loading receivables…</p>
  if (error) return <ErrorMessage message={error} onRetry={refresh} />

  const today = todayIso()
  const groups = receivables(invoices, today)
  const selected = groups.find(group => group.id === params.get('age')) ?? groups[0]

  return (
    <section className="page-enter">
      <Link className="back-link" to="/">← Dashboard</Link>
      <div className="report-heading">
        <h1>Receivables</h1>
        <button className="button" disabled={!selected.items.length} onClick={() => download(selected, today)}>
          Export CSV
        </button>
      </div>
      <p className="report-note">Open invoices as of {formatDate(today)}. Days late are calculated from the due date, even if the status still says Sent.</p>
      <div className="age-groups" role="group" aria-label="Filter by days late">
        {groups.map(group => (
          <button key={group.id} aria-pressed={group === selected}
            onClick={() => setParams(group.id === 'all' ? {} : { age: group.id })}>
            {group.label}
            <strong>{formatCurrency(group.cents / 100)}</strong>
          </button>
        ))}
      </div>
      <h2 className="report-count" aria-live="polite">
        {selected.label} · {selected.items.length} {selected.items.length === 1 ? 'invoice' : 'invoices'}
      </h2>
      {!selected.items.length && <p>No open invoices in this group.</p>}
      {selected.items.map(({ invoice, cents, days }) => (
        <Link key={invoice.id} className="receivable" to={`/invoices/${invoice.id}`}>
          <span><strong>{invoice.client.name}</strong>#{invoice.invoiceNumber}</span>
          <span>
            <strong>{formatCurrency(cents / 100)}</strong>
            {days === null ? 'Check due date' : 'Due ' + formatDate(invoice.dueDate)}
          </span>
          <span className={days > 0 ? 'late' : ''}>
            {days === null ? 'Unknown' : days ? `${days} ${days === 1 ? 'day' : 'days'} late` : 'Not yet late'}
          </span>
        </Link>
      ))}
    </section>
  )
}
