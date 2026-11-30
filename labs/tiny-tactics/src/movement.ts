const COLUMNS = 6;
const ROWS = 3;

export function distance(a: number, b: number): number {
  return (
    Math.abs(Math.floor(a / COLUMNS) - Math.floor(b / COLUMNS)) +
    Math.abs((a % COLUMNS) - (b % COLUMNS))
  );
}

export function nextApproachCell(
  start: number,
  target: number,
  range: number,
  occupied: ReadonlySet<number>,
): number {
  if (distance(start, target) <= range) return start;

  const seen = new Set<number>([start]);
  const queue = [{ cell: start, firstStep: start }];

  for (let head = 0; head < queue.length; head++) {
    const { cell, firstStep } = queue[head];
    const row = Math.floor(cell / COLUMNS);
    const col = cell % COLUMNS;

    // Up, left, right, down are in ascending cell ID order.
    const neighbors: number[] = [];
    if (row > 0) neighbors.push(cell - COLUMNS);
    if (col > 0) neighbors.push(cell - 1);
    if (col < COLUMNS - 1) neighbors.push(cell + 1);
    if (row < ROWS - 1) neighbors.push(cell + COLUMNS);

    for (const next of neighbors) {
      if (seen.has(next) || occupied.has(next)) continue;
      seen.add(next);

      const step = cell === start ? next : firstStep;
      if (distance(next, target) <= range) return step;
      queue.push({ cell: next, firstStep: step });
    }
  }

  return start;
}
