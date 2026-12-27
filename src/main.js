import {
  createIcons, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Calculator,
  ExternalLink, Info, Link2, Minus, Move3d, MoveUpRight, Pause, Play, Plus,
  RefreshCw, RotateCcw, Scan, X,
} from 'lucide';
import { LatticeView, walkReadout } from './scene.js';
import {
  coefficientLabel, expandPolynomial, generateExamples, multiplyByX, polyToString,
} from './math.js';

const DURATION = 8;
const STEP = 1 / 60;
const icons = { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Calculator, ExternalLink, Info, Link2, Minus, Move3d, MoveUpRight, Pause, Play, Plus, RefreshCw, RotateCcw, Scan, X };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const refreshIcons = () => createIcons({ icons, attrs: { 'stroke-width': 1.7 } });

const lessons = [
  {
    kicker: 'STEP 1 · GEOMETRY',
    title: 'A lattice is a set of whole-number destinations.',
    body: '<p>Choose three <strong>basis vectors</strong>. Start at the origin, then take any whole number of steps along each. Every destination is a lattice point.</p><p>Both teaching models use the <strong>same geometry</strong>. “Unstructured” does not mean random or messy; it means we are not imposing the extra ring/module relationships shown in Step 3.</p><p class="walk-readout" data-walk-readout>Whole-number step 1/6 · +b₁</p>',
    try: 'Drag either model and watch the cameras move together. The glowing walker follows six whole-number basis steps and returns to the origin. Lines are only visual guides; the points are the lattice.',
    arithmeticTitle: 'Whole-number combinations',
    arithmeticTag: 'LINKED TO THE MODEL',
  },
  {
    kicker: 'STEP 2 · PLAIN LWE',
    title: 'A general scalar matrix has no imposed shift pattern.',
    body: '<p>In plain LWE, the public matrix <strong>A</strong> contains scalar coefficients. In this small example, entries are sampled independently: no polynomial shift relationship is imposed between them.</p><p><strong>The geometry and public-matrix arithmetic are different views.</strong> The matrix here is not the basis used to draw the 3D lattice.</p>',
    try: 'Select any entry to inspect its row, column, and value. Choose “New example” to sample the matrix again without changing the mathematical rules.',
    arithmeticTitle: 'General public matrix A',
    arithmeticTag: 'PUBLIC MATRIX · NOT A LATTICE BASIS',
  },
  {
    kicker: 'STEP 3 · MODULE-LWE',
    title: 'One polynomial becomes a related pattern of scalars.',
    body: '<p>In Module-LWE, matrix entries are <strong>polynomials</strong>. A module organizes those polynomials into blocks. Expand any block to see the scalar matrix for multiplication by that polynomial.</p><p>Because <strong>x⁴ = −1</strong> in this toy ring, multiplying by x shifts coefficients and wraps the last one around with a sign change.</p>',
    try: 'Expand one of the four polynomial entries. Then select a₀, a₁, a₂, or a₃ to highlight every scalar position derived from it. Matching labels make the pattern readable without color.',
    arithmeticTitle: 'Polynomial blocks → scalar action',
    arithmeticTag: 'TOY RING · x⁴ + 1 · MOD 17',
  },
  {
    kicker: 'STEP 4 · TRADEOFFS',
    title: 'Organization changes how arithmetic is represented.',
    body: '<p>Polynomial relationships support <strong>compact block representations and efficient structured arithmetic</strong>. General scalar matrices keep a more direct, organization-free representation.</p><p>This is a descriptive comparison, not a ranking. Actual security, sizes, and speed depend on complete parameter sets and implementations.</p>',
    try: 'Compare the two rows of arithmetic. Notice the separate seed note: compact generation of a public matrix is not the same thing as the algebraic structure demonstrated in Step 3.',
    arithmeticTitle: 'Same family, different organization',
    arithmeticTag: 'DESCRIPTIVE · NO PERFORMANCE RANKING',
  },
];

