import type { ReactNode } from "react";

/**
 * Conceptual imagery for the review compositions: original geometric drawings that hold the place of
 * photography. They are labelled on the image and in the accessible name so nobody mistakes them for a
 * product, a customer or a real place. Colours come from tokens through the k-* classes in compositions.css.
 */
type Ratio = "1:1" | "4:5" | "4:3" | "3:2" | "16:9" | "21:9";
const R = 1200;

export function Concept({ art, ratio = "3:2", label, caption, tag = "Conceptual image", className }:
  { art: ReactNode; ratio?: Ratio; label: string; caption?: ReactNode; tag?: string; className?: string }) {
  const [w, h] = ratio.split(":").map(Number);
  return (
    <figure className={["concept", className].filter(Boolean).join(" ")}>
      <div className="concept__frame" style={{ aspectRatio: `${w} / ${h}` }}>
        <svg viewBox={`0 0 ${R} ${R}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${tag}: ${label}`}>{art}</svg>
        <span className="concept__tag" aria-hidden="true">{tag}</span>
      </div>
      {caption ? <figcaption className="concept__caption">{caption}</figcaption> : null}
    </figure>
  );
}

/** Stones laid in courses with mortar joints, one Quince stone set on top, a ring rising behind. */
export const foundation = (
  <>
    <defs>
      <linearGradient id="k-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="k-stop-deep" /><stop offset="1" className="k-stop-f8" /></linearGradient>
      <radialGradient id="k-glow" cx="0.5" cy="0.62" r="0.5"><stop offset="0" className="k-stop-mint" stopOpacity="0.22" /><stop offset="1" className="k-stop-mint" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width={R} height={R} fill="url(#k-sky)" />
    <rect width={R} height={R} fill="url(#k-glow)" />
    <circle cx="600" cy="640" r="330" className="k-f8" />
    <circle cx="600" cy="640" r="330" className="k-line-mint" fill="none" strokeWidth="2" />
    <rect y="760" width={R} height="440" className="k-f9" />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={`a${i}`} x={258 + i * 116} y="664" width="110" height="96" className={i % 2 ? "k-f6" : "k-f7"} />)}
    {[0, 1, 2, 3, 4].map((i) => <rect key={`b${i}`} x={316 + i * 116} y="562" width="110" height="96" className={i % 2 ? "k-f7" : "k-f6"} />)}
    {[0, 1, 2, 3].map((i) => <rect key={`c${i}`} x={374 + i * 116} y="460" width="110" height="96" className={i % 2 ? "k-f6" : "k-f5"} />)}
    <rect x="606" y="358" width="110" height="96" className="k-quince" />
    <rect x="258" y="760" width="696" height="8" className="k-deep" opacity="0.5" />
  </>
);

/** A plinth with three unbranded forms: a tall vessel, a box and a low bowl. */
export const stillLife = (
  <>
    <rect width={R} height={R} className="k-mineral" />
    <path d="M760 0h440v1200H560z" className="k-white" opacity="0.35" />
    <rect x="170" y="820" width="860" height="380" className="k-stone3" />
    <rect x="170" y="800" width="860" height="24" className="k-stone1" />
    <ellipse cx="420" cy="800" rx="120" ry="16" className="k-charcoal" opacity="0.12" />
    <rect x="345" y="430" width="150" height="370" rx="14" className="k-f6" />
    <rect x="395" y="372" width="50" height="70" rx="6" className="k-f7" />
    <ellipse cx="660" cy="800" rx="150" ry="14" className="k-charcoal" opacity="0.1" />
    <rect x="540" y="590" width="240" height="210" className="k-chalk" />
    <rect x="540" y="590" width="240" height="26" className="k-f2" />
    <path d="M800 728h170a85 72 0 0 1-170 0z" className="k-charcoal" />
  </>
);

