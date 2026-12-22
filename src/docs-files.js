// The first page is docs/index.html. The others take their address from the title.
export const fileOf = (title) =>
  title === "Quick start" ? "index.html" : title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".html";
export const titleOf = (title) => title + " | Sonner SSR";
