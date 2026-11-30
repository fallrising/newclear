// Offline scorer: accepts observer notes, never sends data or guesses missing results.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function score(rows){
 if(!Array.isArray(rows)||rows.length!==3)throw Error('Exactly three first-time sessions required');
 const passed=rows.filter((r,i)=>{
  if(!r||r.firstTime!==true||typeof r.prompted!=='boolean')throw Error(`Invalid session ${i+1}`);
  const times=[r.winSeconds,r.restartSeconds];
  if(times.some(t=>t!==null&&(!Number.isFinite(t)||t<0)) || (times[1]!==null&&(times[0]===null||times[1]<times[0])))throw Error(`Invalid times in session ${i+1}`);
  return !r.prompted&&times[1]!==null&&times[1]<=300;
 }).length;
 return {passed,total:3,meetsAC4:passed>=2};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2],'utf8')))));}
