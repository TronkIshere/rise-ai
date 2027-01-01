const EXPLORER = 'https://explorer.solana.com';

/** Links only to the official explorer, whatever address the API returns. */
export function safeExplorer(url?: string | null): string | null {
  return url && URL.canParse(url) && new URL(url).origin === EXPLORER ? new URL(url).href : null;
}

/** Fills the `{id}` of an explorer address template. */
export function explorerLink(template?: string | null, id?: string | null): string | null {
  return template && id ? safeExplorer(template.replace('{id}', encodeURIComponent(id))) : null;
}
