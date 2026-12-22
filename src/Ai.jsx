// Ready-made messages for the assistant people already use. Press one, paste it, done.
import { useRef, useState } from "react";
import { buzz } from "./buzz.js";
import { LOGOS } from "./logos.js";

const LATEST = "https://raw.githubusercontent.com/tonysantana1492/sonner-ssr/main/skills/sonner-ssr/SKILL.md";
// The skill lives in the repository, so nobody ever gets an old copy from this page.
const skill = async () => {
  const from = await fetch(LATEST);
  if (!from.ok) throw Error(String(from.status));
  return "Use this skill to add Sonner SSR notifications to my project.\n\n" + (await from.text());
};
const JOBS = [
  ["Set it up", "Add it to my project", "#1a6fe8", "M10 3v14M3 10h14", "Set up Sonner SSR in this project, so my server can send notifications.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt first and follow it.\n\n1. Find out which framework I use, then install sonner-ssr. In Next.js, show me npx sonner-ssr init --dry-run before you run it.\n2. Put one Toaster in the shared layout.\n3. Find a form that saves something and send “Saved” from the server.\n4. Run the type check and the build.\n\nThen tell me what you changed and where to press to see it."],
  ["Migrate", "Move me from Sonner", "#d9480f", "M3 7h12.500M12 3.500 15.500 7 12 10.500M17 13H4.500M8 9.500 4.500 13 8 16.500", "Move this project from Sonner to Sonner SSR.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt first and follow it.\n\n1. Run npx sonner-ssr migrate --dry-run and show me the result. Wait for my yes.\n2. Keep toasts that only the browser needs. They come from sonner-ssr/sonner.\n3. Send the ones that follow a save or a redirect from the server.\n4. Run npx sonner-ssr doctor, the type check and the build.\n\nThen list each toast you moved."],
  ["Teach it", "Give it the whole skill", "#7a4df0", "M10 5.500C8 4 5.500 3.700 2.500 4v11.500c3-.300 5.500 0 7.500 1.500 2-1.500 4.500-1.800 7.500-1.500V4C14.500 3.700 12 4 10 5.500ZM10 5.500V17", skill],
  ["Ask first", "Does it fit my project?", "#0f8a5f", "M7 7.500a3 3 0 1 1 4.500 2.600c-1 .600-1.500 1.200-1.500 2.400M10 16h.010", "Look at Sonner SSR and tell me if it fits my project. Don’t install anything.\n\nRead https://tonysantana1492.github.io/sonner-ssr/llms.txt and https://github.com/tonysantana1492/sonner-ssr.\n\n1. Explain in plain words what it does.\n2. Compare it with the way I show notifications today.\n3. Tell me what it can’t do, or what I would have to change.\n4. Write the smallest example for my framework.\n\nFinish with a clear yes or no, and why."],
];
// Safari only lets a page copy text that arrives later when it is handed over as a promise.
async function copy(what) {
  if (typeof what === "string") return navigator.clipboard.writeText(what);
  const text = what().catch(() => `Read ${LATEST} and follow it to add Sonner SSR notifications to my project.`);
  if (globalThis.ClipboardItem && navigator.clipboard.write)
    try { return await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) })]); } catch {}
  await navigator.clipboard.writeText(await text);
}

export function Ai() {
  const [done, setDone] = useState(null), timer = useRef(0);
  const say = (at, how) => { clearTimeout(timer.current); setDone([at, how]); timer.current = setTimeout(() => setDone(null), 3200); };
  const take = (at) => { buzz("tick"); copy(JOBS[at][4]).then(() => say(at, "yes"), () => say(at, "no")); };
  return (
    <section id="ai" className="wall-w4 ai">
      <div className="ai-in">
        <h2>Skip the docs.<br />Let your AI do it.</h2>
        <div className="ai-jobs">
          {JOBS.map(([name, line, color, d], i) => {
            const how = done?.[0] === i ? done[1] : "";
            return (
              <button key={name} type="button" className="ai-job" data-done={how || undefined} onClick={() => take(i)} style={{ "--lit": color }}>
                <span className="ai-sign"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></span>
                <span className="ai-words"><b>{name}</b><span>{line}</span></span>
                <span className="ai-copy"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round">{how === "yes" ? <path d="m4.500 10.500 3.700 3.700 7.300-8.200" /> : <><path d="M7.500 7.500V5a1.800 1.800 0 0 1 1.800-1.800H15A1.800 1.800 0 0 1 16.800 5v5.700a1.800 1.800 0 0 1-1.800 1.800h-2.500" /><rect x="3.200" y="7.500" width="9.300" height="9.300" rx="1.800" /></>}</svg>{{ yes: "Copied, paste it", no: "Copy blocked" }[how] ?? "Copy"}</span>
              </button>
            );
          })}
        </div>
        <div className="ai-where" data-now={done?.[1] === "yes" ? "" : undefined}>
          <p role="status">{done?.[1] === "yes" ? "Copied. Now paste it here" : "Then paste it here"}</p>
          <ul>
            {LOGOS.map(([name, color, art], i) => <li key={name} style={{ "--n": i }}><span><svg aria-hidden="true" viewBox="0 0 24 24" fill={color ?? "none"} fillRule="evenodd" dangerouslySetInnerHTML={{ __html: art }} /></span>{name}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
