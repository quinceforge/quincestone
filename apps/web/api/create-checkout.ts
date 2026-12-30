// A public assessment reference is not proof of ownership or commercial approval.
// Keep this boundary closed until a separately qualified authorization contract exists.
export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control","no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  return res.status(503).json({ error: "Online checkout is not currently available. Contact Quincestone to arrange a reviewed implementation." });
}
