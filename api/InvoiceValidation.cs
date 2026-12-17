using System.Globalization;
using Microsoft.Data.Sqlite;

namespace Api;

// Both writes must enforce the same rules even when a client bypasses the form.
public static class InvoiceValidation
{
    public static async ValueTask<object?> OnWrite(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var input = context.Arguments.OfType<InvoiceInput>().Single();
        var message = Validate(input);
        if (message != null) return Results.BadRequest(new { message });

        try
        {
            return await next(context);
        }
        catch (SqliteException e) when (e.SqliteExtendedErrorCode is 2067 or 1555)
        {
            // SQLite UNIQUE or PRIMARYKEY. The transaction has already rolled back.
            return Results.Conflict(new { message = "That invoice number or line item is already in use. Refresh and retry." });
        }
    }

    private static string? Validate(InvoiceInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Client?.Name)) return "Enter a client name.";
        if (input.InvoiceNumber < 1) return "Enter a positive invoice number.";
        if (input.Status is not ("draft" or "sent" or "overdue" or "paid")) return "Choose a valid invoice status.";
        if (!DateOnly.TryParseExact(input.IssueDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var issue)
            || !DateOnly.TryParseExact(input.DueDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var due)
            || input.PaymentTermDays < 0 || due.DayNumber - issue.DayNumber != input.PaymentTermDays)
            return "Check the issue date, payment term and due date.";
        if (input.ServiceFeeRate is < 0 or > 100) return "Service fee must be between 0 and 100 percent.";
        if (input.LineItems is not { Count: > 0 }) return "Add at least one line item.";

        var ids = new HashSet<string>();
        foreach (var item in input.LineItems)
        {
            if (item == null || string.IsNullOrWhiteSpace(item.Id) || !ids.Add(item.Id))
                return "Each line item needs a unique ID.";
            if (string.IsNullOrWhiteSpace(item.Description) || item.Unit == null)
                return "Check the description and unit on each line.";
            if (item.Quantity < 0 || item.UnitPrice < 0 || item.VatRate is < 0 or > 100
                || !double.IsFinite(item.Quantity * item.UnitPrice * 100))
                return "Check the quantity, price and VAT on each line.";
        }
        return null;
    }
}
