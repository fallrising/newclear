const actions = new Set(['north','south','west','east','herb-1','herb-2']);

// Only a validated action list crosses into the browser. Diagnostics describe
// shape, never arbitrary model text (including CLI banners or stderr).
export function decodePlan(stdout, allowed = actions) {
  const text = stdout.trim();
  if (!text) return { error: 'empty-output' };
  const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(text);
  let plan;
  try { plan = JSON.parse(fenced ? fenced[1] : text); }
  catch { return { error: 'invalid-json' }; }
  if (!Array.isArray(plan)) return { error: 'not-array' };
  if (!plan.length || plan.length > 8) return { error: 'invalid-length', count: plan.length };
  const index = plan.findIndex(a => !allowed.has(a));
  if (index >= 0) return { error: 'invalid-action', index };
  return { plan };
}
