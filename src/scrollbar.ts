/** Whether a press is on the scrollbar of its element, which moves the words and is no gesture on the card. */
export function onScrollbar(target: Element, x: number) {
  if (!target.clientWidth || (x >= 0 && x < target.clientWidth)) return false;
  return target.scrollHeight > target.clientHeight && /auto|scroll/.test(getComputedStyle(target).overflowY);
}
