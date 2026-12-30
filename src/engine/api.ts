/**
 * The engine contract. Everything the UI knows about the mathematics passes through this
 * interface as plain data and typed arrays, so an implementation in another language (Rust or C
 * compiled to WebAssembly) can replace the TypeScript one without touching the UI.
 *
 * Conventions: Bourbaki numbering; basis order (α_1..α_r, α_0, α_-1..α_-n); long roots have
 * (α, α) = 2; Coxeter matrices use 0 for m = ∞.
 */

export type Family = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

/**
 * The finite algebra g (ext = null), its affinisation (ext = 0) or g^{+n} (ext = n ≥ 1). With a
 * twist, Kac's twisted affine X_N^{(k)} (rank = N) and its tower (Sect. 9 of the paper).
 */
export interface AlgebraSpec {
  family: Family;
  rank: number;
  ext: number | null;
  twist?: 2 | 3;
}

export type AlgebraKind = 'finite' | 'affine' | 'lorentzian';
export type Geometry = 'spherical' | 'euclidean' | 'hyperbolic';

export interface CoxeterInfo {
  /** w = s_{order[0]} s_{order[1]} ... */
  order: number[];
  bipartite: boolean;
  /** det(t − w), coefficients of t^N down to t^0. */
  polynomial: number[];
  /** The polynomial as cyclotomic factors times the rest, e.g. 'Φ1² Φ2 · (t^4 − t^3 − 1)'. */
  factorisation: string;
  spectralRadius: number;
  /** Eigenvalues e^{iφ}, 0 < φ < π, of w: the planes it rotates (choices of projection). */
  planeAngles: number[];
}

/** The root lattice L spanned by the simple roots (Sect. 3 of the paper). */
export interface LatticeInfo {
  /** n ≥ 1: L_n ≅ Q(g) ⊕ Π^{1,1} ⊕ A_{n−1}, checked in the basis of the splitting; else null. */
  split: boolean | null;
  /** det A of the algebra and of g; det A(g^{+n}) = −n det A(g). */
  cartanDeterminant: number;
  finiteCartanDeterminant: number;
  /** Invariant factors (> 1) of L^∗/L for integral Gram forms of non-zero determinant; else null. */
  discriminant: number[] | null;
}

export interface AlgebraInfo {
  name: string;
  aliases: string[];
  kind: AlgebraKind;
  labels: string[];
  cartan: number[][];
  norms: number[];
  /** Weyl orbit of each simple root. */
  orbits: number[];
  /** Numbers of positive, negative and zero eigenvalues of the Gram matrix. */
  signature: [number, number, number];
  determinant: string;
  coxeter: CoxeterInfo;
  lattice: LatticeInfo;
  /**
   * A_r, r ≥ 2, beyond the finite: the cycle α_1, α_1 + α_2, α_2, …, α_r, α_r + α_0, α_0,
   * α_0 + α_1 of the reflection graph, the one cycle no polygons fill (Prop. 4.3); else null.
   */
  winding: number[][] | null;
  /**
   * The towers over A_1, B_2 and C_r (affine and beyond): the long simple root α_L of g whose
   * coefficient in β^∨ has a W-invariant parity, odd on its orbit and even on the other orbit of
   * long roots (Sect. 4.1); else null.
   */
  parity: number | null;
  finite: { coxeterNumber: number; positiveRoots: number; dimension: number } | null;
}

/** Projections to a Coxeter plane, to 3D (finite), by level (affine); stress layouts of the
 * reflection graph in the plane (force2d, as Fig. 2b of the paper) or in space (force). */
export type RootLayout = 'coxeter' | 'coxeter3d' | 'affine3d' | 'force2d' | 'force';
/** β — s_i β, nearest pairs (finite types), β — wβ for the Coxeter element w, or none. */
export type EdgeMode = 'reflections' | 'nearest' | 'coxeter' | 'none';

export interface RootQuery {
  depth: number;
  signed: boolean;
  prune: boolean;
  layout: RootLayout;
  /** Index into CoxeterInfo.planeAngles. */
  plane: number;
  edges: EdgeMode;
  /** Also find the rank-2 cells of the reflection graph. */
  cells?: boolean;
  /**
   * Nearest edges in the Coxeter plane of an extended algebra: draw the orbits of the simple
   * roots under the Coxeter element, evenly round their circles, in place of the roots within
   * the reflection depth.
   */
  orbits?: boolean;
  /**
   * With `orbits`: also the orbits of the roots within this reflection depth of a simple root
   * (default 0, the simple roots alone).
   */
  orbitDepth?: number;
}

export interface RootScene {
  /** Number of simple roots (length of a coefficient vector). */
  size: number;
  count: number;
  dims: 2 | 3;
  /** count × 3; z = 0 for planar layouts. Scaled to fit the unit ball. */
  positions: Float32Array;
  /** count × size coefficient vectors. */
  coords: Int32Array;
  depth: Uint16Array;
  orbit: Uint8Array;
  /** Vertex pairs. */
  edges: Uint32Array;
  /**
   * Coxeter edges in the Coxeter plane of an infinite type: the radii of the circles that carry
   * the orbits of w, on which it rotates (Fig. 7 of the paper), drawn instead of edges; else empty.
   */
  rings: Float32Array;
  /** Simple reflection of each edge; 255 for 'nearest' and 'coxeter' edges. */
  edgeGen: Uint8Array;
  /**
   * Nearest edges in the Coxeter plane beyond finite type, where they are many and the orbits of
   * the Coxeter element do not close up into polygons: how strongly each is drawn, in (0, 1],
   * less the longer it is in the picture; else empty, and every edge is drawn alike.
   */
  edgeWeights: Float32Array;
  depthReached: number;
  /** True when the depth was reduced to respect the vertex budget. */
  truncated: boolean;
  /**
   * The roots are orbits under the Coxeter element: how many consecutive roots of each orbit; 0
   * when they are the roots within the reflection depth.
   */
  steps: number;
  /**
   * Those orbits are of the roots within this reflection depth of a simple root: the depth asked
   * for, or less when `truncated`.
   */
  orbitDepth: number;
  /**
   * With those orbits, when each root joins a picture that grows from the simple roots: they at
   * time 0, the rest of their orbits in order along them before time 1; then the roots of
   * reflection depth d at time d, whose orbits are not yet drawn, and the rest of those orbits
   * before d + 1. Else empty.
   */
  birth: Float32Array;
  /** The rank-2 cells (Prop. 4.1 of the paper), when asked for; else empty. */
  cells: Cells;
}

/**
 * A reflection subgroup generated by 3 or 4 real roots with pairwise non-positive inner products
 * (a slice, Sect. 8 of the paper): their mirrors meet at angles π/m, are parallel or never meet.
 */
export interface Subgroup {
  /** Signed so that the inner products are non-positive. */
  roots: number[][];
  /** m_ij, 0 = ∞ both for parallel mirrors and for mirrors that never meet. */
  coxeter: number[][];
  /** The generalised Cartan matrix 2(β_i, β_j)/(β_i, β_i): its type. */
  cartan: number[][];
  geometry: Geometry;
  /** Hyperbolic: compact, cusped (ideal vertices) or of infinite area or volume. */
  volume: 'compact' | 'cusped' | 'infinite' | null;
  orbits: number[];
  /** Generated by simple roots (a standard parabolic subgroup). */
  standard: boolean;
  /**
   * The affine Weyl group W(ĝ) of an extended algebra: a root whose orbit under it is free, a
   * sheet (Prop. 4.2); else null.
   */
  sheet: number[] | null;
}

/**
 * A rank-3 reflection group in model coordinates x = (x0, x1, x2): the hyperboloid, the unit
 * sphere or the plane x0 = 1. The chamber is {x : cov_i · x ≥ 0} and its incentre is (1, 0, 0);
 * the reflection in wall i is x ↦ x − 2 (cov_i · x) vec_i.
 */
export interface DiskScene {
  geometry: Geometry;
  covectors: Float64Array;
  vectors: Float64Array;
  /** m_12, m_02, m_01 (pairs opposite to wall 0, 1, 2), 0 = ∞. */
  m: [number, number, number];
  orbits: number[];
}

export interface BallQuery {
  depth: number;
  /** Smallest angular radius of a mirror circle kept, in radians. */
  minAngle: number;
}

