import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

/** Fades content in once it scrolls into view. Without IntersectionObserver it renders visible. */
export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={`cx-reveal ${className}`} data-visible={visible} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>{children}</div>;
}

export function Arrow({ external = false }: { external?: boolean }) {
  return <span className="cx-arrow" aria-hidden="true">{external ? "↗" : "→"}</span>;
}

/** Internal routes use the router; anything starting with http opens the owning application. */
export function SmartLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return to.startsWith("http")
    ? <a className={className} href={to}>{children}</a>
    : <Link className={className} to={to}>{children}</Link>;
}

export function ActionLink({ to, children, variant = "primary" }: { to: string; children: ReactNode; variant?: "primary" | "secondary" | "text" }) {
  const className = variant === "text" ? "cx-link" : `cx-btn cx-btn--${variant}`;
  return <SmartLink to={to} className={className}>{children}<Arrow external={to.startsWith("http")} /></SmartLink>;
}

export function ProductWindow({ host, image, className = "" }: { host: string; image: { src: string; alt: string; width: number; height: number }; className?: string }) {
  return <figure className={`cx-window${image.height > image.width ? " cx-window--portrait" : ""} ${className}`}>
    <div className="cx-window__bar" aria-hidden="true"><i /><i /><i /><span>{host}</span></div>
    <img src={image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
  </figure>;
}

export function PageHero({ eyebrow, title, lede, children, aside }: { eyebrow: string; title: ReactNode; lede: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return <section className="cx-pagehero">
    <div className="cx-container cx-pagehero__inner">
      <div className="cx-pagehero__copy">
        <p className="cx-eyebrow">{eyebrow}</p>
        <h1 className="cx-display">{title}</h1>
        <p className="cx-lede">{lede}</p>
        {children && <div className="cx-actions">{children}</div>}
      </div>
      {aside && <aside className="cx-pagehero__aside">{aside}</aside>}
    </div>
  </section>;
}

export function SectionHead({ eyebrow, title, children, id }: { eyebrow: string; title: ReactNode; children?: ReactNode; id?: string }) {
  return <Reveal className="cx-sectionhead">
    <div><p className="cx-eyebrow">{eyebrow}</p><h2 className="cx-h2" id={id}>{title}</h2></div>
    {children && <div className="cx-sectionhead__body">{children}</div>}
  </Reveal>;
}

export function CtaBand({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children: ReactNode }) {
  return <section className="cx-section cx-band">
    <div className="cx-container cx-band__inner">
      <Reveal><p className="cx-eyebrow">{eyebrow}</p><h2 className="cx-h2">{title}</h2></Reveal>
      <Reveal className="cx-actions" delay={80}>{children}</Reveal>
    </div>
  </section>;
}
