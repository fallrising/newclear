// Entirely fictional, deterministic demo data. No account or analytics connections.
export const courses = [
  { id: 'systems', name: '分散式系統', tag: 'SYSTEMS', completed: 18, total: 24, minutes: 320, delta: 12, color: 'lilac', spark: [15, 24, 21, 34, 27, 42, 48] },
  { id: 'rust', name: 'Rust 工程實作', tag: 'RUST', completed: 9, total: 18, minutes: 250, delta: 8, color: 'peach', spark: [14, 10, 21, 18, 28, 26, 36] },
  { id: 'design', name: '資訊設計', tag: 'DESIGN', completed: 7, total: 12, minutes: 174, delta: 5, color: 'blue', spark: [8, 15, 12, 18, 21, 20, 28] }
];
const amounts = Array(84).fill(0);
for (let i = 0; i < 30; i++) amounts[i * 2] = 90 + (i % 5) * 18;
Object.assign(amounts, {70:156,72:120,73:180,75:90,76:120,77:72,78:108,79:138,80:84,81:168,82:114,83:60});
const weekSystems = [31,46,59,36,72,49,27];
const weekRust = [24,36,46,28,57,39,20];
const daily = amounts.map((minutes, i) => {
  const date = new Date(Date.UTC(2026, 9, 8 + i)).toISOString().slice(0, 10);
  const systems = i >= 77 ? weekSystems[i - 77] : Math.round(minutes * .43);
  const rust = i >= 77 ? weekRust[i - 77] : Math.round(minutes * .336);
  return { date, minutes, holiday: date === '2026-12-25' || date === '2026-11-08', byCourse: {systems,rust,design:minutes-systems-rust} };
});
for (const course of courses) {
  course.spark = daily.slice(-7).map(day => day.byCourse[course.id]);
  const prior = daily.slice(-14, -7).reduce((sum, day) => sum + day.byCourse[course.id], 0);
  course.delta = Math.round((course.minutes - prior) / prior * 100);
}
export const data = Object.freeze({
  now: '2026-12-30',
  weekHours: [1.2, 1.8, 2.3, 1.4, 2.8, 1.9, 1.0],
  totalHours: 12.4,
  previousHours: 11.1,
  cumulativeHours: 86.5,
  studyDays: 42,
  streak: 9,
  courses, daily,
  deadline: '2027-01-13',
  daysRemaining: 14,
  tasks: [
    { id: 'replication', course: 'systems', title: '把 Raft 的選舉流程畫出來', detail: '分散式系統 · 第 19 章', duration: 35 },
    { id: 'ownership', course: 'rust', title: '練習一次所有權轉移', detail: 'Rust 工程實作 · 第 10 章', duration: 25 }
  ]
});
export function rangeStats(state) {
  const entries = daily.slice(state.range === 'month' ? -30 : -7);
  const values = entries.map(day => state.course === 'all' ? day.minutes : day.byCourse[state.course]);
  const total = values.reduce((a,b) => a+b,0);
  return { entries, values, hours: total/60, average: total/entries.length/60, max: Math.max(...values)/60, days: values.filter(v => v > 0).length };
}
