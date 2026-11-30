export const names={delivery:'街角取件',relay:'雨巷接力',dispatch:'街角轉送',blackout:'停電投遞'};
export function completed(id){try{return localStorage.getItem(`rain-alley:completed:${id}`)==='1'}catch{return false}}
export function mark(id){try{localStorage.setItem(`rain-alley:completed:${id}`,'1');return true}catch{return false}}
export function nextContract(id){const order=Object.keys(names),idx=order.indexOf(id);return idx<0?null:order[idx+1]??null;}
export function lampColor(powered){return powered?0xffe6b3:0x4c7a78;}
