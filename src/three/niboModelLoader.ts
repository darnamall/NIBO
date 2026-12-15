import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Adapter contract allowing the procedural NIBO robot to be swapped seamlessly
 * with an external GLB/GLTF rig later without changing React components or UI logic.
 */
export interface NiboRigAdapter {
  root: THREE.Group;
  headGroup: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  source: 'procedural' | 'gltf';
  mixer?: THREE.AnimationMixer;
  dispose: () => void;
}

export async function loadOptionalNiboGltf(url: string): Promise<THREE.Group | null> {
  return new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      () => resolve(null)
    );
  });
}
