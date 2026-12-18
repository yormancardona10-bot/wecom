import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { disposeThreeSceneResources } from '../components/games3d/Scene3DContainer';

describe('Escenas 3D: IBL seguro sin WebGLCubeRenderTarget', () => {
  it('reemplaza drei Environment/Lightformer por ProceduralRoomEnvironment en toda la app', () => {
    const files = [
      'src/components/games3d/pbrKit.ts',
      'src/components/games3d/Scene3DContainer.tsx',
      'src/components/three/ThreeStageWrapper.tsx',
    ];

    for (const rel of files) {
      const source = readFileSync(resolve(process.cwd(), rel), 'utf8');
      expect(source).not.toMatch(/WebGLCubeRenderTarget/);
      expect(source).not.toMatch(/<Environment\b/);
      expect(source).not.toMatch(/<Lightformer\b/);
      expect(source).toContain('ProceduralRoomEnvironment');
    }
  });

  it('Scene3DContainer delega la destrucción del renderer a R3F sin gl.dispose() prematuro', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/games3d/Scene3DContainer.tsx'),
      'utf8'
    );
    expect(source).not.toMatch(/gl\.dispose\s*\(/);
    expect(source).not.toMatch(/forceContextLoss/);
  });

  it('RoomEnvironment se construye y libera sus geometrías y materiales sin errores', () => {
    const roomEnv = new RoomEnvironment();
    expect(roomEnv.children.length).toBeGreaterThan(0);
    expect(() => roomEnv.dispose()).not.toThrow();
  });

  it('disposeThreeSceneResources libera geometrías, materiales y texturas de la escena', () => {
    const scene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const material = new THREE.MeshStandardMaterial({ map: texture });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const geoSpy = vi.spyOn(geometry, 'dispose');
    const matSpy = vi.spyOn(material, 'dispose');
    const texSpy = vi.spyOn(texture, 'dispose');

    disposeThreeSceneResources(scene);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(scene.children.length).toBe(0);
  });
});