/** Mirrors of a rank-4 hyperbolic reflection group, as circles on the sphere at infinity. */
export interface BallScene {
  count: number;
  /** count × 4: unit centre (x, y, z) and angular radius. */
  circles: Float32Array;
  orbit: Uint8Array;
  depth: Uint16Array;
  depthReached: number;
}

export interface SliceQuery {
  depth: number;
}

/**
 * The mirrors of the whole Weyl group that cross the fundamental triangle of a rank-3 subgroup,
 * as covectors in the model coordinates of its DiskScene (unit normals, nearest the centre first).
 */
export interface SliceMirrors {
  count: number;
  /** Number found; at most a few hundred nearest the centre are kept. */
  total: number;
  /** count × 3. */
  covectors: Float32Array;
  orbit: Uint8Array;
  depthReached: number;
}

/** Polygons of a graph: cell k is vertices[offsets[k] .. offsets[k+1]) in order, with its m. */
export interface Cells {
  offsets: Uint32Array;
  vertices: Uint32Array;
  m: Uint8Array;
}

export interface ChamberQuery {
  /** Index of the generator whose orbit is drawn … */
  base: number;
  /** … or any real root of the algebra (coefficients), whose orbit under the subgroup is drawn. */
  root?: number[];
  depth: number;
}

/**
 * The orbit of a generator β of a rank-3 subgroup, drawn exactly (Fig. 2a of the paper): the
 * root w⁻¹β, w of minimal length, at the incentre of the chamber wC, in the model coordinates
 * of the DiskScene. The chambers carrying roots tile a fundamental domain of the stabiliser of
 * ±β; the edges are those between adjacent chambers, and the cells are the rank-2 polygons.
 */
export interface ChamberGraph {
  /** Number of simple roots of the algebra (length of a coefficient vector). */
  size: number;
  count: number;
  /** count × size: the roots in the basis of the algebra. */
  coords: Int32Array;
  depth: Uint16Array;
  /** count × 3: incentre of the chamber of each root. */
  positions: Float32Array;
  /**
   * count × corners × 3: the outline of each chamber, its three vertices; or, where a vertex is
   * hyperideal (two walls never meet), its part inside the disk, closed by an arc of the circle.
   */
  chambers: Float32Array;
  corners: number;
  /** Breadth-first tree towards β: the next root, and the generator (0..2) leading to it; −1 at β. */
  parent: Int32Array;
  parentGen: Uint8Array;
  edges: Uint32Array;
  edgeGen: Uint8Array;
  cells: Cells;
  depthReached: number;
}

export interface AxisQuery {
  /** The generator β whose Coxeter orbit w^k β is followed. */
  base: number;
  /** k runs over −steps..steps. */
  steps: number;
}

/**
 * The axis of the Coxeter element w of a hyperbolic group generated by 3 or 4 roots (Sect. 6.5
 * of the paper), in the model coordinates of its DiskScene or BallScene (dimension 3 or 4).
 */
export interface CoxeterAxis {
  /** w = r_{order[0]} r_{order[1]} …, in the order of the algebra's Coxeter element. */
  order: number[];
  /** Spectral radius λ > 1: w moves the points of its axis by log λ. */
  lambda: number;
  /** Rank 4: the angle w turns about its axis. Rank 3: null, w is a glide reflection. */
  turn: number | null;
  /** The attracting and repelling ends of the axis, null eigenvectors for λ and 1/λ: 2 × dim. */
  ends: Float64Array;
  /** k of each root w^k β of the orbit, increasing. */
  k: Int32Array;
  /** count × size: w^k β in the simple roots of the algebra. */
  coords: Int32Array;
  /** count × dim: unit covector of the mirror of w^k β. */
  mirrors: Float64Array;
  /** count × dim: where that mirror crosses the axis, on the hyperboloid; NaN if it misses. */
  crossings: Float64Array;
}

export interface BilliardQuery {
  /**
   * From the centre of the chamber in direction `angle` (radians), or along the axis of the
   * Coxeter element, whose projection is a periodic trajectory (Sect. 10).
   */
  start: 'centre' | 'axis';
  angle: number;
  bounces: number;
  /** The generator β whose reflection graph the trajectory walks. */
  base: number;
}

/**
 * A billiard trajectory in the chamber of a hyperbolic triangle group (Sect. 10 of the paper),
 * in the model coordinates of its DiskScene.
 */
export interface Billiard {
  /** The wall (0..2) hit at each bounce. */
  walls: Uint8Array;
  /** count × 3: the bounce points in the chamber (the folded trajectory). */
  folded: Float64Array;
  /** count × 3: the same points on the unfolded trajectory, a single geodesic. */
  unfolded: Float64Array;
  /** count × 3: covector of the mirror crossed there, w_k applied to the wall hit. */
  crossed: Float64Array;
  /** (count + 1) × 3: centres of the chambers w_0 C = C, w_1 C, … that it crosses. */
  chambers: Float64Array;
  /** The ends of the unfolded geodesic at infinity, backward then forward: 2 × 3. */
  ends: Float64Array;
  /** (count + 1) × size: the roots w_k^{-1} β, a walk in the reflection graph of β. */
  roots: Int32Array;
  /** Where the ball starts, in the chamber. */
  start: Float64Array;
  /** The chamber's outline (as ChamberGraph.chambers, for one chamber): corners × 3. */
  chamber: Float64Array;
  /**
   * The modular triangle (2, 3, ∞) only, as {0 < x < 1/2, |z| > 1}: the BKL parameter u after
   * each bounce; the wall x = 0, whose images form the Farey tessellation; the wall |z| = 1.
   */
  modular: { u: Float64Array; farey: number; third: number } | null;
  /**
   * Why the ball stopped before the last bounce, if it did: it left through an arc at infinity
   * (a table of infinite area) or ran straight into a cusp.
   */
  end: 'infinity' | 'cusp' | null;
}

export interface SpectrumQuery {
  /**
   * The Coxeter element: bipartite when the diagram is (the default, as elsewhere), or in the
   * standard order α_1, …, α_r, α_0, α_{-1}, …, which for the cycles of A_r is the cyclic class.
   */
  order: 'default' | 'standard';
  /** Members n = 0 … upTo of the tower. */
  upTo: number;
}

/** The Coxeter element of one member of a tower (Sect. 5 of the paper). */
export interface SpectrumMember {
  /** The level n of g^{+n}; −1 for g itself. */
  n: number;
  /** det(t − w), coefficients of t^N down to t^0. */
  polynomial: number[];
  factorisation: string;
  /** Eigenvalues as (re, im) pairs. */
  eigenvalues: Float64Array;
  radius: number;
  /** The minimal polynomial of the spectral radius λ, if λ > 1 (coefficients, highest first). */
  minimal: number[] | null;
  /** A Salem number, a quadratic Pisot number (5.1), or λ = 1. */
  kind: 'salem' | 'pisot' | 'cyclotomic';
  /** What is known about λ: smallest Salem numbers, McMullen's bound … */
  notes: string[];
  /** Members of other towers of the census, and other levels, with the same λ. */
  same: string[];
}

/** The spectra along the tower g^{+n}, n = 0, 1, … (Sects. 5 and 6). */
export interface TowerSpectrum {
  members: SpectrumMember[];
  finite: SpectrumMember;
  /** The tail-sweep recursion χ_n = (t + 1) χ_{n−1} − t χ_{n−2} holds for n = 2 … upTo. */
  recursion: boolean;
  /** P = χ_1 − χ_0, its root λ_∞ in (1, ∞), the limit of λ_n, and its minimal polynomial. */
  limit: { p: number[]; value: number; minimal: number[] };
  /** Towers of the census with the same λ_n for every n (equal ϱ). */
  fused: string[];
  /** A_r in the standard order: χ(A_r^{+r}) = (t² − 3t + 1) σ_r σ_{r−1}, so λ = φ². */
  diagonal: boolean;
}

export interface BlockQuery {
  depth: number;
  prune: boolean;
}

