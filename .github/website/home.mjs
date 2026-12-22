import { end, ok, open, run } from "./kit.mjs";
const to = (p, name, gap = 110) => p.getByRole("heading", { name }).first().evaluate((e, gap) => scrollTo(0, e.getBoundingClientRect().top + scrollY - gap), gap);
const server = (p) => p.locator('section[aria-label="Your server"]');
const cards = (p) => p.locator('section[aria-label^="Notifications"] > div');
const wait = (p, ms) => p.waitForTimeout(ms);
const says = async (p) => (await server(p).innerText()).replace(/\n/g, " ");

// Presses an icon in the dock and measures when the choice, the code and the card change.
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
          const seen = [...document.querySelectorAll("[aria-live=polite]")].some((e) => e.innerText.includes(title) && +getComputedStyle(e).opacity > 0.5);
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
    await p.getByRole("button", { name: action, exact: true }).first().click();
    await wait(p, 600);
    ok(`hero ${width} ${action}`, (await p.locator("body").innerText()).includes(result));
  }
};
const control = async () => {
  const p = await open("Main", 1440, 1000), signal = p.getByRole("switch", { name: "Phone has signal" });
  const line = async (name, ms = 900) => { await p.getByRole("button", { name }).click(); await wait(p, ms); };
  const phone = () => signal.evaluate((e) => e.closest("section").innerText);
  await line("job.send('complete')");
  ok("server completes", (await phone()).includes("Ready to watch"));
  await line("job.progress(38)", 500);
  ok("server rewinds", /\d+%/.test(await phone()) && !(await phone()).includes("Ready to watch"));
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
  const r = await press(p, "Error", "Payment declined");
  ok("reduced motion shows at once", r.seen < 700, JSON.stringify(r));
  for (const [name, text] of moments.filter(([n]) => ["Turns", "Keeps", "Holds"].includes(n))) {
    await group.getByRole("button", { name: new RegExp("^" + name) }).click();
    await wait(p, 350);
    ok("still scene " + name, (await st.innerText()).includes(text));
  }
};
const size = async () => {
  for (const [name, width] of [["Main", 1440], ["Main", 1920], ["Main", 768], ["Main", 390], ["Main", 360], ["Main", 320], ["Docs", 320], ["Docs", 768], ["Playground", 320], ["Playground", 768]]) {
    const p = await open(name, width);
    const over = await p.evaluate(() => [...document.querySelectorAll("header a, h1, h2, input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length + (document.documentElement.scrollWidth > innerWidth));
    ok(`fits ${name} ${width}`, !over);
    await p.close();
  }
};
await run({ gallery, scenes, wide: real(1440), narrow: real(390), desktop: hero(1440), phone: hero(390, { hasTouch: true }), control, answers, designs, calm, size });
await end();
