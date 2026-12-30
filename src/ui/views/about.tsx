/** What each view shows, in a few plain sentences, with the part of the paper it follows. */
export const ABOUT = {
  roots: (
    <>
      <p>
        The real roots, reached from the simple roots by reflections sᵢ, up to the chosen reflection
        depth. Colours are Weyl orbits.
      </p>
      <p>
        Coxeter plane: the roots seen in a plane where the Coxeter element w rotates them. With
        nearest edges an extended algebra shows the orbits of its simple roots under w, evenly round
        their circles. Graph: each root joined to its reflections sᵢβ, with the small polygons they
        make filled.
      </p>
    </>
  ),
  disk: (
    <>
      <p>
        Three roots generate a reflection group (a slice) of a sphere, a plane or a hyperbolic
        plane, the last drawn in the Poincaré disk. The list holds up to 48 slices of different
        kinds, named by the angles π/m between their mirrors (∞: parallel, ‖: they never meet).
      </p>
      <p>
        Pictures: the mirrors, the tiling, or the graph of one orbit of roots. The Coxeter axis is
        the line along which w moves by log λ.
      </p>
    </>
  ),
  billiard: (
    <>
      <p>
        As Belinskii, Khalatnikov and Lifshitz conjectured, gravity near a cosmological singularity
        behaves at each point of space like a ball bouncing between walls. For many theories these
        are the mirrors of the simple roots of a Lorentzian algebra, and the table is its Weyl
        chamber.
      </p>
      <p>
        Here the table is the triangle of the chosen slice; for AE₃ = A₁⁺¹ it is the whole billiard
        of pure gravity in four dimensions. The status lists the walls hit, and in the modular
        triangle the lengths of the eras as a continued fraction.
      </p>
    </>
  ),
  ball: (
    <>
      <p>
        Four roots generate a reflection group of hyperbolic 3-space, drawn in the Poincaré ball.
        Each mirror is drawn as the circle where it meets the sphere at infinity.
      </p>
      <p>The Coxeter axis is the line along which w moves by log λ while turning by θ.</p>
    </>
  ),
  spectrum: (
    <>
      <p>
        The eigenvalues of the Coxeter element w along the tower g⁺¹, g⁺², …, and those of g or ĝ if
        you choose it. Beyond the affine member one eigenvalue λ exceeds 1, and every other
        eigenvalue but 1/λ lies on the unit circle: λ is a Salem number or a quadratic Pisot number.
      </p>
      <p>Below: λₙ up the tower, rising to the limit λ∞.</p>
    </>
  ),
};
