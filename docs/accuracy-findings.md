# Accuracy findings

Review date: 2026-12-28. Scope: the four steps, their More detail panels, the size table, and the reading list.

## Sources and dispositions

- **FIPS 203 (doi:10.6028/NIST.FIPS.203).** Table 3 gives ML-KEM-768 an encapsulation key of 1,184 bytes and a ciphertext of 1,088 bytes. The key size also follows from the parameters: 3 polynomials of 256 twelve-bit coefficients plus a 32-byte seed. Retained.
- **draft-longa-cfrg-frodokem-04, 5 December 2026.** Opened on the IETF Datatracker on 2026-12-28. Table 6 gives FrodoKEM-976 a public key of 15,632 bytes and a ciphertext of 15,792 bytes; the ephemeral eFrodoKEM-976 ciphertext is 15,744 bytes and is not used here. It is an individual draft with no formal IETF standing, and the reading list says so.
- **ISO/IEC 18033-2:2006/Amd 2:2026.** The ISO catalogue page lists it as published in June 2026. The amendment's text was not read, so no size or parameter is attributed to it.
- **Langlois and Stehlé, 2015 (doi:10.1007/s10623-014-9938-4).** Title, authors, journal, volume, issue and pages were checked against Crossref on 2026-12-28, and the abstract was read on the ePrint page (2012/090). The library copy is EP2012-0090, found by its exact title. Only the abstract's claims are used in the note.
- **Lyubashevsky, Peikert and Regev (2013); Bos et al. (2016); Albrecht, Bai and Ducas (2016).** Citation records reused from the Structure Lens and Frodo Vault reading lists, with the check dates recorded there.

## Checked claims

- Both bases have determinant 26 in absolute value, and the counts are 125 of 125 and 5 of 125. `npm test` fixes them, and `e2e/claims.spec.ts` recounts them by Cramer's rule from the bases printed on the page.
- The Step 3 matrix is multiplication by the displayed polynomial in Z17[x]/(x^4+1). The claims suite rebuilds it from the displayed coefficients.
- `x³+1` factors as `(x+1)(x²−x+1)`. The page states this as a limitation of the toy and does not present it as a reason for the choice.
- The page says that the symmetry does not imply ML-KEM is broken, and the claims suite requires that sentence.

## Changes

- No mathematical statement, fixture or byte size changed in this review.
- The Primary sources cards were replaced by the Further reading list, which carries the same three standards documents and adds the papers behind them.
