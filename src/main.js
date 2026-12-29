import {
  createIcons, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Calculator,
  Info, Link2, Minus, Move3d, MoveUpRight, Pause, Play, Plus,
  RefreshCw, RotateCcw, Scan, X,
} from 'lucide';
import { LatticeView, walkReadout } from './scene.js';
import {
  analyzeLatticeSymmetry, coefficientLabel, expandPolynomial, generateExamples,
  LATTICE_BASES, multiplyByX, polyToString,
} from './math.js';

const DURATION = 8;
const STEP = 1 / 60;
const GHOST_DURATION = 2000;
const icons = { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Calculator, Info, Link2, Minus, Move3d, MoveUpRight, Pause, Play, Plus, RefreshCw, RotateCcw, Scan, X };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const refreshIcons = () => createIcons({ icons, attrs: { 'stroke-width': 1.7 } });

const lessons = [
  {
    kicker: 'STEP 1 · GEOMETRY + SYMMETRY',
    title: 'Both are lattices. One has an extra symmetry.',
    body: '<p>Each panel uses its own three <strong>basis vectors</strong> and every integer combination of them. Both determinants equal <strong>26</strong>, so the two infinite lattices have equal point density; both are drawn at the same scale.</p><p>The structured basis is <strong>a, x·a, x²·a</strong> for a = 3 + x. A 120° ghost turn applies −x: (a,b,c) → (c,−a,−b). <strong>Which lattice will land on itself?</strong> Make a prediction before the result is revealed.</p><p><strong>Toy ring:</strong> x³ + 1 is used because it can be drawn in 3D. It also factors; that is a limitation of the toy, not a reason for choosing it. ML-KEM uses x²⁵⁶ + 1. Step 3 is a separate arithmetic toy using x⁴ + 1.</p>',
    try: 'Choose “Turn 120°” and watch the ghost copies rotate for two seconds. Only after the turn will bright matches, dim misses, and the exact counts appear. Membership is tested in the infinite lattice, not just the drawn points.',
    arithmeticTitle: 'Two bases · one extra symmetry',
    arithmeticTag: 'det B = 26 · EQUAL DENSITY',
  },
  {
    kicker: 'STEP 2 · PLAIN LWE',
    title: 'A general scalar matrix has no imposed shift pattern.',
    body: '<p>In plain LWE, the public matrix <strong>A</strong> contains scalar coefficients. In this small example, entries are sampled independently: no polynomial shift relationship is imposed between them.</p><p><strong>This public matrix is not either drawn lattice basis.</strong> It teaches the arithmetic setting of FrodoKEM; the 3D bases in Step 1 teach geometric lattice membership and symmetry.</p>',
    try: 'Select any entry to inspect its row, column, and value. Choose “New example” to sample the matrix again without changing the mathematical rules.',
    arithmeticTitle: 'General public matrix A',
    arithmeticTag: 'PUBLIC MATRIX · NOT A LATTICE BASIS',
  },
  {
    kicker: 'STEP 3 · MODULE-LWE',
    title: 'One polynomial becomes a related pattern of scalars.',
    body: '<p>In Module-LWE, matrix entries are <strong>polynomials</strong>. A module organizes those polynomials into blocks. Expand any block to see the scalar matrix for multiplication by that polynomial.</p><p>This separate arithmetic toy uses <strong>ℤ₁₇[x]/(x⁴ + 1)</strong>. Because x⁴ = −1, multiplying by x shifts coefficients and wraps the last one around with a sign change. The 3D toy in Step 1 instead uses x³ + 1; ML-KEM itself uses x²⁵⁶ + 1.</p>',
    try: 'Expand one of the four polynomial entries. Then select a₀, a₁, a₂, or a₃ to highlight every scalar position derived from it. Matching labels make the pattern readable without color.',
    arithmeticTitle: 'Polynomial blocks → scalar action',
    arithmeticTag: 'TOY RING · x⁴ + 1 · MOD 17',
  },
  {
    kicker: 'STEP 4 · WHY CHOOSE UNSTRUCTURED?',
    title: 'Give up efficiency to avoid relying on extra structure.',
    body: '<p>Structure buys <strong>smaller keys and faster arithmetic</strong>. FrodoKEM gives that up to avoid relying on the extra ring/module structure, using a conservative plain-LWE assumption instead.</p><p><strong>This does not imply ML-KEM is broken.</strong> ML-KEM is standardized by NIST as FIPS 203. FrodoKEM is standardized by ISO in <a class="inline-link" href="https://www.iso.org/standard/86890.html" target="_blank" rel="noreferrer">ISO/IEC 18033-2:2006/Amd 2:2026</a>, published June 2026. The choice is between different efficiency and security-assumption tradeoffs. <a class="inline-link" href="https://systemslibrarian.github.io/crypto-lab-structure-lens/" target="_blank" rel="noreferrer">Continue with Structure Lens</a>.</p>',
    try: 'Compare the real byte sizes below. These named parameter sets are unlike the tiny teaching examples: ML-KEM-768 is much smaller on the wire, while FrodoKEM-976 avoids relying on polynomial module structure.',
    arithmeticTitle: 'Real parameter sets · sizes in bytes',
    arithmeticTag: 'FIPS 203 TABLE 3 · FRODOKEM TABLE 6',
  },
];

