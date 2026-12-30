import type { SVGProps } from "react";
import geometry from "./brand-geometry.json";

export function QuincestoneQMark({ micro = false, ...props }: SVGProps<SVGSVGElement> & { micro?: boolean }) {
  return (
    <svg viewBox={`0 0 ${geometry.emblemSize} ${geometry.emblemSize}`} role="img" aria-label="Quincestone" {...props}>
      <g fill="currentColor" fillRule="nonzero">
        {(micro ? geometry.emblemMicro : geometry.emblem).map((path) => <path key={path} d={path} />)}
      </g>
    </svg>
  );
}

export function QuincestoneWordmark({ title = "Quincestone", ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return (
    <svg viewBox={geometry.wordmarkViewBox} role="img" aria-label={title} {...props}>
      <g fill="currentColor" fillRule="nonzero">
        <g transform={geometry.wordmarkEmblemTransform}>
          {geometry.emblem.map((path) => <path key={path} d={path} />)}
        </g>
        <g transform={geometry.wordmarkLetteringTransform}>
          {geometry.lettering.map((path) => <path key={path} d={path} />)}
        </g>
      </g>
    </svg>
  );
}

export function QuincestoneSignature({ className = "" }: { className?: string }) {
  return <span className={className}><QuincestoneWordmark className="qs-brand-wordmark" /><span className="qs-brand-tagline">Intent into outcomes.</span></span>;
}
