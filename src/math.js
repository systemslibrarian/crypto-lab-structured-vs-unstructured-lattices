export const MODULUS = 17;
export const DEGREE = 4;

// Columns are basis vectors. Both integer bases have determinant 26.
export const LATTICE_BASES = {
  unstructured: [[3, -1, -1], [0, 3, -1], [2, 0, 2]],
  structured: [[3, 1, 0], [0, 3, 1], [-1, 0, 3]],
};

export function determinant3(columns) {
  const [a, b, c] = columns;
  return a[0] * (b[1] * c[2] - b[2] * c[1])
    - b[0] * (a[1] * c[2] - a[2] * c[1])
    + c[0] * (a[1] * b[2] - a[2] * b[1]);
}

export function latticePoint(basis, coefficients) {
  return [0, 1, 2].map((axis) => basis.reduce(
    (sum, vector, index) => sum + vector[axis] * coefficients[index],
    0,
  ));
}

// Multiplication by -x in Z[x]/(x^3+1), and a 120-degree rotation
// about (1,-1,1). Applied to coordinates, not rounded screen positions.
export function multiplyByNegativeX([a, b, c]) {
  return [c, -a, -b];
}

// Right-hand-rule rotation about (1,-1,1), from 0 to -120 degrees.
// The same function drives every displayed animation frame.
export function rotateGhostPoint(point, progress) {
  const angle = -(2 * Math.PI / 3) * progress;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const axis = [1 / Math.sqrt(3), -1 / Math.sqrt(3), 1 / Math.sqrt(3)];
  const [x, y, z] = point;
  const [u, v, w] = axis;
  const dot = u * x + v * y + w * z;
  const cross = [v * z - w * y, w * x - u * z, u * y - v * x];
  return point.map((value, index) => value * cos + cross[index] * sin + axis[index] * dot * (1 - cos));
}

// Membership is tested in the infinite lattice B*Z^3. Cramer's rule gives
// det(B)*m for the candidate integer coordinates m = B^-1*(-x*p).
export function analyzeLatticeSymmetry(basis, range = 2) {
  const determinant = determinant3(basis);
  if (!Number.isInteger(determinant) || determinant === 0) throw new Error('Basis must be nonsingular and integral.');
  const entries = [];
  for (let i = -range; i <= range; i += 1) {
    for (let j = -range; j <= range; j += 1) {
      for (let k = -range; k <= range; k += 1) {
        const coefficients = [i, j, k];
        const point = latticePoint(basis, coefficients);
        const rotated = multiplyByNegativeX(point);
        const numerators = [0, 1, 2].map((column) => determinant3(
          basis.map((vector, index) => (index === column ? rotated : vector)),
        ));
        const match = numerators.every((value) => value % determinant === 0);
        entries.push({ coefficients, point, rotated, match });
      }
    }
  }
  return {
    determinant,
    entries,
    matches: entries.filter((entry) => entry.match).length,
    total: entries.length,
    range,
  };
}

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
