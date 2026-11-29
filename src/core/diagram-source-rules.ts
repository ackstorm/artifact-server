/**
 * The Mermaid sources a preview refuses, shared by the web renderers and the
 * server's publication warnings. Construct refusals guard Markdown, where the
 * author runs no script; an embedded .mmd file renders inside an HTML page that
 * already runs the author's script, so it is held only to the size limit.
 */

/** Largest Mermaid source a preview renders, in characters. */
export const diagramTextLimit = 20_000;

// User configuration, event links, and custom CSS cannot cross the renderer's security boundary.
// Whitespace before a line keyword stops at a line end, so the scan is linear in the source.
const refusedConstructPattern =
  /(%%\s*\{)|^[^\S\n\r\u2028\u2029]*(---)|(?:^|[;\n])[^\S\n\r\u2028\u2029]*(click|classDef|style|linkStyle)\s/imu;

/** Why an embedded Mermaid file is not rendered, or null when it may be. */
export function diagramSizeRefusal(text: string): string | null {
  return text.length > diagramTextLimit ? `Diagram exceeds the preview size limit of ${diagramTextLimit} characters.` : null;
}

/** Why a Markdown Mermaid fence is not rendered, naming the refused construct, or null when it may be. */
export function diagramSourceRefusal(text: string): string | null {
  const sizeRefusal = diagramSizeRefusal(text);
  if (sizeRefusal !== null) return sizeRefusal;
  const match = refusedConstructPattern.exec(text);
  if (match === null) return null;
  const construct = match[1] === undefined ? match[2] ?? match[3] ?? "" : "%%{";
  return `Diagram configuration and interactive styling are disabled in preview: ${construct}.`;
}
