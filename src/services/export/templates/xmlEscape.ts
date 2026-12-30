export function escapeXml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtml(text: string): string {
  return escapeXml(text);
}

/**
 * Strips XML 1.0 illegal control characters before escaping.
 */
export function sanitizeXmlText(text: string): string {
  // eslint-disable-next-line no-control-regex
  return escapeXml(String(text ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''));
}
