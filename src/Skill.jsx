// The skill that teaches an assistant this library: install it, or copy it. It lives in the
// repository, so nobody ever gets an old copy from this page.
import { useRef, useState } from "react";

const REPO = "tonysantana1492/sonner-ssr", PATH = "skills/sonner-ssr/SKILL.md";
const LATEST = `https://raw.githubusercontent.com/${REPO}/main/${PATH}`;
const WAYS = [
  ["Claude Code", ["/plugin marketplace add " + REPO, "/plugin install sonner-ssr@sonner-ssr"], "Type both lines in Claude Code. To get a newer version, run /plugin update sonner-ssr@sonner-ssr."],
  ["Cursor, Codex and others", ["npx skills add " + REPO], "Run it in your project. To get a newer version, run npx skills update."],
  ["No install", null, "It copies the version that is on GitHub right now. Paste it into any assistant with what you want to build."],
];
const Mark = ({ done }) => (
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {done ? <path d="m4.500 10.500 3.700 3.700 7.300-8.200" /> : <path d="M7.500 7.500V5a1.800 1.800 0 0 1 1.800-1.800H15A1.800 1.800 0 0 1 16.800 5v5.700a1.800 1.800 0 0 1-1.800 1.800h-2.500M5 7.500h5.700a1.800 1.800 0 0 1 1.800 1.800V15a1.800 1.800 0 0 1-1.800 1.800H5A1.800 1.800 0 0 1 3.200 15V9.300A1.800 1.800 0 0 1 5 7.500Z" />}
  </svg>
);

const whole = async () => {
  const from = await fetch(LATEST);
  if (!from.ok) throw Error(String(from.status));
  return "Use this skill to add Sonner SSR notifications to my project.\n\n" + (await from.text());
};
// Safari only lets a page copy text that arrives later when it is handed over as a promise.
async function copyLatest() {
  const text = whole().catch(() => `Read ${LATEST} and follow it to add Sonner SSR notifications to my project.`);
  if (globalThis.ClipboardItem && navigator.clipboard.write)
    try { return await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]); } catch {}
  await navigator.clipboard.writeText(await text);
}

export function Skill() {
  const [way, setWay] = useState(0), [done, setDone] = useState(""), timer = useRef(0);
  const [, lines, note] = WAYS[way];
  const say = (what) => { clearTimeout(timer.current); setDone(what); timer.current = setTimeout(() => setDone(""), 2200); };
  const copy = (line) => { navigator.clipboard?.writeText(line).catch(() => {}); say(line); };
  return (
    <div className="skill">
      <div className="skill-about">
        <h3>Or teach it once, with the skill</h3>
        <p>Your assistant learns which message fits each moment, how to send it from your server and what to avoid. The skill lives with the code, so it always matches the latest version.</p>
        <a href={`https://github.com/${REPO}/blob/main/${PATH}`}>Read the skill</a>
      </div>
      <div className="skill-ways">
        <div className="skill-tabs" role="group" aria-label="How to get the skill">
          {WAYS.map(([label], i) => <button key={label} type="button" aria-pressed={way === i} onClick={() => { setWay(i); setDone(""); }}>{label}</button>)}
        </div>
        <div className="skill-do">
          {lines ? lines.map((line) => (
            <button key={line} type="button" className="skill-line" aria-label={"Copy " + line} onClick={() => copy(line)}><code>{line}</code><span><Mark done={done === line} /></span></button>
          )) : (
            <button type="button" className="fly" onClick={() => { say("wait"); copyLatest().then(() => say("all"), () => say("no")); }} style={{ "--a": "#1a6fe8", "--b": "#0a50c2" }}><Mark done={done === "all"} />{{ all: "Copied, now paste it", wait: "Getting the latest", no: "Your browser didn’t allow it" }[done] ?? "Copy the skill"}</button>
          )}
        </div>
        <p>{note}</p>
      </div>
    </div>
  );
}
