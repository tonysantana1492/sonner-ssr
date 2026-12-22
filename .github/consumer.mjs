// Builds a Next.js app from the four steps in the docs, then checks that the message survives the redirect.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
if (process.argv[2] === "write") {
  const [, [[title, , blocks]]] = JSON.parse(
    readFileSync(new URL("../src/docs-pages.json", import.meta.url), "utf8"),
  )[0];
  assert.equal(title, "Quick start");
  const files = Object.fromEntries(blocks.flatMap((b) => b.code ?? []).map(([name, source]) => [name, source]));
  const write = (path, source) => {
    mkdirSync("consumer/" + path.split("/").slice(0, -1).join("/"), { recursive: true });
    writeFileSync("consumer/" + path, source);
  };
  write("app/layout.tsx", files["app/layout.tsx"]);
  // The example calls the reader's own database function, so the app needs one.
  write(
    "app/profile/actions.ts",
    files["app/profile/actions.ts"] +
      "\nasync function updateProfile(form: FormData) {\n  if (!form.get('name')) throw new Error('Missing name');\n}\n",
  );
  write("app/profile/page.tsx", "export default function Profile() {\n  return <h1>Your profile</h1>;\n}\n");
  write(
    "app/page.tsx",
    'import { save } from \'./profile/actions\';\nexport default function Page() {\n  return (\n    <form action={save}>\n      <input name="name" defaultValue="Maya" />\n      <button>Save</button>\n    </form>\n  );\n}\n',
  );
} else {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(process.env.APP_URL ?? "http://localhost:3100/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Save" }).click();
    await page.waitForURL("**/profile");
    await page.getByText("Profile saved", { exact: true }).waitFor();
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.getByText("Profile saved", { exact: true }).count(), 0);
    console.log("The documented app redirected and showed its message once.");
  } finally {
    await browser.close();
  }
}
