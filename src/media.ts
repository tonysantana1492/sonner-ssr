// The DOM of a test, such as jsdom, does not have matchMedia.
export const media = (query: string): Pick<MediaQueryList, 'matches'> & EventTarget =>
  window.matchMedia?.(query) ?? Object.assign(new EventTarget(), { matches: false });
/** What makes a card news. A number that ticks does not. */
export const news = (type: string, title: string) => type + title.replace(/\d+/g, '');