/** The tree of blocks of the orbit of α_1 of an A_1 tower (Prop. 4.4 of the paper). */
export interface BlockTree {
  /** 0: an orbit of W(A_1 × A_n); 1: an orbit of W(A_{n+1}). */
  kind: Uint8Array;
  /** Roots in each block. */
  size: Uint32Array;
  /** Pairs of blocks that share an orbit of W(A_n). */
  edges: Uint32Array;
  /** The block of W(A_1 × A_n) that contains α_1. */
  root: number;
  /** Roots of the orbit within the depth. */
  roots: number;
  /** Connected, with one join fewer than blocks. */
  tree: boolean;
}

/* -------- Quantum billiard -------- */

export interface DrumQuery {
  /** How many of the lowest levels to find. */
  levels: number;
}

/**
 * The quantum billiard in the chamber of a rank-3 group: its standing waves φ_n, orthonormal
 * solutions of Δφ + Eφ = 0 that vanish on the walls. A chamber of infinite area has walls that
 * never meet; there the table is closed at its waist, by the common perpendicular of the two.
 *
 * The waves are given on up to three patches, rectangles that each cover the whole table, seen
 * from vertex k: with c_i, c_j, c_k the values at a point of the covectors of the walls through k
 * and of the wall opposite, u = c_i / (c_i + c_j) runs from one wall through k to the other, and
 * v from the wall opposite (0) to the vertex (1), as a function of q = c_k / (c_i + c_j):
 *
 * - v = q / (q + middle) at a vertex where the walls meet;
 * - v = log(1 + q/middle) / log(1 + end/middle) at an ideal vertex or a waist, where the patch
 *   ends at q = end[0] + u (end[1] − end[0]).
 *
 * A picture takes the patch whose q/middle is the largest.
 */
export interface Drum {
  geometry: Geometry;
  /** The energies E_n, ascending. */
  energies: Float64Array;
  /**
   * The frequencies ω_n of the wave equation in the radial time of the billiard:
   * E − 1/4, E and E + 1/4 are their squares on the hyperbolic plane, the plane and the sphere.
   */
  frequencies: Float64Array;
  /** Area of the table. */
  area: number;
  /** A point in the middle of the table (model vector): that of the chamber if its area is finite. */
  centre: Float64Array;
  patches: DrumPatch[];
  /** Texels of a patch along u and v, the outer MARGIN on every side continuing the wave oddly. */
  size: [number, number];
  /**
   * RGBA half floats: layer l holds the waves 4l … 4l + 3 on the patches, one below another; a
   * layer is size[0] × (patches · size[1]) texels.
   */
  waves: Uint16Array;
  /** Points spread over the table with their share of its area: M × 3 model vectors, and M. */
  points: Float64Array;
  weights: Float64Array;
  /** levels × M: the waves there, to take the parts of any other wave. */
  values: Float32Array;
  /** Covectors of the waists that close a table of infinite area: one per pair of walls apart. */
  waists: Float64Array;
}

export interface DrumPatch {
  /** The vertex k, and whether its walls meet there. */
  vertex: 0 | 1 | 2;
  meets: boolean;
  middle: number;
  /** The end of the patch at u = 0 and at u = 1; unused where the walls meet. */
  end: [number, number];
}

/* -------- Inside the honeycomb -------- */

/** A way to ring the nodes of the Coxeter diagram, and the uniform honeycomb it makes. */
export interface Wythoffian {
  /** Bit i is set when node i is ringed. */
  ring: number;
  /**
   * The generating vertex: on the mirrors not ringed, equally far from those ringed. Unit, or a
   * null vector when the vertices are ideal, or spacelike when they lie beyond infinity.
   */
  vertex: number[];
  place: 'finite' | 'ideal' | 'beyond';
  edges: HoneycombEdge[];
  /** Edges at a vertex, and the numbers of vertices and edges in all; null where infinite. */
  valence: number | null;
  vertices: number | null;
  edgeCount: number | null;
  /** Two points of the chamber: a place far from the vertex to look from, and one near it. */
  view: { from: number[]; to: number[] };
}

/** The edges that mirror `node` halves: from the vertex at right angles to that mirror. */
export interface HoneycombEdge {
  node: number;
  /** Covectors c₁, c₂ with (c₁·x)² + (c₂·x)² = S(d)² at distance d from the line of the edge. */
  frame: number[];
  /** S of the distance from the vertex to the mirror, half the edge; infinite unless `finite`. */
  reach: number;
}

/**
 * A reflection group of a 3-dimensional space, generated by four roots, and its honeycombs, in
 * model coordinates x = (x0, x1, x2, x3): the hyperboloid, the unit 3-sphere or the hyperplane
 * x0 = 1. The chamber is {x : cov_i · x ≥ 0}, and the reflection in wall i is
 * x ↦ x − 2 (cov_i · x) vec_i. S below is sinh, sin or the identity.
 */
export interface Honeycomb {
  geometry: Geometry;
  /** 4 × 4 each, a wall after another. */
  covectors: Float64Array;
  vectors: Float64Array;
  orbits: number[];
  /** m_ij, 0 = ∞. */
  coxeter: number[][];
  /** Every honeycomb of the group that has edges, and the index of the one shown first. */
  uniform: Wythoffian[];
  first: number;
  /** For each pair of mirrors that meet, their common line, as HoneycombEdge.frame, and m. */
  axes: { nodes: [number, number]; m: number; frame: number[] }[];
  /**
   * The Coxeter element w = s_{order[0]} s_{order[1]} … as a motion along a line of the space: a
   * frame (position, right, up, forward), 4 × 4 by columns, that w moves by `length` along its
   * forward direction while turning it by `turn` from right to up.
   */
  ride: { order: number[]; frame: number[]; length: number; turn: number };
}

/* -------- Marble packings -------- */

export interface PackingQuery {
  /** About how many balls to list. */
  balls: number;
}

/**
 * A packing by balls: for a Lorentzian group, the orbit of its spacelike fundamental weights; for
 * no generators, the root lattice of the finite or affine algebra. Exactly one is not null.
 */
export interface Packing {
  orbit: OrbitPacking | null;
  lattice: LatticePacking | null;
}

/**
 * A Boyd–Maxwell packing. In coordinates x = (x0, …, x4) of the form −x0² + x1² + … + x4², a ball of
 * the 3-sphere is a unit spacelike vector v, and in the picture where the pole (1, 0, 0, 0, 1) is at
 * infinity it is the ball with curvature κ = v0 − v4 and centre (v1, v2, v3)/κ. A group of rank 4
 * packs disks on a 2-sphere: then v4 = 0, and the balls stand at right angles to the unit sphere.
 */
export interface OrbitPacking {
  /** 4 for disks on a sphere, 5 for balls in space. */
  rank: number;
  count: number;
  /** count × 5: the balls, those with least v0 first; e_0 is a point of the fundamental chamber. */
  balls: Float32Array;
  /** The node k of the weight ω_k whose image each is, and the length of the shortest w with v = wω_k. */
  node: Uint8Array;
  length: Uint16Array;
  /** count × 25: the inverse of that w, a matrix by rows. */
  inverse: Float32Array;
  /** Every ball with v0 up to this is listed. */
  reach: number;
  /** rank × 5: the unit normals of the mirrors of the generators. */
  mirrors: Float64Array;
  /** For each spacelike weight, the nodes k in turn: how the packing looks from it. */
  shells: PackingShell[];
}

export interface PackingShell {
  node: number;
  /** ω_k scaled to a unit vector. */
  ball: number[];
  /**
   * 25 numbers, a matrix by rows: the isometry to the picture in which this ball is all that lies
   * outside the unit sphere (rank 5), or which is centred on a vertex of the chamber (rank 4).
   */
  frame: number[];
  /** Order of the group of symmetries of that picture that the mirrors through its centre generate. */
  symmetry: number;
  /** Reflections (nodes) that generate it. */
  fixing: number[];
}

/**
 * The lattice M of the translations of the affine Weyl group W(ĝ), generated by vectors of norm 2,
 * with a ball of radius 1/√2 at each point; cut by a 3-dimensional space that moves through it. The
 * space holds a sublattice, and moves in the direction p at right angles to itself. The balls that
 * it meets have their centres at distance |q − s p̂| from it.
 */
