import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mulberry32 } from './math.js';

const BACKGROUND = 0x0d1216;
const RANGE = 2;
const DURATION = 8;
const BASIS = [
  new THREE.Vector3(1.08, 0.03, 0.02),
  new THREE.Vector3(0.22, 1.02, 0.14),
  new THREE.Vector3(-0.16, 0.24, 1.04),
];
const WALK_VECTORS = [BASIS[0], BASIS[1], BASIS[2], BASIS[0].clone().negate(), BASIS[1].clone().negate(), BASIS[2].clone().negate()];
const WALK_PATH = [new THREE.Vector3()];
for (const vector of WALK_VECTORS) WALK_PATH.push(WALK_PATH[WALK_PATH.length - 1].clone().add(vector));
const WALK_LABELS = ['+b₁', '+b₂', '+b₃', '−b₁', '−b₂', '−b₃'];
const LABEL_NAMES = ['b₁', 'b₂', 'b₃'];

export function walkReadout(time) {
  const local = ((time % DURATION) + DURATION) % DURATION;
  if (local >= 6) return 'Closed path · back at the origin';
  const index = Math.min(5, Math.floor(local));
  const destination = index + 1;
  return `Whole-number step ${destination}/6 · ${WALK_LABELS[index]}`;
}

export class LatticeView {
  constructor({ canvas, container, accent, seed, onCameraChange }) {
    this.canvas = canvas;
    this.container = container;
    this.onCameraChange = onCameraChange;
    this.showBasis = true;
    this.step = 1;
    this.syncing = false;
    this.needsRender = true;
    this.random = mulberry32(seed);
    this.accent = new THREE.Color(accent);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BACKGROUND);
    this.scene.fog = new THREE.Fog(BACKGROUND, 18, 50);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.defaultCamera = new THREE.Vector3(5.2, 3.65, 6.1);
    this.camera.position.copy(this.defaultCamera);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 18;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.8;
    this.controls.addEventListener('change', () => {
      this.needsRender = true;
      if (!this.syncing && this.onCameraChange) this.onCameraChange(this);
    });
    this.addLighting();
    this.addLattice();
    this.addBasis();
    this.addWalker();
    this.addLabels();
    this.bindKeyboard();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.overview();
  }

  addLighting() {
    this.scene.add(new THREE.HemisphereLight(0xd8f2f1, 0x18232b, 1.6));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(6, 9, 5);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(this.accent, 0.75);
    fill.position.set(-6, 1, -4);
    this.scene.add(fill);
  }

  latticePosition(i, j, k) {
    return new THREE.Vector3()
      .addScaledVector(BASIS[0], i)
      .addScaledVector(BASIS[1], j)
      .addScaledVector(BASIS[2], k);
  }

  addLattice() {
    const positions = [];
    for (let i = -RANGE; i <= RANGE; i += 1) {
      for (let j = -RANGE; j <= RANGE; j += 1) {
        for (let k = -RANGE; k <= RANGE; k += 1) positions.push({ i, j, k, point: this.latticePosition(i, j, k) });
      }
    }
    const geometry = new THREE.SphereGeometry(0.062, 12, 8);
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: this.accent, emissiveIntensity: 0.22, roughness: 0.42, metalness: 0.08 });
    this.points = new THREE.InstancedMesh(geometry, material, positions.length);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    positions.forEach(({ point }, index) => {
      matrix.makeTranslation(point.x, point.y, point.z);
      this.points.setMatrixAt(index, matrix);
      color.copy(this.accent).multiplyScalar(0.62 + this.random() * 0.5);
      this.points.setColorAt(index, color);
    });
    this.points.instanceMatrix.needsUpdate = true;
    this.points.instanceColor.needsUpdate = true;
    this.scene.add(this.points);

    const guidePositions = [];
    const byCoordinate = new Map(positions.map((entry) => [`${entry.i},${entry.j},${entry.k}`, entry.point]));
    for (const { i, j, k, point } of positions) {
      const neighbors = [[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]];
      for (const coordinate of neighbors) {
        const neighbor = byCoordinate.get(coordinate.join(','));
        if (neighbor) guidePositions.push(point.x, point.y, point.z, neighbor.x, neighbor.y, neighbor.z);
      }
    }
    const guideGeometry = new THREE.BufferGeometry();
    guideGeometry.setAttribute('position', new THREE.Float32BufferAttribute(guidePositions, 3));
    this.guides = new THREE.LineSegments(guideGeometry, new THREE.LineBasicMaterial({ color: this.accent, transparent: true, opacity: 0.13, depthWrite: false }));
    this.scene.add(this.guides);

    const origin = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xe8f2ef }));
    this.scene.add(origin);
  }

  addBasis() {
    this.basisGroup = new THREE.Group();
    this.basisLabelPositions = [];
    BASIS.forEach((vector) => {
      const direction = vector.clone().normalize();
      const arrow = new THREE.ArrowHelper(direction, new THREE.Vector3(), 1.65, this.accent.getHex(), 0.18, 0.1);
      arrow.line.material.transparent = true;
      arrow.line.material.opacity = 0.95;
      this.basisGroup.add(arrow);
      this.basisLabelPositions.push(direction.multiplyScalar(1.82));
    });
    this.scene.add(this.basisGroup);
  }

  addWalker() {
    this.walker = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf1f6f3 }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), new THREE.MeshBasicMaterial({ color: this.accent, transparent: true, opacity: 0.16, depthWrite: false }));
    this.walker.add(core, halo);
    this.scene.add(this.walker);
    this.trail = WALK_LABELS.map(() => {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: this.accent, transparent: true, opacity: 0.6 }));
      this.scene.add(marker);
      return marker;
    });
  }

  addLabels() {
    this.labels = LABEL_NAMES.map((name) => {
      const label = document.createElement('span');
      label.className = 'basis-label';
      label.textContent = name;
      label.setAttribute('aria-hidden', 'true');
      this.container.appendChild(label);
      return label;
    });
    this.projected = new THREE.Vector3();
  }

  bindKeyboard() {
    this.canvas.addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', '0', 'Home'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      if (event.key === '0' || event.key === 'Home') {
        this.overview();
        return;
      }
      const offset = this.camera.position.clone().sub(this.controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      if (event.key === 'ArrowLeft') spherical.theta -= 0.12;
      if (event.key === 'ArrowRight') spherical.theta += 0.12;
      if (event.key === 'ArrowUp') spherical.phi = Math.max(0.18, spherical.phi - 0.1);
      if (event.key === 'ArrowDown') spherical.phi = Math.min(Math.PI - 0.18, spherical.phi + 0.1);
      if (event.key === '+' || event.key === '=') spherical.radius = Math.max(4, spherical.radius * 0.88);
      if (event.key === '-' || event.key === '_') spherical.radius = Math.min(18, spherical.radius * 1.12);
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
      this.controls.update();
      this.onCameraChange?.(this);
    });
  }

  setBasis(visible) {
    this.showBasis = visible;
    this.needsRender = true;
    this.basisGroup.visible = visible;
    this.labels.forEach((label) => { label.hidden = !visible; });
  }

  setStep(step) {
    this.step = step;
    this.needsRender = true;
    const walking = step === 1;
    this.walker.visible = walking;
    this.trail.forEach((marker) => { marker.visible = walking && marker.visible; });
    this.guides.material.opacity = step === 1 ? 0.15 : 0.09;
  }

  setCameraFrom(other) {
    this.syncing = true;
    this.camera.position.copy(other.camera.position);
    this.camera.quaternion.copy(other.camera.quaternion);
    this.camera.zoom = other.camera.zoom;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(other.controls.target);
    this.controls.update();
    this.needsRender = true;
    this.syncing = false;
  }

  zoom(direction) {
    const factor = direction === 'in' ? 0.82 : 1.22;
    const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(factor);
    const distance = THREE.MathUtils.clamp(offset.length(), this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(distance);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.onCameraChange?.(this);
  }

  overview() {
    const fit = this.camera.aspect < 1.3 ? 1.28 : 1;
    this.needsRender = true;
    this.camera.position.copy(this.defaultCamera).multiplyScalar(fit);
    this.camera.zoom = 1;
    this.controls.target.set(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.onCameraChange?.(this);
  }

  sample(time) {
    const local = ((time % DURATION) + DURATION) % DURATION;
    const walkingTime = Math.min(local, 6);
    const segment = Math.min(5, Math.floor(walkingTime));
    const fraction = walkingTime >= 6 ? 1 : walkingTime - segment;
    const eased = fraction * fraction * (3 - 2 * fraction);
    this.walker.position.lerpVectors(WALK_PATH[segment], WALK_PATH[segment + 1], eased);
    this.trail.forEach((marker, index) => {
      marker.position.copy(WALK_PATH[index + 1]);
      marker.visible = this.step === 1 && local < 6 && index < segment;
    });
  }

  updateLabels() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.labels.forEach((label, index) => {
      if (!this.showBasis) return;
      this.projected.copy(this.basisLabelPositions[index]).project(this.camera);
      const visible = this.projected.z < 1 && this.projected.z > -1;
      label.style.visibility = visible ? 'visible' : 'hidden';
      const x = (this.projected.x * 0.5 + 0.5) * width;
      const y = (-this.projected.y * 0.5 + 0.5) * height;
      label.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    });
  }

  resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.overview();
  }

  render(time, force = false, animate = false) {
    const cameraChanged = this.controls.update();
    if (!force && !this.needsRender && !cameraChanged && !(animate && this.step === 1)) return;
    this.sample(time);
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
    this.needsRender = false;
  }

  getStats() {
    return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, points: this.points.count };
  }
}
