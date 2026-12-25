/// <reference lib="webworker" />
import { createEngine } from '../engine';
import type { Calls, Method, Request, Response } from './protocol';

const engine = createEngine();
const post = (msg: Response, transfer: Transferable[] = []) => self.postMessage(msg, transfer);

function run<M extends Method>(method: M, args: Calls[M], progress: (f: number) => void): unknown {
  switch (method) {
    case 'describe':
      return engine.describe(...(args as Calls['describe']));
    case 'rootScene':
      return engine.rootScene(...(args as Calls['rootScene']), progress);
    case 'subgroups':
      return engine.subgroups(...(args as Calls['subgroups']));
    case 'diskScene':
      return engine.diskScene(...(args as Calls['diskScene']));
    case 'chamberGraph':
      return engine.chamberGraph(...(args as Calls['chamberGraph']));
    case 'sliceMirrors':
      return engine.sliceMirrors(...(args as Calls['sliceMirrors']));
    case 'blockTree':
      return engine.blockTree(...(args as Calls['blockTree']));
    case 'spectrum':
      return engine.spectrum(...(args as Calls['spectrum']));
    case 'billiard':
      return engine.billiard(...(args as Calls['billiard']));
    case 'coxeterAxis':
      return engine.coxeterAxis(...(args as Calls['coxeterAxis']));
    case 'ballScene':
      return engine.ballScene(...(args as Calls['ballScene']));
    case 'drum':
      return engine.drum(...(args as Calls['drum']));
    case 'honeycombs':
      return engine.honeycombs(...(args as Calls['honeycombs']));
    case 'honeycomb':
      return engine.honeycomb(...(args as Calls['honeycomb']));
    case 'packings':
      return engine.packings(...(args as Calls['packings']));
    case 'packing':
      return engine.packing(...(args as Calls['packing']));
    case 'automaton':
      return engine.automaton(...(args as Calls['automaton']));
    case 'rootCone':
      return engine.rootCone(...(args as Calls['rootCone']));
    case 'theta':
      return engine.theta(...(args as Calls['theta']));
    case 'toda':
      return engine.toda(...(args as Calls['toda']));
    case 'clusterFan':
      return engine.clusterFan(...(args as Calls['clusterFan']));
    case 'geode':
      return engine.geode(...(args as Calls['geode']));
    case 'enamel':
      return engine.enamel(...(args as Calls['enamel']));
    case 'limitDimension':
      return engine.limitDimension(...(args as Calls['limitDimension']));
    case 'knots':
      return engine.knots(...(args as Calls['knots']));
    case 'films':
      return engine.films(...(args as Calls['films']));
    case 'sponge':
      return engine.sponge(...(args as Calls['sponge']));
    case 'cuspGroups':
      return engine.cuspGroups(...(args as Calls['cuspGroups']));
    case 'pearls':
      return engine.pearls(...(args as Calls['pearls']));
  }
  throw new Error(`unknown method ${String(method)}`);
}

/** Buffers of the typed arrays in a result, moved rather than copied. */
function buffers(result: unknown): Transferable[] {
  if (!result || typeof result !== 'object') return [];
  const views = Object.values(result).filter((v): v is ArrayBufferView => ArrayBuffer.isView(v));
  return [...new Set(views.map((v) => v.buffer as ArrayBuffer))];
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { id, method, args } = data;
  let last = 0;
  const progress = (fraction: number) => {
    const now = performance.now();
    if (now - last < 50 && fraction < 1) return;
    last = now;
    post({ id, kind: 'progress', fraction });
  };
  try {
    const started = performance.now();
    const result = run(method, args, progress);
    post({ id, kind: 'result', result, elapsed: performance.now() - started }, buffers(result));
  } catch (e) {
    post({ id, kind: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
