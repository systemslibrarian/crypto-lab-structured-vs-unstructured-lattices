import assert from 'node:assert/strict';
import {
  applyExpandedMatrix,
  expandPolynomial,
  generateExamples,
  mod,
  multiplyByX,
  polynomialProduct,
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

console.log(`PASS: ${expansionCount} expansions; ${productCount} matrix/ring products; explicit x-shift and matrix fixtures.`);