export interface LatticePacking {
  /** Dimension of the lattice, and of its part in the moving space (at most 3). */
  dimension: number;
  span: number;
  count: number;
  /** count × 3: the centres' projections to the moving space. */
  centres: Float32Array;
  /** count × 2: |q|² and q · p̂, for the part q of the centre at right angles to that space. */
  offsets: Float32Array;
  /** Half the norm of each lattice vector: 0 for the central ball, 1 for those that touch it. */
  shell: Uint8Array;
  radius: number;
  /** The radius of the cluster drawn. */
  extent: number;
  /** |p|: after moving so far the space meets the lattice as it did at first; 0 when it cannot move. */
  period: number;
  /** Unit normals of the mirrors through the centre of a ball that hold p, 3 numbers each. */
  mirrors: number[][];
  /** Balls that touch each ball, in all dimensions and in the moving space at the start. */
  kissing: number;
  kissingInSpan: number;
}

/* -------- Stained glass -------- */

/**
 * The finite automaton of a rank-3 reflection group (Brink and Howlett). It reads words in the
 * generators and tells the reduced ones. Its state after w is the set of the small roots β with
 * wβ < 0; a letter s leads on from every state that does not hold the simple root α_s.
 */
export interface Automaton {
  /** The small roots, the generators first: count × 3 coefficients in the generators. */
  roots: Int32Array;
  /** Their covectors in the model coordinates of the DiskScene: count × 3 (unit normals). */
  covectors: Float64Array;
  /** Each state as a set of small roots (bit i for root i); state 0 is empty, the start. */
  states: Uint32Array;
  /** states × 3: the state each generator leads to, −1 where the word stops being reduced. */
  next: Int16Array;
  /** The length of the shortest word that leads to each state. */
  depth: Uint8Array;
  /**
   * The class of each state among those from which the same words lead on: the cone types of the
   * group, the states of its smallest automaton. Numbered from 0, the class of the start.
   */
  cones: Uint8Array;
  coneCount: number;
  /** states × 2: the states laid out in the plane as a graph, within the unit disk. */
  positions: Float32Array;
  /** The same for the classes: coneCount × 2. */
  conePositions: Float32Array;
}

/* -------- The light cone -------- */

export interface ConeQuery {
  /** Heights are added while there are at most this many positive roots. */
  maxRoots: number;
}

/**
 * The positive roots of the Kac–Moody algebra whose Cartan matrix is that of a rank-3 slice, in
 * the three dimensions they span: real roots, null roots and imaginary roots with their
 * multiplicities, by increasing height.
 *
 * A root β is the point P = (t, x, y) with (β, β) = −ηt² + x² + y², where η = 1 for a hyperbolic
 * slice (Minkowski space), 0 for a Euclidean one and −1 for a spherical one. The t axis is the
 * direction of the incentre of the chamber in the slice's DiskScene, pointed so that every
 * positive root has t > 0. The mirror of β is the line x p₁ + y p₂ = t of the Klein disk, or of the
 * plane, with coordinates p, or the great circle of the sphere orthogonal to P.
 */
export interface RootCone {
  geometry: Geometry;
  count: number;
  /** count × 3: coefficients in the roots β₁, β₂, β₃ of the slice. */
  coords: Int32Array;
  /** count × 3. */
  points: Float32Array;
  /** (β, β): positive for real roots, zero for null roots, else negative. */
  norms: Float32Array;
  /** Dimension of the root space. */
  mult: Float64Array;
  /** Weyl orbit of a real root; 255 for the others. */
  orbit: Uint8Array;
  /** The largest t of the three simple roots: with equal lengths, t = step · height. */
  step: number;
  /** Every root with t ≤ complete · step is among them. */
  complete: number;
  /** The distinct norms of the real roots, decreasing, and the orbits with each norm. */
  shells: { norm: number; orbits: number[] }[];
}

/* -------- Modular forms -------- */

/**
 * The theta functions of the cosets of a root lattice M of type A, D or E, as a machine that a
 * point of the upper half plane is folded through. With Θ_μ(τ) = Σ q^{(v, v)/2} over v ∈ μ + M,
 * μ ∈ M^∗/M, and k half the rank,
 *
 *   Θ_μ(τ + 1) = e((μ, μ)/2) Θ_μ(τ),   Θ_μ(−1/τ) = (τ/i)^k |M^∗/M|^{−1/2} Σ_ν e(−(μ, ν)) Θ_ν(τ),
 *
 * where e(x) = e^{2πix}. So Θ_0 at any τ is a phase, the powers of τ/i, and a combination
 * Σ_μ row_μ Θ_μ at a point of the fundamental domain. Only finitely many rows occur up to a
 * phase: they are the states of the machine, and state 0 is Θ_0 itself.
 */
export interface ThetaFactor {
  /** The type of M: 'E8', 'A1'. */
  type: string;
  rank: number;
  /** Θ_0(scale · τ)^power is what enters the product. */
  power: number;
  scale: number;
  /** The least N with N (μ, μ)/2 integral for every μ; T^N acts trivially. */
  level: number;
  states: number;
  /**
   * states × (level + 1) × 2: the next state and the phase gained, in turns, under τ = τ′ + n
   * for n = 0 … level − 1, and last under τ = −1/τ′ (besides the power of τ′/i).
   */
  moves: Float64Array;
  /** The length of the longest series below. */
  terms: number;
  /**
   * states × terms × 3: the series Σ a q^x of each state, as (Re a, Im a, x), padded with zeros;
   * exact to about a part in a million for Im τ ≥ √3/2.
   */
  series: Float64Array;
}

/**
 * The theta function Θ(τ) = Σ q^{(v, v)/2} of the positive definite part of the root lattice
 * (Sect. 3 of the paper): Q(g), and Q(g) ⊕ A_{n−1} for g^{+n}. The form is multiplied by the least
 * number that makes it even, so that Θ is a series in whole powers of q. It is the product of the
 * factors.
 */
export interface ThetaTables {
  factors: ThetaFactor[];
  /** The rank of the lattice, twice the weight of Θ. */
  rank: number;
  /** What the form was multiplied by: 2 over the norm of a short root of g. */
  scale: number;
  /** Θ is a modular form for Γ_0(level), with a character. */
  level: number;
  /** The number of zeros of Θ on X_0(level), cusps included, with multiplicity: weight · index/12. */
  zeros: number;
  /** The first coefficients of Θ and of Θ/η^rank (which begins at q^{−rank/24}). */
  theta: number[];
  character: number[];
}

/* -------- Toda waves -------- */

/**
 * A Toda field theory with a vacuum: fields φ(x, t) in a Euclidean space, and
 *
 *   □φ = −∂V/∂φ,   V = Σ_i n_i e^{u_i},   u_i = (α_i, φ),   Σ_i n_i α_i = 0,
 *
 * which has a minimum at φ = 0. For a finite g the α_i are the simple roots of ĝ, for an affine
 * algebra its own; for g^{+n} they are its simple roots and one null root more, as in the massive
 * Lorentzian theories of Fring and Whittington (2020), where V is written with the Lorentzian
 * form but the masses are those of a Euclidean kinetic term. The simulation runs in the u_i of
 * the independent roots: □u_j = −Σ_i gram[j][i] n_i e^{u_i}.
 */
export interface TodaModel {
  /** The number of fields: the independent roots come first, the dependent one last. */
  fields: number;
  /** n_i. */
  labels: number[];
  /** Euclidean inner products of the gradients of the u_i: for ĝ the products (α_i, α_j). */
  gram: number[][];
  /** Ascending: the square roots of the eigenvalues of ∂²V at φ = 0. */
  masses: number[];
  /** modes[k][i] = u_i for the unit field in the direction of particle k, i over independent roots. */
  modes: number[][];
  /** roots[j][i] = u_i for the unit field in the direction of the gradient of u_j. */
  roots: number[][];
  /** wheel[k][i] = u_i for the k-th of two orthonormal fields spanning the Coxeter plane of g. */
  wheel: number[][];
  /** Two rows: the coordinates of φ in that plane, as functions of the u_i. */
  plane: number[][];
  /** Orthonormal coordinates of φ, those along g first, as functions of the u_i (triangular). */
  coordinates: number[][];
  /**
   * For g^{+n}: the one negative m² of the field equation with the Lorentzian kinetic term, whose
   * timelike component would grow without bound; else null.
   */
  runaway: number | null;
}

/* -------- Cluster fans -------- */

