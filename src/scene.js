import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mulberry32, rotateGhostPoint } from './math.js';

const BACKGROUND = 0x0d1216;
const DURATION = 8;
const DISPLAY_SCALE = 0.26;
const WALK_LABELS = ['+b₁', '+b₂', '+b₃', '−b₁', '−b₂', '−b₃'];
const LABEL_NAMES = ['b₁', 'b₂', 'b₃'];
const LABEL_OFFSETS = [[-22, -18], [24, -18], [-52, 36]];

export function walkReadout(time) {
  const local = ((time % DURATION) + DURATION) % DURATION;
  if (local >= 6) return 'Closed path · back at the origin';
  const index = Math.min(5, Math.floor(local));
  const destination = index + 1;
  return `Whole-number step ${destination}/6 · ${WALK_LABELS[index]}`;
}

export class LatticeView {
  constructor({ canvas, container, accent, seed, basis, symmetry, onCameraChange }) {
    this.canvas = canvas;
    this.container = container;
    this.onCameraChange = onCameraChange;
    this.showBasis = true;
    this.step = 1;
    this.syncing = false;
    this.needsRender = true;
    this.random = mulberry32(seed);
    this.accent = new THREE.Color(accent);
    this.basis = basis.map((vector) => new THREE.Vector3(...vector).multiplyScalar(DISPLAY_SCALE));
    this.symmetry = symmetry;
    this.walkPath = [new THREE.Vector3()];
    const walkVectors = [
      this.basis[0], this.basis[1], this.basis[2],
      this.basis[0].clone().negate(), this.basis[1].clone().negate(), this.basis[2].clone().negate(),
    ];
    for (const vector of walkVectors) this.walkPath.push(this.walkPath[this.walkPath.length - 1].clone().add(vector));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(BACKGROUND);
    this.scene.fog = new THREE.Fog(BACKGROUND, 24, 64);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 140);
    this.defaultCamera = new THREE.Vector3(5.36, 8.7, -2.22);
    this.camera.position.copy(this.defaultCamera);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 36;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.8;
    this.controls.addEventListener('change', () => {
      this.needsRender = true;
      if (!this.syncing && this.onCameraChange) this.onCameraChange(this);
    });
    this.addLighting();
    this.addLattice();
    this.addGhostLattice();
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
      .addScaledVector(this.basis[0], i)
      .addScaledVector(this.basis[1], j)
      .addScaledVector(this.basis[2], k);
  }

  addLattice() {
    const positions = this.symmetry.entries.map(({ coefficients }) => ({
      i: coefficients[0],
      j: coefficients[1],
      k: coefficients[2],
      point: this.latticePosition(...coefficients),
    }));
    const geometry = new THREE.SphereGeometry(0.068, 12, 8);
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

    const ringCanvas = document.createElement('canvas');
    ringCanvas.width = 64;
    ringCanvas.height = 64;
    const ringContext = ringCanvas.getContext('2d');
    ringContext.strokeStyle = '#ffffff';
    ringContext.lineWidth = 7;
    ringContext.beginPath();
    ringContext.arc(32, 32, 23, 0, Math.PI * 2);
    ringContext.stroke();
    const origin = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(ringCanvas),
      color: this.accent,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }));
    origin.scale.set(0.34, 0.34, 1);
    this.scene.add(origin);
  }

  addGhostLattice() {
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.ghostProgress = 0;
    this.ghostComplete = false;
    const geometry = new THREE.SphereGeometry(0.085, 12, 8);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
    this.ghostPoints = new THREE.InstancedMesh(geometry, material, this.symmetry.entries.length);
    this.ghostMatrix = new THREE.Matrix4();
    this.ghostQuaternion = new THREE.Quaternion();
    this.ghostScale = new THREE.Vector3(1, 1, 1);
    this.ghostColor = new THREE.Color();
    this.ghostPoint = new THREE.Vector3();
    this.symmetry.entries.forEach((entry, index) => {
      this.ghostPoint.set(...entry.point).multiplyScalar(DISPLAY_SCALE);
      this.ghostMatrix.makeTranslation(this.ghostPoint.x, this.ghostPoint.y, this.ghostPoint.z);
      this.ghostPoints.setMatrixAt(index, this.ghostMatrix);
      this.ghostPoints.setColorAt(index, this.ghostColor.set(0x91a8aa));
    });
    this.ghostPoints.instanceMatrix.needsUpdate = true;
    this.ghostPoints.instanceColor.needsUpdate = true;
    this.ghostGroup.add(this.ghostPoints);

    const axis = new THREE.Vector3(1, -1, 1).normalize().multiplyScalar(4.3);
    const axisGeometry = new THREE.BufferGeometry().setFromPoints([axis.clone().negate(), axis]);
    const axisLine = new THREE.Line(axisGeometry, new THREE.LineDashedMaterial({ color: this.accent, transparent: true, opacity: 0.42, dashSize: 0.14, gapSize: 0.11 }));
    axisLine.computeLineDistances();
    this.ghostGroup.add(axisLine);
    this.scene.add(this.ghostGroup);
  }

  addBasis() {
    this.basisGroup = new THREE.Group();
    this.basisLabelPositions = [];
    this.basis.forEach((vector) => {
      const direction = vector.clone().normalize();
      const arrow = new THREE.ArrowHelper(direction, new THREE.Vector3(), vector.length(), this.accent.getHex(), 0.16, 0.09);
      arrow.line.material.transparent = true;
      arrow.line.material.opacity = 0.95;
      this.basisGroup.add(arrow);
      this.basisLabelPositions.push(vector.clone().multiplyScalar(1.2));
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
      if (event.key === '+' || event.key === '=') spherical.radius = Math.max(6, spherical.radius * 0.88);
      if (event.key === '-' || event.key === '_') spherical.radius = Math.min(36, spherical.radius * 1.12);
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
    this.guides.material.opacity = step === 1 ? 0.15 : 0.09;
  }

  setGhost(visible) {
    this.ghostGroup.visible = visible;
    if (!visible) {
      this.ghostProgress = 0;
      this.ghostComplete = false;
    }
    this.needsRender = true;
  }

  setGhostProgress(progress, complete = false) {
    this.ghostProgress = progress;
    this.ghostComplete = complete;
    this.symmetry.entries.forEach((entry, index) => {
      const rotated = rotateGhostPoint(entry.point, progress);
      this.ghostPoint.set(...rotated).multiplyScalar(DISPLAY_SCALE);
      this.ghostScale.setScalar(complete ? (entry.match ? 1.38 : 0.62) : 1);
      this.ghostMatrix.compose(this.ghostPoint, this.ghostQuaternion, this.ghostScale);
      this.ghostPoints.setMatrixAt(index, this.ghostMatrix);
      this.ghostPoints.setColorAt(index, this.ghostColor.set(
        complete ? (entry.match ? 0xf3fff8 : 0x53636a) : 0x91a8aa,
      ));
    });
    this.ghostPoints.instanceMatrix.needsUpdate = true;
    this.ghostPoints.instanceColor.needsUpdate = true;
    this.needsRender = true;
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
    const fit = this.camera.aspect < 1.3 ? 1.02 : 1;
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
    this.walker.position.lerpVectors(this.walkPath[segment], this.walkPath[segment + 1], eased);
    const walking = this.step === 1 && !this.ghostGroup.visible;
    this.walker.visible = walking;
    this.trail.forEach((marker, index) => {
      marker.position.copy(this.walkPath[index + 1]);
      marker.visible = walking && local < 6 && index < segment;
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
      const x = (this.projected.x * 0.5 + 0.5) * width + LABEL_OFFSETS[index][0];
      const y = (-this.projected.y * 0.5 + 0.5) * height + LABEL_OFFSETS[index][1];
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
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      points: this.points.count,
      matches: this.symmetry.matches,
      ghostVisible: this.ghostGroup.visible,
      ghostProgress: this.ghostProgress,
      ghostComplete: this.ghostComplete,
      walkerVisible: this.walker.visible,
      visibleTrail: this.trail.filter((marker) => marker.visible).length,
    };
  }
}
