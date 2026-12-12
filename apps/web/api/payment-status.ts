const ASSESSMENT_PRICE_ID = "price_1U3dgMDkiDyuKOPPBLvnH3jh";

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return res.status(503).json({ error: "Payment verification is not configured." });

  const sessionId = typeof req.query?.session_id === "string" ? req.query.session_id : "";
  if (!sessionId || !sessionId.startsWith("cs_")) return res.status(400).json({ error: "A valid checkout session is required." });

  try {
    const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=line_items`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    const data = await response.json();
    if (!response.ok) return res.status(404).json({ error: "Checkout session not found." });

    // The guest return URL is not proof of customer identity. Only expose a
    // minimal status for this product, never a customer or assessment record.
    const items = data.line_items?.data;
    if (
      data.id !== sessionId ||
      data.mode !== "payment" ||
      !data.client_reference_id ||
      data.metadata?.assessment_reference !== data.client_reference_id ||
      data.line_items?.has_more !== false ||
      !Array.isArray(items) ||
      items.length !== 1 ||
      items[0]?.price?.id !== ASSESSMENT_PRICE_ID ||
      items[0]?.quantity !== 1
    ) {
      return res.status(404).json({ error: "Checkout session not found." });
    }

    const paid = data.payment_status === "paid";
    return res.status(200).json({
      state: paid ? "paid" : data.status === "expired" ? "expired" : "processing",
      paid,
    });
  } catch {
    return res.status(502).json({ error: "Payment status could not be verified." });
  }
}
