const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/g;

export function stripPII(text: string): string {
  return text
    .replace(EMAIL_REGEX, '[REDACTED_EMAIL]')
    .replace(PHONE_REGEX, '[REDACTED_PHONE]')
    .replace(SSN_REGEX, '[REDACTED_ID]');
}

export function validateNoPII(data: Record<string, unknown>): boolean {
  const json = JSON.stringify(data);
  return !EMAIL_REGEX.test(json) && !PHONE_REGEX.test(json) && !SSN_REGEX.test(json);
}

export function validateCameraUrl(url: string): { valid: boolean; reason?: string } {
  const privatePatterns = [
    /^https?:\/\/192\.168\./,
    /^https?:\/\/10\./,
    /^https?:\/\/172\.(1[6-9]|2\d|3[01])\./,
    /^https?:\/\/localhost/,
    /^https?:\/\/127\./,
  ];
  for (const p of privatePatterns) {
    if (p.test(url)) return { valid: false, reason: 'Private/local network URLs not allowed' };
  }
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return { valid: false, reason: 'Must be HTTP/HTTPS URL' };
  }
  return { valid: true };
}
