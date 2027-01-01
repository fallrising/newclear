export const escapeHTML = (value) => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const paths = {
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  calendar:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-11 4h2m3 0h2m-7 3h2"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  branch:'<path d="M7 6v12M17 6v3a5 5 0 0 1-5 5H7"/><circle cx="7" cy="4" r="2"/><circle cx="17" cy="4" r="2"/><circle cx="7" cy="20" r="2"/>',
  book:'<path d="M12 5v15m0-15C9 3 5 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-1-9 1Z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  flag:'<path d="M5 21V3m0 1c4-3 8 3 14 0v10c-6 3-10-3-14 0"/>',
  leaf:'<path d="M5 19c-5-9 3-15 15-15 0 12-6 20-15 15Zm0 0 9-9"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  play:'<path d="m8 4 12 8-12 8Z"/>',
  pause:'<path d="M8 5v14M16 5v14"/>',
  settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  chevron:'<path d="m8 5 7 7-7 7"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>'
};
export function icon(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`; }
export function card({id,icon: ico,title,subtitle,meta,body,className=''}) {
  const glyph = (ico || '').includes('<') ? ico : icon(ico || 'book');
  return `<article class="tray ${className}" id="${id}" aria-labelledby="${id}-title"><header class="tray-header"><span class="icon-tile">${glyph}</span><div class="tray-heading"><h2 id="${id}-title">${title}</h2><p>${subtitle}</p></div><span class="meta">${meta}</span></header><div class="panel">${body}</div></article>`;
}
export function sparkline(values) {
  const min=Math.min(...values), range=Math.max(...values)-min || 1;
  const points=values.map((n,i)=>`${2+i*52/(values.length-1)},${21-(n-min)*17/range}`).join(' ');
  return `<svg class="sparkline" width="56" height="26" viewBox="0 0 56 26" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
export function mascot(size=120) {
  const pixels = [
    '      AAAA       ',
    '    AAAAAAAA     ',
    '   AAAAAAAAAA    ',
    '  AAAAAAAAAAAA   ',
    '  AACCCCCCCCAA   ',
    ' AACCCCCCCCCCAA  ',
    '  CCCCCCCCCCCC   ',
    '  CCKCCCCCKCCC   ',
    '  CCKCCCCCKCCC   ',
    '  CCCCCCCCCCCC   ',
    '   CCCCBBCCCC    ',
    '   CCCCCCCCCC    ',
    '  CCCCCCCCCCCCA  ',
    ' CCCCCCCCCCCAAA  ',
    ' CCCACCCCCCDAAA  ',
    '  CCACCCCCCDAAA  ',
    '   AACCCCCCAAA   ',
    '   AACCCCCCAA    ',
    '    CCCCCCCC     ',
    '    KK    KK     ',
    '   KKK    KKK    '
  ];
  const colors={A:'#6559c9',C:'#e5d5b9',K:'#3b3945',B:'#b6a58d',D:'#f3e9d8'};
  return `<svg class="mascot" width="${size}" height="${Math.round(size*21/17)}" viewBox="0 0 17 21" shape-rendering="crispEdges" role="img" aria-label="背著書包的像素小學伴">${pixels.map((row,y)=>[...row].map((c,x)=>c===' '?'':`<rect x="${x}" y="${y}" width="1" height="1" fill="${colors[c]}"/>`).join('')).join('')}</svg>`;
}
export function formatMinutes(n){return n>=60?`${Math.floor(n/60)} 小時 ${n%60 ? `${n%60} 分` : ''}`.trim():`${n} 分鐘`;}