const drawerLessons = [
  {
    title: 'Lattices and bases',
    html: '<p>A basis is a set of independent directions. A lattice contains every destination reached by adding integer multiples of those directions.</p><p class="drawer-equation">L = { i·b₁ + j·b₂ + k·b₃ | i, j, k ∈ ℤ }</p><h3>Reading the animation</h3><p>The walker follows the closed combination <code>b₁ + b₂ + b₃ − b₁ − b₂ − b₃ = 0</code>. The bright trail points are destinations along the way.</p><h3>Why only three dimensions?</h3><p>Three dimensions can be drawn and rotated on a screen. Cryptographic lattices have far higher dimension, so these models teach the generating rule rather than the real geometry.</p>',
  },
  {
    title: 'Plain LWE arithmetic',
    html: '<p>A typical LWE relation uses a public scalar matrix <code>A</code>, a secret vector <code>s</code>, and a small error vector <code>e</code>:</p><p class="drawer-equation">b = A·s + e (mod q)</p><p>The displayed 4 × 4 matrix is only a public-matrix example. <strong>It is not the lattice basis</strong> and does not encode the 3D point positions.</p><h3>What “unstructured” means here</h3><p>No polynomial multiplication or coefficient-shift relationship is imposed on A. This matches the generic, algebraically unstructured setting used by FrodoKEM.</p><h3>Seeds are a separate idea</h3><p>FrodoKEM can generate its large public matrix from a compact seed using AES or SHAKE. That compression does not add the polynomial relationships explored in Step 3.</p>',
  },
  {
    title: 'The toy polynomial ring',
    html: '<p>Coefficients live in <code>ℤ₁₇</code>, and polynomials are reduced modulo <code>x⁴ + 1</code>:</p><p class="drawer-equation">R₁₇ = ℤ₁₇[x] / (x⁴ + 1)</p><p>Whenever x⁴ appears, replace it with −1. Therefore:</p><p class="drawer-equation">x·(a₀, a₁, a₂, a₃) = (−a₃, a₀, a₁, a₂)</p><p>For an input coefficient vector b, the expanded matrix M satisfies <code>M·b = a·b</code> in this ring. Rows are output coefficients; columns correspond to b₀ through b₃.</p><h3>From rings to modules</h3><p>A module-LWE matrix has polynomial entries rather than plain scalars. Several polynomial blocks form the module organization.</p><p><strong>These are not ML-KEM’s parameters.</strong> The example only isolates the coefficient relationship. The moving labels represent algebra, not a physical rotation of the lattice.</p>',
  },
  {
    title: 'Representation and computation',
    html: '<p>When entries are polynomials, multiplication can reuse the ring’s structure instead of treating every expanded scalar as unrelated. Module blocks add another level of organization.</p><h3>Do not overread the picture</h3><p>A tidy-looking 3D point cloud is not what “structured” means. The difference lives in algebraic relationships among coefficients and operations.</p><h3>Seeds versus algebra</h3><p>Both approaches can generate public matrices from compact seeds. ML-KEM’s seed-based matrix generation and FrodoKEM’s AES/SHAKE generation are representation mechanisms; the polynomial relationships demonstrated here are an additional algebraic property.</p><h3>No universal winner</h3><p>Meaningful numerical comparisons must name exact parameter sets, implementations, platforms, and sources. This explainer intentionally makes no key-size or performance benchmark claim.</p>',
  },
];

const state = {
  step: 1,
  playing: !reducedMotion.matches,
  showBasis: true,
  showArithmetic: false,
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
const views = {};

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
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
    try {
      views[name] = new LatticeView({
        canvas: $(`#canvas-${name}`),
        container: $(`#viewport-${name}`),
        accent,
        seed,
        onCameraChange: syncCamera,
      });
      views[name].setStep(state.step);
      views[name].setBasis(state.showBasis);
    } catch (error) {
      $(`#viewport-${name}`).classList.add('webgl-failed');
      console.warn(`3D view ${name} unavailable; showing the static lattice poster.`, error);
    }
  }
  lastCameraView = views.unstructured || views.structured || null;
}

