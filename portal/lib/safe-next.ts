/** Only allow redirects to paths on this site, never to another domain. */
export function safeNext(next: string | null | undefined, fallback = '/portal') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}
