export const storefrontTemplates = ["editorial", "compact"] as const;
export type StorefrontTemplate = typeof storefrontTemplates[number];

export function parseStorefrontDraft(form: FormData) {
  const template = form.get("template");
  const headline = form.get("headline");
  const introduction = form.get("introduction");
  const expected = form.get("expectedRevision");
  if (template !== "editorial" && template !== "compact") throw new Error("Choose a storefront template.");
  if (typeof headline !== "string" || typeof introduction !== "string") throw new Error("Enter storefront content.");
  const cleanHeadline = headline.trim();
  const cleanIntroduction = introduction.trim();
  if (cleanHeadline.length < 2 || cleanHeadline.length > 120) throw new Error("Headline must contain 2–120 characters.");
  if (cleanIntroduction.length < 10 || cleanIntroduction.length > 1000) throw new Error("Introduction must contain 10–1,000 characters.");
  if (typeof expected !== "string" || !/^(0|[1-9][0-9]{0,9})$/.test(expected)) throw new Error("Reload your current draft.");
  const revision = Number(expected);
  if (!Number.isSafeInteger(revision) || revision >= 2147483647) throw new Error("Reload your current draft.");
  return { template, headline: cleanHeadline, introduction: cleanIntroduction, expectedRevision: revision } as const;
}
