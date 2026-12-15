import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NiboFaceDisplay } from '../three/niboFaceCanvas';
import type { NiboEmotion, RoomLightingId, RoomThemeId } from '../types/nibo';

export type NiboBodyPart = 'head' | 'body' | 'leftHand' | 'rightHand';

export interface NiboViewportProps {
  emotion: NiboEmotion;
  speaking?: boolean;
  bodyColor: string;
  accentColor: string;
  hat: string;
  glasses: string;
  accessory: string;
  outfit: string;
  roomTheme: RoomThemeId;
  roomLighting: RoomLightingId;
  roomFurniture: string[];
  onPartTap?: (part: NiboBodyPart) => void;
  compact?: boolean;
  interactive?: boolean;
  cameraPreset?: 'default' | 'closeup' | 'room';
  className?: string;
}

const _tmpColor = new THREE.Color();

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  grad.addColorStop(0, 'rgba(9, 14, 26, 0.48)');
  grad.addColorStop(0.5, 'rgba(9, 14, 26, 0.18)');
  grad.addColorStop(1, 'rgba(9, 14, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ROOM_PALETTES: Record<
  RoomThemeId,
  { bg: string; floor: string; wall: string; accent: string; rug: string }
> = {
  cozy: { bg: '#E7EDF4', floor: '#C8B39A', wall: '#EEF1F6', accent: '#0891B2', rug: '#CBD5E1' },
  futuristic: { bg: '#D6E2EE', floor: '#DDE6F0', wall: '#E9F0F8', accent: '#06B6D4', rug: '#B6C9DD' },
  gaming: { bg: '#13172B', floor: '#1B213A', wall: '#171C33', accent: '#7C3AED', rug: '#2B2158' },
  space: { bg: '#090E1C', floor: '#1E293B', wall: '#0F172A', accent: '#22D3EE', rug: '#334155' },
  dream: { bg: '#2B1F4A', floor: '#3F2E68', wall: '#312352', accent: '#C4B5FD', rug: '#5B458B' },
};

export function NiboViewport3D({
  emotion,
  speaking = false,
  bodyColor,
  accentColor,
  hat,
  glasses,
  accessory,
  outfit,
  roomTheme,
  roomLighting,
  roomFurniture,
  onPartTap,
  compact = false,
  interactive = true,
  cameraPreset = 'default',
  className = '',
}: NiboViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest props in refs so React updates never rebuild the WebGL context
  const stateRef = useRef({
    emotion,
    speaking,
    bodyColor,
    accentColor,
    hat,
    glasses,
    accessory,
    outfit,
    roomTheme,
    roomLighting,
    roomFurniture,
    onPartTap,
    cameraPreset,
  });

  stateRef.current = {
    emotion,
    speaking,
    bodyColor,
    accentColor,
    hat,
    glasses,
    accessory,
    outfit,
    roomTheme,
    roomLighting,
    roomFurniture,
    onPartTap,
    cameraPreset,
  };

  // Trigger brief tap impulse without recreating scene
  const tapImpulseRef = useRef({ time: -10, part: 'head' as NiboBodyPart });

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);

    const scene = new THREE.Scene();
    const initialPal = ROOM_PALETTES[stateRef.current.roomTheme] || ROOM_PALETTES.cozy;
    scene.background = new THREE.Color(initialPal.bg);
    scene.fog = new THREE.Fog(initialPal.bg, 7.5, 19);

    const camera = new THREE.PerspectiveCamera(compact ? 36 : 38, width / height, 0.1, 45);
    camera.position.set(0, 1.38, compact ? 3.55 : 4.25);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Mandatory studio PBR environment map
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-Point Warm/Cool Studio Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.65);
    keyLight.position.set(3.5, 5.8, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      const d = 4.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x67e8f9, 0.95);
    rimLight.position.set(-3.2, 3.4, -3.5);
    scene.add(rimLight);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.88, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 7.2;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minAzimuthAngle = -Math.PI * 0.55;
    controls.maxAzimuthAngle = Math.PI * 0.55;
    controls.enabled = interactive;
    controls.update();

    let manualOverride = false;
    controls.addEventListener('start', () => {
      manualOverride = true;
    });

    // Materials shared across NIBO character
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: stateRef.current.bodyColor,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.42,
      metalness: 0.72,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.28,
      metalness: 0.78,
    });
    const accentGlowMat = new THREE.MeshStandardMaterial({
      color: stateRef.current.accentColor,
      emissive: stateRef.current.accentColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.1,
    });

    const faceDisplay = new NiboFaceDisplay(renderer.capabilities.getMaxAnisotropy());
    const visorMat = new THREE.MeshPhysicalMaterial({
      map: faceDisplay.texture,
      emissiveMap: faceDisplay.texture,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.88,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    // === ROOM ENVIRONMENT ===
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const floorMat = new THREE.MeshStandardMaterial({ color: initialPal.floor, roughness: 0.72, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: initialPal.wall, roughness: 0.85, metalness: 0.02 });
    const backWall = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 6, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9), wallMat);
    backWall.material.side = THREE.BackSide;
    backWall.position.y = 3;
    roomGroup.add(backWall);

    // Subtle platform ring where NIBO stands
    const daisMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.5, metalness: 0.15 });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.24, 0.06, 48), daisMat);
    dais.position.y = 0.03;
    dais.receiveShadow = true;
    roomGroup.add(dais);

    const daisRing = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.016, 12, 64), accentGlowMat);
    daisRing.rotation.x = Math.PI / 2;
    daisRing.position.y = 0.06;
    roomGroup.add(daisRing);

    // Furniture Props (bottom-center grounded on y = 0)
    const furnRugMat = new THREE.MeshStandardMaterial({ color: initialPal.rug, roughness: 0.95, metalness: 0 });
    const furnRug = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.02, 48), furnRugMat);
    furnRug.position.y = 0.01;
    furnRug.receiveShadow = true;
    roomGroup.add(furnRug);

    const furnPlant = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 24), new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55 }));
    pot.position.y = 0.17;
    pot.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 12), new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.8 }));
    stem.position.y = 0.48;
    const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.65 });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), leafMat);
      leaf.scale.set(1.3, 0.32, 0.72);
      const a = (i / 5) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.16, 0.62 + (i % 2) * 0.09, Math.sin(a) * 0.16);
      leaf.rotation.set(0.25, -a, 0.35);
      leaf.castShadow = true;
      furnPlant.add(leaf);
    }
    furnPlant.add(pot, stem);
    furnPlant.position.set(-1.95, 0, -0.75);
    roomGroup.add(furnPlant);

    const furnLamp = new THREE.Group();
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 24), trimMat);
    lampBase.position.y = 0.03;
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 12), trimMat);
    lampPole.position.y = 0.8;
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.28, 0.32, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: '#FEF3C7', emissive: '#FDE68A', emissiveIntensity: 0.55, roughness: 0.5, side: THREE.DoubleSide })
    );
    lampShade.position.y = 1.58;
    furnLamp.add(lampBase, lampPole, lampShade);
    furnLamp.position.set(1.9, 0, -0.8);
    roomGroup.add(furnLamp);

    const furnShelf = new THREE.Group();
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.62, metalness: 0.2 });
    const shelfBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.32), shelfMat);
    shelfBody.position.y = 0.45;
    shelfBody.castShadow = true;
    furnShelf.add(shelfBody);
    const bookColors = ['#06B6D4', '#7C3AED', '#F8FAFC', '#38BDF8'];
    bookColors.forEach((col, i) => {
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24 + (i % 2) * 0.05, 0.22), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
      book.position.set(-0.26 + i * 0.14, 1.02, 0);
      furnShelf.add(book);
    });
    furnShelf.position.set(-2.2, 0, -1.7);
    furnShelf.rotation.y = 0.45;
    roomGroup.add(furnShelf);

    const furnSpeaker = new THREE.Group();
    const spkBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.32), jointMat);
    spkBody.position.y = 0.31;
    spkBody.castShadow = true;
    const spkWoofer = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 12, 32), accentGlowMat);
    spkWoofer.position.set(0, 0.38, 0.165);
    furnSpeaker.add(spkBody, spkWoofer);
    furnSpeaker.position.set(2.15, 0, -1.4);
    furnSpeaker.rotation.y = -0.5;
    roomGroup.add(furnSpeaker);

    // Space stars instanced mesh (visible in space/dream themes)
    const starGeo = new THREE.SphereGeometry(0.035, 8, 8);
    const starMat = new THREE.MeshBasicMaterial({ color: '#E0F2FE' });
    const stars = new THREE.InstancedMesh(starGeo, starMat, 48);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 1.4 - Math.PI * 0.7;
      const rad = 5.4 + (i % 5) * 0.3;
      dummy.position.set(Math.sin(angle) * rad, 1.2 + (i % 7) * 0.55, -Math.cos(angle) * rad);
      dummy.scale.setScalar(0.5 + (i % 4) * 0.35);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    roomGroup.add(stars);

    // Soft contact shadow directly under NIBO
    const shadowTex = createSoftShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.065;
    scene.add(contactShadow);

    // === NIBO 3D CHARACTER (12+ Sculpted Composite Parts) ===
    const niboRoot = new THREE.Group();
    niboRoot.position.y = 0.06;
    scene.add(niboRoot);

    const hitProxies: THREE.Mesh[] = [];
    const registerHit = (mesh: THREE.Mesh, part: NiboBodyPart) => {
      mesh.userData.niboPart = part;
      hitProxies.push(mesh);
    };

    // Legs & Feet (grounded flush at y = 0 inside niboRoot)
    const makeLeg = (xSign: number) => {
      const leg = new THREE.Group();
      leg.position.set(xSign * 0.21, 0.32, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.14, 12, 20), pearlMat);
      thigh.position.y = -0.1;
      thigh.castShadow = true;
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 16), pearlMat);
      foot.scale.set(1.05, 0.62, 1.4);
      foot.position.set(0, -0.25, 0.045);
      foot.castShadow = true;
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.03, 20), jointMat);
      sole.scale.set(1.0, 1, 1.35);
      sole.position.set(0, -0.305, 0.045);
      leg.add(thigh, foot, sole);
      return leg;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    niboRoot.add(leftLeg, rightLeg);

    // Torso Group
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.62;
    niboRoot.add(bodyGroup);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.38, 36, 28), pearlMat);
    torso.scale.set(1.02, 1.06, 0.92);
    torso.castShadow = true;
    torso.receiveShadow = true;
    registerHit(torso, 'body');
    bodyGroup.add(torso);

    // Chest bezel & glowing heart core
    const chestRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 12, 32), trimMat);
    chestRing.position.set(0, 0.06, 0.32);
    bodyGroup.add(chestRing);
    const chestCore = new THREE.Mesh(new THREE.CircleGeometry(0.098, 28), accentGlowMat);
    chestCore.position.set(0, 0.06, 0.325);
    bodyGroup.add(chestCore);

    // Neck collar joint
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 24), jointMat);
    neck.position.y = 0.38;
    bodyGroup.add(neck);

    // Arms & Hands
    const makeArm = (xSign: number) => {
      const arm = new THREE.Group();
      arm.position.set(xSign * 0.43, 0.18, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.078, 18, 16), jointMat);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.22, 12, 20), pearlMat);
      sleeve.position.set(xSign * 0.04, -0.17, 0);
      sleeve.rotation.z = xSign * 0.2;
      sleeve.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), trimMat);
      hand.position.set(xSign * 0.08, -0.34, 0.02);
      hand.castShadow = true;
      registerHit(hand, xSign < 0 ? 'leftHand' : 'rightHand');
      registerHit(sleeve, xSign < 0 ? 'leftHand' : 'rightHand');
      arm.add(shoulder, sleeve, hand);
      return arm;
    };
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    bodyGroup.add(leftArm, rightArm);

    // Head Group
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.66;
    bodyGroup.add(headGroup);

    const headShell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 40, 32), pearlMat);
    headShell.scale.set(1.16, 0.96, 1.0);
    headShell.castShadow = true;
    headShell.receiveShadow = true;
    registerHit(headShell, 'head');
    headGroup.add(headShell);

    // Rounded dark visor glass housing on front of head
    const visorBezel = new THREE.Mesh(new THREE.SphereGeometry(0.42, 36, 28, -Math.PI * 0.29, Math.PI * 0.58, Math.PI * 0.28, Math.PI * 0.44), trimMat);
    visorBezel.scale.set(1.16, 0.96, 1.02);
    visorBezel.rotation.y = Math.PI * 0.5;
    headGroup.add(visorBezel);

    const visorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.44),
      visorMat
    );
    visorScreen.position.set(0, 0.02, 0.465);
    registerHit(visorScreen, 'head');
    headGroup.add(visorScreen);

    // Ear pods with glowing rings
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 24), pearlMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.54, 0.02, 0);
      ear.castShadow = true;
      headGroup.add(ear);

      const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.015, 10, 28), accentGlowMat);
      earRing.rotation.y = Math.PI / 2;
      earRing.position.set(side * 0.585, 0.02, 0);
      headGroup.add(earRing);

      // Cute twin antenna
      const antStick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 10), trimMat);
      antStick.position.set(side * 0.3, 0.44, -0.02);
      antStick.rotation.z = -side * 0.32;
      headGroup.add(antStick);
      const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 14), accentGlowMat);
      antTip.position.set(side * 0.34, 0.54, -0.02);
      headGroup.add(antTip);
    });

    // === COSMETIC ATTACHMENTS ===
    // Hats
    const hatCapCyan = new THREE.Group();
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.55 }));
    capDome.scale.set(1.12, 0.9, 1.0);
    capDome.position.y = 0.09;
    const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.03, 24), new THREE.MeshStandardMaterial({ color: '#0891B2', roughness: 0.5 }));
    capBrim.position.set(0, 0.27, 0.36);
    capBrim.rotation.x = 0.14;
    hatCapCyan.add(capDome, capBrim);
    headGroup.add(hatCapCyan);

    const hatBeanie = new THREE.Group();
    const beanieMesh = new THREE.Mesh(new THREE.SphereGeometry(0.47, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: '#1E3A5F', roughness: 0.88 }));
    beanieMesh.scale.set(1.1, 0.95, 1.0);
    beanieMesh.position.y = 0.07;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 16), new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.92 }));
    pom.position.y = 0.54;
    hatBeanie.add(beanieMesh, pom);
    headGroup.add(hatBeanie);

    const hatCrown = new THREE.Group();
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 12), new THREE.MeshStandardMaterial({ color: '#EAB308', metalness: 0.85, roughness: 0.2 }));
    crownBand.position.y = 0.47;
    hatCrown.add(crownBand);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.85, roughness: 0.18 }));
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.19, 0.58, Math.sin(a) * 0.19);
      hatCrown.add(spike);
    }
    headGroup.add(hatCrown);

    const hatHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 12, 36), new THREE.MeshStandardMaterial({ color: '#C4B5FD', emissive: '#A78BFA', emissiveIntensity: 1.6, roughness: 0.2 }));
    hatHalo.rotation.x = Math.PI / 2;
    hatHalo.position.y = 0.62;
    headGroup.add(hatHalo);

    // Glasses
    const makeGlasses = (color: string, lensOpacity: number, tinted = false) => {
      const g = new THREE.Group();
      const frameMat = new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.22 });
      const lensMat = new THREE.MeshPhysicalMaterial({ color: tinted ? '#0F172A' : '#E0F2FE', transparent: true, opacity: lensOpacity, roughness: 0.1 });
      if (tinted) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.04), lensMat);
        bar.position.set(0, 0.05, 0.49);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.028, 0.05), frameMat);
        rim.position.set(0, 0.14, 0.49);
        g.add(bar, rim);
      } else {
        [-0.175, 0.175].forEach((ox) => {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 12, 28), frameMat);
          r.position.set(ox, 0.045, 0.495);
          const l = new THREE.Mesh(new THREE.CircleGeometry(0.108, 24), lensMat);
          l.position.set(ox, 0.045, 0.493);
          g.add(r, l);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.02), frameMat);
        bridge.position.set(0, 0.05, 0.495);
        g.add(bridge);
      }
      return g;
    };
    const glassesRound = makeGlasses('#CBD5E1', 0.15, false);
    const glassesVisor = makeGlasses('#0F172A', 0.72, true);
    const glassesCyber = makeGlasses('#7C3AED', 0.35, true);
    headGroup.add(glassesRound, glassesVisor, glassesCyber);

    // Accessories
    const accScarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.058, 12, 32), new THREE.MeshStandardMaterial({ color: '#06B6D4', roughness: 0.85 }));
    accScarf.rotation.x = Math.PI / 2;
    accScarf.position.y = 0.36;
    bodyGroup.add(accScarf);

    const accBowtie = new THREE.Group();
    const bowMat = new THREE.MeshStandardMaterial({ color: '#7C3AED', roughness: 0.5 });
    const bLeft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 12), bowMat);
    bLeft.rotation.z = -Math.PI / 2;
    bLeft.position.set(-0.075, 0.28, 0.31);
    const bRight = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 12), bowMat);
    bRight.rotation.z = Math.PI / 2;
    bRight.position.set(0.075, 0.28, 0.31);
    const bMid = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), bowMat);
    bMid.position.set(0, 0.28, 0.32);
    accBowtie.add(bLeft, bRight, bMid);
    bodyGroup.add(accBowtie);

    const accPack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.2), new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.4, metalness: 0.6 }));
    accPack.position.set(0, 0.05, -0.34);
    bodyGroup.add(accPack);

    const accWings = new THREE.Group();
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 4), new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#06B6D4', emissiveIntensity: 0.35, roughness: 0.25 }));
      wing.scale.set(0.35, 1, 1);
      wing.position.set(side * 0.4, 0.12, -0.28);
      wing.rotation.set(0.35, side * -0.45, -side * 0.6);
      accWings.add(wing);
    });
    bodyGroup.add(accWings);

    // Outfits
    const outfitVest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 20, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }));
    outfitVest.scale.set(1.03, 1.0, 0.94);
    bodyGroup.add(outfitVest);

    const outfitSuit = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 12, 32), new THREE.MeshStandardMaterial({ color: '#06B6D4', metalness: 0.7, roughness: 0.25 }));
    outfitSuit.rotation.x = Math.PI / 2;
    outfitSuit.position.y = -0.08;
    bodyGroup.add(outfitSuit);

    const outfitCape = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.78, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7), new THREE.MeshStandardMaterial({ color: '#6D28D9', roughness: 0.7, side: THREE.DoubleSide }));
    outfitCape.position.set(0, -0.05, -0.18);
    outfitCape.rotation.x = 0.22;
    bodyGroup.add(outfitCape);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for body-part tap interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return; // user orbited
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitProxies, false);
      if (hits.length > 0) {
        const part = hits[0].object.userData.niboPart as NiboBodyPart | undefined;
        if (part) {
          tapImpulseRef.current = { time: elapsed, part };
          stateRef.current.onPartTap?.(part);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Resize observer
    const ro = new ResizeObserver(() => {
      const nw = Math.max(1, mount.clientWidth);
      const nh = Math.max(1, mount.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(mount);

    // Animation loop (paced via afterDraw on software WebGL)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextBlink = 2.6;
    let blinkProgress = 0;
    let lastAppliedRoom: RoomThemeId | '' = '';
    let lastPreset = stateRef.current.cameraPreset;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function applyDynamicState() {
      const s = stateRef.current;

      // Body & accent colors
      _tmpColor.set(s.bodyColor || '#F4F6FA');
      pearlMat.color.lerp(_tmpColor, 0.25);
      _tmpColor.set(s.accentColor || '#06B6D4');
      accentGlowMat.color.lerp(_tmpColor, 0.25);
      accentGlowMat.emissive.lerp(_tmpColor, 0.25);

      // Cosmetic visibility
      hatCapCyan.visible = s.hat === 'cap_cyan';
      hatBeanie.visible = s.hat === 'beanie_navy';
      hatCrown.visible = s.hat === 'crown_gold';
      hatHalo.visible = s.hat === 'astro_halo';

      glassesRound.visible = s.glasses === 'round_silver';
      glassesVisor.visible = s.glasses === 'visor_shade';
      glassesCyber.visible = s.glasses === 'cyber_frames';

      accScarf.visible = s.accessory === 'scarf_cyan';
      accBowtie.visible = s.accessory === 'bowtie_purple';
      accPack.visible = s.accessory === 'mini_backpack';
      accWings.visible = s.accessory === 'wing_fins';

      outfitVest.visible = s.outfit === 'hoodie_vest';
      outfitSuit.visible = s.outfit === 'space_suit';
      outfitCape.visible = s.outfit === 'dream_cape';

      // Furniture visibility
      furnPlant.visible = s.roomFurniture.includes('plant');
      furnLamp.visible = s.roomFurniture.includes('lamp');
      furnShelf.visible = s.roomFurniture.includes('bookshelf');
      furnRug.visible = s.roomFurniture.includes('rug');
      furnSpeaker.visible = s.roomFurniture.includes('cube_speaker');

      // Room palette
      if (lastAppliedRoom !== s.roomTheme) {
        lastAppliedRoom = s.roomTheme;
        const pal = ROOM_PALETTES[s.roomTheme] || ROOM_PALETTES.cozy;
        (scene.background as THREE.Color).set(pal.bg);
        if (scene.fog instanceof THREE.Fog) scene.fog.color.set(pal.bg);
        floorMat.color.set(pal.floor);
        wallMat.color.set(pal.wall);
        furnRugMat.color.set(pal.rug);
        stars.visible = s.roomTheme === 'space' || s.roomTheme === 'dream';
      }

      // Room lighting mood
      if (s.roomLighting === 'warm') {
        keyLight.color.set('#FFF2D6');
        keyLight.intensity = 1.6;
        rimLight.color.set('#67E8F9');
        rimLight.intensity = 0.8;
        hemiLight.intensity = 0.85;
      } else if (s.roomLighting === 'cool') {
        keyLight.color.set('#E0F2FE');
        keyLight.intensity = 1.5;
        rimLight.color.set('#38BDF8');
        rimLight.intensity = 1.05;
        hemiLight.intensity = 0.9;
      } else if (s.roomLighting === 'twilight') {
        keyLight.color.set('#DDD6FE');
        keyLight.intensity = 1.05;
        rimLight.color.set('#22D3EE');
        rimLight.intensity = 1.25;
        hemiLight.intensity = 0.62;
      } else {
        keyLight.color.set('#FFFFFF');
        keyLight.intensity = 1.8;
        rimLight.color.set('#A78BFA');
        rimLight.intensity = 0.9;
        hemiLight.intensity = 0.95;
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const s = stateRef.current;
      applyDynamicState();

      // Blinking rhythm
      if (elapsed >= nextBlink) {
        blinkProgress += dt * 9;
        if (blinkProgress >= Math.PI) {
          blinkProgress = 0;
          nextBlink = elapsed + 2.5 + Math.random() * 2.8;
        }
      }
      const eyeOpen = s.emotion === 'sleeping' ? 0.1 : Math.max(0.08, 1 - Math.sin(blinkProgress));
      const lookX = s.emotion === 'curious' ? Math.sin(elapsed * 0.9) * 0.6 : Math.sin(elapsed * 0.55) * 0.25;
      const lookY = s.emotion === 'thinking' ? -0.4 : 0;
      const mouthLevel =
        s.speaking || s.emotion === 'speaking'
          ? 0.25 + Math.abs(Math.sin(elapsed * 14)) * 0.55 + Math.abs(Math.cos(elapsed * 9)) * 0.2
          : 0;

      faceDisplay.draw(s.emotion, s.accentColor || '#22D3EE', eyeOpen, lookX, lookY, mouthLevel);

      // Character animation kinematics
      const tapAge = elapsed - tapImpulseRef.current.time;
      const tapBounce = tapAge >= 0 && tapAge < 0.6 ? Math.sin((tapAge / 0.6) * Math.PI) : 0;

      let targetBodyY = 0.62 + Math.sin(elapsed * 2.2) * 0.025 + tapBounce * 0.12;
      let targetHeadX = Math.sin(elapsed * 1.1) * 0.04;
      let targetHeadY = Math.sin(elapsed * 0.65) * 0.08;
      let targetHeadZ = 0;
      let targetLeftArmZ = -0.18 - Math.sin(elapsed * 2.0) * 0.06;
      let targetRightArmZ = 0.18 + Math.sin(elapsed * 2.0) * 0.06;
      let targetLeftArmX = 0;
      let targetRightArmX = 0;
      let targetBodyRotY = Math.sin(elapsed * 0.45) * 0.08;

      if (s.emotion === 'dancing') {
        targetBodyY = 0.66 + Math.abs(Math.sin(elapsed * 7)) * 0.12;
        targetBodyRotY = Math.sin(elapsed * 3.5) * 0.42;
        targetHeadZ = Math.sin(elapsed * 7) * 0.16;
        targetLeftArmZ = -0.85 - Math.sin(elapsed * 7) * 0.45;
        targetRightArmZ = 0.85 + Math.sin(elapsed * 7) * 0.45;
        leftLeg.rotation.x = Math.sin(elapsed * 7) * 0.25;
        rightLeg.rotation.x = -Math.sin(elapsed * 7) * 0.25;
      } else if (s.emotion === 'excited' || s.emotion === 'laughing') {
        targetBodyY = 0.65 + Math.abs(Math.sin(elapsed * 6.2)) * 0.08;
        targetLeftArmZ = -0.95 - Math.sin(elapsed * 8) * 0.2;
        targetRightArmZ = 0.95 + Math.sin(elapsed * 8) * 0.2;
        targetHeadX = Math.sin(elapsed * 8) * 0.08;
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, dt);
      } else if (s.emotion === 'sleeping') {
        targetBodyY = 0.59 + Math.sin(elapsed * 1.1) * 0.014;
        targetHeadX = 0.22;
        targetHeadZ = 0.14;
        targetLeftArmZ = -0.05;
        targetRightArmZ = 0.05;
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 6, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 6, dt);
      } else if (s.emotion === 'curious' || s.emotion === 'listening') {
        targetHeadZ = 0.19;
        targetHeadX = -0.06;
        targetRightArmZ = 0.36;
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, dt);
      } else if (s.emotion === 'speaking' || s.speaking) {
        targetHeadX = Math.sin(elapsed * 4.5) * 0.06;
        targetRightArmX = -0.45 + Math.sin(elapsed * 5.2) * 0.22;
        targetLeftArmX = -0.22 + Math.cos(elapsed * 4.2) * 0.15;
      } else if (s.emotion === 'sad') {
        targetBodyY = 0.59;
        targetHeadX = 0.2;
        targetLeftArmZ = -0.06;
        targetRightArmZ = 0.06;
      } else if (s.emotion === 'surprised') {
        targetBodyY = 0.68;
        targetLeftArmZ = -1.1;
        targetRightArmZ = 1.1;
        targetHeadX = -0.12;
      } else {
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, dt);
      }

      if (tapBounce > 0.05) {
        if (tapImpulseRef.current.part === 'leftHand') targetLeftArmZ = -1.25;
        if (tapImpulseRef.current.part === 'rightHand') targetRightArmZ = 1.25;
        if (tapImpulseRef.current.part === 'head') targetHeadZ = 0.28;
      }

      bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, targetBodyY, 9, dt);
      bodyGroup.rotation.y = THREE.MathUtils.damp(bodyGroup.rotation.y, targetBodyRotY, 6, dt);
      headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetHeadX, 8, dt);
      headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadY, 8, dt);
      headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, targetHeadZ, 8, dt);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, targetLeftArmZ, 8, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, targetRightArmZ, 8, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, targetLeftArmX, 8, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, targetRightArmX, 8, dt);
      hatHalo.rotation.z += dt * 0.8;

      // Smooth camera preset transitions
      if (s.cameraPreset !== lastPreset) {
        lastPreset = s.cameraPreset;
        manualOverride = false;
      }
      if (!manualOverride) {
        const destZ = s.cameraPreset === 'closeup' ? 2.75 : s.cameraPreset === 'room' ? 5.6 : compact ? 3.55 : 4.25;
        const destY = s.cameraPreset === 'closeup' ? 1.48 : s.cameraPreset === 'room' ? 2.05 : 1.38;
        camera.position.z = THREE.MathUtils.damp(camera.position.z, destZ, 4, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, destY, 4, dt);
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      faceDisplay.dispose();
      shadowTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [compact, interactive]);

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      <div ref={containerRef} className="w-full h-full" aria-label="Interactive 3D NIBO companion" />
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090E1A]/90 text-white p-6 text-center">
          <p className="font-display text-lg font-semibold">3D display paused</p>
          <p className="text-sm text-slate-300 mt-1">WebGL context is recovering. NIBO will reappear shortly.</p>
        </div>
      )}
    </div>
  );
}