export interface FanQuery {
  /**
   * The orientation of the diagram: bit 0 reverses the arrow β₁ → β₂, bit 1 β₁ → β₃ and bit 2
   * β₂ → β₃. It must have no directed cycle.
   */
  orientation: number;
  /** The largest cones are found first, up to this many. */
  maxCones: number;
}

/**
 * The g-vector fan of the cluster algebra whose exchange matrix is the Cartan matrix of a rank-3
 * slice with signs from an orientation. A cone is a cluster: its rays are the g-vectors of three
 * cluster variables, and crossing one of its walls exchanges one of them.
 *
 * The fan lies in the space of weights, in the coordinates (x0, x1, x2) of the slice's DiskScene
 * with x0 rescaled so that the chamber is of a middling size. Cone 0 is the chamber, and every
 * wall lies on a mirror.
 */
export interface ClusterFan {
  count: number;
  /** count × 9: the three rays, unit vectors. */
  rays: Float32Array;
  /** count × 9: the unit normals of the walls opposite to them, pointing inwards. */
  walls: Float32Array;
  /** count × 9: the g-vectors, in the fundamental weights. */
  gVectors: Int32Array;
  /** count × 9: the denominators of the cluster variables in β₁, β₂, β₃; −β_i for the first. */
  denominators: Int32Array;
  /** count × 9: the exchange matrix, by rows. */
  exchange: Int32Array;
  /** count × 3: the cone across each wall, −1 where the search ended. */
  neighbours: Int32Array;
  /** How many mutations away from cone 0. */
  steps: Uint16Array;
  /** Every wall has a cone on both sides: the cluster algebra is of finite type. */
  complete: boolean;
  /** Where to look: the middle of what the cones leave uncovered, or beside the chamber. */
  focus: Float64Array;
  /**
   * q in x0² = q (x1² + x2²), the light cone; 0 for affine slices, where it is a plane, and null for
   * finite ones, which have none. If the chamber has finite area it bounds the Tits cone, the union of
   * the chambers, and its negative.
   */
  boundary: number | null;
  /** The Coxeter element of the orientation: the order in which its reflections are taken. */
  coxeter: number[];
}

/* -------- The geode -------- */

/**
 * A reflection group of a 3-dimensional space and the cells of its omnitruncated honeycomb, in the
 * model coordinates of Honeycomb. Its vertices are the images of one point P of the chamber, and
 * its cells stand about the images of the vertices of the chamber.
 *
 * A group of rank 3 acts on a plane, whose mirrors stand at right angles to it in space, or, when
 * it is finite, on space itself, with every mirror through one point. Then there are three walls,
 * and three kinds of cell: columns, or cones.
 */
export interface Geode {
  geometry: Geometry;
  /** 4 numbers a wall, for 4 or 3 walls; as in Honeycomb. */
  covectors: Float64Array;
  vectors: Float64Array;
  orbits: number[];
  /** With 3 walls: a covector that the group leaves alone, which completes the walls to a basis. */
  along: number[] | null;
  /**
   * 4 numbers for each vertex k of the chamber, that opposite wall k: a point of the chamber
   * belongs to the cell about the vertex whose covector is the greatest there.
   */
  cells: Float64Array;
  vertices: GeodeVertex[];
  /** The share of the chamber's volume that each cell has, and that is nearest to each wall. */
  cellShares: number[];
  wallShares: number[];
  /** The volume of the chamber; null where it is infinite. */
  volume: number | null;
  /** Radius of the largest ball shown of Euclidean space, whose scale is free. */
  extent: number;
  /** Where the picture begins: a point and three directions there, 4 × 4 by columns. */
  home: number[];
}

/** A vertex of the chamber and the group of the walls that meet there. */
export interface GeodeVertex {
  /** Finite, ideal (at infinity) or beyond infinity. */
  place: 'finite' | 'ideal' | 'beyond';
  /** The order of that group; null where it is infinite. */
  order: number | null;
}

/* -------- Gold and enamel -------- */

/**
 * What the limit points of a reflection group make on the sphere at infinity: nothing for a finite
 * group, one point for an affine one, a circle or a Cantor set on a circle for three roots of a
 * Lorentzian algebra, and a fractal for four roots whose chamber has infinite volume.
 */
export type LimitSet = 'empty' | 'point' | 'circle' | 'dust' | 'fractal';

/** Where a chamber of infinite volume reaches the sphere, about a line that ends there. */
export interface PanelPart {
  /**
   * For four mirrors: the three whose group carries a round disc of the sphere to itself, positive
   * on it as a covector, and whether their triangles tile it. Null for a part that is all there is.
   */
  disc: { walls: number[]; inside: number[]; tiled: boolean } | null;
  /** Two orthonormal covectors that vanish on the line: they give the angle about it. */
  round: [number[], number[]];
}

/**
 * A group generated by at most four reflections, acting on the sphere at infinity of hyperbolic
 * 3-space: a point u of the unit sphere is the null vector (1, u) of the form −x0² + x1² + x2² + x3².
 */
export interface Enamel {
  limit: LimitSet;
  /** The number of mirrors. */
  count: number;
  /**
   * 4 × 4 covectors: those of the mirrors, positive in the chamber, and as many more as complete them
   * to a basis.
   */
  walls: Float64Array;
  /** 4 numbers a mirror: the reflection is x ↦ x − 2 (wall_i · x) vec_i. */
  vectors: Float64Array;
  /** A point of hyperbolic space in the middle of the chamber, from which a panel is measured. */
  centre: number[];
  /** Seen from there, the angular radius of the largest disc in the panel. */
  inradius: number;
  /** The greatest value on the panel of (Σ q_i⁻²)^{−1/2}, for q_i = (wall_i · x) / −⟨centre, x⟩. */
  crown: number;
  /** Where the picture begins: the point of space at the centre of the ball, and its axes, by columns. */
  home: number[];
  /** For a finite group: its order, the number of panels, and the length of the longest word. */
  order: number | null;
  longest: number | null;
  /** The parts of a panel, for the chamber may reach the sphere in several places. */
  parts: PanelPart[];
  /**
   * The motion of the Coxeter element w (w² for three mirrors) along its axis, as in Honeycomb.ride;
   * null for a group without one.
   */
  dive: { frame: number[]; length: number; turn: number } | null;
}

/* -------- Coxeter knots -------- */

/**
 * A part of the space of the roots, over the complex numbers, that the Coxeter element w moves by
 * itself. A root has two real coordinates (x, y) in it, and w belongs to a flow w^t:
 *
 * - turn: x + iy is multiplied by e^{2πi·turns·t};
 * - stretch, beyond affine type: (x, y) becomes (λ^t x, λ^{−t} y), with rate = log λ;
 * - shift, for affine type: (x, y) becomes (x, y + rate·x·t), where y counts multiples of δ.
 */
export interface KnotPart {
  kind: 'turn' | 'stretch' | 'shift';
  /** The share of a whole turn, in (0, 1); 0 for the other kinds. For finite type m/h. */
  turns: number;
  /** The same in lowest terms, if it is a fraction with a small denominator. */
  fraction: [number, number] | null;
  rate: number;
}

export interface KnotsQuery {
  /** The two parts to show, counted from 1, as 100 i + j with i < j; 0 for the algebra's own. */
  pair: number;
}

/**
 * The roots in two parts of their space, four real coordinates, scaled to the unit 3-sphere; and
 * the curves through them along the flow w^t.
 */
export interface Knots {
  parts: KnotPart[];
  /** The parts shown, by index; the second is −1 when there is only one, and its coordinates 0. */
  pair: [number, number];
  /** Number of simple roots (length of a coefficient vector). */
  size: number;
  /** curves × 4: the point of each curve at time 0, x and y in either part, a unit vector. */
  curves: Float64Array;
  /** curves × 2: the times between which it is drawn: once round when it closes. */
  spans: Float64Array;
  /** curves: whether it closes, and the torus |z₁| : |z₂| = const that carries it, else 0. */
  closed: Uint8Array;
  torus: Uint8Array;
  /** Two parts that turn by fractions: every curve that misses both axes is a (p, q) torus knot. */
  winding: [number, number] | null;
  /** The curve on which each bead lies, and at what time. */
  beadCurve: Uint16Array;
  beadTime: Float64Array;
  /**
   * The roots, those of a bead together and the longest first: roots × size coefficients, the bead,
   * the length and the Weyl orbit.
   */
  roots: Int32Array;
  rootBead: Uint16Array;
  /** The length of the root's part in the four coordinates, before it is scaled. */
  rootLength: Float32Array;
  orbit: Uint8Array;
  /** Each root is w^step of a root that stands for its orbit, given by its index. */
  rootSeed: Uint16Array;
  rootStep: Int16Array;
  /**
   * Every root is there: of a finite type; or of an affine one, a root for each class up to
   * multiples of δ, and w^step then holds up to such multiples.
   */
  whole: boolean;
  /** Roots left out because all four of their coordinates vanish. */
  hidden: number;
}

