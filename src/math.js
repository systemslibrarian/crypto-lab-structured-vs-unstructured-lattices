export const MODULUS = 17;
export const DEGREE = 4;

export function mod(value, modulus = MODULUS) {
  return ((value % modulus) + modulus) % modulus;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateExamples(seed) {
  const random = mulberry32(seed);
  const nextCoefficient = () => Math.floor(random() * MODULUS);
  return {
    scalarMatrix: Array.from({ length: 4 }, () => Array.from({ length: 4 }, nextCoefficient)),
    polynomials: Array.from({ length: 2 }, () => Array.from({ length: 2 }, () => Array.from({ length: 4 }, nextCoefficient))),
  };
}

// Multiplication by x in Z_17[x] / (x^4 + 1).
// x*(a0 + a1*x + a2*x^2 + a3*x^3)
//   = -a3 + a0*x + a1*x^2 + a2*x^3 because x^4 = -1.
export function multiplyByX(coefficients) {
  return [mod(-coefficients[3]), mod(coefficients[0]), mod(coefficients[1]), mod(coefficients[2])];
}

// Rows are output coefficients; columns multiply input coefficients b0..b3.
// Entry (r,c) comes from a[(r-c) mod 4], with a minus sign when r < c.
export function expandPolynomial(coefficients) {
  return Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, column) => {
    const coefficient = mod(row - column, DEGREE);
    const sign = row >= column ? 1 : -1;
    return { value: mod(sign * coefficients[coefficient]), coefficient, sign };
  }));
}

export function polynomialProduct(left, right) {
  const product = Array(4).fill(0);
  for (let a = 0; a < 4; a += 1) {
    for (let b = 0; b < 4; b += 1) {
      const power = a + b;
      const sign = power >= 4 ? -1 : 1;
      product[power % 4] = mod(product[power % 4] + sign * left[a] * right[b]);
    }
  }
  return product;
}

export function applyExpandedMatrix(matrix, vector) {
  return matrix.map((row) => mod(row.reduce((sum, cell, index) => sum + cell.value * vector[index], 0)));
}

export function polyToString(coefficients) {
  return `${coefficients[0]} + ${coefficients[1]}x + ${coefficients[2]}x² + ${coefficients[3]}x³`;
}

export function coefficientLabel(index, sign = 1) {
  return `${sign < 0 ? '−' : ''}a${['₀', '₁', '₂', '₃'][index]}`;
}
