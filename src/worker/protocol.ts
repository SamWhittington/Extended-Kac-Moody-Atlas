import type {
  AlgebraSpec,
  AxisQuery,
  BilliardQuery,
  BlockQuery,
  SpectrumQuery,
  BallQuery,
  ChamberQuery,
  Engine,
  RootQuery,
  SliceQuery,
  ConeQuery,
  DrumQuery,
  FanQuery,
  PackingQuery,
  KnotsQuery,
  FilmsQuery,
  SpongeQuery,
} from '../engine/api';

/** Arguments of each engine method as sent to the worker (progress is reported by message). */
export interface Calls {
  describe: [AlgebraSpec];
  rootScene: [AlgebraSpec, RootQuery];
  subgroups: [AlgebraSpec, 3 | 4];
  diskScene: [AlgebraSpec, number[][]];
  sliceMirrors: [AlgebraSpec, number[][], SliceQuery];
  chamberGraph: [AlgebraSpec, number[][], ChamberQuery];
  ballScene: [AlgebraSpec, number[][], BallQuery];
  coxeterAxis: [AlgebraSpec, number[][], AxisQuery];
  billiard: [AlgebraSpec, number[][], BilliardQuery];
  spectrum: [AlgebraSpec, SpectrumQuery];
  blockTree: [AlgebraSpec, BlockQuery];
  drum: [AlgebraSpec, number[][], DrumQuery];
  honeycombs: [AlgebraSpec];
  honeycomb: [AlgebraSpec, number[][]];
  packings: [AlgebraSpec];
  packing: [AlgebraSpec, number[][], PackingQuery];
  automaton: [AlgebraSpec, number[][]];
  rootCone: [AlgebraSpec, number[][], ConeQuery];
  theta: [AlgebraSpec];
  toda: [AlgebraSpec];
  clusterFan: [AlgebraSpec, number[][], FanQuery];
  geode: [AlgebraSpec, number[][]];
  enamel: [AlgebraSpec, number[][]];
  limitDimension: [AlgebraSpec, number[][]];
  knots: [AlgebraSpec, KnotsQuery];
  films: [AlgebraSpec, number[][], FilmsQuery];
  sponge: [AlgebraSpec, SpongeQuery];
  cuspGroups: [AlgebraSpec];
  pearls: [AlgebraSpec, number[][]];
}

export type Method = keyof Calls;
export type Result<M extends Method> = ReturnType<Engine[M]>;

export interface Request<M extends Method = Method> {
  id: number;
  method: M;
  args: Calls[M];
}

export type Response =
  | { id: number; kind: 'progress'; fraction: number }
  | { id: number; kind: 'result'; result: unknown; elapsed: number }
  | { id: number; kind: 'error'; message: string };
