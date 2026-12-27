# Structured vs. Unstructured Lattices

An interactive educational lab exploring the mathematics behind ML-KEM and FrodoKEM. Two coordinated Three.js views show that both constructions are lattices, while the structured example has an additional rotational symmetry corresponding to multiplication by `-x`. Four lessons distinguish ordinary LWE from Module-LWE and connect polynomial arithmetic to scalar matrices.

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

- `npm test` checks 2,000 polynomial expansions, 40,000 matrix/ring products, explicit negacyclic fixtures, both basis determinants, the live symmetry-count fixtures, and all 250 final animated ghost positions.
- The expected `−x` ghost counts for coefficients `-2..2` are **125/125 structured** and **5/125 unstructured**. Membership is tested exactly against each infinite lattice `B·Z³`, not merely against the 125 drawn points.
- `npm run build` creates the production site in `dist/`.
- `npm run preview` serves that production build locally.

Deploy the contents of `dist/` to any static web host. The Vite base is relative, so subdirectory hosting is supported.

### GitHub Pages

The included `.github/workflows/deploy.yml` workflow tests and builds the project, then deploys `dist/` to GitHub Pages after every push to `main`. The published project URL uses the `/crypto-lab-structured-vs-unstructured-lattices/` subpath; the relative Vite base supports it.

## Controls

- Drag a lattice to orbit; scroll or use the +/− buttons to zoom.
- **Sync cameras** coordinates or separates the two views.
- **Turn 120°** animates a ghost copy for two seconds from 0 to −120° about `(1,−1,1)`, using the right-hand rule. The final map is `(a,b,c) → (c,−a,−b)`. Matches brighten and misses dim only after completion; reduced-motion preferences jump directly to that final state. Reset hides the result and restores the prediction prompt.
- **Overview**, **Reset view**, the `0` key, or `Home` on a focused canvas restores the full scene.
- On a focused canvas, arrow keys rotate and `+`/`−` zoom.
- Select any lesson directly, or use **Previous** and **Next step**.
- **Play/Pause** controls the eight-second loop; reduced-motion preferences start it paused.
- Toggle **Basis vectors** and **Arithmetic** independently.
- **New example** generates a deterministic new toy arithmetic example.
- **More detail** opens derivations and teaching notes for the current lesson.

## Mathematical model

- The panels use different three-vector bases with the same determinant, 26, and therefore the same point density. Both are shown at the same scale.
- Structured basis columns: `(3,1,0)`, `(0,3,1)`, `(-1,0,3)`, corresponding to `a`, `x·a`, and `x²·a` for `a = 3 + x` in `Z[x]/(x³+1)`.
- Unstructured basis columns: `(3,-1,-1)`, `(0,3,-1)`, `(2,0,2)`.
- The 3D ring uses `x³+1` because it can be drawn in three dimensions. Separately, `x³+1` factors; this is a limitation of the toy, not a reason for choosing it. ML-KEM uses `x^256+1`; the separate Step 3 matrix explorer uses `Z17[x]/(x^4+1)`.
- Multiplication by `-x` in the 3D toy maps `(a,b,c)` to `(c,−a,−b)`. Every lattice is closed under negation, so closure under `-x` is equivalent to closure under `x`.
- The unstructured lesson treats plain LWE, as used by FrodoKEM, with a general scalar public matrix that is explicitly not either displayed lattice basis.
- The structured lesson treats Module-LWE, as used by ML-KEM, with polynomial matrix entries. In Step 3, multiplication by `x` maps `(a0,a1,a2,a3)` to `(−a3,a0,a1,a2)` modulo 17.
- Expanded scalar matrices have output coefficients as rows and input coefficients as columns. Entry `(r,c)` uses `a[(r−c) mod 4]`, negated when `r<c`.

## Why choose unstructured?

Structure supports smaller keys and faster arithmetic. FrodoKEM gives up those advantages to avoid relying on the extra algebraic structure; this is a different security assumption, not a claim that ML-KEM is broken.

ML-KEM is standardized by NIST as FIPS 203. FrodoKEM is standardized by ISO as part of [ISO/IEC 18033-2:2006/Amd 2:2026](https://www.iso.org/standard/86890.html), published June 2026.

| Parameter set | Public key | Ciphertext | Source |
| --- | ---: | ---: | --- |
| ML-KEM-768 | 1,184 bytes | 1,088 bytes | FIPS 203, Table 3 |
| FrodoKEM-976 | 15,632 bytes | 15,792 bytes | Current FrodoKEM Internet-Draft, Section 9.1, Table 6 |

The FrodoKEM row is the standard non-ephemeral variant. The ephemeral `eFrodoKEM-976` ciphertext has a different size and is not substituted here.

Continue with [Structure Lens](https://systemslibrarian.github.io/crypto-lab-structure-lens/) or visit [Crypto Lab](https://crypto-lab.systemslibrarian.dev).

## Project structure

- `index.html` — semantic application shell and accessible controls
- `src/main.js` — lessons, UI state, arithmetic displays, focus restoration, and interaction
- `src/scene.js` — distinct parametric lattice geometry, ghost symmetry views, cameras, and animation
- `src/math.js` — seeded examples, exact lattice membership, and toy-ring arithmetic
- `src/math.test.js` — arithmetic and symmetry verification
- `src/style.css` — responsive visual design

## Primary sources

- [NIST FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard](https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf), Table 3.
- [Current FrodoKEM Internet-Draft](https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/), Section 9.1, Table 6 (confirmed as `draft-longa-cfrg-frodokem-04`, 5 December 2026).
- [ISO/IEC 18033-2:2006/Amd 2:2026](https://www.iso.org/standard/86890.html), published June 2026.
- [FrodoKEM project resources](https://frodokem.org/).