const drawerLessons = [
  {
    title: 'Lattices, bases, and the −x symmetry',
    html: '<p>For a basis matrix B whose columns are b₁, b₂, b₃, the infinite lattice is <code>L = B·ℤ³</code>. The two displayed bases are different, but both have determinant 26, so their fundamental cells have equal volume and their points have equal density.</p><p class="drawer-equation">Structured B = [ (3,1,0)  (0,3,1)  (−1,0,3) ]</p><p class="drawer-equation">Unstructured B = [ (3,−1,−1)  (0,3,−1)  (2,0,2) ]</p><h3>Why −x is enough</h3><p>In ℤ[x]/(x³+1), −x maps coefficients by <code>(a,b,c) → (c,−a,−b)</code>. Every lattice is unchanged by negation: if p is present, −p is present. Therefore closure under −x is equivalent to closure under x.</p><p>For each drawn coefficient triple in −2..2, the app computes B⁻¹(−x·Bn) with integer determinants. A ghost matches only when all three resulting coordinates are integers. It never tests membership merely by looking for another drawn point.</p><h3>A deliberately drawable toy</h3><p>x³+1 is used because it can be drawn in 3D. Separately, x³+1 = (x+1)(x²−x+1): this factorization is a limitation of the toy, not a reason for choosing it. ML-KEM uses x²⁵⁶+1. The walker follows <code>b₁+b₂+b₃−b₁−b₂−b₃=0</code>.</p>',
  },
  {
    title: 'Plain LWE arithmetic',
    html: '<p>A typical LWE relation uses a public scalar matrix <code>A</code>, a secret vector <code>s</code>, and a small error vector <code>e</code>:</p><p class="drawer-equation">b = A·s + e (mod q)</p><p>The displayed 4 × 4 matrix is only a public-matrix example. <strong>It is not either lattice basis</strong> and does not encode the 3D point positions.</p><h3>What “unstructured” means here</h3><p>No polynomial multiplication or coefficient-shift relationship is imposed on A. This matches the generic, algebraically unstructured setting used by FrodoKEM.</p><h3>Seeds are a separate idea</h3><p>FrodoKEM can generate its large public matrix from a compact seed using AES or SHAKE. That compression does not add the polynomial relationships explored in Step 3.</p>',
  },
  {
    title: 'The separate Step 3 polynomial ring',
    html: '<p>Coefficients live in <code>ℤ₁₇</code>, and polynomials are reduced modulo <code>x⁴ + 1</code>:</p><p class="drawer-equation">R₁₇ = ℤ₁₇[x] / (x⁴ + 1)</p><p>Whenever x⁴ appears, replace it with −1. Therefore:</p><p class="drawer-equation">x·(a₀, a₁, a₂, a₃) = (−a₃, a₀, a₁, a₂)</p><p>For an input coefficient vector b, the expanded matrix M satisfies <code>M·b = a·b</code> in this ring. Rows are output coefficients; columns correspond to b₀ through b₃.</p><h3>Three different polynomial moduli, three distinct roles</h3><p>Step 1 uses x³+1 so a symmetry can be drawn in 3D. This panel uses x⁴+1 for a four-coefficient arithmetic example. ML-KEM uses x²⁵⁶+1 with 256 coefficients modulo 3329.</p><p>A module-LWE matrix has polynomial entries rather than plain scalars. The moving labels represent algebra, not a physical rotation of the lattice.</p>',
  },
  {
    title: 'Efficiency versus reliance on structure',
    html: '<p>Polynomial module structure supports compact representations and fast structured arithmetic. FrodoKEM deliberately forgoes those advantages so its security need not rely on that extra structure.</p><h3>Both schemes have formal standards status</h3><p>ML-KEM is standardized by NIST as FIPS 203 and is presently believed to be secure. FrodoKEM is standardized by ISO in <a href="https://www.iso.org/standard/86890.html" target="_blank" rel="noreferrer">ISO/IEC 18033-2:2006/Amd 2:2026</a>, published June 2026. Choosing FrodoKEM is a conservative assumption tradeoff, paid for with larger keys and ciphertexts and slower general-matrix arithmetic; it does not imply ML-KEM is broken.</p><h3>Exact byte sizes</h3><p><a href="https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf" target="_blank" rel="noreferrer">FIPS 203, Table 3</a> lists ML-KEM-768 with a 1,184-byte encapsulation key and 1,088-byte ciphertext.</p><p>The <a href="https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/" target="_blank" rel="noreferrer">current FrodoKEM Internet-Draft</a>, Section 9.1, Table 6, lists standard FrodoKEM-976 with a 15,632-byte public key and 15,792-byte ciphertext. The ephemeral eFrodoKEM-976 variant has a different ciphertext size.</p><h3>Seeds versus algebra</h3><p>Both approaches can generate public matrices from compact seeds. Seed-based generation is not the same as imposing polynomial module relationships.</p><p><a href="https://systemslibrarian.github.io/crypto-lab-structure-lens/" target="_blank" rel="noreferrer">Continue with Structure Lens</a>.</p>',
  },
];

