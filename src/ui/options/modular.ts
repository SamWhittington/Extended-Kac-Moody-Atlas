/** Options of the view 'Modular forms'. */
export interface ModularOptions {
  /** The theta function Θ of the lattice, or Θ/η^rank, the character of the lattice. */
  form: 'theta' | 'character';
  /** The disk of z with q = z^petals, or the Poincaré disk. */
  picture: 'rosette' | 'disk';
  petals: number;
  /** Mark the zeros. */
  zeros: boolean;
  /** Turn the rosette, or drift round a cusp of the disk. */
  drift: boolean;
}

export const MODULAR: ModularOptions = {
  form: 'theta',
  picture: 'rosette',
  petals: 6,
  zeros: false,
  drift: false,
};

/** Admissible values of the string options. */
export const MODULAR_CHOICES = {
  form: ['theta', 'character'],
  picture: ['rosette', 'disk'],
};

export const MAX_PETALS = 24;

/**
 * Θ is a series in q, so that every number of petals closes up round the centre. Θ/η^rank begins
 * at q^{−rank/24}: only multiples of 24/gcd(24, rank) do.
 */
export function petalStep(form: ModularOptions['form'], rank: number): number {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  return form === 'theta' ? 1 : 24 / gcd(24, rank);
}

/** The number of petals drawn: the nearest admissible one to that asked for. */
export function validPetals(o: ModularOptions, rank: number): number {
  const step = petalStep(o.form, rank);
  return Math.min(Math.max(Math.round(o.petals / step) * step, step), MAX_PETALS);
}
