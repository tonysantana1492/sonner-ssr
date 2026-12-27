/** Whether a press is on the scrollbar of its element, which moves the words and is no gesture on the card. */
export function onScrollbar(target: Element, x: number) {
  return target.scrollHeight > target.clientHeight && !!target.clientWidth && (x < 0 || x >= target.clientWidth);
}
