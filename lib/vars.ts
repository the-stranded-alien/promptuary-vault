/** `{{VARIABLE}}` placeholders in prompts. */

export const VAR_PATTERN = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;

export function extractVars(content: string): string[] {
  return [...new Set([...content.matchAll(VAR_PATTERN)].map((m) => m[1]))];
}

/** ERROR_MESSAGE → "Error message" (sentence case, per the brand voice). */
export function varLabel(name: string): string {
  const words = name.toLowerCase().replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Filled values replace their placeholder; empty ones keep `{{NAME}}` so the gap stays visible. */
export function fillVars(content: string, values: Record<string, string>): string {
  return content.replace(VAR_PATTERN, (whole, name: string) => (values[name]?.trim() ? values[name] : whole));
}

/** For the preview: filled values become bold, empty ones become inline code. */
export function fillVarsForPreview(content: string, values: Record<string, string>): string {
  return content.replace(VAR_PATTERN, (_whole, name: string) =>
    values[name]?.trim() ? `**${escapeMd(values[name])}**` : `\`{{${name}}}\``,
  );
}

function escapeMd(text: string): string {
  return text.replace(/([\\`*_[\]<>])/g, "\\$1");
}
