import assert from 'node:assert/strict';
import {
  analyzeLatticeSymmetry,
  applyExpandedMatrix,
  determinant3,
  expandPolynomial,
  generateExamples,
  LATTICE_BASES,
  latticePoint,
  mod,
  multiplyByNegativeX,
  multiplyByX,
  polynomialProduct,
  rotateGhostPoint,
} from './math.js';

let expansionCount = 0;
let productCount = 0;

for (let seed = 1; seed <= 500; seed += 1) {
  const examples = generateExamples(seed);
  for (const row of examples.polynomials) {
    for (const polynomial of row) {
      const matrix = expandPolynomial(polynomial);
      assert.deepEqual(polynomialProduct(polynomial, [0, 1, 0, 0]), multiplyByX(polynomial));
      expansionCount += 1;
      for (let sample = 0; sample < 20; sample += 1) {
        const vector = [sample, 2 * sample + 1, 3 * sample + 2, 4 * sample + 3].map((value) => mod(value));
        assert.deepEqual(applyExpandedMatrix(matrix, vector), polynomialProduct(polynomial, vector));
        productCount += 1;
      }
    }
  }
}

assert.deepEqual(multiplyByX([1, 2, 3, 4]), [13, 1, 2, 3]);
assert.deepEqual(expandPolynomial([1, 2, 3, 4]).map((row) => row.map((cell) => cell.value)), [
  [1, 13, 14, 15],
  [2, 1, 13, 14],
  [3, 2, 1, 13],
  [4, 3, 2, 1],
]);

assert.equal(determinant3(LATTICE_BASES.structured), 26);
assert.equal(determinant3(LATTICE_BASES.unstructured), 26);
assert.deepEqual(multiplyByNegativeX([2, 3, 5]), [5, -2, -3]);
assert.deepEqual(latticePoint(LATTICE_BASES.structured, [1, 0, 0]), [3, 1, 0]);
assert.deepEqual(latticePoint(LATTICE_BASES.structured, [0, 1, 0]), [0, 3, 1]);
assert.deepEqual(latticePoint(LATTICE_BASES.structured, [0, 0, 1]), [-1, 0, 3]);

const structuredSymmetry = analyzeLatticeSymmetry(LATTICE_BASES.structured);
const unstructuredSymmetry = analyzeLatticeSymmetry(LATTICE_BASES.unstructured);
assert.equal(structuredSymmetry.total, 125);
assert.equal(structuredSymmetry.matches, 125);
assert.equal(unstructuredSymmetry.total, 125);
assert.equal(unstructuredSymmetry.matches, 5);
assert.deepEqual(
  unstructuredSymmetry.entries.filter((entry) => entry.match).map((entry) => entry.coefficients),
  [[-2, 2, 1], [-1, 0, -2], [0, 0, 0], [1, 0, 2], [2, -2, -1]],
);

let animatedPositionCount = 0;
for (const symmetry of [structuredSymmetry, unstructuredSymmetry]) {
  for (const entry of symmetry.entries) {
    assert.deepEqual(rotateGhostPoint(entry.point, 0), entry.point);
    const animatedFinal = rotateGhostPoint(entry.point, 1);
    const algebraicFinal = multiplyByNegativeX(entry.point);
    animatedFinal.forEach((value, index) => assert.ok(Math.abs(value - algebraicFinal[index]) < 1e-10));
    animatedPositionCount += 1;
  }
}
assert.deepEqual(rotateGhostPoint([1, 0, 0], 1).map((value) => Math.round(value)), [0, -1, 0]);

console.log(`PASS: ${expansionCount} expansions; ${productCount} matrix/ring products; determinants 26/26; -x matches ${structuredSymmetry.matches}/125 and ${unstructuredSymmetry.matches}/125; ${animatedPositionCount} animated final positions match -x.`);
