type Decision = { id:string; deal_id:string; title:string; decision_maker:string|null; requested_by:string };
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function groupDecisions(rows: unknown, actor: string) {
  if (!uuid.test(actor) || !Array.isArray(rows)) throw new Error("Invalid inbox");
  const assigned: Decision[] = [], requested: Decision[] = [];
  for (const row of rows) {
    if (!row || typeof row.title !== "string" || !uuid.test(row.id) || !uuid.test(row.deal_id) ||
        row.status !== "requested") throw new Error("Invalid decision");
    if (row.decision_maker === actor) assigned.push(row);
    else if (row.requested_by === actor) requested.push(row);
  }
  return { assigned, requested };
}