const state = {
  step: 1,
  playing: !reducedMotion.matches,
  showBasis: true,
  showArithmetic: false,
  showGhost: false,
  ghostComplete: false,
  turnStartedAt: 0,
  sync: true,
  time: 0,
  seed: 20317,
  selectedScalar: [0, 0],
  selectedPoly: [0, 0],
  selectedCoefficient: 0,
};
let examples = generateExamples(state.seed);
let toastTimer;
let lastCameraView = null;
let lastWalkText = '';
const views = {};

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('is-visible');
    // Clear the text once the fade is over, so nothing invisible is left to read.
    const clear = () => { toast.textContent = ''; };
    if (reducedMotion.matches) clear();
    else toastTimer = window.setTimeout(clear, 220);
  }, 2600);
}

function announce(message) {
  const status = $('#selection-status');
  if (status.textContent !== message) status.textContent = message;
}

function updateSymmetryUI() {
  for (const name of ['unstructured', 'structured']) {
    const matches = analyzeLatticeSymmetry(LATTICE_BASES[name]).matches;
    const card = $(`#canvas-${name}`).closest('.model-card');
    card.querySelector('[data-symmetry-count]').textContent = state.ghostComplete
      ? `${name}: ${matches} / 125 ghosts land on L`
      : 'Which lattice will land on itself?';
    document.querySelectorAll(`[data-ghost-count="${name}"]`).forEach((element) => {
      element.textContent = state.ghostComplete ? `${matches} / 125 ghost matches` : 'Prediction not yet revealed';
    });
  }
  const existingResult = $('#symmetry-result');
  if (state.step === 1 && state.ghostComplete && !existingResult) {
    $('#lesson-body').insertAdjacentHTML('beforeend', '<p class="symmetry-result" id="symmetry-result"><strong>Result:</strong> Structured: 125/125 ghost points land on the infinite lattice. Unstructured: 5/125. Bright points are matches; dim points are misses.</p>');
  } else if (existingResult && (state.step !== 1 || !state.ghostComplete)) {
    existingResult.remove();
  }
}

function finishGhostTurn() {
  state.ghostComplete = true;
  Object.values(views).forEach((view) => view.setGhostProgress(1, true));
  updateSymmetryUI();
  announce('Turn complete. Structured: 125 of 125 match. Unstructured: 5 of 125 match.');
}

function updateGhostTurn(now) {
  if (!state.showGhost || state.ghostComplete) return;
  const progress = Math.min((now - state.turnStartedAt) / GHOST_DURATION, 1);
  Object.values(views).forEach((view) => view.setGhostProgress(progress, false));
  if (progress >= 1) finishGhostTurn();
}

function syncCamera(source) {
  lastCameraView = source;
  if (!state.sync) return;
  const targetKey = source === views.unstructured ? 'structured' : 'unstructured';
  views[targetKey]?.setCameraFrom(source);
}

