import type { ParSource, ResolvedPar } from "./types";

/**
 * Geometric par inference used when neither the user nor OSM supplied a par.
 *
 * Queens Park's OSM snapshot has no `par` tags, so Day 3 needs a transparent
 * fallback from tee-to-green length:
 *
 *   length < 220 m  → par 3   (typical public-course short hole)
 *   length < 430 m  → par 4   (includes long par 4s around 400–429 m)
 *   otherwise       → par 5
 *
 * User-editable scorecard par always wins. An OSM `par` tag is used only when
 * the user has not set one.
 */
export const PAR3_MAX_METRES = 220;
export const PAR4_MAX_METRES = 430;

export function inferParFromLength(lengthMetres: number): 3 | 4 | 5 {
  if (!Number.isFinite(lengthMetres) || lengthMetres < PAR3_MAX_METRES) return 3;
  if (lengthMetres < PAR4_MAX_METRES) return 4;
  return 5;
}

function asPar(value: number | null | undefined): number | null {
  if (value == null || !Number.isInteger(value) || value < 3 || value > 6) {
    return null;
  }
  return value;
}

export function resolvePar(
  lengthMetres: number,
  userPar?: number | null,
  osmPar?: number | null,
): ResolvedPar {
  const user = asPar(userPar);
  if (user != null) return { par: user, source: "user" satisfies ParSource };
  const osm = asPar(osmPar);
  if (osm != null) return { par: osm, source: "osm" };
  return { par: inferParFromLength(lengthMetres), source: "inferred" };
}
