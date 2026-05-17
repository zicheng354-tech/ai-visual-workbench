/**
 * Replaces `{{key}}` and simple `{key}` placeholders in a string.
 * Unknown keys stay unchanged.
 */
export function interpolate(template: string, vars: Record<string, string>): string {
  return template
    .replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, key: string) => {
      const k = key.trim();
      return k in vars ? vars[k]! : `{{${k}}}`;
    })
    .replace(/\{\s*([a-zA-Z_][\w.-]*)\s*\}/g, (full, key: string) => {
      const k = key.trim();
      return k in vars ? vars[k]! : full;
    });
}
