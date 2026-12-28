# Structured vs. Unstructured Lattices

## What It Is

A browser lab on the difference between ML-KEM's Module-LWE and FrodoKEM's plain LWE. Two coordinated 3D views show that both are lattices, and that only the structured one lands back on itself when it is turned by 120°. That turn is multiplication by `−x`, and the later steps follow it into the arithmetic: a general scalar matrix beside a matrix of polynomials that expands into a repeating pattern.

The lab computes lattice membership with exact integer arithmetic and polynomial products in `Z17[x]/(x^4+1)`. It does not implement ML-KEM or FrodoKEM, and it does not attack either one.

**Not production crypto: a teaching model.** Every example is deliberately tiny. Step 4 quotes the real parameter sets' sizes from their specifications.

## Exhibits

1. **What is a lattice?** Two bases with the same determinant, 26. Predict which lattice survives a 120° turn, then turn a ghost copy and count the matches: 125 of 125 against 5 of 125.
2. **What does "unstructured" mean?** A 4 × 4 public matrix with independently sampled entries. Select any entry; no other entry follows from it.
3. **Where does structure appear?** Four polynomial entries. Expand one, choose a coefficient, and see the four places it fills in the multiplication matrix.
4. **Why choose unstructured?** Real key and ciphertext sizes for ML-KEM-768 and FrodoKEM-976, and what each choice trades away.

Each step has a **More detail** panel with the derivation.

## When to Use It

- Use it before a full ML-KEM or FrodoKEM lab, to see what "structured" refers to.
- Use it to explain why FrodoKEM's keys are so much larger, without suggesting that ML-KEM is weak.
- Do **not** use it to choose parameters, estimate security, or generate keys. A symmetry you can see in three dimensions is not an attack.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-structured-vs-unstructured-lattices/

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

## What Can Go Wrong

- **Reading "structured" as "broken".** The extra symmetry is a fact about the lattice. It is not a known attack on ML-KEM.
- **Reading "unstructured" as "random points".** Both panels are full lattices. Only the extra ring pattern is missing from one of them.
- **Mixing up the three rings.** Step 1 uses `x³+1` because it can be drawn, Step 3 uses `x⁴+1` modulo 17, and ML-KEM uses `x^256+1` modulo 3329.
- **Confusing seeds with structure.** Both schemes can expand a matrix from a short seed. That is compression, not a polynomial relation between entries.

### Mathematical model

- The panels use different three-vector bases with the same determinant, 26, and therefore the same point density. Both are shown at the same scale.
- Structured basis columns: `(3,1,0)`, `(0,3,1)`, `(-1,0,3)`, corresponding to `a`, `x·a`, and `x²·a` for `a = 3 + x` in `Z[x]/(x³+1)`.
- Unstructured basis columns: `(3,-1,-1)`, `(0,3,-1)`, `(2,0,2)`.
- The 3D ring uses `x³+1` because it can be drawn in three dimensions. Separately, `x³+1` factors; this is a limitation of the toy, not a reason for choosing it. ML-KEM uses `x^256+1`; the separate Step 3 matrix explorer uses `Z17[x]/(x^4+1)`.
- Multiplication by `-x` in the 3D toy maps `(a,b,c)` to `(c,−a,−b)`. Every lattice is closed under negation, so closure under `-x` is equivalent to closure under `x`.
- The unstructured lesson treats plain LWE, as used by FrodoKEM, with a general scalar public matrix that is explicitly not either displayed lattice basis.
- The structured lesson treats Module-LWE, as used by ML-KEM, with polynomial matrix entries. In Step 3, multiplication by `x` maps `(a0,a1,a2,a3)` to `(−a3,a0,a1,a2)` modulo 17.
- Expanded scalar matrices have output coefficients as rows and input coefficients as columns. Entry `(r,c)` uses `a[(r−c) mod 4]`, negated when `r<c`.

## Real-World Usage

Structure supports smaller keys and faster arithmetic. FrodoKEM gives up those advantages to avoid relying on the extra algebraic structure; this is a different security assumption, not a claim that ML-KEM is broken.

