import { useState } from 'react'
import { formatCurrency } from '../lib/format'

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function RevenueChart({ months }) {
  const [selected, setSelected] = useState(months.length - 1)
  const max = Math.max(1, ...months.map(m => m.total))
  const active = months[selected]

  return (
    <div className="revenue-chart-card">
      <div className="chart-header">
        <h2>Invoiced by month</h2>
        <span>{MONTH_LABELS[active.month]} {active.year}</span>
      </div>
      <strong aria-live="polite">{formatCurrency(active.total)}</strong>
      <div className="revenue-chart" role="group" aria-label="Monthly invoice totals">
        {months.map((m, i) => (
          <button
            key={`${m.year}-${m.month}`}
            type="button"
            aria-pressed={selected === i}
            aria-label={`${MONTH_LABELS[m.month]} ${m.year}: ${formatCurrency(m.total)}`}
            onClick={() => setSelected(i)}
          >
            <span className="revenue-bar" style={{ height: `${90 * m.total / max}px` }} />
            {MONTH_LABELS[m.month]}
          </button>
        ))}
      </div>
    </div>
  )
}
