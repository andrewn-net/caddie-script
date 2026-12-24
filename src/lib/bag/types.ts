export interface Club {
  id: string;
  name: string;
  /** Compact map label, e.g. Dr, 3W, 5i, PW. */
  shortLabel: string;
  /**
   * User-entered carry in metres. `null` means derive carry from total
   * using the club-category rollout ratio.
   */
  carryM: number | null;
  /**
   * User-entered total in metres. `null` means derive total from carry
   * using the club-category rollout ratio.
   */
  totalM: number | null;
  longitudinalSdMetres: number;
  lateralSdMetres: number;
  /** Mean lateral miss in metres. Negative = left, positive = right. */
  biasMetres: number;
}

export interface BagProfile {
  clubs: Club[];
}

export interface DispersionEllipse {
  /** Lateral semi-axis in metres (golfer's left/right). */
  radiusXMetres: number;
  /** Longitudinal semi-axis in metres (short/long). */
  radiusYMetres: number;
  sigma: 1 | 2;
}

export interface SampledShot {
  /** Lateral offset in metres. Negative = left, positive = right. */
  xMetres: number;
  /** Carry in metres along the aim line. */
  yMetres: number;
}

export type RandomSource = () => number;
