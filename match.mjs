// Resolve visual estimates against a tightly cropped flat card. Leave complex layouts to the model.
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const distance = (a, b) =>
  Math.max(
    ...[16, 8, 0].map((shift) =>
      Math.abs(((a >> shift) & 255) - ((b >> shift) & 255)),
    ),
  );
function mode(histogram) {
  let best = 0,
    count = 0;
  for (const [n, c] of histogram)
    if (c > count) {
      best = n;
      count = c;
    }
  return [best, count];
}
function vote(map, n) {
  map.set(n, (map.get(n) ?? 0) + 1);
}
export async function matchReference(flow, image) {
  const doc = flow.states[flow.initial].notification;
  const img = new Image();
  img.src = image;
  await img.decode();
  const w = img.naturalWidth,
    h = img.naturalHeight;
  if (w < 180 || w > 1800 || h / w > 1.5 || h / w < 0.09) return flow;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const bytes = ctx.getImageData(0, 0, w, h).data;
  function pixel(x, y) {
    const i = (y * w + x) * 4;
    return bytes[i + 3] < 128
      ? -1
      : (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
  }
  const hist = new Map();
  for (let y = 0; y < h; y += 3)
    for (let x = 0; x < w; x += 3) vote(hist, pixel(x, y));
  const [bg, count] = mode(hist);
  if (bg < 0 || count * 9 < w * h * 0.48) return flow;
  const paper = (x, y) => {
    const c = pixel(x, y);
    return c !== -1 && distance(c, bg) < 12;
  };
  if (
    ![
      [w >> 1, 1],
      [w >> 1, h - 2],
      [1, h >> 1],
      [w - 2, h >> 1],
    ].every(([x, y]) => paper(x, y))
  )
    return flow;
  const scale = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5].reduce((a, b) =>
    Math.abs(w / 356 - b) < Math.abs(w / 356 - a) ? b : a,
  );
  const pad = Math.round(9 * scale);
  // Separate a compact leading status mark from the text column when a wide gutter is visible.
  let startX = pad;
  const mark = new Map();
  let gap = 0;
  for (let x = pad; x < Math.min(w * 0.28, 80 * scale); x++) {
    let painted = false;
    for (let y = pad; y < Math.min(h - pad, 54 * scale); y++)
      if (!paper(x, y)) {
        painted = true;
        if (distance(pixel(x, y), bg) > 45) vote(mark, pixel(x, y));
      }
    if (painted) {
      if (
        gap >= 11 * scale &&
        x > 34 * scale &&
        mark.size &&
        mode(mark)[1] > 8 * scale
      ) {
        startX = x;
        break;
      }
      gap = 0;
    } else gap++;
  }
  const lines = [];
  for (let y = pad; y < h - pad; y++) {
    let left = w,
      right = 0;
    for (let x = y < 54 * scale ? startX : pad; x < w - pad; x++)
      if (!paper(x, y)) {
        left = Math.min(left, x);
        right = x;
      }
    if (right - left < 1) continue;
    let line = lines.at(-1);
    if (!line || y - line.end > Math.max(2, scale)) {
      line = { start: y, left, right };
      lines.push(line);
    }
    line.left = Math.min(left, line.left);
    line.right = Math.max(right, line.right);
    line.end = y;
  }
  const buttons = doc.content.find((b) => b.kind === "actions")?.items ?? [];
  const row = buttons.length ? lines.pop() : null;
  const text = doc.content
    .flatMap((b) =>
      b.kind === "row"
        ? b.children.flatMap((c) => (c.kind === "column" ? c.children : []))
        : [b],
    )
    .filter((b) => ["title", "description", "text"].includes(b.kind));
  if (!text.length || !lines.length) return flow;
  const a = (doc.appearance ??= {});
  a.background = hex(bg);
  const inset = row
    ? row.left / scale
    : startX > pad
      ? startX / scale - 36
      : Math.min(...lines.map((line) => line.left)) / scale;
  if (inset >= 4 && inset <= 48) a.padding = Math.round(inset);
  // A separate small mark in the upper right can be a dismissal affordance.
  let cross = false;
  for (let y = pad; y < Math.min(32 * scale, h - pad); y++)
    for (let x = w - Math.round(32 * scale); x < w - pad; x++)
      if (!paper(x, y)) cross = true;
  if (!cross) doc.behavior = { ...doc.behavior, closeButton: false };
  // Fit a quarter circle to the two-color boundary at the top left.
  if (!paper(0, 0)) {
    const radii = [];
    for (let y = 0; y < Math.min(h / 2, w / 4); y++) {
      let x = 0;
      while (x < w / 3 && !paper(x, y)) x++;
      if (!x) break;
      radii.push(x + y + Math.sqrt(2 * (x - 0.5) * (y + 0.5)));
    }
    if (radii.length > 2)
      a.radius = Math.min(
        64,
        Math.round(radii.sort((a, b) => a - b)[radii.length >> 1] / scale),
      );
  }
  if (row && (row.end - row.start) / scale > 20) {
    const colors = new Map();
    for (let y = row.start; y <= row.end; y++)
      for (
        let x = row.left;
        x < Math.min(row.right, row.left + w / buttons.length);
        x++
      ) {
        const c = pixel(x, y);
        if (c >= 0 && distance(c, bg) > 55) vote(colors, c);
      }
    const [accent, n] = mode(colors);
    if (
      n >
      (0.3 * (row.end - row.start) * (row.right - row.left)) / buttons.length
    )
      a.accent = hex(accent);
  }
  if (lines.length !== text.length) return flow;
  if (text.length > 1 && Math.abs(lines[0].left - lines[1].left) > 4 * scale)
    return flow;
  if (startX > pad) {
    if (!row) a.accent = hex(mode(mark)[0]);
    if (doc.content[0]?.kind !== "row") {
      doc.content.splice(0, text.length, {
        kind: "row",
        gap: 12,
        children: [
          { kind: "icon", name: doc.type, size: 24 },
          { kind: "column", children: text },
        ],
      });
    }
    const column = doc.content[0].children.find((b) => b.kind === "column");
    if (column) column.gap = 4;
  }
  if (
    doc.content[0]?.kind === "row" &&
    lines[0].left / scale < 25 &&
    doc.content[0].children[0]?.kind === "icon"
  ) {
    doc.content.splice(0, 1, ...text);
  }
  for (const [i, b] of text.entries()) {
    const line = lines[i],
      width = (line.right - line.left + 1) / scale;
    if (width < 10) continue;
    const colors = new Map();
    for (let y = line.start; y <= line.end; y++)
      for (let x = line.left; x <= line.right; x++) {
        const c = pixel(x, y);
        if (c >= 0 && distance(c, bg) > 35) vote(colors, c);
      }
    const [ink, n] = mode(colors);
    if (n >= 3) {
      b.color = hex(ink);
      if (!i) a.foreground = b.color;
    }
    let error = Infinity,
      fit;
    for (let size = 10; size <= 48; size++) {
      ctx.font =
        (b.weight ?? (b.kind === "title" ? 650 : 400)) +
        " " +
        size +
        "px system-ui";
      const metrics = ctx.measureText(b.text);
      const diff = Math.abs(
        metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight - width,
      );
      if (diff < error) {
        error = diff;
        fit = size;
      }
    }
    if (
      error < Math.max(3, width * 0.05) &&
      Math.abs((line.end - line.start + 1) / scale - fit * 0.8) < fit * 0.4
    )
      b.size = fit;
  }
  if (!buttons.length && a.padding !== undefined) {
    const textHeight = text.reduce(
      (sum, b) => sum + b.size * 1.4,
      4 * (text.length - 1),
    );
    const vertical = Math.round((h / scale - textHeight) / 2);
    if (Math.abs(vertical - a.padding) <= 2) a.padding = vertical;
  }
  return flow;
}
