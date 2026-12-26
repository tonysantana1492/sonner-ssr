// The DOM of a test, such as jsdom, does not have matchMedia.
export const media = (query: string): Pick<MediaQueryList, 'matches'> & EventTarget =>
  window.matchMedia?.(query) ?? Object.assign(new EventTarget(), { matches: false });
