// Ready-made messages for the assistant people already use, in a terminal. Press one, paste it, done.
import { useEffect, useRef, useState } from "react";
import { buzz } from "./buzz.js";
import { LOGOS } from "./logos.js";

const LATEST = "https://raw.githubusercontent.com/tonysantana1492/sonner-ssr/main/skills/sonner-ssr/SKILL.md";
// The skill lives in the repository, so nobody ever gets an old copy from this page.
const skill = async () => {
  const from = await fetch(LATEST);
  if (!from.ok) throw Error(String(from.status));
  return "Use this skill to add Sonner SSR notifications to my project.\n\n" + (await from.text());
};
// Name, message, and what the terminal shows: > you ask, $ it runs, + it writes, ✓ it is done.
const JOBS = [
  ["Set it up", "Set up Sonner SSR in this project, so my server can send notifications.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt first and follow it.\n\n1. Find out which framework I use, then install sonner-ssr. In Next.js, show me npx sonner-ssr init --dry-run before you run it.\n2. Put one Toaster in the shared layout.\n3. Find a form that saves something and send “Saved” from the server.\n4. Run the type check and the build.\n\nThen tell me what you changed and where to press to see it.", [[">", "Set up Sonner SSR in this project."], ["$", "npx sonner-ssr init --dry-run"], ["", "Next.js App Router · npm · src/app/layout.tsx"], ["$", "npm install sonner-ssr"], ["+", "<Toaster />"], ["+", "await toast.success('Saved')"], ["$", "npm run build"], ["✓", "Your server can send notifications"]]],
  ["Migrate from Sonner", "Move this project from Sonner to Sonner SSR.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt first and follow it.\n\n1. Run npx sonner-ssr migrate --dry-run and show me the result. Wait for my yes.\n2. Keep toasts that only the browser needs. They come from sonner-ssr/sonner.\n3. Send the ones that follow a save or a redirect from the server.\n4. Run npx sonner-ssr doctor, the type check and the build.\n\nThen list each toast you moved.", [[">", "Move this project from Sonner to Sonner SSR."], ["$", "npx sonner-ssr migrate --dry-run"], ["", "Update client imports: src/app/layout.tsx"], ["", "Update client imports: src/app/save.tsx"], ["$", "npx sonner-ssr migrate"], ["$", "npx sonner-ssr doctor"], ["$", "npm run build"], ["✓", "Every toast moved"]]],
  ["Teach the skill", skill, [[">", "Use this skill in my project."], ["", "Reading sonner-ssr/SKILL.md"], ["$", "npm install sonner-ssr"], ["+", "import { toast } from 'sonner-ssr/server'"], ["+", "await toast.success('Order shipped')"], ["$", "npm run build"], ["✓", "Ready. Ask for any notification"]]],
  ["Check if it fits", "Look at Sonner SSR and tell me if it fits my project. Don’t install anything.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt and https://github.com/tonysantana1492/sonner-ssr.\n\n1. Explain in plain words what it does.\n2. Compare it with the way I show notifications today.\n3. Tell me what it can’t do, or what I would have to change.\n4. Write the smallest example for my framework.\n\nFinish with a clear yes or no, and why.", [[">", "Does Sonner SSR fit my project? Don’t install anything."], ["", "Reading llms.txt"], ["", "Reading src/app/layout.tsx"], ["", "What it does, in plain words"], ["", "What it can’t do"], ["", "The smallest example for this project"], ["✓", "A clear yes or no, and why"]]],
];
const INK = { ">": ["#ffffff", "#c9a6ff"], $: ["#dfe3ea", "#8fbcff"], "": ["#a3acba", "#a3acba"], "+": ["#a5e3b0", "#7fe3a3"], "✓": ["#7fe3a3", "#7fe3a3"] };
const TICK = "m4 10.500 4 4 8-9", CROSS = "M5 5l10 10M15 5 5 15", PROMPT = "M4 5l5 5-5 5M11 15h6";
const SHEETS = "M7.500 7.500V5a1.800 1.800 0 0 1 1.800-1.800H15A1.800 1.800 0 0 1 16.800 5v5.700a1.800 1.800 0 0 1-1.800 1.800h-2.500M5 7.500h5.700a1.800 1.800 0 0 1 1.800 1.800V15a1.800 1.800 0 0 1-1.800 1.800H5A1.800 1.800 0 0 1 3.200 15V9.300A1.800 1.800 0 0 1 5 7.500Z";
// The old way, for browsers and frames that keep the clipboard to themselves.
function byHand(text) {
  const area = document.createElement("textarea"), back = document.activeElement;
  area.value = text;
  area.style.cssText = "position:fixed;opacity:0";
  document.body.append(area);
  area.select();
  const done = document.execCommand("copy");
  area.remove();
  back?.focus({ preventScroll: true });
  if (!done) throw Error("blocked");
}
const write = (text) => (navigator.clipboard ? navigator.clipboard.writeText(text).catch(() => byHand(text)) : byHand(text));
// Safari only lets a page copy text that arrives later when it is handed over as a promise.
async function copy(what) {
  if (typeof what === "string") return write(what);
  const text = what().catch(() => `Read ${LATEST} and follow it to add Sonner SSR notifications to my project.`);
  if (globalThis.ClipboardItem && navigator.clipboard?.write)
    try { return await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]); } catch {}
  await write(await text);
}

