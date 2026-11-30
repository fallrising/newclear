// North-up, not actor-relative. Manhattan distance is not a route length.
export function compass(self, target) {
  if (!self) return '登入後可查看目標方位';
  if (!target) return '目前沒有可選目標';
  const dx = target.value.x - self.x, dy = target.value.y - self.y;
  const axis = [dx > 0 ? `東 ${dx}` : dx < 0 ? `西 ${-dx}` : '', dy > 0 ? `南 ${dy}` : dy < 0 ? `北 ${-dy}` : ''].filter(Boolean);
  const distance = Math.abs(dx) + Math.abs(dy);
  const monster = target.type === 'monster';
  const ready = target.value.state === (monster ? 'alive' : 'available') && self.hp > 0 && (distance === 1 || (monster && distance === 0));
  return `[${monster ? '戰鬥' : '採集'}] ${target.value.id} | ${axis.join(' · ') || '同格'} | 格距 ${distance}${ready ? (monster ? ' | 可攻擊' : ' | 可採集') : ''}`;
}
