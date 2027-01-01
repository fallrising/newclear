// This boundary is replaced with embedded information in the single-file export.
export async function loadSiteInfo() {
  const response = await fetch('/api/site-info', { cache: 'no-store' });
  if (!response.ok) throw new Error(`Site information unavailable (${response.status}).`);
  return response.json();
}
