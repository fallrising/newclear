import {names,completed} from './demo.mjs';
const params=new URLSearchParams(location.search);
if(params.has('contract')||params.has('regression')||location.pathname.includes('/reference/')){document.querySelector('#hud').hidden=false;await import('./main.js');}
else {document.querySelector('main').hidden=false;for(const [id,name] of Object.entries(names)){const a=document.createElement('a');a.href=`?contract=${id}`;a.textContent=`${name}　${completed(id)?'✓ 已完成':'接取 →'}`;document.querySelector('#list').append(a);}}
