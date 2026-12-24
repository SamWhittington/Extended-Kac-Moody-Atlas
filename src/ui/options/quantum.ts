/** Options of the view 'Quantum billiard'. */
export interface QuantumOptions {
  /** The triangle group whose chamber is the table (index into the list of slices). */
  group: number;
  /** One standing wave, two that beat in time, or a packet that travels. */
  mode: 'wave' | 'mix' | 'packet';
  /** The standing wave shown, from 1, and the one mixed with it. */
  level: number;
  other: number;
  /** The direction a packet leaves in, in degrees, and its frequency, in percent of the range. */
  angle: number;
  pace: number;
  /** The wave itself, or its density |ψ|². */
  look: 'wave' | 'density';
  /** Draw the walls of the table and their images. */
  walls: boolean;
}

export const QUANTUM: QuantumOptions = {
  group: 0,
  mode: 'wave',
  level: 30,
  other: 31,
  angle: 63,
  pace: 70,
  look: 'wave',
  walls: false,
};

/** Admissible values of the string options. */
export const QUANTUM_CHOICES = {
  mode: ['wave', 'mix', 'packet'],
  look: ['wave', 'density'],
};
