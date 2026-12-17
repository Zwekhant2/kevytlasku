// Exercise a real .NET release build against a disposable SQLite database.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const dir = await mkdtemp(join(tmpdir(), 'kevytlasku-'))
const api = spawn('dotnet', ['api/bin/Release/net8.0/Api.dll', '--urls', 'http://127.0.0.1:0'], {
  env: { ...process.env, DB_PATH: join(dir, 'test.db'), ASPNETCORE_ENVIRONMENT: 'Production' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const exited = once(api, 'exit')
const logs = createInterface({ input: api.stdout })
const timer = setTimeout(() => api.kill(), 30000)
try {
  const base = await new Promise((resolve, reject) => {
    logs.on('line', line => {
      const match = line.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/)
      if (match) resolve(match[1] + '/api/invoices')
    })
    api.once('exit', () => reject(new Error('API stopped during startup')))
  })
  async function request(method, path, status, body) {
    const response = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    const data = await response.text()
    assert.equal(response.status, status, data)
    return JSON.parse(data)
  }
  const [seed] = await request('GET', '', 200)
  const draft = {
    ...seed, invoiceNumber: 9001, status: 'draft',
    lineItems: [{ ...seed.lineItems[0], id: 'api-check' }],
  }
  await request('POST', '', 400, { ...draft, dueDate: '2026-02-30' })
  await request('POST', '', 400, { ...draft, lineItems: [] })
  const created = await request('POST', '', 201, draft)
  assert.equal(created.invoiceNumber, draft.invoiceNumber)
  await request('POST', '', 409, draft)
  const path = '/' + created.id
  await request('PUT', path, 400, { ...draft, paymentTermDays: -1 })
  // Reusing a different invoice's line ID fails after the old lines were removed.
  await request('PUT', path, 409, { ...draft, status: 'sent', lineItems: seed.lineItems })
  assert.deepEqual(await request('GET', path, 200), created)
  const paid = await request('PUT', path, 200, { ...draft, status: 'paid' })
  assert.equal(paid.status, 'paid')
  assert.deepEqual(await request('GET', path, 200), paid)
  await request('GET', '/missing', 404)
  console.log('Invoice creation, validation, duplicate handling, rollback and paid status passed')
} finally {
  clearTimeout(timer)
  api.kill()
  await exited
  await rm(dir, { recursive: true, force: true })
}
