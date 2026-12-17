import { expect, it } from 'vitest'
import { receivables, toCsv } from './receivables'

const today = '2026-04-01'
function open(dueDate, status = 'sent') {
  return {
    invoiceNumber: 101, client: { name: 'Ääni, "Oy"' }, dueDate, status,
    serviceFeeRate: 1.9,
    lineItems: [{ quantity: 1, unitPrice: 10, vatRate: 25.5 }],
  }
}

it.each([
  ['2026-04-02', 0, 'current'],
  ['2026-04-01', 0, 'current'],
  ['2026-03-31', 1, '1-30'],
  ['2026-03-02', 30, '1-30'],
  ['2026-03-01', 31, '31-60'],
  ['2026-01-31', 60, '31-60'],
  ['2026-01-30', 61, '61+'],
  ['2026-02-30', null, 'unknown'],
])('classifies a due date of %s', (date, days, band) => {
  const groups = receivables([open(date)], today)
  expect(groups[0].items[0]).toMatchObject({ days, band })
  expect(groups.find(group => group.id === band).cents).toBe(1255)
})

it('reconciles all open balances in cents, earliest due first', () => {
  const [all, ...groups] = receivables([
    open(today), open(today, 'paid'), open(today, 'draft'), open('2026-01-01', 'overdue'),
  ], today)
  expect(all.items.map(row => row.days)).toEqual([90, 0])
  expect(all.cents).toBe(2510)
  expect(groups.reduce((sum, group) => sum + group.cents, 0)).toBe(all.cents)
})

it('quotes client names and exports gross euros to two decimal places', () => {
  const [all] = receivables([open(today)], today)
  expect(toCsv(all.items)).toContain('"101","Ääni, ""Oy""","2026-04-01","0","12.55"')
})

it.each(['=1+1', ' +2', '@SUM(A1)', '-3'])('escapes spreadsheet formula prefix in %s', name => {
  const invoice = { ...open(today), client: { name } }
  expect(toCsv(receivables([invoice], today)[0].items)).toContain(`"'${name}"`)
})
