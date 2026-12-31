// No token fragments / arbitrary redirects: only a code for our PKCE flow.
export function callbackCode(raw: string, expected: string): string {
  const url = new URL(raw);
  const base = new URL(expected);
  if (url.protocol !== base.protocol || url.host !== base.host || url.pathname !== base.pathname || url.hash || url.searchParams.has('error')) {
    throw new Error('invalid_callback');
  }
  const codes = url.searchParams.getAll('code');
  if (codes.length !== 1 || !codes[0]) throw new Error('invalid_callback');
  return codes[0];
}
