export const flash = Object.freeze({provider:'opencode-go',model:'deepseek-v4.1-flash'});

// Never replace earlier model cohorts, successful runs or failed attempts.
export function evidenceUrl(stem) {
  return new URL(`../docs/evidence/${stem}-${new Date().toISOString().replace(/:/g,'-')}.json`,import.meta.url);
}
