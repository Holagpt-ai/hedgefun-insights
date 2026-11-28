const MAX_NAME_LENGTH = 120;

export function normalizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function validateDisplayName(raw: string): { ok: true; value: string } | { ok: false; reason: string } {
  const value = normalizeDisplayName(raw);
  if (!value) {
    return { ok: false, reason: "Name cannot be empty." };
  }
  if (value.length > MAX_NAME_LENGTH) {
    return { ok: false, reason: `Name must be at most ${MAX_NAME_LENGTH} characters.` };
  }
  return { ok: true, value };
}