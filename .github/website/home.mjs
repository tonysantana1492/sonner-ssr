import { base, end, ok, open, run } from "./kit.mjs";
const to = (p, name, gap = 110) => p.getByRole("heading", { name }).first().evaluate((e, gap) => scrollTo(0, e.getBoundingClientRect().top + scrollY - gap), gap);
const server = (p) => p.locator('section[aria-label="Your server"]');
const cards = (p) => p.locator('section[aria-label^="Notifications"] > div');
const wait = (p, ms) => p.waitForTimeout(ms);
const says = async (p) => (await server(p).innerText()).replace(/\n/g, " ");

// Presses an icon in the dock and measures when the choice, the code and the card change.
const live = 'section[aria-label^="Notifications"]';
const press = (p, name, title) =>
  p.evaluate(
    ([name, title]) =>
      new Promise((done) => {
        const dock = [...document.querySelectorAll('[aria-label="Send a notification"] button')];
        const button = dock.find((b) => b.getAttribute("aria-label") === name);
        const start = performance.now(), out = {};
        const frame = () => {
          const t = Math.round(performance.now() - start);
          if (out.selected === undefined && button.getAttribute("aria-pressed") === "true") out.selected = t;
          // The words are on the page's own notification, and nothing around them hides them.
          const shown = (e) => { let o = 1; for (; e; e = e.parentElement) o *= +getComputedStyle(e).opacity; return o > 0.5; };
          const seen = [...document.querySelectorAll('section[aria-label^="Notifications"] [data-part]')].some((e) => e.innerText.includes(title) && shown(e));
          if (seen && t > 120) out.seen = t;
          if (out.seen || t > 4000) {
            out.pressed = dock.filter((b) => b.getAttribute("aria-pressed") === "true").length;
            done(out);
          } else requestAnimationFrame(frame);
        };
        button.click();
        frame();
      }),
    [name, title],
  );
