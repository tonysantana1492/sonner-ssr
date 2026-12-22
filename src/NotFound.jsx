import { asset } from "./asset.js";
import { Icon } from "./Icon.jsx";

const link = { display: "inline-flex", alignItems: "center", minHeight: "44px", color: "#14171c", textDecoration: "none" };
const answer = { ...link, flex: "1", justifyContent: "center", minHeight: "54px", fontWeight: "500" };
const sans = "-apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif";

// GitHub Pages shows this page for any address that does not exist. It works without a script.
export const NotFound = () => (
  <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#f5f5f7", color: "#14171c", fontFamily: sans, fontSize: "17px", lineHeight: "1.55", letterSpacing: "-0.008em" }}>
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", width: "100%", maxWidth: "1312px", margin: "0 auto", padding: "10px 24px", boxSizing: "border-box", fontSize: "16px", fontWeight: "500" }}>
      <a href={asset("/index.html")} style={{ ...link, gap: "9px", fontWeight: "600", whiteSpace: "nowrap" }}>
        <svg aria-hidden="true" width="27" height="27" viewBox="0 0 27 27"><rect x="6.500" y="2.500" width="14" height="8" rx="3" fill="#14171c" opacity="0.25" /><rect x="4" y="6.500" width="19" height="10" rx="3.500" fill="#14171c" opacity="0.5" /><rect x="1" y="11.500" width="25" height="13" rx="4.500" fill="#14171c" /><path d="M6 18h6.500" stroke="#ffffff" strokeWidth="1.800" strokeLinecap="round" /><path d="M16 16v4" stroke="#ffffff" strokeWidth="1.200" opacity="0.6" /><path d="M19 18h2.500" stroke="#ffffff" strokeWidth="1.800" strokeLinecap="round" /></svg>
        Sonner SSR
      </a>
      <nav aria-label="Main" style={{ display: "flex", gap: "clamp(13px, 2.4vw, 32px)" }}>
        <a href={asset("/docs/index.html")} style={link}>Docs</a>
        <a href={asset("/playground.html")} style={link}>Playground</a>
        <a href="https://github.com/tonysantana1492/sonner-ssr" className="wide-only" style={link}>GitHub</a>
      </nav>
    </header>
    <main id="main" style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px 24px 14vh", textAlign: "center" }}>
      <h1 style={{ margin: "0", fontFamily: "'Host Grotesk', 'Inter', system-ui, sans-serif", fontSize: "clamp(34px, 6vw, 72px)", lineHeight: "1.02", fontWeight: "500", letterSpacing: "-0.045em" }}>This page isn’t here</h1>
      <div className="lost" style={{ width: "min(372px, 100%)", marginTop: "36px", borderRadius: "22px", background: "#ffffff", textAlign: "left" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "13px", padding: "16px 18px 15px" }}>
          <div style={{ flex: "none", width: "42px", height: "42px" }}><Icon kind="stop" flat={true} /></div>
          <div>
            <div style={{ fontSize: "16px", lineHeight: "1.35", fontWeight: "600" }}>Address not found</div>
            <div style={{ fontSize: "15px", lineHeight: "1.4", color: "#4b515c" }}>It may have moved</div>
          </div>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid #e6e8ed", fontSize: "16px" }}>
          <a href={asset("/index.html")} style={{ ...answer, color: "#0a5fdc", fontWeight: "600" }}>Go home</a>
          <a href={asset("/docs/index.html")} style={{ ...answer, borderLeft: "1px solid #e6e8ed" }}>Open the docs</a>
        </div>
      </div>
    </main>
  </div>
);
