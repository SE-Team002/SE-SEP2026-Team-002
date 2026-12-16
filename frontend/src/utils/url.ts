/** Sanitizes an external URL to `http:` or `https:`, returning `null` for unsafe schemes. */
export function toSafeExternalUrl(raw?: string | null): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const withScheme =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : !/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)
        ? `https://${trimmed}`
        : '';
  if (!withScheme) return null;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}
