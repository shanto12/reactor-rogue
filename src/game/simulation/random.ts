export function normalizeSeed(seed: number): number {
  const value = Math.floor(Math.abs(seed));
  return value > 0 ? value >>> 0 : 0x9e3779b9;
}

export function nextRandom(state: { rngState: number }): number {
  let x = state.rngState >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rngState = x >>> 0;
  return (state.rngState >>> 0) / 0x100000000;
}

export function randomRange(state: { rngState: number }, min: number, max: number): number {
  return min + (max - min) * nextRandom(state);
}

export function randomInt(state: { rngState: number }, min: number, max: number): number {
  return Math.floor(randomRange(state, min, max + 1));
}

export function randomChance(state: { rngState: number }, chance: number): boolean {
  return nextRandom(state) < chance;
}
