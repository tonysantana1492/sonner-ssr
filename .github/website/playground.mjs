import { end, ok, open, run } from "./kit.mjs";
import { parseFlow } from "sonner-ssr/flow";
import { parseNotification } from "sonner-ssr/json";
import { createJob } from "sonner-ssr/live/server";

const start = async (width, height, options) => {
  const p = await open("Playground", width, height, options);
  await p.evaluate(() => {
    globalThis.took = "";
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { globalThis.took = t; } }, configurable: true });
  });
  const group = (name) => p.getByRole("group", { name, exact: true });
  const wait = (ms) => p.waitForTimeout(ms);
  const pick = async (name, button) => { await group(name).getByRole("button", { name: button, exact: true }).click(); await wait(500); };
  const box = (name) => p.getByRole("textbox", { name });
  const write = async (name, text) => { await box(name).click(); await p.keyboard.press("Control+A"); await p.keyboard.type(text); };
  const copied = async () => { await p.getByRole("button", { name: /^Cop/ }).click(); await wait(80); return p.evaluate(() => globalThis.took); };
  // Everything the page writes must pass the checks of the published package.
  const flow = async () => { await group("File").getByRole("button").nth(1).click(); const t = await copied(); await group("File").getByRole("button").first().click(); return parseFlow(JSON.parse(t)); };
  const single = async () => parseNotification(Function("return (" + (await copied()).match(/toast\.send\(([\s\S]*)\);\n}$/)[1] + ")")());
  return { p, group, wait, pick, box, write, flow, single, code: () => p.locator("pre").innerText(), toasts: p.locator('section[aria-label^="Notifications"]'), steps: group("Steps").locator("[data-step]"), send: async () => { await p.getByRole("button", { name: "Send it" }).click(); await wait(1200); } };
};
const make = (width, height, options) => async () => {
  const k = await start(width, height, options), { p } = k, name = (t) => width + " " + t;
  await k.pick("Start from", "Blank");
  await k.write("Title", "Ana's table");
  await k.write("Message", "Shall we hold it?");
  ok(name("words reach the code"), (await k.code()).includes("Ana\\'s table"));
  await k.pick("Add to this step", "Picture");
  await k.pick("Picture", "Calendar");
  await k.pick("Picture", "Done");
  ok(name("picture"), (await k.single()).content[0].children[0].url === "/icons/calendar.webp");
  await k.pick("Add to this step", "Button");
  await k.write("Button 1", "Hold it");
  await k.pick("Where the button leads", "A new step");
  ok(name("a button makes a step"), (await k.steps.count()) === 2 && (await k.steps.nth(1).innerText()).startsWith("If “Hold it”"));
  await k.steps.nth(1).click();
  await k.wait(600);
  await k.write("Title", "Holding your table");
  await k.pick("Add to this step", "Progress");
  const slider = p.getByRole("slider", { name: "Progress" });
  const runs = () => p.evaluate(() => document.getAnimations().filter((x) => x.animationName === "run").map((x) => x.startTime));
  ok(width + ": the bar keeps moving", (await runs()).length >= 1 && (await runs()).every((t) => t === 0), JSON.stringify(await runs()));
  await k.wait(700); // The card is still growing to make room for it.
  const r = await slider.boundingBox();
  await p.mouse.move(r.x + r.width * 0.4, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.2, r.y + r.height / 2, { steps: 4 });
  await p.mouse.up();
  ok(name("drag the bar"), Math.abs(+(await slider.getAttribute("aria-valuenow")) - 20) < 3, await slider.getAttribute("aria-valuenow"));
  await p.getByRole("button", { name: "Add a step" }).click();
  await k.wait(600);
  await k.write("Title", "Table for two at 20:00");
  await p.keyboard.press("Enter");
  await k.pick("Colour", "Winter");
  const flow = await k.flow(), job = createJob(flow);
  job.action("hold-it", job.snapshot().seq);
  job.progress(66);
  ok(name("the package runs it"), job.send(Object.keys(flow.states)[2]).done, Object.keys(flow.states).join());
  ok(name("code"), (await k.code()).includes("'hold-it'") && (await k.code()).includes("job.send"));
  await k.send();
  await k.toasts.getByRole("button", { name: "Hold it", exact: true }).click();
  await k.wait(1500);
  const second = (await k.toasts.innerText()).includes("Holding your table");
  await k.wait(4400);
  ok(name("the toast lives every step"), second && (await k.toasts.innerText()).includes("Table for two"));
  await k.steps.nth(1).click();
  await k.wait(400);
  await k.pick("Add to this step", "Delete");
  ok(name("delete a step"), (await k.steps.count()) === 2);
  await k.flow();
  await k.steps.nth(0).click();
  await k.wait(500);
  await k.write("Button 1", " ");
  await p.keyboard.press("Backspace");
  await p.keyboard.press("Enter");
  await k.wait(500);
  ok(name("an empty button goes away"), !(await k.box("Button 1").count()));
};
const examples = (width, height) => async () => {
  const k = await start(width, height);
  for (const name of ["Upload", "Order", "Approval"]) { await k.pick("Start from", name); ok(`${width} ${name}`, Object.keys((await k.flow()).states).length > 1); }
  await k.send();
  await k.toasts.getByRole("button", { name: "Reject", exact: true }).click();
  await k.wait(1700);
  ok(width + " reject", (await k.toasts.innerText()).includes("Deploy stopped"));
  for (const name of ["Message", "Error", "Success"]) await k.pick("Start from", name);
  await k.pick("Colour", "Clay");
  ok(width + " one coloured card", !!(await k.single()).appearance);
};
const steady = (width) => async () => {
  const k = await start(width, 800), heights = new Set();
  for (const name of ["Error", "Message", "Upload", "Order", "Approval", "Blank", "Success"]) { await k.pick("Start from", name); heights.add(await k.p.evaluate(() => document.documentElement.scrollHeight)); }
  ok(width + " never jumps or overflows", heights.size === 1 && (await k.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), [...heights].join());
};
// The flow canvas: drag a block in, connect a dot to it, cut a line, undo, and run the result.
const canvas = (width, height, options) => async () => {
  const k = await start(width, height, options), { p } = k, name = (t) => width + " flow: " + t;
  await p.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Flow" }).click();
  await k.wait(600);
  ok(name("has its own address"), p.url().endsWith("#flow"));
  for (const show of ["Payment", "Invitation", "Approval", "Order", "Upload", "Survey"]) { await k.pick("Start from", show); ok(name(show), Object.keys((await k.flow()).states).length > 1); }
  const fl = p.getByRole("region", { name: "Flow" }), block = (t) => fl.getByRole("group", { name: new RegExp(t) }), blocks = () => fl.locator("[data-block]").count();
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (from, to) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await p.mouse.move(...to, { steps: 4 }); await p.mouse.up(); await k.wait(600); };
  await k.pick("Start from", "Blank");
  await fl.scrollIntoViewIfNeeded();
  const area = await fl.boundingBox(), kind = (t) => fl.getByRole("group", { name: "Blocks" }).getByRole("button", { name: t });
  await fl.getByRole("group", { name: "Canvas" }).getByRole("button", { name: "Zoom out" }).click();
  await k.wait(600);
  await drag(await mid(kind("Question")), [area.x + area.width * 0.55, area.y + area.height * 0.72]);
  ok(name("drag a block in"), (await blocks()) === 2 && (await block("Shall we go on").count()) === 1);
  await kind("Success").click();
  await k.wait(700);
  ok(name("press adds one"), (await blocks()) === 3);
  // The keyboard joins two blocks just as the pointer does.
  await fl.getByRole("button", { name: "Connect “Yes” of Shall we go on?" }).focus();
  await p.keyboard.press("Enter");
  await block("Done").getByRole("button", { name: "Done", exact: true }).focus();
  await p.keyboard.press("Enter");
  await k.wait(400);
  ok(name("connect by keyboard"), (await fl.getByRole("button", { name: "Disconnect “Yes” of Shall we go on?" }).count()) === 1);
  await fl.getByRole("button", { name: "Tidy up" }).click();
  await k.wait(700);
  await block("Shall we go on").getByRole("button", { name: "Shall we go on?", exact: true }).click();
  await k.wait(500);
  await block("Shall we go on").getByRole("button", { name: "Start here" }).click();
  await fl.getByRole("button", { name: "Tidy up" }).click();
  await k.wait(700);
  // Copying the code scrolls down, and the header would cover the canvas.
  const top = async () => { await p.evaluate(() => scrollTo(0, 0)); await k.wait(300); };
  let made = await k.flow();
  await top();
  ok(name("start here"), made.states[made.initial].notification && JSON.stringify(made.states[made.initial]).includes("Shall we go on"));
  const no = fl.getByRole("button", { name: "Connect “No” of Shall we go on?" }), before = await blocks();
  await drag(await mid(no), await mid(block("Done").getByRole("button", { name: "Done", exact: true })));
  ok(name("drag a dot to a block"), (await fl.getByRole("button", { name: "Disconnect “No” of Shall we go on?" }).count()) === 1 && (await blocks()) === before);
  made = await k.flow();
  ok(name("both answers lead to it"), Object.values(made.states[made.initial].on).filter((to) => to !== "$dismiss").length === 2, JSON.stringify(made.states[made.initial].on));
  await top();
  await fl.getByRole("button", { name: "Disconnect “No” of Shall we go on?" }).focus();
  await p.keyboard.press("Enter");
  await k.wait(300);
  ok(name("cut a line"), !(await fl.getByRole("button", { name: "Disconnect “No” of Shall we go on?" }).count()));
  await fl.getByRole("button", { name: "Undo" }).click();
  await k.wait(300);
  ok(name("undo"), (await fl.getByRole("button", { name: "Disconnect “No” of Shall we go on?" }).count()) === 1);
  await fl.getByRole("button", { name: "Redo" }).click();
  await k.wait(300);
  ok(name("redo"), !(await fl.getByRole("button", { name: "Disconnect “No” of Shall we go on?" }).count()));
  // Dropping a line on the empty canvas makes the block it leads to.
  await drag(await mid(fl.getByRole("button", { name: "Connect “No” of Shall we go on?" })), [area.x + area.width * 0.6, (await fl.boundingBox()).y + area.height * 0.75]);
  ok(name("a loose line makes a block"), (await blocks()) === before + 1);
  await k.write("Title", "Maybe later");
  await p.keyboard.press("Enter");
  await k.send();
  await k.toasts.getByRole("button", { name: "No", exact: true }).click();
  await k.wait(1500);
  ok(name("the toast follows the lines"), (await k.toasts.innerText()).includes("Maybe later"), await k.toasts.innerText());
  await p.getByRole("group", { name: "Mode" }).getByRole("button", { name: "One card" }).click();
  await k.wait(500);
  ok(name("the same steps as a card"), (await k.steps.count()) === before + 1);
  ok(name("fits"), await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
};
// Position, light and close button reach the toast and the code.
const options = async () => {
  const k = await start(1440, 1000), { p } = k;
  ok("default code stays short", (await k.code()).includes("toast.success(") && !(await k.code()).includes("position"));
  await k.group("Position").getByRole("button", { name: "top left" }).click();
  await p.getByRole("button", { name: "Close button" }).click();
  await p.getByRole("button", { name: "Glow" }).click();
  await k.wait(300);
  const doc = await k.single();
  ok("options in the code", doc.appearance.position === "top-left" && doc.appearance.glow === true && doc.behavior.closeButton === false, JSON.stringify(doc));
  await k.send();
  const box = await k.toasts.locator("> div").first().boundingBox();
  ok("options in the toast", box.x < 200 && box.y < 200 && !(await k.toasts.getByRole("button", { name: /close|dismiss/i }).count()), JSON.stringify(box));
};
// On a phone Vibrate starts on, reaches the code and is felt. A computer says why nothing happens.
const vibrate = async () => {
  for (const [name, options, on] of [["phone", { hasTouch: true, isMobile: true }, true], ["computer", {}, false]]) {
    const p = await open("Playground", 390, 844, options), chip = p.getByRole("button", { name: "Vibrate", exact: true });
    await p.evaluate(() => { globalThis.felt = []; Object.defineProperty(Navigator.prototype, "vibrate", { value: (beats) => felt.push(beats.length) && true, configurable: true, writable: true }); });
    const send = async () => { await p.evaluate(() => { felt.length = 0; }); await p.getByRole("button", { name: "Send it" }).click(); await p.waitForTimeout(1600); return p.evaluate(() => felt.length); };
    const code = async () => (await p.locator("body").innerText()).replace(/["\s]/g, "").includes("vibrate:true");
    ok(name + ": starts " + (on ? "on" : "off"), (await chip.getAttribute("aria-pressed")) === String(on) && (await code()) === on);
    ok(name + ": sends", (await send()) === (on ? 1 : 0));
    await chip.click();
    ok(name + ": the code follows", (await code()) === !on);
    ok(name + ": switched", (await send()) === 0);
    ok(name + ": explains itself", (await p.getByRole("note").filter({ hasText: "Android" }).count()) === (on ? 0 : 1));
  }
};
const twice = async () => {
  const k = await start(1440, 900), at = () => k.p.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.innerText.trim().slice(0, 30));
  await k.pick("Start from", "Approval");
  await k.send();
  const answer = (name) => k.toasts.getByRole("button", { name, exact: true });
  await answer("Approve").click();
  await answer("Reject").click({ timeout: 500 }).catch(() => {});
  const seen = [];
  for (let i = 0; i < 12; i++) { await k.wait(300); seen.push(await k.toasts.innerText()); }
  ok("only the first answer counts", !seen.some((t) => t.includes("Deploy stopped")), seen.at(-1));
  await k.pick("Start from", "Blank");
  const code = await k.code();
  ok("the action is a function", /export async function \w+\(\) \{\n {2}await toast[\s\S]*\n\}$/.test(code.trim()), code);
  await k.group("Add to this step").getByRole("button", { name: "Picture", exact: true }).focus();
  await k.p.keyboard.press("Enter");
  await k.wait(300);
  ok("the keyboard moves to the pictures", (await at()) === "No picture", await at());
  await k.pick("Mode", "Flow");
  await k.pick("Start from", "Approval");
  const block = k.p.locator("[data-block]").nth(1).locator(".fl-head");
  await block.focus();
  await k.p.keyboard.press("Enter");
  await k.p.keyboard.press("Delete");
  await k.wait(300);
  ok("deleting a block keeps the keyboard", await k.p.evaluate(() => !!document.activeElement.closest("[data-block]")), await at());
};
const reach = async () => {
  for (const width of [760, 768, 820, 919, 920]) {
    const k = await start(width, 1000), r = await k.p.getByRole("button", { name: "Send it" }).boundingBox();
    ok(width + " the button to send is on the screen", r.x >= 24 && r.x + r.width <= width - 23, JSON.stringify(r));
    await k.p.close();
  }
};
await run({ twice, reach, vibrate, canvas: canvas(1440, 1000), phoneCanvas: canvas(390, 844, { hasTouch: true }), options, wide: make(1440, 1000), phone: make(390, 844, { hasTouch: true }), wideExamples: examples(1440, 1000), phoneExamples: examples(390, 844), a: steady(320), b: steady(390), c: steady(820), d: steady(1440) });
await end();