/* -------- Soap films -------- */

export interface FilmsQuery {
  /**
   * The walls of the chamber whose images carry a film, bit i for the generator i; 0 for the
   * group's own choice. All of them make up whole mirrors.
   */
  walls: number;
}

/**
 * The mirrors of a reflection group of a 3-dimensional space with at most four generators, as
 * films. A group with fewer leaves the other directions alone. The model coordinates are those of
 * Honeycomb. The images of a wall i alone are the walls between the cells about the images of the
 * opposite corner of the chamber, a foam.
 */
export interface Films {
  geometry: Geometry;
  /** Generators; the covectors and vectors of missing ones are zero. */
  size: number;
  /** 4 × 4 each, a wall after another. */
  covectors: Float64Array;
  vectors: Float64Array;
  /** m_ij, 0 = ∞, size × size. */
  coxeter: number[][];
  walls: number;
  /**
   * How it is looked at first: a frame of the space, 4 × 4 by rows, whose first column is the
   * point in the middle of the picture; and the distance from there, in the model of the picture,
   * within which the films shown are, or should be seen.
   */
  home: number[];
  extent: number;
  /** Order of the group; null when infinite. */
  order: number | null;
  /** For a finite group its mirrors, by the number m of them that meet in the axes. */
  arrangement: { mirrors: number; axes: { m: number; count: number }[] } | null;
  /** The foam of a single wall; null when several are shown. */
  foam: Foam | null;
}

/** The images of the wall k. */
export interface Foam {
  /** Films that meet along the edges of each kind: 3 at 120°, 4 at right angles … */
  sheets: number[];
  /** Whether edges meet four at a time, as from the centre of a tetrahedron; null if none meet. */
  tetrahedral: boolean | null;
  /** Numbers of cells, faces, edges and corners; null for an infinite group. */
  counts: { cells: number; faces: number; edges: number; corners: number } | null;
  /** Chambers in a cell; null when infinite. */
  cell: number | null;
}

/* -------- Character sponges -------- */

export interface SpongeQuery {
  /** Indices into Sponge.slices and Sponge.modules; the last where there are fewer. */
  slice: number;
  module: number;
  /** For a theta function, Im τ in hundredths. */
  height: number;
}

/** A simple part of the root system of a slice. */
export interface SliceFactor {
  /** 'A3', 'B2'. */
  type: string;
  /** All its roots are short ones of the algebra. */
  short: boolean;
  /** Roots of g, of the lattice A_{n−1} of the tail, or of an sl₂ added to fill three dimensions. */
  from: 'algebra' | 'tail' | 'filler';
  /** Its simple roots, as indices within what it is from. */
  nodes: number[];
}

/** A periodic function f(x) = Σ c cos(2π m · u) of x ∈ ℝ³, where u_j = (a_j, x)/2π. */
export interface SpongeField {
  /** The vectors a₁, a₂, a₃, 3 numbers each. */
  axes: number[];
  /** count × 4: the whole numbers m₁, m₂, m₃ and c ≥ 0. */
  terms: Float32Array;
}

/**
 * A class function on a torus of dimension 3, whose level surfaces are the sponges: the real part
 * of the character of a representation of g, on the torus of the subalgebra with three simple roots
 * of g; or, for an affine or extended algebra, the theta function
 *
 *   Σ_v q^{(v, v)/2} cos (v, x),   q = e^{2πiτ},   v ∈ μ + L,
 *
 * of its lattice L (or a coset) on the span of three simple roots of L.
 */
export interface Sponge {
  kind: 'character' | 'theta';
  /** The ways to choose three roots, up to symmetry, and the one shown. */
  slices: SliceFactor[][];
  slice: number;
  /**
   * Representations by their highest weights, the adjoint one first; or the cosets μ + L by μ, of
   * no dimension, L itself first.
   */
  modules: { weight: number[]; dimension: number | null }[];
  module: number;
  field: SpongeField;
  /** The three simple roots of the slice as vectors of ℝ³: 9 numbers. */
  roots: number[];
  /** The cube root of the volume of a cell of the lattice of periods. */
  spacing: number;
  /** f at the identity, x = 0, where it is the greatest, and its least value. */
  greatest: number;
  least: number;
  /**
   * For j = 0 … 100: the level c for which {f ≥ c} fills j per cent of the torus; an upper bound
   * for the second derivatives of f in all directions where f ≤ c; and for the solid {f ≥ c} in a
   * cell of the periods its Euler number, its pieces and those of the space left.
   */
  levels: Float64Array;
  bends: Float64Array;
  euler: Int32Array;
  pieces: Int32Array;
  hollows: Int32Array;
  /**
   * In how many independent directions the solid, and the space left, run on from cell to cell
   * without end: 0 for separate bodies, or for closed hollows.
   */
  solidWays: Int32Array;
  spaceWays: Int32Array;
  /** 1 where these numbers are sure, 0 where a neck is so narrow that it is opening or closing. */
  sure: Int32Array;
  /**
   * A second function to colour the surfaces by: the character of modules[of], or for null the sum
   * over the shortest vectors of each part of L. For j = 0 … 100 the range of its values on the
   * surface f = levels[j].
   */
  second: { of: number | null; field: SpongeField; low: Float64Array; high: Float64Array };
  /**
   * The parts of the representation under the subalgebra of the slice, the highest first: for each
   * factor the labels of the highest weight and the dimension. Empty for a theta function or a
   * slice that is filled.
   */
  parts: { factors: { weight: number[]; dimension: number }[]; times: number }[];
}

/* -------- Pearls -------- */

/**
 * The horoballs of the null roots. A null vector n of the form −x0² + x1² + x2² + x3² with n0 > 0
 * stands for the horoball {x : −⟨n, x⟩ ≤ 1} of hyperbolic 3-space, in the Poincaré ball the ball of
 * radius 1/(1 + n0) that touches the unit sphere at n/n0. In the coordinates of an OrbitPacking it
 * is (n0, n1, n2, n3, −1), and the group acts on n alone. Two horoballs touch when ⟨n, n′⟩ = −2.
 *
 * A packing has a pearl at each image of the ideal vertices of a chamber of a rank-4 group; for a
 * rank-3 group they lie along a circle, a necklace; and for the affine Weyl group of three (or two)
 * roots with the null root δ there is a single point at infinity, with the horoballs of its
 * multiples one within another, of which those of δ and 3δ are given.
 */
export interface Pearls {
  kind: 'packing' | 'necklace' | 'single';
  /** The pearls, the kinds of cusps as its shells; those of `single` are fixed by it. */
  orbit: OrbitPacking;
  /** count × generators: the null root of each pearl over the roots that generate the group. */
  nulls: Int32Array;
  /**
   * The kinds: m for the angles π/m of the tiling of the horosphere, [0] for a row of segments; and
   * the translations among the symmetries of the first pearl of the kind. The one along a, a vector
   * at right angles to the null vector n of the pearl, is
   *
   *   x ↦ x + ⟨x, n⟩ a − (⟨x, a⟩ + ½⟨a, a⟩⟨x, n⟩) n,
   *
   * which adds ⟨a, b⟩ to ⟨x, b⟩/⟨x, n⟩. The vectors b are dual to a basis a of their lattice.
   */
  cusps: { node: number; m: number[]; translations: { a: number[]; b: number[] }[] }[];
  /** Volume of a chamber (its area, for a necklace), null where it is infinite. */
  volume: number | null;
  /** The share of the space, or of the plane, that the pearls fill when they touch. */
  density: number | null;
}

/* -------- Lattice sky -------- */

