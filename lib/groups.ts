// Автоматическое распределение: равномерно делит N учеников на G групп.
// Пример из концепции: 23 ученика, 4 группы -> 6 + 6 + 6 + 5
export function distribute(total:number, groups:number): number[] {
  if (groups <= 0) return [];
  if (total <= 0) return Array(groups).fill(0);
  const base = Math.floor(total / groups);
  const rem = total % groups;
  return Array.from({length: groups}, (_, i) => base + (i < rem ? 1 : 0));
}
export function makeGroups(names:string[], groups:number): string[][] {
  const sizes = distribute(names.length, groups);
  const out: string[][] = [];
  let idx = 0;
  for (const s of sizes) { out.push(names.slice(idx, idx + s)); idx += s; }
  return out;
}
export function roomCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({length:6}, () => chars[Math.floor(Math.random()*chars.length)]).join("");
}