export const ecoShop = (
  <>
    <rect width={R} height={R} className="k-stone1" />
    <rect x="160" y="760" width="880" height="440" className="k-stone2" />
    <rect x="300" y="430" width="140" height="330" rx="12" className="k-f6" />
    <rect x="500" y="560" width="220" height="200" className="k-chalk" />
    <path d="M770 680h150a75 64 0 0 1-150 0z" className="k-charcoal" />
  </>
);
export const ecoAccount = (
  <>
    <rect width={R} height={R} className="k-mineral" />
    {[0, 1, 2, 3].map((i) => (
      <path key={i} d={`M${170 + i * 230} 860V540a90 90 0 0 1 180 0v320z`} className={i === 1 ? "k-f6" : "k-line-f3"} fill={i === 1 ? undefined : "none"} strokeWidth="6" />
    ))}
    <circle cx="490" cy="960" r="34" className="k-charcoal" />
    <rect x="0" y="860" width={R} height="6" className="k-f3" />
  </>
);
export const ecoBusiness = (
  <>
    <rect width={R} height={R} className="k-stone1" />
    {Array.from({ length: 12 }, (_, i) => {
      const x = 190 + (i % 4) * 210, y = 330 + Math.floor(i / 4) * 190;
      return <rect key={i} x={x} y={y} width="190" height="170" className={i === 5 || i === 6 ? "k-f6" : "k-line-stone"} fill={i === 5 || i === 6 ? undefined : "none"} strokeWidth="5" />;
    })}
    <rect x="455" y="575" width="34" height="34" className="k-quince" />
  </>
);
export const ecoDeals = (
  <>
    <rect width={R} height={R} className="k-deep" />
    <path d="M120 380C420 380 480 600 640 600" className="k-line-chalk" fill="none" strokeWidth="6" />
    <path d="M120 820C420 820 480 600 640 600" className="k-line-chalk" fill="none" strokeWidth="6" />
    <path d="M640 600H1080" className="k-line-mint" fill="none" strokeWidth="10" />
    <circle cx="120" cy="380" r="18" className="k-chalk" /><circle cx="120" cy="820" r="18" className="k-chalk" />
    <rect x="622" y="582" width="36" height="36" className="k-quince" />
  </>
);

export const deptArt: Record<string, ReactNode> = {
  drive: (
    <>
      <rect width={R} height={R} className="k-mineral" />
      <circle cx="820" cy="470" r="120" className="k-f2" />
      <rect y="560" width={R} height="640" className="k-f7" />
      <path d="M520 560h160l420 640H100z" className="k-charcoal" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={594 - i * 3} y={600 + i * 150} width={12 + i * 6} height={60 + i * 20} className="k-chalk" />)}
    </>
  ),
  living: (
    <>
      <rect width={R} height={R} className="k-stone1" />
      <path d="M330 900V470a270 270 0 0 1 540 0v430z" className="k-white" />
      <path d="M330 900V470a270 270 0 0 1 540 0v430z" className="k-line-f3" fill="none" strokeWidth="8" />
      <rect y="900" width={R} height="300" className="k-stone2" />
      <rect x="520" y="760" width="110" height="140" className="k-charcoal" />
      <circle cx="575" cy="690" r="95" className="k-f6" />
      <circle cx="640" cy="620" r="60" className="k-f5" />
    </>
  ),
  travel: (
    <>
      <rect width={R} height={R} className="k-chalk" />
      <circle cx="600" cy="640" r="210" className="k-quince3" />
      <rect y="640" width={R} height="560" className="k-f3" />
      <rect y="760" width={R} height="440" className="k-f5" />
      <path d="M160 420C420 300 760 300 1060 360" className="k-line-charcoal" fill="none" strokeWidth="6" strokeDasharray="2 18" strokeLinecap="round" />
    </>
  ),
  work: (
    <>
      <rect width={R} height={R} className="k-stone1" />
      <rect y="760" width={R} height="440" className="k-stone3" />
      <rect x="260" y="690" width="420" height="70" className="k-chalk" />
      <rect x="300" y="672" width="300" height="18" className="k-f6" />
      <path d="M860 760V420h-150" className="k-line-charcoal" fill="none" strokeWidth="14" />
      <path d="M640 420h140l-30 90h-80z" className="k-f6" />
    </>
  ),
  tech: (
    <>
      <rect width={R} height={R} className="k-stone2" />
      {[1, 2, 3].map((i) => <path key={i} d={`M${600 - i * 120} 700a${i * 120} ${i * 120} 0 0 1 ${i * 240} 0`} className="k-line-f6" fill="none" strokeWidth="12" />)}
      <rect x="520" y="700" width="160" height="260" rx="22" className="k-charcoal" />
      <rect x="540" y="724" width="120" height="190" rx="6" className="k-f3" />
    </>
  ),
};
