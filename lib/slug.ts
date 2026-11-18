
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function createFallbackSlug(prefix: string): string {
  const shortId = crypto.randomUUID().slice(0, 8);

  return `${prefix}-${shortId}`;
}