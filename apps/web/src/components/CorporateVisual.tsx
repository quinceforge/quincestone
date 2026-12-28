import "./corporate-visual.css";

type ApprovedVisualName = "edge" | "deals" | "opportunities" | "assessment";
const approved = {
  edge: { file: "282.png", ratio: "3 / 2" },
  deals: { file: "284.png", ratio: "3 / 2" },
  opportunities: { file: "285.png", ratio: "16 / 9" },
  assessment: { file: "286.png", ratio: "864 / 618" },
} as const;

/** Original approved screenshot bytes are retained. The viewport frames the
 * centered artwork, excluding the original viewer chrome and black margins. */
export function ApprovedVisual({ name, eager = false }: { name: ApprovedVisualName; eager?: boolean }) {
  const item = approved[name];
  return <div className="qs-approved-visual" style={{ aspectRatio: item.ratio }}>
    <img src={`/visuals/${item.file}`} alt="" width={864} height={1920} loading={eager ? "eager" : "lazy"} decoding="async" data-approved-visual={name} />
  </div>;
}

export function EditorialVisual({ name, eager = false }: { name: "hero" | "commerce"; eager?: boolean }) {
  return <img className="qs-editorial-visual" src={`/visuals/${name}.webp`} alt="" width={1536} height={1024} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding="async" />;
}
