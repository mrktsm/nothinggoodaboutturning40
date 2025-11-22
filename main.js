import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x667eea);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 0, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector("#app").appendChild(renderer.domElement);

// Orbit controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 4;
controls.maxDistance = 15;
controls.target.set(0, 0, 0); // Center the orbit controls on the postcard

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 5, 5);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.width = 2048;
directionalLight.shadow.mapSize.height = 2048;
scene.add(directionalLight);

const pointLight = new THREE.PointLight(0xffffff, 0.5);
pointLight.position.set(-5, 3, -5);
scene.add(pointLight);

// Texture loader
const textureLoader = new THREE.TextureLoader();
const frontTexture = textureLoader.load("/front.jpg");
const backTexture = textureLoader.load("/back.jpg");

// Postcard dimensions (landscape orientation)
const cardWidth = 4;
const cardHeight = 2.8;

// Create postcard group
const postcardGroup = new THREE.Group();
scene.add(postcardGroup);

// Left page (opens away to reveal inside)
// When closed (180°): Back face (z-) faces camera -> needs BACK texture
// When open (0°): Front face (z+) faces inside -> needs Orange texture
const leftPageGeometry = new THREE.BoxGeometry(cardWidth / 2, cardHeight, 0.02);
const leftPageMaterials = [
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // right edge (spine)
  new THREE.MeshStandardMaterial({ map: backTexture }), // left edge - BACK texture outer edge
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // top
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // bottom
  new THREE.MeshStandardMaterial({ color: 0xff8c69 }), // front face (z+) - orange/pink inside
  new THREE.MeshStandardMaterial({ map: frontTexture }), // back face (z-) - Swapped to FRONT texture
];
const leftPage = new THREE.Mesh(leftPageGeometry, leftPageMaterials);
leftPage.castShadow = true;
leftPage.receiveShadow = true;
leftPage.position.x = -cardWidth / 4; // Position at left half

// Right page (stays fixed)
// When closed: shows FRONT texture facing camera
// When opened: reveals orange/pink blank inside
const rightPageGeometry = new THREE.BoxGeometry(
  cardWidth / 2,
  cardHeight,
  0.02
);
const rightPageMaterials = [
  new THREE.MeshStandardMaterial({ map: backTexture }), // right edge - Swapped to BACK texture
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // left edge (spine)
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // top
  new THREE.MeshStandardMaterial({ color: 0xeeeeee }), // bottom
  new THREE.MeshStandardMaterial({ color: 0xff8c69 }), // back face (z-) - orange/pink inside
  new THREE.MeshStandardMaterial({ map: backTexture }), // front face (z+) - Swapped to BACK texture
];
const rightPage = new THREE.Mesh(rightPageGeometry, rightPageMaterials);
rightPage.castShadow = true;
rightPage.receiveShadow = true;
rightPage.position.x = cardWidth / 4; // Position at right half

// Create pivot for left page at the spine
const leftPagePivot = new THREE.Group();
leftPagePivot.position.x = 0; // Pivot at center (spine)
leftPagePivot.add(leftPage);

postcardGroup.add(leftPagePivot);
postcardGroup.add(rightPage);

// Animation state
let isOpening = false;
let isClosing = false;
let openProgress = 0; // 0 = closed, 1 = fully open
const openSpeed = 0.02;

// Raycaster for click detection
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Handle interaction (click or tap)
function handleInteraction(clientX, clientY) {
  // Calculate mouse position in normalized device coordinates
  mouse.x = (clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(clientY / window.innerHeight) * 2 + 1;

  // Update the picking ray with the camera and mouse position
  raycaster.setFromCamera(mouse, camera);

  // Calculate objects intersecting the picking ray
  const intersects = raycaster.intersectObjects([leftPage, rightPage], true);

  if (intersects.length > 0) {
    // Toggle open/close
    if (openProgress === 0) {
      isOpening = true;
      isClosing = false;
    } else if (openProgress === 1) {
      isClosing = true;
      isOpening = false;
    }
  }
}

// Mouse Click Handler
function onMouseClick(event) {
  // Ignore if it was a drag (handled by OrbitControls usually, but good to be safe)
  handleInteraction(event.clientX, event.clientY);
}

window.addEventListener("click", onMouseClick);

// Touch Handling
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;

window.addEventListener('touchstart', (event) => {
  if (event.touches.length === 1) {
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
    touchStartTime = Date.now();
  }
}, { passive: false });

window.addEventListener('touchend', (event) => {
  // Check if it was a tap (short duration, minimal movement)
  if (event.changedTouches.length === 1) {
    const touchEndX = event.changedTouches[0].clientX;
    const touchEndY = event.changedTouches[0].clientY;
    const touchEndTime = Date.now();

    const dx = touchEndX - touchStartX;
    const dy = touchEndY - touchStartY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const duration = touchEndTime - touchStartTime;

    // If tap was short (< 300ms) and moved less than 10px, treat as click
    if (duration < 300 && distance < 10) {
      handleInteraction(touchEndX, touchEndY);
    }
  }
}, { passive: false });

// Handle window resize
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", onWindowResize);

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  // Handle opening/closing animation
  if (isOpening && openProgress < 1) {
    openProgress += openSpeed;
    if (openProgress >= 1) {
      openProgress = 1;
      isOpening = false;
    }
  } else if (isClosing && openProgress > 0) {
    openProgress -= openSpeed;
    if (openProgress <= 0) {
      openProgress = 0;
      isClosing = false;
    }
  }

  // Apply rotation to left page (opens like a book)
  const maxRotation = Math.PI; // 180 degrees
  // Start at Math.PI (closed) and rotate to 0 (open) - swings the OTHER way
  leftPagePivot.rotation.y = Math.PI - openProgress * maxRotation;

  // Z-offset: Constant offset to simulate page thickness
  // This is the physically correct way to handle a hinge:
  // Both pages are offset 'backwards' by half their thickness relative to the spine.
  const zThicknessOffset = 0.01;

  // Dynamically adjust group position to keep the card centered whether open or closed
  // When closed (0): center is at Right Page Center (shift -width/4)
  // When open (1): center is at Spine (shift 0)
  // This keeps the visual center of the card in the middle of the screen!
  postcardGroup.position.x = (-cardWidth / 4) * (1 - openProgress);

  leftPage.position.z = -zThicknessOffset;
  rightPage.position.z = -zThicknessOffset;

  controls.update();
  renderer.render(scene, camera);

  controls.update();
  renderer.render(scene, camera);
}

animate();