const Sign = ({ d, size, width, color = "currentColor" }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 20 20" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ALL = { line: 99, at: 999 };

export function Console() {
  const [job, setJob] = useState(0), [done, setDone] = useState(""), [beat, setBeat] = useState(0), [now, setNow] = useState(ALL);
  const box = useRef(null), timer = useRef(0), pressed = useRef(0);
  // Types the commands and lets the answers drop in. With reduced motion everything is there at once.
  const play = (which) => {
    clearTimeout(timer.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setNow(ALL);
    const lines = JOBS[which][2];
    const go = (line, at) => {
      const [mark, text] = lines[line], typed = mark === ">" || mark === "$", end = !typed || at >= text.length;
      setNow({ line, at: end ? 999 : at });
      if (end && line === lines.length - 1) return;
      timer.current = setTimeout(() => (end ? go(line + 1, 0) : go(line, at + 2)), end ? (typed ? 420 : 210) : 26);
    };
    setNow({ line: 0, at: 0 });
    timer.current = setTimeout(() => go(0, 0), 260);
  };
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      if (!pressed.current) play(0);
    }, { threshold: 0.4 });
    seen.observe(box.current);
    return () => { seen.disconnect(); clearTimeout(timer.current); };
  }, []);
  const take = (i) => {
    const mine = ++pressed.current;
    buzz("tick"); setJob(i); setDone(""); play(i);
    // Only the last press speaks: the skill may still be on its way when another one is chosen.
    const say = (how) => { if (mine !== pressed.current) return; setDone(how); if (how === "yes") setBeat((n) => n + 1); };
    copy(JOBS[i][1]).then(() => say("yes"), () => say("no"));
  };
  const all = JOBS[job][2], last = Math.min(now.line, all.length - 1);
  return (
    <section ref={box} id="ai" className="wall-w4 con">
      <div className="con-in">
        <h2 className="con-title">Skip the docs.<br />Let your AI do it.</h2>
        <div className="con-win">
          <div className="con-top"><svg aria-hidden="true" width="56" height="14" viewBox="0 0 56 14"><circle cx="7" cy="7" r="6.500" fill="#ff5f57" /><circle cx="28" cy="7" r="6.500" fill="#febc2e" /><circle cx="49" cy="7" r="6.500" fill="#28c840" /></svg><span>my-app — your AI agent</span></div>
          <div className="con-split">
            <div className="con-menu" role="group" aria-label="What should your AI do?">
              <p><b>?</b> What should your AI do</p>
              {JOBS.map(([name], i) => {
                const how = i === job ? done : "";
                return <button key={name} type="button" aria-pressed={i === job} data-done={how || undefined} onClick={() => take(i)}><i aria-hidden="true">❯</i><span>{name}</span><em><Sign d={{ yes: TICK, no: CROSS }[how] ?? SHEETS} size={17} width={1.8} />{{ yes: "copied", no: "blocked" }[how] ?? "copy"}</em></button>;
              })}
            </div>
            <div className="con-run">
              {all.slice(0, last + 1).map(([mark, text], i) => <div key={i} className="con-line" style={{ color: INK[mark][0] }}><b aria-hidden="true" style={{ color: INK[mark][1] }}>{mark}</b><span>{i === last ? text.slice(0, now.at) : text}{i === last && <span className="con-caret" aria-hidden="true" />}</span></div>)}
            </div>
          </div>
          <div className="con-end" role="status" data-done={done || undefined}>
            <Sign d={{ yes: TICK, no: CROSS }[done] ?? PROMPT} size={24} width={2.1} color={{ yes: "#7fe3a3", no: "#ff9d95" }[done] ?? "#8fbcff"} />
            <span>{{ yes: "Copied. Now paste it in your AI agent.", no: "Your browser blocked the copy. Press it again." }[done] ?? "Press one to copy it, then paste it in your AI agent."}</span>
            {done === "yes" && <span aria-hidden="true" className="con-keys"><kbd>{/Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl"}</kbd><kbd>V</kbd></span>}
          </div>
        </div>
        <ul key={beat} className="con-dock" aria-label="Works with" data-hop={beat ? "" : undefined}>
          {LOGOS.map(([name, color, art], i) => <li key={name} style={{ "--n": i }}><span><svg aria-hidden="true" viewBox="0 0 24 24" fill={color ?? "none"} fillRule="evenodd" dangerouslySetInnerHTML={{ __html: art }} /></span>{name}</li>)}
        </ul>
      </div>
    </section>
  );
}