/**
 * The null roots as stars. An observer x, a unit timelike vector, sees the null root δ with the energy
 * E = −⟨n, x⟩, for n = −δ. That is also how far off the lattice point −n of the past lies, from which
 * the light comes. Vectors are in coordinates with the form −x0² + x1² + x2² + x3², which is that of
 * the algebra; the observer (1, 0, 0, 0) is in the fundamental chamber.
 */
export interface LatticeSky {
  /**
   * Where the stars are: over the sphere of the sky, for four roots of a Lorentzian algebra; on a
   * great circle, in the plane x3 = 0, for three; and for an affine algebra a single one.
   */
  shape: 'sphere' | 'circle' | 'point';
  /** Whether they come near every point of the sphere or circle, and not of a fractal in it only. */
  dense: boolean;
  /** The generalised Cartan matrix of the generators. */
  cartan: number[][];
  count: number;
  /** count × 4: the vectors n, those of least energy n0 first. */
  stars: Float32Array;
  /** Every star with n0 up to this is listed. */
  reach: number;
  /** Generators × 4: the products of these rows with n are the coefficients of δ over the roots. */
  roots: Float64Array;
  /** Generators × 4: the walls of the chamber as covectors, and the vectors that reflect. */
  covectors: Float64Array;
  vectors: Float64Array;
  /** The largest inner product of two different null roots, below 0; null for a single one. */
  product: number | null;
  /**
   * All pairs with that product among the stars with n0 up to `near`, as indices, the lesser first;
   * sorted by the greater.
   */
  pairs: Uint32Array;
  near: number;
  /** The motion of the Coxeter element (its square, for three roots) along its axis, as in Enamel. */
  flight: Enamel['dive'];
}

/* -------- Knotted cosmologies -------- */

/**
 * A periodic trajectory of the billiard in the modular triangle (2, 3, ∞) as a knot. Its BKL eras
 * a₁, a₂, … are the continued fraction of its forward end. The unit tangent vectors of the modular
 * surface are the lattices of the plane with covolume 1, a 3-sphere less the trefoil X³ = Y², where
 * (X, Y) are the invariants (g₂/3, g₃) of the lattice, scaled to |X|² + |Y|² = 1.
 */
export interface ModularKnot {
  /** The lengths of the eras, over one period. */
  eras: number[];
  /** The length of a period of the billiard. */
  length: number;
  /**
   * The trace of the element of PGL₂(ℤ) that moves the geodesic by a period, the product of the
   * matrices (aᵢ, 1; 1, 0). With an odd number of eras it is a glide, and the knot closes after two
   * periods.
   */
  trace: number;
  /** How often the knot winds round the trefoil: a₁ − a₂ + a₃ − …, and 0 for a glide (Ghys). */
  linking: number;
  /** The genus of the knot itself: 0 when it is not knotted. */
  genus: number;
  /**
   * count × 4: points along the knot, Re X, Im X, Re Y, Im Y, the first again at the end; and the
   * length up to each. Next to the trefoil the points are moved away from it, by a bending of space.
   */
  points: Float32Array;
  times: Float32Array;
}

/** A trajectory in the triangle, in model coordinates, over one period of the billiard. */
export interface Cosmology extends ModularKnot {
  /** When each era begins, from the start of the knot. */
  starts: Float64Array;
  /** The time of each bounce, and count × 3 where it is. */
  bounces: Float64Array;
  folded: Float64Array;
  /** The walls hit there: bit i for root i of the slice. Two are hit at once in a corner. */
  walls: Uint8Array;
}

/** The modular triangle of an extended algebra, and what all of them share. */
export interface Cosmologies {
  algebra: AlgebraSpec;
  /** The three roots whose mirrors bound the triangle. */
  roots: number[][];
  /** They generate the whole Weyl group, and the triangle is the billiard of the algebra. */
  whole: boolean;
  /** 3 × 3: the vertices, in the model coordinates of the slice’s DiskScene. */
  chamber: Float64Array;
  /** count × 3: unit covectors of the images of its walls near the centre. */
  mirrors: Float64Array;
  /** The shortest periodic trajectories, one of each two that are mirror images. */
  shortest: ModularKnot[];
}

/* -------- Monodromy surfaces -------- */

/**
 * The page {arg f = 0} of a simple curve singularity f = xᵃyᶜ + yᵇ on the unit 3-sphere of C². The
 * others are the same page turned: (x, y) → (e^{iuθ}x, e^{ivθ}y) with the weights u, v carries it to
 * {arg f = θ}. Points of the 3-sphere are (Re x, Im x, Re y, Im y).
 */
export interface Monodromy {
  /**
   * The simply laced algebra of the singularity: that of the finite part g, or if g has roots of
   * two lengths the one of which g is the part fixed by a symmetry of the diagram.
   */
  diagram: AlgebraSpec;
  /** a, c and b. */
  exponents: [number, number, number];
  weights: [number, number];
  /** A point to project from: that of the opposite page farthest from this one. */
  pole: number[];
  /** A piece of the page, vertices × 9: a point, the unit normal there in the 3-sphere, and |f|. */
  tile: Float32Array;
  /** The rows and columns of its vertices. */
  grid: [number, number];
  /**
   * The pieces, count × 3: the angles by which x and y are turned, and −1 for the mirror image,
   * where x, y and the normal are first conjugated and the normal is reversed.
   */
  sheets: Float32Array;
  /** The components of the link f = 0, the edge of every page: points × 9, as the tile. */
  link: Float32Array[];
  /** A closed curve on the page for each simple root of the diagram: points × 9, as the tile. */
  loops: Float32Array[];
  /**
   * What each loop is homologous to after k turns of the page, k from 0 until all are back: the
   * coefficients [i][j] of α_i in the image of α_j.
   */
  turns: number[][][];
}

/* -------- Potential landscape -------- */

/**
 * The inverse-square potential of a rank-3 slice, V(y) = Σ_β g_β / (β, y)², over all real roots β of
 * its reflection group, with one coupling g for each orbit of them. The point y = x runs over the
 * model space of the DiskScene, with (y, y) = −1 on the hyperboloid and 1 on the sphere; the plane
 * of an affine slice is that of the y with (δ, y) = 1, δ being the primitive null root.
 *
 * V is invariant under the group. At a point x of the chamber it is the sum of the near terms, each
 * times the coupling of its orbit, and of Σ_k g_k P_k(s, t) / S^power for the far mirrors, where S is
 * the sum of the three wall values c_i = cov_i · x, s = 3c₀/S − 1 and t = 3c₁/S − 1.
 */
export interface Landscape {
  disk: DiskScene;
  /** The orbit under the group of the slice, from 0, of the root of each wall. */
  orbits: number[];
  /** (β_i, y) = lengths[i] · c_i. */
  lengths: number[];
  near: MirrorTerm[];
  /** The coefficients of P_k, those of s^i t^j by i and then by j, for i + j ≤ 6. */
  far: number[][];
  power: number;
  /** The least value of V when every coupling is 1; 0 where it falls to 0 without end. */
  least: number;
}

/**
 * The part of a mirror and of its two roots, 1 / (covector · x)²; or, with a step, of all the mirrors
 * covector + n · step, n ∈ ℤ, which is (π / step · x)² / sin²(π covector · x / step · x).
 */
export interface MirrorTerm {
  orbit: number;
  covector: number[];
  step: number[] | null;
  /** 1, or −1 for a mirror that two families have in common. */
  times: number;
}

/** The point of the chamber where the potential is least. */
export interface Valley {
  value: number;
  /** (β_i, y) for the roots of the three walls. */
  pairings: number[];
  /** For the triangle (2, 3, ∞) as {0 < x < ½, |z| > 1}: the point z = x + iy. */
  modular: [number, number] | null;
}

/* -------- Complex time -------- */

export interface ComplexTimeQuery {
  /** Starting data: those of a whole number, or a mixture of the two whole numbers next to it. */
  seed: number;
  /** A factor for the starting velocities. */
  speed: number;
  /**
   * The part of the plane that is wanted: its centre and half its sides, and how near to each
   * other the poles may be drawn, roughly; all from the centre of `home` and in units of its radius.
   */
  window: { x: number; y: number; w: number; h: number; least: number };
  /** Quickly, for a picture that is gone in a moment: larger tiles, and only the times seen at first. */
  rough: boolean;
}

