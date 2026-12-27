# Structured vs. Unstructured Lattices

An interactive, static-hostable educational experience about plain LWE (FrodoKEM) and Module-LWE (ML-KEM). Two synchronized Three.js views deliberately use the same small teaching basis; the arithmetic panels reveal the additional polynomial organization.

## Run locally

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local address printed by Vite.

## Production build

```bash
npm test
npm run build
npm run preview
```

Deploy the contents of `dist/` to any static web host. The Vite base is relative, so subdirectory hosting is supported.

## Controls

- Drag a lattice to orbit; scroll or use the +/− buttons to zoom.
- **Sync cameras** coordinates or separates the two views.
- **Overview**, **Reset view**, the `0` key, or `Home` on a focused canvas restores the full scene.
- On a focused canvas, arrow keys rotate and `+`/`−` zoom.
- Select any lesson directly, or use **Previous** and **Next step**.
- **Play/Pause** controls the basis-walk and coefficient-shift explanations.
- **Show basis vectors** and **Show arithmetic** progressively reveal detail.
- **New example** deterministically regenerates scalar and polynomial coefficients while preserving modulo-17 arithmetic.
- **More detail** opens a keyboard-accessible equation drawer; Escape closes it.

Reduced-motion preferences pause autoplay and suppress moving coefficient tokens. All essential explanations remain available as text.

## Mathematical checks

`npm test` verifies that:

- multiplication by x maps `(a0, a1, a2, a3)` to `(−a3, a0, a1, a2)` modulo 17;
- each expanded 4 × 4 scalar matrix agrees with direct polynomial multiplication in `Z17[x]/(x^4+1)`;
- 2,000 polynomial expansions and 40,000 matrix/ring products agree, plus explicit fixtures.

The polynomial example is a toy and does not use ML-KEM’s parameters. The public scalar matrix in Step 2 is not the basis of either 3D lattice.

## Project structure

- `index.html` — semantic interface, lesson navigation, dialogs, and source links
- `src/style.css` — responsive dark visual system and reduced-motion behavior
- `src/scene.js` — parametric instanced lattices, basis vectors, synchronized cameras, and keyboard controls
- `src/math.js` — seeded examples and toy-ring arithmetic
- `src/main.js` — lesson state, interactive panels, drawer, and deterministic animation clock
- `src/math.test.js` — reproducible algebra checks

## Primary sources

- [NIST FIPS 203 — Module-Lattice-Based Key-Encapsulation Mechanism Standard](https://csrc.nist.gov/pubs/fips/203/final)
- [FrodoKEM project](https://frodokem.org/)

No external assets are required at runtime. Three.js and Lucide are bundled by Vite; only the two source links lead off-site.
