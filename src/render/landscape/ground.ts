import { foldingChunk } from '../disk/folding';
import { potentialChunk } from './potentialShader';

/**
 * The ground, sunk by the potential, and where the line of sight of a pixel meets it.
 *
 * The space of the picture has the plane, or the sphere, in its coordinates X and Y and the way
 * towards the reader, when nothing is tilted, as Z. The crests of the ground run along the mirrors
 * at the height of the plane itself, so that a line of sight that has entered between two of them
 * cannot leave: it ends in the chamber where it began, and is followed with little folding.
 */
export const groundChunk = /* glsl */ `
  uniform vec3 uFree;         // 1 for each wall of the chamber without a coupling
  bool crossed;               // whether the last point folded was beyond a wall that repels
  ${foldingChunk('if (uFree[i] == 0.0) crossed = true;')}
  ${potentialChunk}
  uniform vec4 uTilt;         // cos and sin of the angle, one over the distance of the eye, and how
                              // far the plane is raised in the picture (see Tilt)
  uniform float uDepth;       // of the ground where V = level, in units of length of the model

  uniform vec2 uShift;        // of the line of sight from the middle of its pixel

  /** How far below a pixel chambers are still looked for. */
  const float FINER = 8.0;

  /** From a point towards the eye. */
  vec3 towardsEye(vec3 at) {
    return normalize(vec3(0.0, -uTilt.y, uTilt.x) - uTilt.z * at);
  }

  /** The point of the plane that shows at p, before the ground is sunk. */
  vec3 entry(vec2 p) {
    if (uGeometry == 0) return vec3(p, sqrt(max(0.0, 1.0 - dot(p, p))));
    p.y -= uTilt.w;
    float y = p.y / (uTilt.x - p.y * uTilt.z * uTilt.y);
    return vec3(p.x * (1.0 + uTilt.z * y * uTilt.y), y, 0.0);
  }

  /**
   * The point of the model at q + d, and how it moves with d, from the folded point f at q. On the
   * disk z ↦ (z − q)/(1 − q̄z) takes q to the centre.
   */
  Folded moved(Folded f, vec2 q, vec2 d) {
    if (uGeometry == 1) return foldPoint(f.x + d.x * f.tx + d.y * f.ty, f.tx, f.ty, f.detail);
    float a = 1.0 - dot(q, q);
    vec2 over = vec2(a - dot(q, d), q.y * d.x - q.x * d.y);
    float size = dot(over, over);
    vec2 w = vec2(dot(d, over), d.y * over.x - d.x * over.y) / size;
    vec3 ex = 0.5 * a * f.tx;
    vec3 ey = 0.5 * a * f.ty;
    float D = 1.0 - dot(w, w);
    vec3 x = ((2.0 - D) * f.x + 2.0 * (w.x * ex + w.y * ey)) / D;
    // The derivatives by w, turned and scaled by dw/dd = a / over².
    vec3 radial = 4.0 / (D * D) * (f.x + w.x * ex + w.y * ey);
    vec3 dx = w.x * radial + 2.0 / D * ex;
    vec3 dy = w.y * radial + 2.0 / D * ey;
    vec2 turn = a / (size * size) * vec2(over.x * over.x - over.y * over.y, -2.0 * over.x * over.y);
    return foldPoint(x, turn.x * dx + turn.y * dy, turn.x * dy - turn.y * dx, f.detail);
  }

  /** A point of the ground. */
  struct Spot {
    vec3 at;
    vec3 normal;
    Folded f;       // its place in the chamber; on the sphere, the images of its axes X and Y
    float depth;    // as depthOf
    float unit;     // of the model's length, in the picture's
    float apart;    // how far apart the mirrors are here, in units of the model
    float wide;     // how many pixels these, the walls of the chamber, or the nearest of them, are off
    vec2 swing;     // the steepest slope between parallel mirrors here; 0 where there are none
  };

  /** The distances from the walls that repel. */
  vec3 wallsAt(vec3 x) {
    return vec3(dot(uCov[0], x), dot(uCov[1], x), dot(uCov[2], x)) + 1e3 * uFree;
  }

  /** Lengths of the picture per length of the model. */
  float unitAt(vec3 at) {
    return uGeometry == 2 ? 0.5 - 0.5 * dot(at.xy, at.xy) : 1.0;
  }

  /** The image of the axis Z of the sphere, from those of X and Y. */
  vec3 third(Folded f) {
    return cross(f.tx, f.ty) * (1.0 - 2.0 * f.flips);
  }

  /** The place in the chamber of a point t units on along a ray from q, whose place is f. */
  Folded after(Folded f, vec3 q, vec3 ray, float t) {
    if (uGeometry != 0) return moved(f, q.xy, t * ray.xy);
    vec3 x = f.x * length(q) + t * mat3(f.tx, f.ty, third(f)) * ray;
    Folded g = foldPoint(normalize(x), f.tx, f.ty, f.detail);
    g.flips = mod(g.flips + f.flips + uParity, 2.0);
    return g;
  }

  /**
   * How far that point is over the ground. One beyond a mirror counts as under its ridge, whose crest
   * is as high as the plane: so none is missed, however narrow.
   */
  float gapAfter(Folded f, vec3 q, vec3 ray, float t) {
    vec3 at = q + t * ray;
    crossed = false;
    float V = valueAt(after(f, q, ray, t).x);
    float ground = crossed ? 0.0 : uDepth * depthOf(V);
    return uGeometry == 0 ? length(at) - 1.0 + ground : at.z + ground * unitAt(at);
  }

  /** The first point of the ground on a ray from q within reach; false if there is none. */
  bool follow(Folded f, vec3 q, vec3 ray, float reach, out Spot s) {
    // On to where the ray is under the ground …
    float before = 0.0;
    float behind = 0.0;
    float above = uDepth;
    float below = gapAfter(f, q, ray, 0.0);
    // A ray from the ground may begin a little under it.
    float raised = max(0.0, -1.5 * below) + 2e-6;
    below += raised;
    // Steps differ from sample to sample, so that the slopes they miss are spread evenly.
    float least = min(0.1 * reach, 0.07 * uInradius * unitAt(q)) * (1.0 + uShift.x);
    float growing = (uGeometry == 0 ? 0.04 : 0.1) * (1.0 + uShift.y);
    for (int k = 0; k < 64; k++) {
      before = behind;
      above = below;
      behind = min(reach, before + max(max(0.35 * above, least), growing * before));
      below = raised + gapAfter(f, q, ray, behind);
      if (below < 0.0 || behind == reach) break;
    }
    if (below > 0.0 && (behind == reach || ray.z > 0.0)) return false;
    // … then back to where it entered, by the secant of the last two points tried, and by halves where
    // a narrow ridge is too steep for that.
    vec2 last = vec2(before, above);
    vec2 now = vec2(behind, below);
    float t;
    float near = 0.01 * uDepth * unitAt(q);
    for (int k = 0; k < 14 && (k < 3 || abs(now.y) > near); k++) {
      t = now.x - now.y * (now.x - last.x) / (now.y - last.y);
      if (k > 3 || !(t > before && t < behind)) t = 0.5 * (before + behind);
      last = now;
      now = vec2(t, raised + gapAfter(f, q, ray, t));
      if (now.y < 0.0) behind = t;
      else before = t;
    }
    if (crossed) t = before;
    Folded g = after(f, q, ray, t);
    Potential V = potentialAt(g.x);
    s.f = g;
    s.at = q + t * ray;
    s.depth = depthOf(V.V);
    s.unit = unitAt(s.at);
    s.apart = min(V.apart, 2.0 * uInradius);
    vec3 walls = wallsAt(g.x);
    float nearest = min(walls.x, min(walls.y, walls.z));
    float pixel = g.detail / (FINER * uInradius) * uTilt.x;
    // Where the chamber has not been found a wall that repels is on the wrong side.
    s.wide = nearest < 0.0 ? 0.0 : pixel * max(min(uInradius, 0.5 * V.apart), nearest);
    vec2 across = vec2(dot(V.across, g.tx), dot(V.across, g.ty));
    s.swing = V.apart < 1.5 * uInradius
      ? uDepth * PI * depthOf(2.0 * V.least) / V.apart * normalize(across) : vec2(0.0);
    // How fast the ground sinks in the directions of the picture.
    float fall = -s.depth * s.depth / ((1.0 + SOFT) * uLevel);
    vec3 sinks = fall * vec3(dot(V.slope, g.tx), dot(V.slope, g.ty), 0.0);
    if (uGeometry == 0) {
      vec3 up = normalize(s.at);
      sinks.z = fall * dot(V.slope, third(g));
      s.normal = normalize(up + uDepth / length(s.at) * (sinks - dot(sinks, up) * up));
    } else {
      vec2 inwards = uGeometry == 2 ? s.at.xy : vec2(0.0);
      s.normal = normalize(vec3(uDepth * (s.unit * sinks.xy - s.depth * inwards), 1.0));
    }
    return true;
  }

  /** The place in the chamber of a point where a line of sight enters (see entry). */
  Folded placeOf(vec3 q) {
    // Folded on where the chamber itself is below a pixel: one with open ends may still be wide here.
    if (uGeometry == 0) return foldPoint(uView * q.zxy, uView[1], uView[2], FINER * uInradius * uScale);
    vec3 y = lift(q.xy);
    vec3 tx;
    vec3 ty;
    tangents(q.xy, tx, ty);
    return foldPoint(uView * y, uView * tx, uView * ty, FINER * uInradius / footprint(q.xy, y.x));
  }

  /** The ground on the line of sight that enters at q; false where there is none. */
  bool meet(vec3 q, out Spot s) {
    vec3 ray = -towardsEye(q);
    Folded f = placeOf(q);
    if (uGeometry == 0) return follow(f, q, ray, 2.0 * q.z, s);
    // The ground is nowhere below the bowl z = −deepest · unit.
    float deepest = uDepth * depthOf(uFloor);
    float reach = deepest / -ray.z;
    if (uGeometry == 2) {
      float k = deepest * dot(q.xy, ray.xy) - ray.z;
      float a = deepest * (1.0 - dot(q.xy, q.xy));
      reach = a / (k + sqrt(k * k + deepest * a * dot(ray.xy, ray.xy)));
    }
    return follow(f, q, ray, 1.05 * reach, s);
  }
`;
