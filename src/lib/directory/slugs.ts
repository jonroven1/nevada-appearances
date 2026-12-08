/** URL slug helpers for the remote-appearance directory. */

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function countySlugFromName(name: string): string {
  return slugify(name);
}

export function courthouseSlugFromName(name: string): string {
  return slugify(name);
}

export function departmentSlugFromCode(code: string): string {
  return slugify(code);
}