/**
 * The Toda chain of an algebra with a complex time t. With ½(φ′, φ′) − Σ_i (2/(α_i, α_i)) e^{u_i} as
 * its Lagrangian, u_j = (α_j, φ) obeys
 *
 *   u_j″ = −Σ_i ⟨α_j, α_i^∨⟩ e^{u_i}.
 *
 * φ = −Σ_i log τ_i α_i^∨ in functions τ_i that are holomorphic also where the exponentials have
 * poles. The plane is covered by square tiles, as far as the solution could be continued. In the
 * tile about c with the half side s, at t = c + sζ,
 *
 *   u_j = u_k(c) + a_j + b_j ζ − Σ_i ⟨α_j, α_i^∨⟩ log T_i(ζ),   T_i = 1 + Σ_{m=1}^{12} c_{im} ζ^m,
 *
 * where e^{u_k} is the largest of the exponentials at c. Only tiles in the upper half plane are
 * given: the others are their mirror images.
 */
export interface ComplexTime {
  /** cartan[i][j] = ⟨α_j, α_i^∨⟩. */
  cartan: number[][];
  /** The interval of real times that is seen at first, from its centre. */
  home: { x: number; r: number };
  /** The real times between which the solution exists, ±∞ if it never ends. */
  from: number;
  to: number;
  /** Where on the real axis another exponential becomes the largest; and the largest in turn. */
  changes: Float64Array;
  walls: Uint8Array;
  /** tiles × 3: the centre and the side. */
  tiles: Float64Array;
  /** So many of them, the first, have a series; the others are shut in where the poles are too close. */
  solved: number;
  /**
   * tiles × 4: at the corners (−, −), (+, −), (−, +), (+, +) 0 at the edge, 1 further in, where the
   * poles are still too close together to be told apart, and up to 2 where there is room.
   */
  corners: Float32Array;
  /**
   * tiles × 3: the band n and the rest r of Re u_k(c) = (n + r) log 4, |r| ≤ ½, and Im u_k(c)
   * between −π and π.
   */
  levels: Float32Array;
  /** tiles × size × 28: a_j, b_j and c_{j1} … c_{j12}, real and imaginary parts by turns. */
  series: Float32Array;
}

/**
 * The balance of the Toda chain in which every exponential has a double pole at the same t₀,
 *
 *   e^{u_i} ≈ −(α_i, α_i) d_i / (t − t₀)²,   Σ_i d_i α_i = the Weyl vector of the dual algebra, (Σ_i d_i α_i, α_j) = 1.
 *
 * Free constants enter it with the powers r of t − t₀ for which r(r − 1) is an eigenvalue of
 * 2 diag(d) K, where K_ij = (α_i, α_j).
 */
export interface Resonances {
  /** d. */
  covector: number[];
  /**
   * The powers r with real part at least ½ and imaginary part at least 0, 2 first. The others are
   * their complex conjugates, and 1 − r for each.
   */
  powers: [number, number][];
}

/* -------- Lehmer’s map -------- */

/** A real projective plane with the points that are blown up in it, and the step to the next one. */
export interface BlowupPlane {
  /** p_1 … p_m, each a unit vector along (x : y : z); the point (x, y) of the plane is (x : y : 1). */
  points: number[][];
  /** The step f(x, y) = (a + c y, b + d y/x). */
  a: number;
  b: number;
  c: number;
  d: number;
  /**
   * Takes (x, y, z) to coordinates (u, v, w) in which v³ = u²w is a cubic with a cusp through all the
   * points, which the step takes to that of the next plane; null for E_4, where it is not real.
   */
  cubic: number[][] | null;
}

/**
 * The Coxeter element of an algebra E_m as a quadratic map f of the plane blown up at m points. It
 * takes the lines p_1p_2, p_1p_3 and p_2p_3 to p_4, p_3 and p_2, each p_i from p_4 on to p_{i+1}, and p_m
 * to p_1.
 */
export interface Blowup {
  m: number;
  /** The Coxeter number h of a finite algebra, for which f^h = 1; else null. */
  order: number | null;
  /** The greatest eigenvalue λ of f on the classes of curves; log λ is its entropy. */
  radius: number;
  /** The degree of λ, a Salem number, over the rationals; 0 where λ = 1. */
  degree: number;
  /**
   * The planes that the steps lead to in turn, and then to the first again. There is one, taken to
   * itself, but for D_5, E_6, E_7 and E_8: no such map of theirs has real points.
   */
  planes: BlowupPlane[];
}

export type Progress = (fraction: number) => void;

export interface Engine {
  describe(spec: AlgebraSpec): AlgebraInfo;
  rootScene(spec: AlgebraSpec, query: RootQuery, progress?: Progress): RootScene;
  subgroups(spec: AlgebraSpec, rank: 3 | 4): Subgroup[];
  diskScene(spec: AlgebraSpec, generators: number[][]): DiskScene;
  sliceMirrors(spec: AlgebraSpec, generators: number[][], query: SliceQuery): SliceMirrors;
  chamberGraph(spec: AlgebraSpec, generators: number[][], query: ChamberQuery): ChamberGraph;
  ballScene(spec: AlgebraSpec, generators: number[][], query: BallQuery): BallScene;
  coxeterAxis(spec: AlgebraSpec, generators: number[][], query: AxisQuery): CoxeterAxis;
  billiard(spec: AlgebraSpec, generators: number[][], query: BilliardQuery): Billiard;
  spectrum(spec: AlgebraSpec, query: SpectrumQuery): TowerSpectrum;
  blockTree(spec: AlgebraSpec, query: BlockQuery): BlockTree;
  drum(spec: AlgebraSpec, generators: number[][], query: DrumQuery): Drum;
  honeycombs(spec: AlgebraSpec): Subgroup[];
  honeycomb(spec: AlgebraSpec, generators: number[][]): Honeycomb;
  packings(spec: AlgebraSpec): Subgroup[];
  packing(spec: AlgebraSpec, generators: number[][], query: PackingQuery): Packing;
  automaton(spec: AlgebraSpec, generators: number[][]): Automaton;
  rootCone(spec: AlgebraSpec, generators: number[][], query: ConeQuery): RootCone;
  theta(spec: AlgebraSpec): ThetaTables;
  toda(spec: AlgebraSpec): TodaModel;
  clusterFan(spec: AlgebraSpec, generators: number[][], query: FanQuery): ClusterFan;
  /** The solid space of a group of 4 roots, or of 3. */
  geode(spec: AlgebraSpec, generators: number[][]): Geode;
  enamel(spec: AlgebraSpec, generators: number[][]): Enamel;
  /**
   * The Hausdorff dimension of the limit set of a Lorentzian group, and how many of its decimals to
   * show, of which the last may be off by one; null where its automaton is too large.
   */
  limitDimension(
    spec: AlgebraSpec,
    generators: number[][],
  ): { value: number; digits: number } | null;
  knots(spec: AlgebraSpec, query: KnotsQuery): Knots;
  films(spec: AlgebraSpec, generators: number[][], query: FilmsQuery): Films;
  sponge(spec: AlgebraSpec, query: SpongeQuery): Sponge;
  /** The groups of an algebra that have pearls, for the list of the view. */
  cuspGroups(spec: AlgebraSpec): Subgroup[];
  pearls(spec: AlgebraSpec, generators: number[][]): Pearls;
  /** The null roots of one of those groups as the stars of an observer. */
  sky(spec: AlgebraSpec, generators: number[][]): LatticeSky;
  /** The modular slice of an extended algebra; for others that of the over-extended one. */
  cosmologies(spec: AlgebraSpec): Cosmologies;
  cosmology(spec: AlgebraSpec, eras: number[]): Cosmology;
  monodromy(spec: AlgebraSpec): Monodromy;
  landscape(spec: AlgebraSpec, generators: number[][]): Landscape;
  /** Where that potential is least for given couplings; null where it falls to 0 without end. */
  valley(spec: AlgebraSpec, generators: number[][], couplings: number[]): Valley | null;
  complexTime(spec: AlgebraSpec, query: ComplexTimeQuery): ComplexTime;
  /** Null where no such balance exists: K is singular, or some d_i vanishes. */
  resonances(spec: AlgebraSpec): Resonances | null;
  /** The map of E_m; for an algebra outside this series, which has none, that of E_10. */
  blowup(spec: AlgebraSpec): Blowup;
}
