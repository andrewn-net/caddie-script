/** FNV-1a 32-bit hash so each candidate gets a stable independent seed. */
export function hashSeed(parts: Array<string | number>): number {
  let hash = 2166136261;
  for (const part of parts) {
    const text = String(part);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 124;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export const DEFAULT_OPTIMIZER_SEED = 20261224;
export const SHOTS_PER_CANDIDATE = 2000;
export const CLOUD_POINT_COUNT = 200;
