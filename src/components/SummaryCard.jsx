import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge'

export default function SummaryCard({ status, value }) {
  return (
    <Link className="summary-card" to={`/invoices?status=${status}`}>
      <StatusBadge status={status} />
      <span className="summary-card-value">{value}</span>
      <span aria-hidden="true">→</span>
    </Link>
  )
}
