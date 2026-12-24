/**
 * Website invite links (getreliveapp.com/W3MS6BTQ, opened as universal links)
 * land on the join screen. Everything else passes through unchanged.
 */
const CODE_PATH = /^\/?([A-HJ-NP-Za-hj-np-z2-9]{4}-?[A-HJ-NP-Za-hj-np-z2-9]{4})\/?$/;

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const rest = path.split(/[?#]/)[0];
    // https://getreliveapp.com/CODE → /CODE; relive:///CODE or relive://CODE → CODE; /CODE stays.
    const pathname = /^https?:\/\//i.test(rest) ? new URL(rest).pathname : rest.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
    const code = pathname.match(CODE_PATH)?.[1];
    return code ? `/join/${code}` : path;
  } catch {
    return path;
  }
}
