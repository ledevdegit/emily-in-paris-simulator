import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const modal = document.querySelector('#viewer-modal');
const container = document.querySelector('#viewer-canvas');
const modelSelect = document.querySelector('#model-select');
const viewerStatus = document.querySelector('#viewer-status');
const closeButton = document.querySelector('#close-viewer');

let renderer;
let scene;
let camera;
let controls;
let currentModel;
let animationFrame = null;
let loadRequest = 0;
let manifest;
let resizeObserver;

function disposeObject(object) {
  object.traverse((child) => {
    child.geometry?.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value?.isTexture) value.dispose();
      }
      material.dispose();
    }
  });
}

function clearModel() {
  if (!currentModel || !scene) return;
  scene.remove(currentModel);
  disposeObject(currentModel);
  currentModel = null;
}

function render() {
  if (!renderer || !scene || !camera) return;
  controls.update();
  renderer.render(scene, camera);
  animationFrame = requestAnimationFrame(render);
}

function resize() {
  if (!renderer || !camera || !container) return;
  const width = container.clientWidth || 640;
  const height = container.clientHeight || 360;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function initializeViewer() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.append(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9eee8');
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10000);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x53605a, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(150, 250, 180);
  scene.add(sun);

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();
  render();
}

async function loadModel(item) {
  const request = ++loadRequest;
  viewerStatus.textContent = `Chargement de ${item.name}…`;
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('./node_modules/three/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);

  try {
    const gltf = await loader.loadAsync(item.file.replace(/^\//, ''));
    if (request !== loadRequest) {
      disposeObject(gltf.scene);
      draco.dispose();
      return;
    }
    clearModel();
    currentModel = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(currentModel);
    const center = bounds.getCenter(new THREE.Vector3());
    currentModel.position.sub(center);
    scene.add(currentModel);

    const size = bounds.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z, 1);
    camera.position.set(maxDimension * 0.75, maxDimension * 0.45, maxDimension * 0.75);
    camera.near = Math.max(0.05, maxDimension / 1000);
    camera.far = maxDimension * 100;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.update();
    viewerStatus.textContent = `${item.name} · hauteur de référence ${item.height} m · model original Atlas`;
    draco.dispose();
  } catch (error) {
    if (request === loadRequest) viewerStatus.textContent = `Impossible de charger ${item.name}: ${error.message}`;
    draco.dispose();
  }
}

async function openViewer() {
  modal.hidden = false;
  try {
    if (!manifest) {
      const response = await fetch('models/landmarks.json');
      if (!response.ok) throw new Error('Manifeste des models introuvable');
      manifest = await response.json();
      modelSelect.replaceChildren();
      for (const item of manifest) {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.name;
        modelSelect.append(option);
      }
    }
    initializeViewer();
    const selected = manifest.find((item) => item.id === modelSelect.value) ?? manifest[0];
    modelSelect.value = selected.id;
    await loadModel(selected);
  } catch (error) {
    viewerStatus.textContent = error.message;
  }
}

function closeViewer() {
  modal.hidden = true;
  loadRequest += 1;
  if (animationFrame !== null) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  clearModel();
  resizeObserver?.disconnect();
  controls?.dispose();
  renderer?.dispose();
  renderer?.domElement.remove();
  renderer = null;
  scene = null;
  camera = null;
  controls = null;
  resizeObserver = null;
}

closeButton?.addEventListener('click', closeViewer);
modal?.addEventListener('click', (event) => {
  if (event.target === modal) closeViewer();
});
modelSelect?.addEventListener('change', () => {
  const item = manifest?.find((entry) => entry.id === modelSelect.value);
  if (item) loadModel(item);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.hidden) closeViewer();
});

export { openViewer, closeViewer };