function renderStep() {
  const lesson = lessons[state.step - 1];
  $$('.step-tab').forEach((button) => {
    const active = Number(button.dataset.step) === state.step;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  $('#lesson-kicker').textContent = lesson.kicker;
  $('#lesson-title').textContent = lesson.title;
  $('#lesson-body').innerHTML = lesson.body;
  $('#lesson-try').textContent = lesson.try;
  $('#arithmetic-title').textContent = lesson.arithmeticTitle;
  $('#arithmetic-tag').textContent = lesson.arithmeticTag;
  $('#step-count').textContent = state.step;
  $('#previous-button').disabled = state.step === 1;
  $('#next-button').disabled = state.step === 4;
  Object.values(views).forEach((view) => view.setStep(state.step));
  renderArithmetic();
  updateArithmeticVisibility();
  updateWalkReadout();
  refreshIcons();
}

function setStep(step) {
  state.step = Math.max(1, Math.min(4, step));
  state.showArithmetic = state.step > 1;
  renderStep();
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
    <p class="formula"><span class="cyan">p</span> = i·b₁ + j·b₂ + k·b₃</p>
    <div class="basis-equation">
      <div><strong>i = 2</strong><span>two steps along b₁</span></div>
      <div><strong>j = −1</strong><span>one reverse step along b₂</span></div>
      <div><strong>k = 3</strong><span>three steps along b₃</span></div>
    </div>
    <p class="selection-readout">One destination: <strong>p = 2b₁ − b₂ + 3b₃</strong></p>
    <p class="panel-note"><i data-lucide="info" aria-hidden="true"></i><span>Every integer triple gives a lattice point. Different bases can generate different lattices; these two panels intentionally share one teaching basis.</span></p>`;
}

function renderScalarMatrix() {
  const [selectedRow, selectedColumn] = state.selectedScalar;
  const cells = examples.scalarMatrix.map((row, rowIndex) => row.map((value, columnIndex) => {
    const selected = rowIndex === selectedRow && columnIndex === selectedColumn;
    return `<button class="scalar-cell ${selected ? 'is-selected' : ''}" type="button" data-scalar="${rowIndex},${columnIndex}" aria-pressed="${selected}" aria-label="Matrix entry A ${rowIndex + 1} ${columnIndex + 1}, value ${value}">${value}<small>A${rowIndex + 1}${columnIndex + 1}</small></button>`;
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
    return `<button class="poly-cell ${selected ? 'is-selected' : ''}" type="button" data-poly="${rowIndex},${columnIndex}" aria-pressed="${selected}" aria-label="Expand polynomial P ${rowIndex + 1} ${columnIndex + 1}"><span>P${rowIndex + 1}${columnIndex + 1}(x) ${selected ? '· EXPANDED' : '· TAP TO EXPAND'}</span><strong>${polyToString(entry)}</strong></button>`;
  })).join('');
  const picker = polynomial.map((value, index) => `<button type="button" class="${state.selectedCoefficient === index ? 'is-selected' : ''}" data-coefficient="${index}" aria-pressed="${state.selectedCoefficient === index}">a${['₀', '₁', '₂', '₃'][index]} = ${value}</button>`).join('');
  const matrixCells = matrix.flatMap((matrixRow, rowIndex) => matrixRow.map((cell, columnIndex) => {
    const derived = cell.coefficient === state.selectedCoefficient;
    const label = coefficientLabel(cell.coefficient, cell.sign);
    return `<button class="scalar-cell ${derived ? 'is-derived' : ''}" type="button" data-coefficient="${cell.coefficient}" aria-label="Row ${rowIndex + 1}, column ${columnIndex + 1}: ${label}, value ${cell.value} modulo 17">${cell.value}<small>${label}</small></button>`;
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
    <p class="toy-warning"><strong>Toy polynomial example illustrating the idea; these are not ML-KEM’s parameters.</strong></p>
    <p class="panel-note"><i data-lucide="info" aria-hidden="true"></i><span>Coefficient motion represents an <strong>algebraic operation</strong>, not a physical rotation of the 3D lattice.</span></p>`;
  refreshIcons();
  updateFlow(state.time);
}

function renderComparison() {
  $('#arithmetic-content').innerHTML = `
    <div class="matrix-wrap"><table class="comparison-table">
      <thead><tr><th>COMPARE</th><th>PLAIN LWE</th><th>MODULE-LWE</th></tr></thead>
      <tbody>
        <tr><th>Type of arithmetic</th><td>General scalar matrix and vector operations</td><td>Polynomial arithmetic organized into module blocks</td></tr>
        <tr><th>Additional polynomial relationships</th><td>None imposed in the public scalar matrix</td><td>Present; coefficients follow the chosen ring operation</td></tr>
        <tr><th>Representation &amp; computation</th><td>Direct general-matrix organization; no block-polynomial pattern required</td><td>Compact structured blocks; arithmetic can exploit polynomial relationships</td></tr>
        <tr><th>Example scheme</th><td>FrodoKEM</td><td>ML-KEM</td></tr>
      </tbody>
    </table></div>
    <p class="seed-note"><strong>Seeds ≠ algebraic structure.</strong> Both approaches can generate public matrices from compact seeds. That does not turn a general scalar matrix into the polynomial module organization shown here.</p>`;
}

function updateWalkReadout() {
  $$('[data-walk-readout]').forEach((element) => { element.textContent = walkReadout(state.time); });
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
  $$('.step-tab').forEach((button) => button.addEventListener('click', () => setStep(Number(button.dataset.step))));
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
    const scalar = event.target.closest('[data-scalar]');
    const polynomial = event.target.closest('[data-poly]');
    const coefficient = event.target.closest('[data-coefficient]');
    if (scalar) {
      state.selectedScalar = scalar.dataset.scalar.split(',').map(Number);
      renderScalarMatrix();
    } else if (polynomial) {
      state.selectedPoly = polynomial.dataset.poly.split(',').map(Number);
      renderPolynomialExplorer();
    } else if (coefficient) {
      state.selectedCoefficient = Number(coefficient.dataset.coefficient);
      renderPolynomialExplorer();
    }
    refreshIcons();
  });
  reducedMotion.addEventListener('change', (event) => {
    if (event.matches) {
      state.playing = false;
      updatePlayButton();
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
  if (state.playing) {
    accumulator += delta;
    while (accumulator >= STEP) {
      state.time = (state.time + STEP) % DURATION;
      accumulator -= STEP;
    }
  }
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
