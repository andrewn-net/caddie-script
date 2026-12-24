export interface Club {
  id: string;
  name: string;
  /** Compact map label, e.g. Dr, 3W, 5i, PW. */
  shortLabel: string;
  carryMetres: number;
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
