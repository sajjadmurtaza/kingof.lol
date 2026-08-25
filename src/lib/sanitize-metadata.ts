const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Strip HTML tags from untrusted metadata (titles, descriptions, site names). */
export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeMetadataField(input: string | null | undefined, maxLen = 500): string {
  if (!input) return "";
  return stripHtml(input).replace(CONTROL_CHARS, "").trim().slice(0, maxLen);
}

export function sanitizeProductMetadata(input: {
  title?: string | null;
  description?: string | null;
  siteName?: string | null;
}): { title: string; description: string; siteName: string } {
  return {
    title: sanitizeMetadataField(input.title, 120),
    description: sanitizeMetadataField(input.description, 500),
    siteName: sanitizeMetadataField(input.siteName, 120),
  };
}
