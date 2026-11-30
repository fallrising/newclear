// Contract definitions describe the required order; scene objects merely report contact.
const contracts=new Map([['delivery',['parcel','exit']],['relay',['terminal','parcel','exit']],['dispatch',['parcel','terminal','exit']]]);
export function createRun(id){
 const steps=contracts.get(id)??contracts.get('delivery');let index=0,failed=false;
 return {hasTerminal:steps.includes('terminal'),get hint(){return id==='relay'&&this.next==='terminal'?'接力委託：到左巷啟動藍色終端，再取黃色包裹':hints[this.next];},get next(){return failed?'failed':steps[index]??'complete';},
  contact(zone){if(!failed&&zone===steps[index]&&index<steps.length)index++;},
  fail(){if(index<steps.length)failed=true;},reset(){index=0;failed=false;}};
}
export const hints={terminal:'到左巷啟動藍色終端',parcel:'到後院找黃色包裹｜左巷安全，右巷有掃描帶',exit:'返回街角的綠色出口｜右巷按住空白鍵開護盾'};
