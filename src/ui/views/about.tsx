/** What each view shows, in a few plain sentences, with the part of the paper it follows. */
export const ABOUT = {
  roots: (
    <>
      <p>
        The real roots, reached from the simple roots by reflections sᵢ, up to the chosen reflection
        depth. Colours are Weyl orbits (Sect. 4.1).
      </p>
      <p>
        Coxeter plane: the roots seen in a plane where the Coxeter element w rotates them. Graph:
        each root joined to its reflections sᵢβ, with the small polygons they make filled (Sect.
        4.3).
      </p>
    </>
  ),
  disk: (
    <>
      <p>
        Three roots generate a reflection group of the plane (a slice, Sect. 8), drawn in the
        Poincaré disk when the plane is hyperbolic. The list holds one slice of each kind, named by
        the angles π/m between its mirrors (∞: parallel, ‖: they never meet).
      </p>
      <p>
        Pictures: the mirrors, the tiling, or the graph of one orbit of roots (Fig. 2a). The Coxeter
        axis is the line along which w moves by log λ (Sect. 6.5).
      </p>
    </>
  ),
  billiard: (
    <>
      <p>
        Near a cosmological singularity, gravity behaves like a ball bouncing inside the Weyl
        chamber of a Lorentzian algebra, off walls that are the mirrors of its simple roots (Sect.
        10).
      </p>
      <p>
        Here the table is the triangle of the chosen slice; for AE₃ = A₁⁺¹ it is the whole billiard
        of four-dimensional gravity. The status lists the walls hit, and in the modular triangle the
        eras of Belinskii, Khalatnikov and Lifshitz. Below: what Sect. 10 says of this algebra.
      </p>
    </>
  ),
  ball: (
    <>
      <p>
        Four roots generate a reflection group of hyperbolic 3-space (Sect. 8.2), drawn in the
        Poincaré ball. Each mirror is drawn as the circle where it meets the sphere at infinity.
      </p>
      <p>The Coxeter axis is the line along which w moves by log λ while turning by θ.</p>
    </>
  ),
  spectrum: (
    <>
      <p>
        The eigenvalues of the Coxeter element w along the tower g, ĝ, g⁺¹, g⁺², … Beyond the affine
        member one eigenvalue λ exceeds 1, and every other eigenvalue but 1/λ lies on the unit
        circle: λ is a Salem number or a quadratic Pisot number (Sect. 5).
      </p>
      <p>Below: λₙ up the tower, rising to the limit λ∞ (Sect. 6).</p>
    </>
  ),
};