ML-KEM is standardized by NIST as FIPS 203. FrodoKEM is standardized by ISO as part of [ISO/IEC 18033-2:2006/Amd 2:2026](https://www.iso.org/standard/86890.html), published June 2026.

| Parameter set | Public key | Ciphertext | Source |
| --- | ---: | ---: | --- |
| ML-KEM-768 | 1,184 bytes | 1,088 bytes | FIPS 203, Table 3 |
| FrodoKEM-976 | 15,632 bytes | 15,792 bytes | Current FrodoKEM Internet-Draft, Section 9.1, Table 6 |

The FrodoKEM row is the standard non-ephemeral variant. The ephemeral `eFrodoKEM-976` ciphertext has a different size and is not substituted here.

## How to Run Locally

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm run build` writes the production site to `dist/`, built for the `/crypto-lab-structured-vs-unstructured-lattices/` address it is served from, and `npm run preview` serves it.

## Build & Verify

```bash
npm test                          # lattice and ring arithmetic
npm run build                     # Further reading check, then the Vite build
npx playwright install chromium
npm run test:a11y                 # WCAG 2.1 A/AA at desktop and phone width
npm run test:claims               # the page's claims, recomputed from what it shows
```

- `npm test` checks 2,000 polynomial expansions, 40,000 matrix/ring products, explicit negacyclic fixtures, both basis determinants, the symmetry counts, and all 250 final ghost positions. Membership is tested against each infinite lattice `B·Z³`, not merely against the 125 drawn points.
- The accessibility gate scans the production build in every step, with each More detail panel open, and measures contrast, control boundaries, reflow, and keyboard access as well as running axe.
- The claims suite recomputes the match counts and the expanded matrix from the numbers printed on the page, and checks that a reset removes an old result.

`.github/workflows/deploy.yml` runs all of these on every pull request and every push, and publishes to GitHub Pages only from `main` and only when they pass. What was checked against the sources is recorded in [docs/accuracy-findings.md](docs/accuracy-findings.md).

## Performance

Both views render only their own small scene: 125 points, three basis arrows, and a ghost copy. With a reduced-motion preference the page starts paused and the turn jumps to its result. Without WebGL a static poster replaces each view, and the arithmetic still works.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **What is a lattice, and the ring behind the turn.** Vadim Lyubashevsky, Chris Peikert and Oded Regev. On Ideal Lattices and Learning with Errors over Rings. Journal of the ACM 60(6), 2013, pp. 1–35. [doi:10.1145/2535925](https://doi.org/10.1145/2535925). Introduces ring-LWE, where the public element is a ring element acting by multiplication; closure under multiplication by x is the extra symmetry that Step 1 draws in three dimensions.
- **Where Module-LWE comes from.** Adeline Langlois and Damien Stehlé. Worst-case to average-case reductions for module lattices. Designs, Codes and Cryptography 75(3), 2015, pp. 565–599. [doi:10.1007/s10623-014-9938-4](https://doi.org/10.1007/s10623-014-9938-4). Studies the Module-LWE problem that Step 3 unpacks. Module lattices sit between general lattices and ideal lattices, and the paper ties the average-case problem to worst-case problems on module lattices, not on all lattices.
- **The plain-LWE choice.** Joppe Bos, Craig Costello, Leo Ducas, Ilya Mironov, Michael Naehrig, Valeria Nikolaenko, Ananth Raghunathan, and Douglas Stebila. Frodo: Take off the Ring! Practical, Quantum-Secure Key Exchange from LWE. Proceedings of the 2016 ACM SIGSAC Conference on Computer and Communications Security, 2016, pp. 1006–1018. [doi:10.1145/2976749.2978425](https://doi.org/10.1145/2976749.2978425). The original unstructured-LWE design behind FrodoKEM; Step 2’s matrix has the same shape, with no polynomial relation between entries.
- **What extra structure has cost elsewhere.** Martin Albrecht, Shi Bai and Léo Ducas. A Subfield Lattice Attack on Overstretched NTRU Assumptions: Cryptanalysis of Some FHE and Graded Encoding Schemes. Advances in Cryptology – CRYPTO 2016, 2016, pp. 153–178. [doi:10.1007/978-3-662-53018-4_6](https://doi.org/10.1007/978-3-662-53018-4_6). An attack that uses ring structure to break NTRU keys with a very large modulus. It is the kind of risk Step 4’s choice avoids, and it does not apply to ML-KEM; Structure Lens runs it on a toy key.
- **ML-KEM standard.** National Institute of Standards and Technology (US). Module-Lattice-Based Key-Encapsulation Mechanism Standard. FIPS 203, 2024. [doi:10.6028/NIST.FIPS.203](https://doi.org/10.6028/NIST.FIPS.203). The structured scheme in Step 4. Table 3 gives the ML-KEM-768 sizes on this page: 1,184 bytes of encapsulation key and 1,088 bytes of ciphertext.
- **FrodoKEM specification draft.** Patrick Longa, Joppe W. Bos, Stephan Ehlen and Douglas Stebila. FrodoKEM: key encapsulation from learning with errors. Internet-Draft draft-longa-cfrg-frodokem-04, 5 December 2026. An individual draft with no formal IETF standing. [IETF Datatracker](https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/). The unstructured scheme in Step 4. Section 9.1, Table 6 gives the FrodoKEM-976 sizes on this page: 15,632 bytes of public key and 15,792 bytes of ciphertext.
- **FrodoKEM as an ISO standard.** ISO/IEC 18033-2:2006/Amd 2:2026. Information technology — Security techniques — Encryption algorithms — Part 2: Asymmetric ciphers — Amendment 2. Published June 2026. [ISO catalogue page](https://www.iso.org/standard/86890.html). The publication record behind Step 4’s statement that FrodoKEM is standardized. The amendment’s text is sold by ISO and was not read for this lab; the byte sizes come from the draft above.

<!-- END GENERATED FURTHER READING -->

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Structure Lens](https://systemslibrarian.github.io/crypto-lab-structure-lens/)
- [Lattice Builder](https://systemslibrarian.github.io/crypto-lab-lattice-builder/)
- [Kyber Vault](https://systemslibrarian.github.io/crypto-lab-kyber-vault/)
- [Frodo Vault](https://systemslibrarian.github.io/crypto-lab-frodo-vault/)
- [Random Planes](https://systemslibrarian.github.io/crypto-lab-random-planes/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
