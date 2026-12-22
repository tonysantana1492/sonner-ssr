import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.STUDIO_URL || "http://127.0.0.1:3180/studio.html";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    colorScheme: "dark",
    permissions: ["clipboard-write", "clipboard-read"],
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "#playground?flow=1");
  const studio = p.locator(".fs");
  const click = (name) =>
    studio.getByRole("button", { name, exact: true }).click();
  const read = () => p.evaluate(() => navigator.clipboard.readText());
  const label = (name) => studio.getByLabel(name, { exact: true });
  await studio
    .getByText(
      process.env.STUDIO_URL ? "Live server · SSE" : "Local simulation",
      { exact: true },
    )
    .waitFor();
  const notice = studio.locator(".fs-screen .demo-toast");
  const checkMeter = async (name) => {
    const metrics = await notice.evaluate((el) => {
      const track = el.querySelector("progress"),
        bar = track.getBoundingClientRect();
      const action = el
        .querySelector(".qa-buttons span svg")
        .getBoundingClientRect();
      return [
        bar.height,
        getComputedStyle(track).appearance,
        action.top - bar.bottom,
        el.getBoundingClientRect().bottom - action.bottom,
      ];
    });
    console.log("Flow meter and action spacing", metrics);
    assert.equal(metrics[0], 3);
    assert.equal(metrics[1], "none");
    assert.ok(metrics[3] <= 19 && Math.abs(metrics[2] - metrics[3]) < 6);
    if (process.env.REVIEW_PATH)
      await studio.locator(".fs-canvas").screenshot({
        path: process.env.REVIEW_PATH + "/" + name + ".png",
      });
  };
  await checkMeter("report-start");
  await click("Run flow ▷");
  await click("50%");
  await studio.locator('progress[value="50"]').waitFor();
  await p.waitForTimeout(450);
  await checkMeter("report-progress");
  await click("Stop");
  await label("title text").fill("Custom invoice");
  await click("Undo");
  await click("Redo");
  await studio.locator(".fs-screen").getByText("Custom invoice").waitFor();
  await click("Run flow ▷");
  await click("50%");
  await studio.locator('progress[value="50"]').waitFor();
  await p.waitForTimeout(450);
  await checkMeter("report-half");
  await click("fail → failed");
  await click("Retry");
  await studio.locator(".fs-screen").getByText("Custom invoice").waitFor();
  await click("complete → ready");
  await studio.getByText("Finished", { exact: true }).waitFor();
  await click("Stop");
  await label("New state").fill("review");
  await click("Add state");
  await label("title text").fill("Check your invoice");
  await studio.locator(".fs-path button").first().click();
  await label("Event name").fill("inspect");
  await label("Target state").selectOption("review");
  await click("Add transition");
  await click("Add button for inspect");
  await studio.locator(".fs-screen").getByText("inspect").click();
  await studio.locator(".fs-screen").getByText("Check your invoice").waitFor();
  await click("Copy for AI");
  const prompt = await read();
  const doc = JSON.parse(prompt.split("\nflow.json\n")[1]);
  assert.equal(doc.states.working.on.inspect, "review");
  assert.equal(
    doc.states.review.notification.content[0].text,
    "Check your invoice",
  );
  assert.ok(prompt.includes("liveRoutes"));
  await click("Copy JSON");
  assert.deepEqual(JSON.parse(await read()), doc);
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("Download JSON"),
  ]);
  await studio
    .locator('input[type=file][accept*="json"]')
    .setInputFiles(await download.path());
  await studio.getByText("Flow loaded", { exact: true }).waitFor();
  await click("Share link");
  await studio.getByText("link copied", { exact: true }).waitFor();
  const link = await read();
  await p.goto(link);
  await p.reload();
  await click("Copy JSON");
  assert.deepEqual(JSON.parse(await read()), doc);
  await click("Edit JSON");
  await label("Flow JSON").fill('{"version":1}');
  await click("Apply flow");
  assert.ok(await p.locator("#copy-flow").isDisabled());
  await click("Close JSON");
  await click("Copy JSON");
  assert.deepEqual(JSON.parse(await read()), doc);
  await label("Flow templates").selectOption("Approval");
  await click("Run flow ▷");
  await studio.getByText("Update #1").waitFor();
  const previewButton = (name) =>
    studio.locator(".fs-screen").getByRole("button", { name, exact: true });
  await previewButton("Decline").click();
  await previewButton("Undo").click();
  await click("Accept");
  await studio.locator(".fs-screen").getByText("Access granted").waitFor();
  await p.setViewportSize({ width: 375, height: 812 });
  await click("Mobile");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await label("Flow templates").selectOption("Star rating");
  for (const stars of ["1", "2", "3", "4", "5"]) {
    await click("Run flow ▷");
    await studio.getByText("Update #1").waitFor();
    await previewButton(stars).click();
    await studio.locator(".fs-screen").getByText("Thank you").waitFor();
    await click("Stop");
    await studio.locator(".fs-path button").first().click();
  }
  await label("Flow templates").selectOption("Report export");
  await click("Delete cancel");
  assert.equal(await previewButton("Cancel").count(), 0);
  await click("Copy JSON");
  assert.equal(JSON.parse(await read()).states.working.on.cancel, undefined);
  await click("Undo");
  await click("Run flow ▷");
  await studio.getByText("Update #1").waitFor();
  await previewButton("Cancel").click();
  await studio.locator(".fs-screen").getByText("Dismissed").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Flow transitions, progress, retry, quick action, AI handoff, JSON round trip, share and mobile passed",
    base,
  );
} finally {
  await browser.close();
}
