// Fragments never travel with the HTTP request. They are readable by anyone with the link.
const maxLink = 32000;
const limit = 280000;
export const frameworks = ["React", "Vue", "Svelte", "Angular", "HTML"];
export async function shareURL(kind, data) {
  const url = new URL(location.origin + location.pathname);
  const raw = JSON.stringify(data);
  const bytes = new TextEncoder().encode(raw);
  if (bytes.length > limit) throw Error("Large design. Download JSON instead.");
  let payload = "j1." + raw;
  if (typeof CompressionStream !== "undefined" && bytes.length > 160) {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new CompressionStream("gzip"));
    const zipped = new Uint8Array(await new Response(stream).arrayBuffer());
    if (zipped.length > maxLink)
      throw Error("Large design. Download JSON instead.");
    payload =
      "z1." +
      btoa(String.fromCharCode(...zipped))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
  }
  url.hash = "playground?" + new URLSearchParams({ [kind]: payload });
  if (url.href.length > maxLink)
    throw Error("Large design. Download JSON instead.");
  return url.href;
}

export async function readShare(payload) {
  if (payload.length > maxLink) throw Error("Link too large");
  if (payload.startsWith("j1.")) return JSON.parse(payload.slice(3));
  if (!payload.startsWith("z1.")) throw Error("Unknown link version");
  if (typeof DecompressionStream === "undefined")
    throw Error("Open this link in a browser with gzip support");
  const bytes = Uint8Array.from(
    atob(payload.slice(3).replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const text = new TextDecoder("utf-8", { fatal: true });
  let length = 0,
    raw = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(raw + text.decode());
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw Error("Link too large");
    }
    raw += text.decode(value, { stream: true });
  }
}

// Start the clipboard operation during the click, while compression is still running.
export async function copyShare(kind, data) {
  const pending = shareURL(kind, data);
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": pending.then(
            (url) => new Blob([url], { type: "text/plain" }),
          ),
        }),
      ]);
    } else await navigator.clipboard.writeText(await pending);
    return "";
  } catch {
    // A permissions failure still leaves a selectable, valid link.
    return await pending;
  }
}