function createViews() {
  const configurations = [
    ['unstructured', 0x66ddd4, 117],
    ['structured', 0xf0ba68, 117],
  ];
  for (const [name, accent, seed] of configurations) {
    const basis = LATTICE_BASES[name];
    const symmetry = analyzeLatticeSymmetry(basis);
    try {
      views[name] = new LatticeView({
        canvas: $(`#canvas-${name}`),
        container: $(`#viewport-${name}`),
        accent,
        seed,
        basis,
        symmetry,
        onCameraChange: syncCamera,
      });
      views[name].setStep(state.step);
      views[name].setBasis(state.showBasis);
      views[name].setGhost(state.showGhost);
    } catch (error) {
      $(`#viewport-${name}`).classList.add('webgl-failed');
      console.warn(`3D view ${name} unavailable; showing the static lattice poster.`, error);
    }
  }
  lastCameraView = views.unstructured || views.structured || null;
}

function renderStep() {
  const lesson = lessons[state.step - 1];
  $$('.exhibit-strip-item').forEach((button) => {
    const active = Number(button.dataset.step) === state.step;
    if (active) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  $('#lesson-kicker').textContent = lesson.kicker;
  $('#lesson-title').textContent = lesson.title;
  const result = state.step === 1 && state.ghostComplete
    ? '<p class="symmetry-result" id="symmetry-result"><strong>Result:</strong> Structured: 125/125 ghost points land on the infinite lattice. Unstructured: 5/125. Bright points are matches; dim points are misses.</p>'
    : '';
  $('#lesson-body').innerHTML = lesson.body + result;
  $('#lesson-try').textContent = lesson.try;
  $('#arithmetic-title').textContent = lesson.arithmeticTitle;
  $('#arithmetic-tag').textContent = lesson.arithmeticTag;
  $('#step-count').textContent = state.step;
  $('#previous-button').disabled = state.step === 1;
  $('#next-button').disabled = state.step === 4;
  Object.values(views).forEach((view) => view.setStep(state.step));
  $('#walk-readout').hidden = state.step !== 1;
  renderArithmetic();
  updateArithmeticVisibility();
  updateWalkReadout();
  updateSymmetryUI();
  refreshIcons();
}

function setStep(step) {
  state.step = Math.max(1, Math.min(4, step));
  state.showArithmetic = state.step > 1;
  renderStep();
  announce(`Step ${state.step} of 4: ${lessons[state.step - 1].title}`);
}

function updateArithmeticVisibility() {
  $('#arithmetic-panel').hidden = !state.showArithmetic;
  const button = $('#arithmetic-button');
  button.setAttribute('aria-pressed', String(state.showArithmetic));
  button.querySelector('span').textContent = state.showArithmetic ? 'Hide arithmetic' : 'Show arithmetic';
}

function updateBasisButton() {
  const button = $('#basis-button');
  button.setAttribute('aria-pressed', String(state.showBasis));
  button.querySelector('span').textContent = state.showBasis ? 'Hide basis vectors' : 'Show basis vectors';
  Object.values(views).forEach((view) => view.setBasis(state.showBasis));
}

function updatePlayButton() {
  const button = $('#play-button');
  button.setAttribute('aria-pressed', String(state.playing));
  button.innerHTML = `<i data-lucide="${state.playing ? 'pause' : 'play'}" aria-hidden="true"></i><span>${state.playing ? 'Pause explanation' : 'Play explanation'}</span>`;
  refreshIcons();
}

function renderArithmetic() {
  if (state.step === 1) renderBasisArithmetic();
  if (state.step === 2) renderScalarMatrix();
  if (state.step === 3) renderPolynomialExplorer();
  if (state.step === 4) renderComparison();
}

function renderBasisArithmetic() {
  $('#arithmetic-content').innerHTML = `
    <p class="formula"><span class="cyan">p</span> = B·(i,j,k) <span class="amber">−x:</span> (a,b,c) → (c,−a,−b)</p>
    <div class="basis-equation basis-comparison">
      <div><strong>Unstructured</strong><span>(3,−1,−1), (0,3,−1), (2,0,2)</span><b data-ghost-count="unstructured">${state.ghostComplete ? '5 / 125 ghost matches' : 'Prediction not yet revealed'}</b></div>
      <div><strong>Structured</strong><span>(3,1,0), (0,3,1), (−1,0,3)</span><b data-ghost-count="structured">${state.ghostComplete ? '125 / 125 ghost matches' : 'Prediction not yet revealed'}</b></div>
      <div><strong>det B = 26</strong><span>Equal fundamental-cell volume and density</span><b>Same display scale</b></div>
    </div>
    <p class="selection-readout">Structured basis: <strong>a, x·a, x²·a</strong> for a = 3 + x in ℤ[x]/(x³ + 1)</p>
    <p class="panel-note"><i data-lucide="info" aria-hidden="true"></i><span>Membership uses exact integer coordinates in each <strong>infinite</strong> lattice B·ℤ³. Every lattice is closed under negation, so closure under −x is equivalent to closure under x.</span></p>`;
}

function renderScalarMatrix() {
  const [selectedRow, selectedColumn] = state.selectedScalar;
  const cells = examples.scalarMatrix.map((row, rowIndex) => row.map((value, columnIndex) => {
    const selected = rowIndex === selectedRow && columnIndex === selectedColumn;
    return `<button class="scalar-cell ${selected ? 'is-selected' : ''}" type="button" data-scalar="${rowIndex},${columnIndex}" data-focus-id="scalar-${rowIndex}-${columnIndex}" aria-pressed="${selected}" aria-label="${value} A${rowIndex + 1}${columnIndex + 1}, matrix entry in row ${rowIndex + 1}, column ${columnIndex + 1}">${value} <small>A${rowIndex + 1}${columnIndex + 1}</small></button>`;
  }).join('')).join('');
  const value = examples.scalarMatrix[selectedRow][selectedColumn];
  $('#arithmetic-content').innerHTML = `
    <div class="matrix-wrap"><div class="scalar-matrix" role="group" aria-label="Selectable four by four public scalar matrix">${cells}</div></div>
    <p class="selection-readout">Selected <strong>A${selectedRow + 1}${selectedColumn + 1} = ${value}</strong> · row ${selectedRow + 1}, column ${selectedColumn + 1} · scalar modulo 17</p>
    <p class="panel-note"><i data-lucide="info" aria-hidden="true"></i><span>Entries are sampled independently. <strong>No polynomial shift relationship is imposed.</strong> This public matrix is not the basis of either 3D lattice.</span></p>`;
}

function renderPolynomialExplorer() {
  const [row, column] = state.selectedPoly;
  const polynomial = examples.polynomials[row][column];
  const matrix = expandPolynomial(polynomial);
  const polynomialCells = examples.polynomials.flatMap((polyRow, rowIndex) => polyRow.map((entry, columnIndex) => {
    const selected = rowIndex === row && columnIndex === column;
    return `<button class="poly-cell ${selected ? 'is-selected' : ''}" type="button" data-poly="${rowIndex},${columnIndex}" data-focus-id="poly-${rowIndex}-${columnIndex}" aria-pressed="${selected}"><span>P${rowIndex + 1}${columnIndex + 1}(x) ${selected ? '· EXPANDED' : '· TAP TO EXPAND'}</span> <strong>${polyToString(entry)}</strong></button>`;
  })).join('');
  const picker = polynomial.map((value, index) => `<button type="button" class="${state.selectedCoefficient === index ? 'is-selected' : ''}" data-coefficient="${index}" data-focus-id="coefficient-picker-${index}" aria-pressed="${state.selectedCoefficient === index}">a${['₀', '₁', '₂', '₃'][index]} = ${value}</button>`).join('');
  const matrixCells = matrix.flatMap((matrixRow, rowIndex) => matrixRow.map((cell, columnIndex) => {
    const derived = cell.coefficient === state.selectedCoefficient;
    const label = coefficientLabel(cell.coefficient, cell.sign);
    return `<button class="scalar-cell ${derived ? 'is-derived' : ''}" type="button" data-coefficient="${cell.coefficient}" data-focus-id="coefficient-matrix-${rowIndex}-${columnIndex}" aria-label="${cell.value} ${label}, row ${rowIndex + 1}, column ${columnIndex + 1}, modulo 17">${cell.value} <small>${label}</small></button>`;
  })).join('');
  const shifted = multiplyByX(polynomial);
  const sourceOrder = [3, 0, 1, 2];
  const lanes = sourceOrder.map((source, output) => {
    const sign = output === 0 ? -1 : 1;
    const label = coefficientLabel(source, sign);
    return `<div class="shift-lane" data-source="${source}" data-output="${output}">
      <span class="coeff-source">${coefficientLabel(source)}</span>
      <span class="coeff-target">${label}<small>c${['₀', '₁', '₂', '₃'][output]} = ${shifted[output]}</small></span>
      <span class="flow-token" aria-hidden="true">${coefficientLabel(source)}</span>
    </div>`;
  }).join('');
  $('#arithmetic-content').innerHTML = `
    <div class="poly-matrix" role="group" aria-label="Two by two matrix of polynomial entries">${polynomialCells}</div>
    <p class="subsection-label">1 · CHOOSE A SOURCE COEFFICIENT</p>
    <div class="coefficient-picker" role="group" aria-label="Highlight all positions derived from a coefficient">${picker}</div>
    <p class="subsection-label">2 · MULTIPLICATION MATRIX · ROWS OUTPUT / COLUMNS INPUT</p>
    <div class="matrix-wrap"><div class="scalar-matrix expansion-matrix" role="group" aria-label="Expanded four by four polynomial multiplication matrix">${matrixCells}</div></div>
    <div class="shift-demo">
      <div class="shift-heading"><strong>3 · MULTIPLY BY x</strong><code>x⁴ = −1</code></div>
      ${lanes}
    </div>
    <p class="toy-warning"><strong>Step 3 toy: x⁴ + 1, four coefficients modulo 17.</strong> Step 1’s 3D toy uses x³ + 1. ML-KEM uses x²⁵⁶ + 1 with coefficients modulo 3329.</p>
    <p class="panel-note"><i data-lucide="info" aria-hidden="true"></i><span>Coefficient motion represents an <strong>algebraic operation</strong>, not a physical rotation of the 3D lattice.</span></p>`;
  refreshIcons();
  updateFlow(state.time);
}

function renderComparison() {
  $('#arithmetic-content').innerHTML = `
    <div class="matrix-wrap"><table class="comparison-table size-table">
      <caption>Real standardized parameter sets · byte sizes</caption>
      <thead><tr><th>PARAMETER SET</th><th>PUBLIC KEY</th><th>CIPHERTEXT</th><th>SOURCE</th></tr></thead>
      <tbody>
        <tr><th>ML-KEM-768</th><td>1,184 B</td><td>1,088 B</td><td><a href="https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf" target="_blank" rel="noreferrer">FIPS 203 · Table 3</a></td></tr>
        <tr><th>FrodoKEM-976</th><td>15,632 B</td><td>15,792 B</td><td><a href="https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/" target="_blank" rel="noreferrer">FrodoKEM Internet-Draft · §9.1, Table 6</a></td></tr>
      </tbody>
    </table></div>
    <p class="size-note">FrodoKEM-976 is the standard non-ephemeral variant in the current Internet-Draft, Table 6. Structure makes ML-KEM-768 substantially smaller; FrodoKEM accepts that cost to avoid relying on extra algebraic structure.</p>
    <div class="matrix-wrap" role="region" aria-label="FrodoKEM and ML-KEM compared" tabindex="0"><table class="comparison-table tradeoff-table">
      <thead><tr><th>COMPARE</th><th>FRODOKEM · PLAIN LWE</th><th>ML-KEM · MODULE-LWE</th></tr></thead>
      <tbody>
        <tr><th>Arithmetic</th><td>General scalar matrix and vector operations</td><td>Polynomial arithmetic organized into module blocks</td></tr>
        <tr><th>Extra structure</th><td>None imposed in the public scalar matrix</td><td>Present; coefficients follow the chosen ring operation</td></tr>
        <tr><th>Tradeoff</th><td>Avoids reliance on that extra structure; larger keys/ciphertexts and slower arithmetic</td><td>Smaller keys/ciphertexts and faster arithmetic; relies on the module assumption</td></tr>
        <tr><th>Security message</th><td>A conservative alternative</td><td>NIST-standardized; not implied to be broken</td></tr>
      </tbody>
    </table></div>
    <p class="seed-note"><strong>Seeds ≠ algebraic structure.</strong> Both approaches can generate public matrices from compact seeds. That does not turn a general scalar matrix into the polynomial module organization shown here.</p>`;
}

function updateWalkReadout() {
  if (state.showGhost) return;
  const text = walkReadout(state.time);
  if (text === lastWalkText) return;
  lastWalkText = text;
  $('#walk-readout').textContent = text;
}

function updateFlow(time) {
  if (state.step !== 3 || !state.showArithmetic) return;
  $$('.shift-lane').forEach((lane, index) => {
    const token = lane.querySelector('.flow-token');
    const progress = ((time / 4 + index * 0.11) % 1 + 1) % 1;
    const distance = Math.max(20, lane.clientWidth - 142);
    token.style.transform = `translateX(${distance * progress}px)`;
    token.style.opacity = String(Math.sin(Math.PI * progress) * 0.95);
    const source = Number(lane.dataset.source);
    token.textContent = coefficientLabel(source, source === 3 && progress > 0.72 ? -1 : 1);
  });
}

function renderWorld(force = false) {
  Object.values(views).forEach((view) => view.render(state.time, force, state.playing));
  if (force || state.playing) {
    updateWalkReadout();
    updateFlow(state.time);
  }
}

function overview() {
  Object.values(views).forEach((view) => view.overview());
  showToast('Overview restored · both complete models are visible');
}

function openDrawer() {
  const detail = drawerLessons[state.step - 1];
  $('#drawer-title').textContent = detail.title;
  $('#drawer-content').innerHTML = detail.html;
  $('#drawer-backdrop').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#close-drawer-button').focus();
}

function closeDrawer() {
  $('#drawer-backdrop').hidden = true;
  document.body.style.overflow = '';
  $('#more-detail-button').focus();
}

function bindControls() {
  $$('.exhibit-strip-item').forEach((button) => button.addEventListener('click', () => setStep(Number(button.dataset.step))));
  $('#previous-button').addEventListener('click', () => setStep(state.step - 1));
  $('#next-button').addEventListener('click', () => setStep(state.step + 1));
  $('#overview-button').addEventListener('click', overview);
  $('#reset-button').addEventListener('click', overview);
  $('#sync-button').addEventListener('click', () => {
    state.sync = !state.sync;
    const button = $('#sync-button');
    button.setAttribute('aria-pressed', String(state.sync));
    button.querySelector('span').textContent = state.sync ? 'Sync cameras' : 'Cameras independent';
    if (state.sync && lastCameraView) syncCamera(lastCameraView);
    showToast(state.sync ? 'Camera movement synchronized' : 'Camera movement is now independent');
  });
  $('#basis-button').addEventListener('click', () => {
    state.showBasis = !state.showBasis;
    updateBasisButton();
  });
  $('#symmetry-button').addEventListener('click', () => {
    state.showGhost = !state.showGhost;
    const button = $('#symmetry-button');
    button.setAttribute('aria-pressed', String(state.showGhost));
    button.querySelector('span').textContent = state.showGhost ? 'Reset 120° turn' : 'Turn 120°';
    Object.values(views).forEach((view) => view.setGhost(state.showGhost));
    if (state.showGhost) {
      state.ghostComplete = false;
      state.turnStartedAt = performance.now();
      if (reducedMotion.matches) finishGhostTurn();
      else {
        Object.values(views).forEach((view) => view.setGhostProgress(0, false));
        announce('Turn in progress. Which lattice will land on itself?');
      }
    } else {
      state.ghostComplete = false;
      announce('Ghost turn reset. Make a new prediction.');
    }
    updateSymmetryUI();
    renderWorld(true);
  });
  $('#arithmetic-button').addEventListener('click', () => {
    state.showArithmetic = !state.showArithmetic;
    updateArithmeticVisibility();
    if (state.showArithmetic) renderArithmetic();
  });
  $('#play-button').addEventListener('click', () => {
    state.playing = !state.playing;
    updatePlayButton();
  });
  $('#new-example-button').addEventListener('click', () => {
    state.seed += 1;
    examples = generateExamples(state.seed);
    renderArithmetic();
    refreshIcons();
    showToast('New example generated · integer and modulo-17 rules preserved');
  });
  $$('[data-zoom]').forEach((button) => button.addEventListener('click', () => {
    const view = views[button.dataset.camera];
    if (view) view.zoom(button.dataset.zoom);
  }));
  $('#more-detail-button').addEventListener('click', openDrawer);
  $('#close-drawer-button').addEventListener('click', closeDrawer);
  $('#drawer-backdrop').addEventListener('click', (event) => {
    if (event.target === $('#drawer-backdrop')) closeDrawer();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('#drawer-backdrop').hidden) closeDrawer();
    if (event.key === 'Tab' && !$('#drawer-backdrop').hidden) {
      const focusable = $$('#detail-drawer button, #detail-drawer a, #detail-drawer [tabindex="0"]');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if (event.key === '0' && !['INPUT', 'TEXTAREA', 'CANVAS'].includes(document.activeElement.tagName) && $('#drawer-backdrop').hidden) overview();
  });
  $('#arithmetic-content').addEventListener('click', (event) => {
    const control = event.target.closest('[data-focus-id]');
    const scalar = event.target.closest('[data-scalar]');
    const polynomial = event.target.closest('[data-poly]');
    const coefficient = event.target.closest('[data-coefficient]');
    const focusId = control?.dataset.focusId;
    if (scalar) {
      state.selectedScalar = scalar.dataset.scalar.split(',').map(Number);
      renderScalarMatrix();
      const [row, column] = state.selectedScalar;
      announce(`Selected A${row + 1}${column + 1} = ${examples.scalarMatrix[row][column]} modulo 17.`);
    } else if (polynomial) {
      state.selectedPoly = polynomial.dataset.poly.split(',').map(Number);
      renderPolynomialExplorer();
      announce(`Expanded polynomial P${state.selectedPoly[0] + 1}${state.selectedPoly[1] + 1}.`);
    } else if (coefficient) {
      state.selectedCoefficient = Number(coefficient.dataset.coefficient);
      renderPolynomialExplorer();
      announce(`Highlighted coefficient a${['₀', '₁', '₂', '₃'][state.selectedCoefficient]} throughout the expanded matrix.`);
    } else {
      return;
    }
    refreshIcons();
    if (focusId) document.querySelector(`[data-focus-id="${focusId}"]`)?.focus({ preventScroll: true });
  });
  reducedMotion.addEventListener('change', (event) => {
    if (event.matches) {
      state.playing = false;
      updatePlayButton();
      if (state.showGhost && !state.ghostComplete) finishGhostTurn();
    }
  });
}

createViews();
bindControls();
renderStep();
updateBasisButton();
updatePlayButton();
refreshIcons();
renderWorld(true);

window.__seek = (time) => {
  const value = Number(time);
  state.time = Number.isFinite(value) && value > 0 ? value : 0;
  state.playing = false;
  updatePlayButton();
  renderWorld(true);
};
window.__play = () => {
  state.playing = true;
  updatePlayButton();
};
window.__LATTICE_STATS__ = () => ({
  fps: measuredFps,
  drawCalls: Object.values(views).reduce((sum, view) => sum + view.getStats().calls, 0),
  triangles: Object.values(views).reduce((sum, view) => sum + view.getStats().triangles, 0),
  step: state.step,
  synchronized: state.sync,
  arithmeticVisible: state.showArithmetic,
  ghostVisible: state.showGhost,
  ghostComplete: state.ghostComplete,
  symmetry: Object.fromEntries(Object.entries(views).map(([name, view]) => [name, {
    matches: view.getStats().matches,
    total: view.getStats().points,
    ghostVisible: view.getStats().ghostVisible,
    ghostProgress: view.getStats().ghostProgress,
    ghostComplete: view.getStats().ghostComplete,
    walkerVisible: view.getStats().walkerVisible,
    visibleTrail: view.getStats().visibleTrail,
  }])),
});
window.__SCENE_READY__ = true;

const timeParameter = new URLSearchParams(window.location.search).get('t');
if (timeParameter !== null) window.__seek(timeParameter);

let previousFrame = performance.now();
let accumulator = 0;
let fpsStart = previousFrame;
let fpsFrames = 0;
let measuredFps = 0;
function animate(now) {
  const delta = Math.min((now - previousFrame) / 1000, 0.1);
  previousFrame = now;
  // The turn holds the Step 1 walk still. Step 3 has its own moving tokens, which keep going.
  if (state.playing && (!state.showGhost || state.step === 3)) {
    accumulator += delta;
    while (accumulator >= STEP) {
      state.time = (state.time + STEP) % DURATION;
      accumulator -= STEP;
    }
  }
  updateGhostTurn(now);
  renderWorld();
  fpsFrames += 1;
  if (now - fpsStart >= 1000) {
    measuredFps = Math.round(fpsFrames * 1000 / (now - fpsStart));
    fpsStart = now;
    fpsFrames = 0;
  }
  window.requestAnimationFrame(animate);
}
window.requestAnimationFrame(animate);
