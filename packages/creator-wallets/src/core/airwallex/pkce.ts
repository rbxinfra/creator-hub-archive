/**
 * PKCE (RFC 7636) helpers for the Airwallex embedded SDK auth handshake.
 *
 * `code_verifier` is a random URL-safe string; `code_challenge` is the
 * base64url(SHA-256(code_verifier)). The verifier stays in the browser and
 * is passed to `init()`; the challenge is sent to the backend, which
 * forwards it to Airwallex's authorize endpoint to obtain the `authCode`.
 */

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
}

function base64UrlEncode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export async function generatePKCE(): Promise<PkcePair> {
  const verifierBytes = new Uint8Array(32);
  crypto.getRandomValues(verifierBytes);
  const codeVerifier = base64UrlEncode(verifierBytes);

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  const codeChallenge = base64UrlEncode(new Uint8Array(digest));

  return { codeVerifier, codeChallenge };
}
