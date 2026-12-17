# Kevytlasku

[Live demo](https://kevytlasku.vercel.app) · React 19 · ASP.NET Core 8 · SQLite · Dapper

Finnish light entrepreneurs (*kevytyrittäjät*) bill clients through an invoicing service. Kevytlasku helps them answer two questions. How much will I receive after VAT and service fees? Which clients should I follow up with today?

This is a shared portfolio demo without account isolation. Use fictional data only.

![Dashboard showing outstanding balances, monthly invoice totals and recent invoices](docs/dashboard.png)

## Follow an unpaid invoice

1. Open **Review receivables** under the outstanding balance. Sent and overdue invoices appear in due-date order.
2. Select **31–60 days**. The URL preserves the selection across reloads. Open a row to inspect the invoice or export that group to CSV.
3. In a local copy, edit an invoice and mark it paid. Return to the dashboard to see its gross amount leave the outstanding balance.

![Receivables grouped by days past due](docs/receivables.png)

The screenshots use fictional data and a fixed date. In this example, Aalto Studio owes €1,035.38. The invoice is still marked Sent, but its June 21 due date makes it 52 days late on August 12. The report catches that discrepancy without rewriting the invoice.

## Engineering decisions

| Problem | Implementation |
| --- | --- |
| A single invoice can mix VAT rates | [Calculation functions](src/lib/calc.js) round VAT by line and group by rate. A €100 line at 25.5% and a €50 line at 10% produce €180.50 gross. A 1.9% fee on €150 net leaves €147.15 before income tax. |
| Daylight saving changes the length of a day | [Receivables](src/lib/receivables.js) compares calendar dates at UTC midnight using the viewer’s local date as today. Invalid dates stay visible for review. The report sums rounded gross amounts in cents. |
| Exported totals must match the screen | [The report](src/pages/Receivables.jsx) renders and exports the same filtered rows. CSV fields escape quotes and guard against common spreadsheet formula prefixes. |
| An edit can replace multiple line items | [InvoiceStore](api/InvoiceStore.cs) updates the invoice and replaces its lines in a single SQLite transaction. The database enforces unique invoice numbers and valid statuses. |

## Run locally

Use Node.js 24 and the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0). Run the frontend from the project root.

```sh
npm ci
npm run dev
```

In another terminal, start the API. It seeds a new local database on first run.

```sh
cd api
dotnet run
```

Open http://localhost:5173. The default API address is http://localhost:5200. Set VITE_API_URL to override it.

## Verify the app

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
dotnet build api --configuration Release
npm run test:api
```

The [browser test](tests/receivables.mjs) starts a production preview on port 4173 and intercepts API calls with fixed data. It checks filtering, reloads and downloaded CSV contents at three viewport widths. Set SCREENSHOTS=1 to regenerate the README images. [GitHub Actions](.github/workflows/checks.yml) also builds and tests the API on pushes and pull requests.

The [API integration test](tests/api.mjs) launches the Release build on a random loopback port with a fresh temporary SQLite database. It covers invalid dates, invoice creation, duplicate conflicts, a failed line-item replacement that must roll back, and marking an invoice paid.

## Limitations

The chart groups invoices by issue month, including drafts. Paid amounts use issue dates because the app does not record payment dates. Every user shares the same records. Before handling real invoices, the app would need account isolation, additional input limits, a reviewed tax configuration and historical records of issued invoices and payments.
