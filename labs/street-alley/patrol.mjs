export function patrol(t){const phase=t%10;return {z:phase<=5?-5+2*phase:15-2*phase,active:phase<5};}
