// What a phone feels when a notification lands, the same beats as the library: milliseconds on, off, on.
const BEATS = { success: [40, 60, 90], warning: [90, 80, 90], error: [90, 70, 90, 70, 90], tick: [18] };
export const canBuzz = () => typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches;
export const buzz = (type) => { if (canBuzz() && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(BEATS[type] ?? [50, 60, 50]); };
