// North-up, not actor-relative. Manhattan distance is not a route length.
export const camp = Object.freeze({x:7,y:9});
export function compass(self, target, home = false) {
  if (!self) return '登入後可查看目標方位';
  if (!home && !target) return '目前沒有可選目標';
  const point = home ? camp : target.value;
  const dx = point.x - self.x, dy = point.y - self.y;
  const axis = [dx > 0 ? `東 ${dx}` : dx < 0 ? `西 ${-dx}` : '', dy > 0 ? `南 ${dy}` : dy < 0 ? `北 ${-dy}` : ''].filter(Boolean);
  const distance = Math.abs(dx) + Math.abs(dy);
  const offset = `${axis.join(' · ') || '同格'} | 格距 ${distance}`;
  if (home) {
    const offer = distance <= 1 && self.hp > 0 && self.inventory?.stone > 0;
    return `[回營] ▲ 營火 | ${offset}${distance <= 1 ? ' | 已抵達營火旁' : ''}${offer ? ' · ◆1 → ✚1［以石換藥］' : ''}`;
  }
  const monster = target.type === 'monster';
  const ready = target.value.state === (monster ? 'alive' : 'available') && self.hp > 0 && (distance === 1 || (monster && distance === 0));
  return `[${monster ? '戰鬥' : '採集'}] ${target.value.id} | ${offset}${ready ? (monster ? ' | 可攻擊' : ' | 可採集') : ''}`;
}
