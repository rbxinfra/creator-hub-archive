import { create as createQrCode } from 'qrcode/lib/browser';

const QrErrorCorrectionLevel = 'H';

/**
 * QR payload for the verification link returned by age-verification-service.
 * Accepts any https URL (Persona hosted verify, shortened redirects, stubs).
 * A newly created inquiry is reachable from inquiry-id alone when present.
 * WWW's hosted flow opens verificationLink without appending session-token, and
 * Persona only requires that token once the inquiry is already pending.
 */
export function getHostedVerificationQrUrl(
  verificationLink: string | undefined,
): string | undefined {
  if (verificationLink === undefined || verificationLink.length === 0) {
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(verificationLink);
  } catch {
    return undefined;
  }

  if (url.protocol !== 'https:') {
    return undefined;
  }

  const qrUrl = url.toString();
  try {
    createQrCode(qrUrl, { errorCorrectionLevel: QrErrorCorrectionLevel });
  } catch {
    return undefined;
  }

  return qrUrl;
}