const hero = (width, options) => async () => {
  const p = await open("Main", width, 900, options);
  for (const [name, title] of [["Success", "Order shipped"], ["Approval", "Release agent"], ["Message", "Maya Chen"], ["Warning", "Storage is almost full"], ["Error", "Payment declined"], ["Information", "Maintenance tonight"]]) {
    const r = await press(p, name, title);
    ok(`hero ${width} ${name}`, r.selected < 400 && r.seen < 2500 && r.pressed === 1, JSON.stringify(r));
    await wait(p, 700);
  }
  for (const [name, action, result] of [["Message", "Like", "You liked"], ["Approval", "Reject", "Deploy stopped"], ["Warning", "Make room", "12 GB freed"]]) {
    await press(p, name, "");
    await wait(p, 1800);
    await p.locator(live).locator(`:not([inert] *) > button:text-is("${action}")`).last().click();
    await wait(p, 1800);
    ok(`hero ${width} ${action}`, (await p.locator(live).allInnerTexts()).join().includes(result));
    ok(`hero ${width} the server heard ${action}`, (await p.locator("#press ~ div [role=status]").innerText()) === "Received: " + action);
  }
};
const control = async () => {
  const p = await open("Main", 1440, 1000), signal = p.getByRole("switch", { name: "Phone has signal" });
  const line = async (name, ms = 900) => { await p.getByRole("button", { name }).click(); await wait(p, ms); };
  const phone = () => signal.evaluate((e) => e.closest("section").innerText);
  // Light runs along the bar of a job that goes on, and rests when it stops. The copy of the old card, on its way out, does not count.
  const runs = () => signal.evaluate((e) => document.getAnimations().filter((x) => x.animationName === "run" && x.playState === "running" && e.closest("section").contains(x.effect.target) && !x.effect.target.closest("[inert]")).length);
  await line("job.progress(38)", 500);
  ok("the bar keeps moving", (await runs()) === 1, await runs());
  await line("job.send('fail')", 500);
  ok("a stopped bar rests", (await runs()) === 0, await runs());
  await line("job.send('complete')");
  ok("server completes", (await phone()).includes("Ready to watch"));
  await line("job.progress(38)", 0);
  let words = "";
  for (let i = 0; i < 20; i++) {
    await wait(p, 150);
    words = await phone();
    if (/\d+%/.test(words) && !words.includes("Ready to watch")) break;
  }
  ok("server rewinds", /\d+%/.test(words) && !words.includes("Ready to watch"), words.slice(0, 200));
  await signal.click();
  await line("job.send('complete')");
  ok("no signal: frozen", (await phone()).includes("No signal") && !(await phone()).includes("Ready to watch"));
  await signal.click();
  await wait(p, 900);
  ok("signal back: up to date", (await phone()).includes("Ready to watch"));
  await line("job.dismiss()");
  ok("server takes it back", !(await phone()).includes("Ready to watch"));
};
const answers = async () => {
  const p = await open("Main", 1440, 1000), bar = server(p);
  const wall = p.locator("section").filter({ has: p.getByRole("heading", { name: "The answer goes" }) });
  await to(p, "The answer goes", 30);
  await wait(p, 1200);
  ok("bar is up", await bar.isVisible());
  for (const [button, word] of [["Reject", "reject"], ["Decline", "decline"], ["Mute", "mute"], ["Remind me", "remind-me"], ["3 stars", "stars: 3"]]) {
    await wall.getByRole("button", { name: button, exact: true }).click();
    await wait(p, 1700);
    ok("server hears " + button, (await says(p)).includes(word) && (await says(p)).includes("Received"), await says(p));
  }
  await wall.getByRole("button", { name: "Reply", exact: true }).first().click();
  await wall.getByPlaceholder("Message").fill("See you");
  await p.keyboard.press("Enter");
  await wait(p, 1700);
  ok("server hears a reply", (await says(p)).includes("reply"));
};
const gallery = async () => {
  const p = await open("Main", 1440, 1000), g = p.locator(".gal"), show = p.getByRole("group", { name: "Show", exact: true });
  const boxes = () => g.evaluate((e) => {
    const r = [...e.children].filter((c) => !c.inert).map((c) => c.getBoundingClientRect());
    let over = 0;
    r.forEach((a, i) => r.forEach((b, j) => { if (i < j && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) over++; }));
    return [r.length, over];
  });
  await g.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200));
  await wait(p, 1200);
  const [total, over] = await boxes();
  ok("examples do not overlap", total >= 30 && !over, total + " " + over);
  let sum = 0;
  for (const kind of ["Success", "Information", "Warnings", "Errors", "Loading", "Messages", "Rich designs"]) {
    await show.getByRole("button", { name: kind, exact: true }).click();
    await wait(p, 800);
    const [n, hit] = await boxes();
    sum += n;
    if (!n || hit) ok("group " + kind, false, n + " " + hit);
  }
  ok("groups add up", sum === total, sum);
  await show.getByRole("button", { name: "All", exact: true }).click();
  await wait(p, 800);
  const names = await g.locator(".hit").evaluateAll((a) => a.map((b) => b.getAttribute("aria-label"))), bad = [];
  for (const name of names) {
    await g.getByRole("button", { name, exact: true }).first().evaluate((e) => e.click());
    await wait(p, 320);
    if (!/toast\.|job|notify|send|createFlash|agent\.|createAgentJob/.test(await says(p))) bad.push(name.slice(0, 40) + " > " + (await says(p)));
  }
  ok("every card names its line", !bad.length, bad.join("|"));
  await wait(p, 4500);
  ok("page keeps at most six", (await cards(p).count()) <= 6, await cards(p).count());
};
// Light flies when someone presses a card. A card that moves on to its next step only changes.
const updates = async () => {
  const p = await open("Main", 1440, 1000), g = p.locator(".gal");
  await g.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200));
  await wait(p, 1200);
  const seen = await g.locator(".hit").evaluateAll(async (hits) => {
    const sky = [...document.querySelectorAll("canvas")].find((c) => c.style.position === "fixed"), pen = sky.getContext("2d");
    const lit = () => pen.getImageData(0, 0, sky.width, sky.height).data.some((v) => v);
    const list = () => [...document.querySelectorAll('section[aria-label^="Notifications"] > div:not([inert])')].map((c) => c.innerText).join();
    const hit = hits.find((b) => /tests/i.test(b.getAttribute("aria-label"))), at = performance.now();
    hit.click();
    let flew = false, last = "", changes = [];
    while (performance.now() - at < 5200) {
      await new Promise(requestAnimationFrame);
      const now = performance.now() - at, on = lit(), text = list();
      if (now < 1000) flew ||= on;
      else if (text !== last) changes.push([Math.round(now), text.slice(0, 30)]);
      if (now > 1900 && on) return { flew, late: Math.round(now), changes };
      last = text;
    }
    return { flew, late: 0, changes };
  });
  ok("a press sends light", seen.flew, JSON.stringify(seen));
  ok("an update sends none", !seen.late && seen.changes.length > 0, JSON.stringify(seen));
};
const stage = '[style*="#dde6f0"],[style*="rgb(221, 230, 240)"]';
const moments = [["Turns", "× 5", 5000], ["Holds", "Back online", 5000], ["Shows once", "Only", 3000], ["Keeps", "Dinner at eight?", 4800], ["Goes further", "Slack or Discord", 1500], ["Dresses", "You’re on the list", 1800], ["Speaks", "Ajustes", 2600], ["Waits", "I found a flat by the river", 5200]];
const scenes = async () => {
  const p = await open("Main", 1440, 1000), st = p.locator(stage).first(), group = p.getByRole("group", { name: "What it takes care of" });
  await st.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 150));
  for (const [name, text, ms] of moments) {
    await group.getByRole("button", { name: new RegExp("^" + name) }).click();
    await wait(p, ms);
    ok("scene " + name, (await st.innerText()).includes(text), (await st.innerText()).replace(/\n+/g, " / ").slice(-160));
  }
};
// The real toasts: a light runs round each card where it lands, and leaves nothing behind.
const real = (width) => async () => {
  const p = await open("Main", width, 900), group = p.getByRole("group", { name: "Position" });
  await to(p, "Put it where");
  await wait(p, 800);
  const lit = () => p.evaluate(() => {
    const c = [...document.querySelectorAll("canvas[aria-hidden]")].at(-1), d = c.getContext("2d").getImageData(0, 0, c.width || 1, c.height || 1).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 16) if (d[i] > 20) n++;
    return n;
  });
  for (const button of await group.getByRole("button").all()) {
    const name = (await button.getAttribute("aria-label")) ?? (await button.innerText());
    await button.evaluate((e) => e.click());
    let most = 0;
    for (let i = 0; i < 6; i++) { await wait(p, 90); most = Math.max(most, await lit()); }
    await wait(p, 1500);
    const seen = await cards(p).evaluateAll((a) => a.filter((e) => +getComputedStyle(e).opacity > 0.9).length);
    ok(`${width} lands at ${name}`, most > 50 && !(await lit()) && seen > 0, `${most} ${seen}`);
  }
  await p.getByRole("switch", { name: "Light the border" }).click();
  await p.getByRole("button", { name: "Send it", exact: true }).click();
  await wait(p, 350);
  ok(width + " light can be off", !(await lit()));
  await p.getByRole("button", { name: "Clear", exact: true }).click();
  await wait(p, 1200);
  ok(width + " clear", !(await cards(p).count()));
};
const designs = async () => {
  const p = await open("Main", 1440, 900);
  await to(p, "Your server designs", 90);
  await p.getByRole("button", { name: "Portrait", exact: true }).click();
  await wait(p, 600);
  ok("design picked", (await p.getByRole("button", { name: "Portrait", exact: true }).getAttribute("aria-pressed")) === "true");
};
const calm = async () => {
  const p = await open("Main", 1440, 900, { reducedMotion: "reduce" }), st = p.locator(stage).first(), group = p.getByRole("group", { name: "What it takes care of" });
  ok("reduced motion keeps bars still", await p.evaluate(() => !document.getAnimations().some((x) => x.animationName === "run")));
  const r = await press(p, "Error", "Payment declined");
  ok("reduced motion shows at once", r.seen < 700, JSON.stringify(r));
  for (const [name, text] of moments.filter(([n]) => ["Turns", "Keeps", "Holds"].includes(n))) {
    await group.getByRole("button", { name: new RegExp("^" + name) }).click();
    await wait(p, 350);
    ok("still scene " + name, (await st.innerText()).includes(text));
  }
};
const size = async () => {
  for (const [name, width] of [["Main", 1100], ["Main", 1280], ["Main", 1440], ["Main", 1920], ["Main", 768], ["Main", 390], ["Main", 360], ["Main", 320], ["Docs", 320], ["Docs", 768], ["Playground", 320], ["Playground", 768]]) {
    const p = await open(name, width);
    const over = await p.evaluate(() => [...document.querySelectorAll("header a, h1, h2, input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length + (document.documentElement.scrollWidth > innerWidth));
    ok(`fits ${name} ${width}`, !over);
    await p.close();
  }
};
// How many show at once, and the close button.
const stack = async () => {
  const p = await open("Main", 1440, 1000), most = p.getByRole("group", { name: "Visible at once" });
  await to(p, "Put it where");
  await wait(p, 600);
  const seen = () => cards(p).evaluateAll((a) => a.filter((e) => +getComputedStyle(e).opacity > 0.5).length);
  for (const n of ["3", "1", "5", "10"]) {
    await most.getByRole("button", { name: n, exact: true }).click();
    await p.getByRole("button", { name: "Send ten" }).click();
    await wait(p, 2400);
    ok("shows " + n + " of ten", (await seen()) === +n && (await cards(p).count()) === 10, (await seen()) + " of " + (await cards(p).count()));
    await p.getByRole("button", { name: "Clear", exact: true }).click();
    await wait(p, 900);
  }
  const close = () => cards(p).first().getByRole("button", { name: /close|dismiss/i }).count();
  await p.getByRole("button", { name: "Send it", exact: true }).click();
  await wait(p, 900);
  const on = await close();
  await p.getByRole("switch", { name: "Close button" }).click();
  await p.getByRole("button", { name: "Clear", exact: true }).click();
  await wait(p, 900);
  await p.getByRole("button", { name: "Send it", exact: true }).click();
  await wait(p, 900);
  ok("close button on and off", on === 1 && (await close()) === 0, on + " " + (await close()));
};
// Our own scroll bar: hidden, shown while scrolling or near the edge, and it can be dragged.
const scroll = async () => {
  const p = await open("Main", 1280, 800), bar = p.locator(".bar").first(), on = () => bar.evaluate((e) => +getComputedStyle(e).opacity > 0.9), top = () => p.evaluate(() => Math.round(scrollY));
  ok("no native bar", await p.evaluate(() => innerWidth === document.documentElement.clientWidth && getComputedStyle(document.documentElement).scrollbarWidth === "none"));
  ok("hidden at rest", !(await on()));
  await p.mouse.move(600, 400);
  await p.mouse.wheel(0, 900);
  for (let i = 0; i < 12 && !((await on()) && (await top()) > 500); i++) await wait(p, 100);
  ok("shows while scrolling", (await on()) && (await top()) > 500);
  await wait(p, 1500);
  ok("goes away", !(await on()));
  await p.mouse.move(1277, 400);
  await wait(p, 400);
  ok("shows near the edge", await on());
  const was = await top(), thumb = await bar.locator("i").boundingBox();
  ok("thin", thumb.width <= 8, thumb.width);
  await p.mouse.move(1276, thumb.y + thumb.height / 2);
  await p.mouse.down();
  await p.mouse.move(1276, thumb.y + thumb.height / 2 + 300, { steps: 5 });
  ok("drag moves the page", (await top()) > was + 1500, was + " > " + (await top()));
  await p.mouse.up();
  await p.mouse.move(600, 400);
  await p.keyboard.press("End");
  await wait(p, 1200);
  ok("keyboard still scrolls", await p.evaluate(() => scrollY + innerHeight > document.documentElement.scrollHeight - 5));
  const phone = await open("Main", 390, 844, { hasTouch: true, isMobile: true });
  ok("touch keeps its own", !(await phone.locator(".bar").count()));
};
// The assistant section is a terminal: one press copies the whole message, runs the commands and says where to paste.
const skill = async () => {
  const p = await open("Main", 1440, 1000), box = p.locator("#ai"), asked = [];
  await p.evaluate(() => { globalThis.took = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { globalThis.took = t; } }, configurable: true }); });
  await p.route("https://raw.githubusercontent.com/**", (r) => { asked.push(r.request().url()); return asked.length < 2 ? r.fulfill({ body: "# The newest skill", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
  await p.getByRole("link", { name: "Set it up with AI" }).click();
  await wait(p, 1200);
  ok("the button leads to it", await box.evaluate((e) => Math.abs(e.getBoundingClientRect().top) < 90));
  ok("after what your server needs to say", await box.evaluate((e) => e.previousElementSibling.innerText.includes("Whatever your server needs to say")));
  const words = await box.innerText();
  ok("shows no long message", words.length < 600 && !words.includes("llms.txt"), words);
  for (const name of ["Claude Code", "Codex", "Cursor"]) ok("shows " + name, await box.getByRole("listitem").filter({ hasText: name }).locator("svg").isVisible());
  const took = async (name) => { await box.getByRole("button", { name: new RegExp("^" + name) }).click(); await wait(p, 500); return p.evaluate(() => globalThis.took); };
  ok("copies the setup", (await took("Set it up")).startsWith("Set up Sonner SSR in this project"));
  ok("says where to paste", (await box.getByRole("status").innerText()) .startsWith("Copied. Now paste it in your AI agent."));
  await wait(p, 6000);
  ok("runs the commands", (await box.locator(".con-run").innerText()).includes("npx sonner-ssr init --dry-run") && (await box.locator(".con-run").innerText()).includes("Your server can send notifications"));
  ok("copies the migration", (await took("Migrate")).includes("npx sonner-ssr migrate --dry-run"));
  ok("copies the question", (await took("Check if it fits")).includes("tell me if it fits"));
  ok("asks GitHub only when pressed", !asked.length);
  ok("copies the newest skill", (await took("Teach the skill")).endsWith("# The newest skill"));
  ok("without GitHub it copies the address", (await took("Teach the skill")).startsWith("Read https://raw.githubusercontent.com/"));
  await p.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error("no"); }; globalThis.byHand = ""; document.execCommand = () => { globalThis.byHand = document.activeElement.value; return true; }; });
  await took("Migrate");
  ok("copies another way when the clipboard is closed", (await p.evaluate(() => globalThis.byHand)).startsWith("Move this project") && (await box.getByRole("status").innerText()).startsWith("Copied"));
  await p.evaluate(() => { document.execCommand = () => false; });
  await took("Migrate");
  ok("says when the copy is blocked", (await box.getByRole("status").innerText()).startsWith("Your browser blocked the copy"));
  const still = await open("Main", 390, 844, { reducedMotion: "reduce" });
  await still.locator("#ai").getByRole("button", { name: /^Migrate/ }).click();
  await wait(still, 200);
  ok("with reduced motion it is all there at once", (await still.locator(".con-run").innerText()).includes("Every toast moved"));
};
// A finger sees the button itself answer, not the blue square of the browser.
const square = async () => {
  for (const [page, names] of [["Main", ["Information", "Read the docs"]], ["Playground", ["Send it"]], ["Docs", ["Copy"]], ["studio.html", []]]) {
    const p = await open(page, 390, 844, { hasTouch: true, isMobile: true });
    const left = await p.evaluate(() => [...document.querySelectorAll("a,button,input,label,summary,[role]")].filter((e) => getComputedStyle(e).webkitTapHighlightColor !== "rgba(0, 0, 0, 0)").length);
    ok(page + " paints no square", !left, left);
    for (const name of names) {
      const it = p.getByRole(name === "Read the docs" ? "link" : "button", { name, exact: true }).first(), look = () => it.evaluate((e) => { const s = getComputedStyle(e); return s.opacity + s.transform; });
      await it.scrollIntoViewIfNeeded();
      const rest = await look();
      await it.hover();
      await p.mouse.down();
      await wait(p, 300);
      ok(name + " answers a press", (await look()) !== rest, rest);
      await p.mouse.move(2, 2);
      await p.mouse.up();
    }
  }
};
// A phone feels what it receives. The page never vibrates by itself, nor on a computer.
const haptics = async () => {
  const listen = () => { globalThis.felt = []; Object.defineProperty(Navigator.prototype, "vibrate", { value: (beats) => felt.push(beats.length) && true, configurable: true, writable: true }); };
  for (const [name, options, on] of [["phone", { hasTouch: true, isMobile: true }, true], ["computer", {}, false]]) {
    const p = await open("Main", 390, 844, options);
    await p.evaluate(listen);
    await wait(p, 1500);
    ok(name + " stays still by itself", !(await p.evaluate(() => felt.length)));
    for (const [button, beats] of [["Success", 3], ["Error", 5], ["Message", 3]]) {
      await p.evaluate(() => { felt.length = 0; });
      await press(p, button, "");
      await wait(p, 900);
      const felt = await p.evaluate(() => globalThis.felt.join());
      ok(`${name} ${button}`, felt === (on ? String(beats) : ""), felt);
    }
    const flip = p.getByRole("switch", { name: "Vibrate the phone" });
    await p.evaluate(() => { felt.length = 0; });
    await flip.click();
    await wait(p, 1500);
    ok(name + " switched off", (await flip.getAttribute("aria-checked")) === "false" && !(await p.evaluate(() => felt.length)));
    await flip.click();
    await wait(p, 1500);
    ok(name + " switched on", (await p.evaluate(() => felt.length)) === (on ? 1 : 0));
  }
};
// Every icon of the dock shows its card, the one with a bar that never stops moving included.
const upload = async () => {
  const p = await open("Main", 1440, 900);
  const r = await press(p, "Upload", "product-film.mp4");
  ok("hero upload is seen", r.seen < 2500, JSON.stringify(r));
};
// Only the digits of a percentage move: the words around them stay sharp and in place, and rest as plain text.
const wheels = async () => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const p = await open("Main", 1440, 900, { reducedMotion });
    await press(p, "Upload", "Uploading");
    const r = await p.evaluate(() => new Promise((done) => {
      const out = { words: [], turned: 0, moving: 0, faded: 0 }, start = performance.now();
      const frame = () => {
        const e = [...document.querySelectorAll('section[aria-label^="Notifications"] [data-part^=description]')].find((x) => /^Upload/.test(x.innerText) && !x.closest("[data-ghost]"));
        const text = e?.innerText ?? "";
        if (text && out.words.at(-1) !== text) out.words.push(text);
        if (/^Uploading, [1-9]/.test(text)) {
          const c = getComputedStyle(e);
          if (+c.opacity < 0.99 || !/none|blur\(0px\)/.test(c.filter)) out.faded++;
          out.turned += e.querySelectorAll(".odo").length;
          out.moving += e.getAnimations({ subtree: true }).filter((x) => x.animationName === "odo").length;
        }
        if (performance.now() - start < 6000) requestAnimationFrame(frame);
        else { out.left = e?.childElementCount; done(out); }
      };
      frame();
    }));
    const still = reducedMotion === "reduce";
    ok("a percentage stays sharp, " + reducedMotion, !r.faded && r.words.length > 6 && r.words.at(-1) === "Upload complete", JSON.stringify(r));
    ok("its digits " + (still ? "do not turn" : "turn") + ", " + reducedMotion, still ? !r.moving : r.moving > 5, JSON.stringify(r));
  }
};
const place = async (options, width = 1440) => {
  const p = await open("Main", width, 900, options);
  await to(p, /Put it where/, 90);
  // The page sends one by itself when it opens; these checks count their own.
  await p.getByRole("button", { name: "Clear", exact: true }).click();
  await wait(p, 900);
  return p;
};
const clear = async () => {
  const p = await place();
  await p.getByRole("button", { name: /Send ten/ }).click();
  await wait(p, 200);
  await p.getByRole("button", { name: "Clear", exact: true }).click();
  await wait(p, 2600);
  ok("clear stops the ones on their way", (await cards(p).count()) === 0, await cards(p).count());
};
const tap = async () => {
  const p = await place({ hasTouch: true, isMobile: true }, 390);
  await p.getByRole("button", { name: "Send it", exact: true }).tap();
  await wait(p, 1500);
  const r = await cards(p).first().boundingBox();
  await p.touchscreen.tap(r.x + 120, r.y + 24);
  await wait(p, 1000);
  ok("a tap keeps the card", (await cards(p).count()) === 1);
  await wait(p, 11500);
  ok("a tapped card leaves", (await cards(p).count()) === 0, await cards(p).count());
};
// The clipboard keeps the last choice, also when the skill arrives after it.
const late = async () => {
  const p = await open("Main", 1440, 900, { permissions: ["clipboard-read", "clipboard-write"] });
  await p.route(/SKILL\.md/, async (r) => { await wait(p, 1200); await r.fulfill({ body: "# The skill", headers: { "access-control-allow-origin": "*" } }); });
  await to(p, /Skip the docs/);
  const menu = p.getByRole("group", { name: "What should your AI do?" });
  await menu.getByRole("button", { name: /Teach the skill/ }).click();
  await wait(p, 150);
  await menu.getByRole("button").first().click();
  await wait(p, 300);
  const read = () => p.evaluate(() => navigator.clipboard.readText()), first = await read();
  await wait(p, 2200);
  ok("the last choice stays copied", first.length > 40 && (await read()) === first, (await read()).slice(0, 60));
};
const refused = async () => {
  const p = await open("Main", 1440, 900);
  await p.evaluate(() => { document.execCommand = () => false; Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw Error("no"); } }, configurable: true }); });
  const copy = p.getByRole("button", { name: /npm install sonner-ssr/ }).first();
  const seen = await copy.evaluate(async (b) => { b.click(); await new Promise((r) => setTimeout(r, 200)); return b.innerText; });
  ok("a refused copy says so", seen.includes("Blocked"), seen);
};
const editor = async () => {
  const p = await open("Main", 1440, 900);
  await to(p, /designs it too/);
  const box = p.locator("textarea").first(), good = { version: 1, type: "info", content: [{ kind: "title", text: "Hello" }] };
  const say = async (doc) => { await box.fill(JSON.stringify(doc)); await wait(p, 250); return box.evaluate((e) => { let n = e; while (!n.querySelector("[role=status]")) n = n.parentElement; return n.querySelector("[role=status]").innerText; }); };
  ok("the editor takes a good design", (await say(good)) === "Your version", await say(good));
  for (const [name, doc] of [["short colour", { ...good, appearance: { accent: "#f00" } }], ["unknown field", { ...good, colour: "red" }], ["blank title", { ...good, content: [{ kind: "title", text: "  " }] }], ["link without url", { ...good, content: [{ kind: "actions", items: [{ type: "link", label: "Go" }] }] }]])
    ok("the editor refuses a " + name, (await say(doc)) !== "Your version", await say(doc));
};
// Someone on a keyboard goes on from the same place when the control they pressed goes away.
const focus = async () => {
  const p = await open("Main", 1440, 900), at = () => p.evaluate(() => document.activeElement.tagName + " " + (document.activeElement.getAttribute("aria-label") ?? document.activeElement.innerText));
  await press(p, "Message", "Maya Chen");
  await wait(p, 1200);
  await p.getByRole("button", { name: "Reply", exact: true }).first().focus();
  await p.keyboard.press("Enter");
  await wait(p, 300);
  ok("reply opens the field", (await at()) === "INPUT Reply", await at());
  await p.keyboard.type("On my way");
  await p.keyboard.press("Enter");
  await wait(p, 500);
  ok("the reply is sent", (await p.locator("body").innerText()).includes("You: On my way"));
  const wall = p.locator("section").filter({ has: p.getByRole("heading", { name: "The answer goes" }) }).getByRole("button", { name: "Like", exact: true });
  await wall.scrollIntoViewIfNeeded();
  await wall.focus();
  await p.keyboard.press("Enter");
  await wait(p, 500);
  ok("an answer keeps the keyboard there", (await at()) === "BUTTON Undo", await at());
};
const pages = async () => {
  const p = await open("Main", 1440, 900);
  await to(p, /page changes/);
  await p.getByRole("button", { name: "From your server" }).click();
  await wait(p, 1500);
  await p.getByRole("button", { name: "From the browser" }).click();
  const wrong = await p.evaluate(async () => { let bad = 0; const from = performance.now(); while (performance.now() - from < 600) { await new Promise(requestAnimationFrame); if (document.body.innerText.includes("the message is gone")) bad++; } return bad; });
  ok("no verdict before the page moves", !wrong, wrong);
};
// The first notification says welcome, and answers.
const welcome = async () => {
  for (const [width, height, corner] of [[1440, 900, "top-right"], [768, 1024, "bottom-right"], [390, 844, "top-center"]]) {
    const p = await open("Main", width, height), card = cards(p).last();
    await wait(p, 1500);
    ok("welcome " + width, (await cards(p).count()) === 1 && (await card.innerText()).includes("Welcome to Sonner SSR"), await card.innerText());
    const r = await card.boundingBox(), low = r.y > height / 2, mid = Math.abs(r.x + r.width / 2 - width / 2) < 12;
    ok(`welcome ${width} at ${corner}`, (low ? "bottom" : "top") + (mid ? "-center" : "-right") === corner && r.x >= 0 && r.x + r.width <= width && r.y + r.height <= height, JSON.stringify(r));
    if (width > 640) ok("welcome leaves the menu free " + width, await p.locator("header a").evaluateAll((all) => all.every((a) => { const b = a.getBoundingClientRect(); return !b.width || a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); })));
    ok("welcome shows its picture " + width, await card.locator("img").first().evaluate((e) => e.complete && e.naturalWidth > 0));
    await card.getByRole("button", { name: "Say hi", exact: true }).click();
    for (let i = 0; i < 20 && (await p.locator(live).innerText()).includes("Say hi"); i++) await wait(p, 250);
    ok("welcome answers " + width, !(await p.locator(live).innerText()).includes("Say hi"), await p.locator(live).innerText());
    await p.close();
  }
};
// Once for each tab: not again when someone comes back to the home page, but yes in a new tab.
const once = async () => {
  const p = await open("Main", 1440, 900), greets = (q) => q.locator(live).filter({ hasText: "Welcome to Sonner SSR" }).count();
  const settle = async (q) => { await q.waitForLoadState("load"); await wait(q, 3000); };
  await wait(p, 1500);
  ok("a new tab is welcomed", (await greets(p)) === 1);
  for (const [name, address] of [["Docs", "**/docs/index.html"], ["Playground", "**/playground.html"]]) {
    await p.getByRole("link", { name }).first().click();
    await p.waitForURL(address);
    await p.locator("header a").first().click();
    await p.waitForURL("**/index.html");
    await settle(p);
    ok("no second welcome after " + name, !(await greets(p)));
  }
  await p.goBack();
  await p.goForward();
  await settle(p);
  ok("no second welcome with back and forward", !(await greets(p)));
  await press(p, "Success", "Order shipped");
  ok("the icons still send", (await p.locator(live).innerText()).includes("Order shipped"));
  const q = await p.context().newPage();
  await q.goto(base);
  await settle(q);
  ok("another tab is welcomed", (await greets(q)) === 1);
  const r = await open("Docs", 1440);
  await r.locator("header a").first().click();
  await settle(r);
  ok("someone who starts in the docs is welcomed at home", (await greets(r)) === 1);
};
// On a computer a phone shows every notification by itself. What a visitor presses arrives on their own device, not there.
const handset = async () => {
  const p = await open("Main", 1440, 900), list = p.locator(".ph-list"), first = () => list.evaluate((e) => e.children[0].innerText);
  const box = (e) => e.boundingBox(), phone = await box(p.locator(".h-phone")), code = await box(p.locator(".h-code"));
  ok("the phone is on the right of the code", phone.x > code.x + code.width && phone.y + phone.height < 910, JSON.stringify([phone, code]));
  const seen = new Set();
  let most = 0;
  for (let i = 0; i < 16; i++) { seen.add((await first()).split("\n")[0]); most = Math.max(most, await list.evaluate((e) => e.children.length)); await wait(p, 800); }
  ok("notifications keep coming", seen.size >= 4 && most < 14, seen.size + " " + most);
  ok("nobody has to hear them", await list.evaluate((e) => e.inert && e.getAttribute("aria-hidden") === "true"));
  await p.getByRole("button", { name: "Pause the notifications on the phone" }).click();
  await wait(p, 800);
  const still = await first();
  await press(p, "Success", "Order shipped");
  await wait(p, 3500);
  ok("nothing moves on it while it rests", await list.evaluate((e) => !e.getAnimations({ subtree: true }).some((x) => x.playState === "running")));
  ok("it pauses, and a press goes elsewhere", (await first()) === still, still + " > " + (await first()));
  await p.getByRole("button", { name: "Play the notifications on the phone" }).click();
  await wait(p, 5000);
  ok("it plays again", (await first()) !== still);
  await p.evaluate(() => scrollTo(0, 4000));
  await wait(p, 3500);
  const away = await list.innerText();
  await wait(p, 3500);
  ok("it rests out of sight", (await list.innerText()) === away);
  const calm = await open("Main", 1440, 900, { reducedMotion: "reduce" }), words = () => calm.locator(".ph-list").innerText(), was = await words();
  await wait(calm, 4000);
  ok("with reduced motion it stays still", was.length > 20 && (await words()) === was);
  for (const [width, shown] of [[1100, true], [1099, false], [390, false]]) {
    const q = await open("Main", width);
    ok("phone at " + width, (await q.locator(".h-phone").isVisible().catch(() => false)) === shown);
    await q.close();
  }
};
const benchmark = async () => {
  const data = await (await fetch(new URL("benchmarks/benchmark.json", base))).json();
  const formats = {
    "DOM update": (row) => row.p95.toFixed(1) + " ms",
    "JS heap": (row) => (row.heap / 1e6).toFixed(2) + " MB",
    Download: (row) => (row.gzip / 1000).toFixed(1) + " KB",
  };
  for (const width of [320, 1440]) {
    const p = await open("Main", width);
    const panel = p.getByRole("region", {name:"Toast benchmarks"});
    for (const [name, unit] of [["DOM update","ms"],["JS heap","MB"],["Download","KB"]]) {
      const button = panel.getByRole("button",{name});
      await button.click();
      const content = await panel.innerText();
      const values = await panel.locator("[aria-live] > div").allInnerTexts();
      const rows = Object.values(data.packages);
      ok("published values " + name + " " + width,
        values.length === rows.length && rows.every((row, i) =>
          values[i].includes(row.version) && values[i].trim().endsWith(formats[name](row))),
        values);
      ok(name+" "+width, await button.getAttribute("aria-pressed")==="true" && content.split(" "+unit).length===6 && content.includes("2.6.0 preview") && content.includes("2.5.1 npm") && await panel.evaluate(e=>e.scrollWidth<=e.clientWidth), content);
    }
    for (const link of await panel.getByRole("link").all()) {
      const response = await p.request.get(new URL(await link.getAttribute("href"),p.url()).href);
      ok(await link.innerText(),response.ok());
    }
    await p.close();
  }
};
await run({ benchmark, square, welcome, once, handset, gallery, updates, upload, wheels, clear, tap, late, refused, editor, focus, pages, stack, scroll, skill, haptics, scenes, wide: real(1440), narrow: real(390), desktop: hero(1440), phone: hero(390, { hasTouch: true }), control, answers, designs, calm, size });
await end();
