// Only references in this tab. Never serialize a document, its name or its text.
export const drafts = new Map<string, object>();
export const paused = new Map<string, File[]>();
export function forget(mode: string) {
  drafts.delete(mode);
  paused.delete(mode);
}
export type Send = (mode: string, files: File[], text?: string) => void;
