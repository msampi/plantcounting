/** Keeps digits and a single decimal separator (comma or dot), as typed by the user. */
export function sanitizeFurrowSpacing(raw: string): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  const sep = cleaned.search(/[.,]/);
  if (sep < 0) {
    return cleaned;
  }
  return cleaned.slice(0, sep + 1) + cleaned.slice(sep + 1).replace(/[.,]/g, '');
}

/** Returns the spacing in cm, or `null` when it is not a positive number. */
export function parseFurrowSpacing(raw: string | undefined): number | null {
  const parsed = parseFloat((raw ?? '').replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
