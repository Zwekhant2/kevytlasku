import { invoiceTotals } from './calc'

export const bands = [
  { id: 'current', label: 'Not yet late', limit: 0 },
  { id: '1-30', label: '1–30 days', limit: 30 },
  { id: '31-60', label: '31–60 days', limit: 60 },
  { id: '61+', label: '61+ days', limit: Infinity },
]

export function isOutstanding(invoice) {
  return invoice.status === 'sent' || invoice.status === 'overdue'
}

// Calendar dates have no time of day. UTC midnights keep every day 24 hours
// apart even when the user's local clocks change.
function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) return null
  return ms / 86400000
}

export function receivables(invoices, today) {
  const now = dayNumber(today)
  const rows = invoices.filter(isOutstanding).map(invoice => {
    const due = dayNumber(invoice.dueDate)
    const days = due === null ? null : Math.max(0, now - due)
    const band = days === null ? 'unknown' : bands.find(b => days <= b.limit).id
    const cents = Math.round(invoiceTotals(invoice).gross * 100)
    return { invoice, days, band, cents }
  })
  rows.sort((a, b) => (a.invoice.dueDate || '').localeCompare(b.invoice.dueDate || ''))
  const groups = [{ id: 'all', label: 'All outstanding' }, ...bands]
  if (rows.some(row => row.band === 'unknown')) groups.push({ id: 'unknown', label: 'Check due date' })
  return groups.map(group => {
    const items = group.id === 'all' ? rows : rows.filter(row => row.band === group.id)
    return { ...group, items, cents: items.reduce((total, row) => total + row.cents, 0) }
  })
}

function csvCell(value) {
  const text = String(value ?? '')
  // Quoting handles delimiters, but spreadsheets can still interpret formulas.
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function toCsv(items) {
  const rows = [
    ['Invoice', 'Client', 'Due date', 'Days late', 'Gross EUR'],
    ...items.map(({ invoice, days, cents }) => [
      invoice.invoiceNumber, invoice.client.name, invoice.dueDate, days, (cents / 100).toFixed(2),
    ]),
  ]
  return rows.map(row => row.map(csvCell).join(',')).join('\r\n')
}
