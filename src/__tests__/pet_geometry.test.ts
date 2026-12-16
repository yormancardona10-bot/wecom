import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  createEquineHoofGeometry,
  createGrassBladeGeometry,
  createHeartGeometry,
  createOrganicEar,
  createSculptedLathe,
  createSculptedStoneGeometry,
  createTaperedLimb,
} from '../components/games3d/petGeometry';

function assertValidBufferGeometry(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  expect(pos).toBeDefined();
  expect(pos.count).toBeGreaterThan(0);

  for (let i = 0; i < pos.count; i++) {
    expect(Number.isFinite(pos.getX(i))).toBe(true);
    expect(Number.isFinite(pos.getY(i))).toBe(true);
    expect(Number.isFinite(pos.getZ(i))).toBe(true);
  }

  const normal = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (normal) {
    for (let i = 0; i < normal.count; i++) {
      expect(Number.isFinite(normal.getX(i))).toBe(true);
      expect(Number.isFinite(normal.getY(i))).toBe(true);
      expect(Number.isFinite(normal.getZ(i))).toBe(true);
    }
  }

  const tangent = geo.attributes.tangent as THREE.BufferAttribute | undefined;
  if (tangent) {
    for (let i = 0; i < tangent.count; i++) {
      expect(Number.isFinite(tangent.getX(i))).toBe(true);
      expect(Number.isFinite(tangent.getY(i))).toBe(true);
      expect(Number.isFinite(tangent.getZ(i))).toBe(true);
      expect(Number.isFinite(tangent.getW(i))).toBe(true);
    }
  }
}

describe('petGeometry sculpted builders', () => {
  it('genera extremidades orgánicas válidas sin NaN ni vértices degenerados', () => {
    const limb = createTaperedLimb(
      [
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(0, 0.25, 0.04),
        new THREE.Vector3(0, 0, 0),
      ],
      [0.09, 0.06, 0.04],
      16,
      20,
      {
        aspectFn: (t) => [1 - t * 0.1, 1 + t * 0.08],
        colorFn: (t) => new THREE.Color().setRGB(0.6 - t * 0.2, 0.3, 0.15),
      }
    );

    assertValidBufferGeometry(limb);
    expect(limb.attributes.color).toBeDefined();
    expect(limb.attributes.tangent).toBeDefined();
    limb.dispose();
  });

  it('genera volúmenes Lathe esculpidos, orejas cóncavas, cascos y entorno natural', () => {
    const torso = createSculptedLathe(
      [
        [0, 0],
        [0.18, 0.08],
        [0.24, 0.28],
        [0.14, 0.48],
        [0, 0.54],
      ],
      48,
      (pos) => {
        pos.z *= 1.15;
      }
    );
    assertValidBufferGeometry(torso);
    torso.dispose();

    const ear = createOrganicEar({ length: 0.2, width: 0.11, thickness: 0.015 });
    assertValidBufferGeometry(ear.outer);
    assertValidBufferGeometry(ear.inner);
    ear.outer.dispose();
    ear.inner.dispose();

    const hoof = createEquineHoofGeometry();
    assertValidBufferGeometry(hoof);
    hoof.dispose();

    const grass = createGrassBladeGeometry();
    assertValidBufferGeometry(grass);
    grass.dispose();

    const stone = createSculptedStoneGeometry(42, 0.12);
    assertValidBufferGeometry(stone);
    stone.dispose();

    const heart = createHeartGeometry();
    assertValidBufferGeometry(heart);
    heart.dispose();
  });
});
