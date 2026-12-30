import type { AlgebraInfo, AlgebraSpec, Cosmologies, ModularKnot } from '../../../engine/api';
import { algebraName, count, int } from '../../format';

/** '1, 2, …' for eras that repeat. */
export const erasText = (eras: number[]) => `${eras.join(', ')}, …`;

const isGlide = ({ eras }: ModularKnot) => eras.length % 2 === 1;

/** The names of the first metallic means, (s + √(s² + 4))/2. */
const MEANS = ['golden', 'silver', 'bronze'];
/** Beyond this trace a closed form says little. */
const LEGIBLE = 200;

/** (s + √(s² ± 4))/2 in lowest terms, with + for a glide. */
export function unitText(trace: number, glide: boolean): string {
  let [root, times] = [trace * trace + (glide ? 4 : -4), 1];
  for (let f = 2; f * f <= root; f++)
    while (root % (f * f) === 0) [root, times] = [root / (f * f), times * f];
  const half = trace % 2;
  const [a, b] = half ? [trace, times] : [trace / 2, times / 2];
  const sum = `${a} + ${b === 1 ? '' : b}√${root}`;
  return half ? `(${sum})/2` : sum;
}

/** The length of a period, exactly while that is short. */
function periodText(knot: ModularKnot): string {
  const value = knot.length.toFixed(4);
  if (knot.trace > LEGIBLE) return value;
  return `2 log(${unitText(knot.trace, isGlide(knot))}) = ${value}`;
}

const linkedText = (n: number) =>
  ['not linked', 'linked once', 'linked twice'][Math.abs(n)] ?? `linked ${Math.abs(n)} times`;

/** What a knot is, in a line for its tooltip. */
export const knotText = (knot: ModularKnot) =>
  `period ${knot.length.toFixed(4)} · ${linkedText(knot.linking)} with the trefoil`;

/** The billiard of the algebra, or what is shown in its place. */
export function placeText(data: Cosmologies, spec: AlgebraSpec, info: AlgebraInfo): string {
  const [own, shown] = [spec, data.algebra].map(algebraName);
  const part = data.whole ? 'the whole one' : 'a slice';
  if (info.kind === 'finite')
    return `${own} is finite and has no such billiard: this is ${part} of its over-extension ${shown}`;
  if (info.kind === 'affine')
    return `${own} is affine, its billiard flat and without eras: this is ${part} of ${shown}`;
  if (data.whole) return `The whole billiard of ${shown}, the triangle (2, 3, ∞) of PGL₂(ℤ)`;
  return `The slice (2, 3, ∞) of ${shown}, whose whole billiard has ${info.cartan.length - 1} dimensions`;
}

/** What is known of the knot, a line for each statement. */
export function describeKnot(knot: ModularKnot): string[] {
  const { eras, trace, linking, genus } = knot;
  const glide = isGlide(knot);
  const mean = eras.length === 1 && MEANS[eras[0] - 1];
  const from = mean ? `, from the ${mean} mean${trace === 1 ? ', the shortest of all' : ''}` : '';
  const turns = eras.map((a, i) => (i ? (i % 2 ? ` − ${a}` : ` + ${a}`) : a)).join('');
  const itself = ['not knotted', 'a trefoil'][genus] ?? `a knot of genus ${count(genus)}`;
  return [
    `Eras ${erasText(eras)} · trace ${count(trace)} · period ${periodText(knot)}${from}`,
    glide
      ? 'A glide: a second, mirrored period closes the knot · linking number 0'
      : `Linking number with the trefoil ${turns} = ${int(linking)}`,
    `The curve itself is ${itself}`,
  ];
}
