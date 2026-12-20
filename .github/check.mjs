import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {});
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
    for (const asset of ["hero.webp","presets.css","presets.mjs","llms.txt"]) assert.equal((await page.request.get("http://127.0.0.1:3180/"+asset)).ok(),true);
    await page.setViewportSize({width:1440,height:920});
    await page.locator(".hero-art").waitFor();
    await page.waitForTimeout(900);
    await page.screenshot({path:"studio-hero.png"});
    if (process.env.VISUAL_REVIEW) console.log("VISUAL_hero="+(await page.screenshot({type:"jpeg",quality:50,scale:"css"})).toString("base64"));
    await page.context().grantPermissions(["clipboard-write","clipboard-read"]);
    await page.locator('.site-links a[href="#agent"]').click();
    assert.ok(await page.locator("#agent-prompt").isHidden());
    await page.locator('[data-agent-mode="new"]').click();
    await page.getByText("Copied. Paste into your coding agent.",{exact:true}).waitFor();
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/from scratch[\s\S]*SONNER_SSR_SECRET/);
    await page.locator('[data-agent-mode="migrate"]').click();
    await page.getByText("Copied. Paste into your coding agent.",{exact:true}).waitFor();
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/self\.__toasts/);
    await page.screenshot({path:"studio-agent.png"});
    await page.locator(".brand").click();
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
    await page.evaluate(()=>window.__spaProbe="retained");
    await page.locator(".site-links .docs-link").click();
    await page.locator('html[data-view="docs"]').waitFor();
    assert.equal(await page.locator("#overview").isVisible(),false);
    assert.equal(await page.locator("#installation").isVisible(),true);
    assert.equal(await page.evaluate(()=>window.__spaProbe),"retained");
    await page.locator("#menu").click();
    await page.locator('nav a[href="#quickstart"]').click();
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
    await page.locator('html[data-view="home"]').waitFor();
    assert.equal(await page.locator("#installation").isVisible(),false);
    await page.locator("#run").click();
    await page
      .locator('[data-toaster-id="try-demo"][data-stack="false"] [data-sonner-toast]')
      .first()
      .waitFor();
    await page.locator("#clear").click();
    await page.locator('[data-demo-preset="minimal"]').click();
    await page.locator('[data-sonner-toast]').getByText("New update available",{exact:true}).waitFor();
    await page.locator("#clear").click();
    await page.locator('[data-demo-preset="glass"]').click();
    await page.locator('[data-sonner-toast]').getByText("You're all set.",{exact:true}).waitFor();
    await page.locator("#clear").click();
    const select = (name) => page.locator('#lab [name="' + name + '"]');
    const send = (kind) =>
      page.locator('#lab button[value="' + kind + '"]').click();
    const visibleToast = (title) =>
      page
        .locator("[data-sonner-toast]")
        .getByText(title, { exact: true })
        .first()
        .waitFor();
    await page.setViewportSize({ width: 1440, height: 920 });
    await page.locator('.site-links a[href="#playground"]').click();
    await select("message").fill("Style test");
    await select("description").fill("Notification description");
    const radio = (name, value) => page.locator('label:has(input[name="' + name + '"][value="' + value + '"])');
    const review = async (item, name) => {
      const rect = await item.boundingBox();
      const size = page.viewportSize();
      const x = Math.max(0, rect.x - 24), y = Math.max(0, rect.y - 24);
      const clip = { x, y, width: Math.min(size.width - x, rect.width + 48), height: Math.min(size.height - y, rect.height + 48) };
      await page.screenshot({ path: "toast-" + name + ".png", clip });
      if (process.env.VISUAL_REVIEW) console.log("VISUAL_" + name + "=" + (await page.screenshot({ type: "jpeg", quality: 82, clip })).toString("base64"));
    };
    for (const variant of ["native", "glass", "solid", "progress", "minimal", "pressjet", "spotlight", "compact","outline","monochrome"]) {
      await select("variant").selectOption(variant);
      await send("one");
      await visibleToast("Style test");
      const item = page.locator('[data-sonner-toast][data-removed="false"]').filter({ hasText: "Style test" });
      await item.waitFor();
      assert.equal(await item.locator("[data-description]").textContent(), "Notification description");
      if (variant === "native") {
        assert.equal(await item.evaluate(el => el.classList.contains("demo-toast")), false);
      } else {
        assert.equal(await item.evaluate((el, variant) => el.classList.contains("demo-toast--" + variant), variant), true);
      }
      assert.equal(await item.locator("[data-status-icon]").getAttribute("data-status-icon"), "success");
      assert.equal(await item.evaluate(el => getComputedStyle(el).borderTopWidth), "0px");
      assert.notEqual(await item.evaluate(el => getComputedStyle(el).boxShadow), "none");
      if (variant === "solid") assert.match(await item.locator("[data-icon]").evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient/);
      if (variant === "minimal") assert.equal(await item.locator("[data-icon]").evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
      if (variant === "pressjet") assert.equal(await item.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(247, 245, 238)");
      if (variant === "glass") assert.match(await item.evaluate(el => getComputedStyle(el).backdropFilter), /blur/);
      if (variant === "progress") {
        const fill = item.locator(".toast-fill");
        assert.equal(await fill.evaluate(el => getComputedStyle(el).animationName), "demo-progress");
        assert.equal(await fill.evaluate(el => getComputedStyle(el).pointerEvents), "none");
        assert.equal(await fill.evaluate(el => getComputedStyle(el).borderRadius), await item.evaluate(el => getComputedStyle(el).borderRadius));
        assert.ok(await fill.evaluate(el => el.getBoundingClientRect().height > 60), "fill spans the interior");
        const before = await fill.evaluate(el => getComputedStyle(el).maskPosition);
        await page.waitForTimeout(1100);
        const after = await fill.evaluate(el => getComputedStyle(el).maskPosition);
        assert.notEqual(before, after, "countdown glow recedes");
      } else await page.waitForTimeout(450);
      await review(item, variant);
      if (variant === "progress") {
        const fill = item.locator(".toast-fill");
        await item.hover();
        await page.waitForTimeout(120);
        assert.equal(await fill.evaluate(el => getComputedStyle(el).animationPlayState), "paused");
        await page.mouse.move(20, 100);
        await item.waitFor({ state: "detached", timeout: 7000 });
      }
      await page.locator("#clear").click();
      await page.locator('[data-sonner-toast][data-removed="false"]').waitFor({ state: "detached", timeout: 3000 });
    }
    await select("variant").selectOption("interactive");
    await send("one");
    const interactive = page.locator('[data-sonner-toast][data-removed="false"]').filter({hasText:"Style test"});
    await interactive.waitFor();
    const collapsed = await interactive.boundingBox();
    await interactive.getByRole("button",{name:"Expand notification"}).click();
    await interactive.getByRole("button",{name:"Open details"}).waitFor();
    await page.waitForTimeout(450);
    const expanded = await interactive.boundingBox();
    assert.ok(expanded.height > collapsed.height + 20, "interactive toast grows to show actions");
    await review(interactive,"interactive-expanded");
    await interactive.getByRole("button",{name:"Open details"}).click();
    await page.locator("#result").getByText("Quick action · Open details selected").waitFor();
    await interactive.waitFor({state:"detached"});
    await select("variant").selectOption("glass");
    for (const theme of ["dark", "light"]) {
      if (await page.locator("html").getAttribute("data-theme") !== theme) await page.locator("#theme").click();
      const colors = new Set();
      for (const kind of ["success", "info", "warning", "error"]) {
        await radio("kind", kind).click();
        await select("message").fill(kind[0].toUpperCase() + kind.slice(1) + " notification");
        await send("one");
        const item = page.locator('[data-sonner-toast][data-removed="false"]').filter({ hasText: kind[0].toUpperCase() + kind.slice(1) + " notification" });
        await item.waitFor();
        assert.equal(await item.locator("[data-status-icon]").getAttribute("data-status-icon"), kind);
        const color = await item.locator("[data-icon]").evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundImage].join(" "));
        colors.add(color);
        assert.equal(color, await page.locator("#style-preview .preview-icon").evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundImage].join(" ")));
        assert.equal(await item.evaluate(el => getComputedStyle(el).borderTopWidth), "0px");
        await page.waitForTimeout(450);
        await review(item, theme + "-" + kind);
        await page.locator("#clear").click();
        await item.waitFor({state:"detached"});
      }
      assert.equal(colors.size, 4, "distinct semantic colors");
    }
    await radio("kind", "success").click();
    await page.screenshot({ path: "playground-desktop.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#playground").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "playground-mobile.png" });
    await select("message").fill("Test grouped");
    await radio("kind", "warning").click();
    await page.locator(".delivery-settings summary").click();
    await radio("placement", "top-center").click();
    await send("duplicates");
    await visibleToast("Test grouped");
    await page.locator("#result").getByText("1 shown · 2 grouped").waitFor();
    const mobileToast = page.locator('[data-sonner-toast][data-removed="false"]').filter({hasText:"Test grouped"});
    await page.waitForTimeout(350);
    const mobileRect = await mobileToast.boundingBox();
    assert.ok(mobileRect.x >= 0 && mobileRect.x + mobileRect.width <= 391);
    await review(mobileToast, "mobile");

    assert.equal(
      await page
        .locator("[data-sonner-toast]")
        .getByText("Test grouped", { exact: true })
        .count(),
      1,
    );
    await page.locator("#clear").click();
    await radio("placement", "bottom-right").click();
    await page.locator("label.check").click();
    await select("message").fill("Test separate");
    await send("batch");
    await page.locator("#result").getByText("3 shown · 0 grouped").waitFor();
    await page
      .locator("[data-sonner-toast]")
      .getByText("Test separate", { exact: true })
      .nth(2)
      .waitFor({ state: "attached" });
    await page.locator("#clear").click();
    await select("message").fill("Out of time");
    await send("expire");
    await page.locator("#result").getByText("Expired · 0 shown").waitFor();
    assert.equal(
      await page
        .locator("[data-sonner-toast]")
        .getByText("Out of time")
        .count(),
      0,
    );
    await select("variant").selectOption("progress");
    await select("message").fill("Cross reload");
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text());
    });
    await Promise.all([page.waitForEvent("load"), send("reload")]);
    await page.locator("#live").getByText("Live · 2.2.0").waitFor();
    await page
      .locator("#result")
      .filter({ hasText: "Reloaded" })
      .waitFor({ timeout: 5000 })
      .catch(async (e) => {
        console.log(
          "After reload:",
          await page.locator("#result").textContent(),
          errors,
        );
        throw e;
      });
    await visibleToast("Cross reload");
    assert.equal(await select("variant").inputValue(), "progress");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator("[data-sonner-toast]").count(), 0);
    console.log(
      "Playground passed grouped, separate, expiration and reload tests.",
    );
    await page
      .context()
      .grantPermissions(["clipboard-write", "clipboard-read"]);
    await page.locator(".code-demo summary").click();
    await page.locator(".snippet .strip button").click();
    await page.getByText("Copied to clipboard").waitFor();
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /toast.success/,
    );
    mkdirSync("consumer");
    const command = await page.locator("#installation pre code").first().textContent();
    assert.equal(command.trim(), "npm install sonner-ssr");
    const url = "sonner-ssr";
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
