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
  const single = async () => parseNotification(Function("return (" + (await copied()).match(/toast\.send\(([\s\S]*)\);$/)[1] + ")")());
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
  const slider = p.getByRole("slider", { name: "Progress" }), r = await slider.boundingBox();
  await p.mouse.move(r.x + r.width * 0.4, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.2, r.y + r.height / 2, { steps: 4 });
  await p.mouse.up();
  ok(name("drag the bar"), Math.abs(+(await slider.getAttribute("aria-valuenow")) - 20) < 3);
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
await run({ wide: make(1440, 1000), phone: make(390, 844, { hasTouch: true }), wideExamples: examples(1440, 1000), phoneExamples: examples(390, 844), a: steady(320), b: steady(390), c: steady(820), d: steady(1440) });
await end();
