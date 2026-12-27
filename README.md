# Structured vs. Unstructured Lattices

An interactive educational lab exploring the mathematics behind ML-KEM and FrodoKEM. Two coordinated Three.js views show that both constructions are lattices, while four lessons distinguish ordinary LWE from Module-LWE and connect polynomial arithmetic to scalar matrices.

The mathematical examples are deliberately small and are not cryptographic parameter sets.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Test and build

```bash
npm test
npm run build
npm run preview
```

- `npm test` checks 2,000 polynomial expansions and 40,000 matrix/ring products, plus explicit negacyclic fixtures.
- `npm run build` creates the production site in `dist/`.
- `npm run preview` serves that production build locally.

Deploy the contents of `dist/` to any static web host. The Vite base is relative, so subdirectory hosting is supported.

### GitHub Pages

The included `.github/workflows/deploy.yml` workflow tests and builds the project, then deploys `dist/` to GitHub Pages after every push to `main`. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**. The published project URL will use the `/crypto-lab-structured-vs-unstructured-lattices/` subpath; the relative Vite base already supports it.

## Controls

- Drag a lattice to orbit; scroll or use the +/− buttons to zoom.
- **Sync cameras** coordinates or separates the two views.
- **Overview**, **Reset view**, the `0` key, or `Home` on a focused canvas restores the full scene.
- On a focused canvas, arrow keys rotate and `+`/`−` zoom.
- Select any lesson directly, or use **Previous** and **Next step**.
- **Play/Pause** controls the eight-second loop; reduced-motion preferences start it paused.
- Toggle **Basis vectors** and **Arithmetic** independently.
- **New example** generates a deterministic new toy example.
- **More detail** opens derivations and teaching notes for the current lesson.

## Mathematical model

- Both 3D panels use the same three-vector basis and integer combinations; the difference under study is algebraic representation, not a tidier point cloud.
- The unstructured lesson treats plain LWE, as used by FrodoKEM, with a general scalar public matrix that is explicitly not the displayed lattice basis.
- The structured lesson treats Module-LWE, as used by ML-KEM, with polynomial matrix entries.
- The toy ring is `Z17[x]/(x^4+1)`. Multiplication by `x` maps `(a0,a1,a2,a3)` to `(−a3,a0,a1,a2)` modulo 17.
- Expanded scalar matrices have output coefficients as rows and input coefficients as columns. Entry `(r,c)` uses `a[(r−c) mod 4]`, negated when `r<c`.

## Project structure

- `index.html` — semantic application shell and accessible controls
- `src/main.js` — lessons, UI state, arithmetic displays, and interaction
- `src/scene.js` — parametric lattice geometry, cameras, and animation
- `src/math.js` — seeded examples and toy-ring arithmetic
- `src/math.test.js` — arithmetic verification
- `src/style.css` — responsive visual design

## Primary sources

- [NIST FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard](https://doi.org/10.6028/NIST.FIPS.203)
- [FrodoKEM specification and resources](https://frodokem.org/)
