import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  if (process.argv[2] === "example") {
    await page.goto("http://localhost:3100/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Finish tutorial" }).click();
    await page.waitForURL("**/done");
    await page.getByText("Tutorial complete", { exact: true }).waitFor();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("[data-sonner-toast]").count(), 0);
    console.log("Documented example redirected and consumed its toast.");
  } else {
    await page.goto("http://127.0.0.1:3180/");
    assert.deepEqual(
      await page
        .locator('a[href^="#"]')
        .evaluateAll((links) =>
          links
            .filter((a) => !document.getElementById(a.hash.slice(1)))
            .map((a) => a.hash),
        ),
      [],
    );
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await page.screenshot({ path: "docs-" + width + ".png" });
    }
    await page.locator("#menu").click();
    await page.locator('nav a[href="#installation"]').click();
    await page.keyboard.press("Control+k");
    await page.locator("dialog input").fill("tenant");
    await page.locator('dialog a[href="#scope"]').click();
    await page.waitForURL("**/#scope");
    await page.keyboard.press("Control+k");
    await page.locator("dialog input").fill("troubleshooting");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/#troubleshooting");
    await page.locator("#theme").click();
    await page.locator(".brand").click();
    await page.locator("#run").click();
    await page.locator('.stage[data-phase="done"]').waitFor();
    await page
      .context()
      .grantPermissions(["clipboard-write", "clipboard-read"]);
    await page.locator(".snippet .strip button").click();
    await page.getByText("Copied to clipboard").waitFor();
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /toast.success/,
    );
    mkdirSync("consumer");
    const command = await page.locator("#installation pre code").textContent();
    const url = command.split(" ")[2];
    assert.match(
      url,
      /^git\+https:\/\/github\.com\/tonysantana1492\/sonner-ssr\.git#[a-f0-9]{40}$/,
    );
    writeFileSync("consumer/install-url", url);
    for (const path of [
      "app/layout.tsx",
      "app/page.tsx",
      "app/done/page.tsx",
      "app/validate.ts",
      "app/editor.tsx",
      "app/receiver.tsx",
      "app/confirm/route.ts",
    ]) {
      mkdirSync("consumer/" + dirname(path), { recursive: true });
      writeFileSync(
        "consumer/" + path,
        await page.locator('pre[data-label="' + path + '"] code').textContent(),
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
