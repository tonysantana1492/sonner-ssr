export function diagnostic(message: string) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('sonner-ssr:diagnostic', { detail: message }));
}
