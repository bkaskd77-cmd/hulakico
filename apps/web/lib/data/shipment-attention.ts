import { getSql } from "@/lib/sql";
import { ensurePaymentsTable } from "@/lib/data/payments";

export type AttentionItem = {
  shipmentId: string;
  kind: "HOLD" | "INFO" | "PAY";
  title: string;
  detail: string;
  href: string;
  routeLabel: string;
  awb: string | null;
};

/** Shipments that need customer action: Hold, info request, or unpaid transfer. */
export async function listAttentionItems(userId: string): Promise<AttentionItem[]> {
  try {
    const db = await getSql();
    await ensurePaymentsTable();
    const items: AttentionItem[] = [];

    const [holdRows, unpaidRows] = await Promise.all([
      db
        .prepare(
          `SELECT s.id, s.hulakico_awb, s.origin_city, s.destination_city, s.tracking_token,
                  e.status as ex_status, e.reason, e.info_request_note
           FROM exception_cases e
           JOIN shipments s ON s.id = e.shipment_id
           WHERE s.user_id = ? AND e.status IN ('OPEN', 'INFO_REQUIRED')
           ORDER BY e.created_at DESC LIMIT 8`,
        )
        .all(userId),
      db
        .prepare(
          `SELECT s.id, s.hulakico_awb, s.origin_city, s.destination_city,
                  p.amount, p.currency
           FROM payment_intents p
           JOIN shipments s ON s.id = p.shipment_id
           WHERE s.user_id = ? AND p.status = 'AWAITING_PAYMENT' AND p.method = 'TRANSFER'
           ORDER BY p.created_at DESC LIMIT 8`,
        )
        .all(userId),
    ]);

    const holds = holdRows as Array<{
      id: string;
      hulakico_awb: string | null;
      origin_city: string;
      destination_city: string;
      tracking_token: string | null;
      ex_status: string;
      reason: string | null;
      info_request_note: string | null;
    }>;

    for (const row of holds) {
      const href = row.tracking_token
        ? `/track/${row.tracking_token}`
        : `/account/shipments/${row.id}`;
      const isInfo = row.ex_status === "INFO_REQUIRED";
      items.push({
        shipmentId: row.id,
        kind: isInfo ? "INFO" : "HOLD",
        title: isInfo ? "Info requested" : "On hold",
        detail:
          (isInfo ? row.info_request_note : row.reason)?.trim() ||
          "Hulakico Logistics needs your help to move this shipment.",
        href,
        routeLabel: `${row.origin_city} → ${row.destination_city}`,
        awb: row.hulakico_awb,
      });
    }

    const unpaid = unpaidRows as Array<{
      id: string;
      hulakico_awb: string | null;
      origin_city: string;
      destination_city: string;
      amount: number;
      currency: string;
    }>;

    const seen = new Set(items.map((item) => item.shipmentId));
    for (const row of unpaid) {
      if (seen.has(row.id)) continue;
      items.push({
        shipmentId: row.id,
        kind: "PAY",
        title: "Payment pending",
        detail: `Pay ${row.currency} ${row.amount.toFixed(2)} to complete this booking.`,
        href: `/account/shipments/${row.id}`,
        routeLabel: `${row.origin_city} → ${row.destination_city}`,
        awb: row.hulakico_awb,
      });
    }

    return items.slice(0, 8);
  } catch (error) {
    console.error(
      "[shipment-attention.ts:listAttentionItems]",
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}
