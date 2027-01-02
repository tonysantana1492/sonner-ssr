import { useState } from "react";
import { asset } from "./asset.js";
import rows from "./benchmark.json";

const metrics = [
  ["Download", "gzip", "Initial JavaScript · gzip, excluding React"],
  ["DOM update", "p95", "95th percentile · 150 text updates per build"],
  ["JS heap", "heap", "Median page heap · includes React and one toast"],
];

export function Benchmark() {
  const [selected, select] = useState(0);
  const [, key, caption] = metrics[selected];
  const max = Math.max(...rows.map((row) => row[key].value));
  return (
    <section
      aria-label="Toast benchmarks"
      style={{
        flex: "1 1 420px",
        minWidth: 0,
        maxWidth: 620,
        fontSize: 14,
        color: "#14171c",
      }}
    >
      <div
        role="group"
        aria-label="Measure"
        style={{
          display: "flex",
          gap: 3,
          padding: 4,
          background: "#e9eaee",
          borderRadius: 12,
        }}
      >
        {metrics.map(([label], i) => (
          <button
            key={label}
            type="button"
            aria-pressed={selected === i}
            onClick={() => select(i)}
            style={{
              flex: 1,
              border: 0,
              borderRadius: 9,
              padding: "10px 0",
              font: "inherit",
              fontSize: "clamp(12px, 2vw, 14px)",
              fontWeight: 550,
              cursor: "pointer",
              background: selected === i ? "#14171c" : "transparent",
              color: selected === i ? "white" : "#434952",
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p style={{ margin: "16px 0", fontSize: 13, color: "#4b515c" }}>
          {caption}
        </p>
        {rows.map(({ name, version, ...data }, i) => (
          <div key={name + version} style={{ marginBottom: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                gap: 4,
                fontWeight: 600,
              }}
            >
              <span>
                {name}{" "}
                <span
                  style={{ fontWeight: 400, fontSize: 12, color: "#4b515c" }}
                >
                  {version}
                </span>
              </span>
              <span
                style={{
                  fontVariantNumeric: "tabular-nums",
                  whiteSpace: "nowrap",
                }}
              >
                {data[key].label}
              </span>
            </div>
            <div
              style={{ marginTop: 6, background: "#e3e5ea", borderRadius: 4 }}
            >
              <div
                style={{
                  height: 6,
                  borderRadius: 4,
                  width: (100 * data[key].value) / max + "%",
                  background: ["#14171c", "#525967"][i] ?? "#939aa6",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 16px",
          fontSize: 13,
        }}
      >
        {["Method & results", "Raw data", "Script"].map((label, i) => (
          <a
            key={label}
            style={{ color: "inherit", textUnderlineOffset: 3 }}
            href={asset(
              [
                "/docs/size.html",
                "/benchmarks/benchmark.json",
                "/benchmarks/benchmark.mjs",
              ][i],
            )}
          >
            {label}
          </a>
        ))}
      </div>
    </section>
  );
}
