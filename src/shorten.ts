// Apart from the core, so that the Web Component does not carry its checks.
export const titleLength = 240,
  descriptionLength = 480;
// Never half of an emoji.
export const shorten = (text: string, max: number) =>
  text.length > max ? text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '') + '…' : text;
