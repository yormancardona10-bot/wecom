import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BOWL_INNER_FLOOR_Y,
  PET_EYE_ANCHORS,
  computeFrontEyePosition,
  createEquineHoofGeometry,
  createGoldenArchGeometry,
  createGrassBladeGeometry,
  createHeartGeometry,
  createManeRibbonGeometry,
  createOrganicEar,
  createPetFoodBowlGeometry,
  createSculptedLathe,
  createSculptedStoneGeometry,
  createTaperedLimb,
  getSpeciesDietLayout,
  type PetSpeciesId,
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

  it('soporta colorFn para puntas oscuras de oreja equina y casco apoyado en y = 0', () => {
    const tmp = new THREE.Color();
    const coat = new THREE.Color('#FFFFFF');
    const tip = new THREE.Color('#221D1A');
    const ear = createOrganicEar({
      length: 0.15,
      width: 0.062,
      thickness: 0.017,
      curveBack: 0.013,
      cupDepth: 0.02,
      tipSharpness: 0.48,
      colorFn: (v) => tmp.copy(coat).lerp(tip, THREE.MathUtils.smoothstep(v, 0.64, 0.96)),
    });
    assertValidBufferGeometry(ear.outer);
    expect(ear.outer.attributes.color).toBeDefined();
    ear.outer.dispose();
    ear.inner.dispose();

    const hoof = createEquineHoofGeometry();
    hoof.computeBoundingBox();
    expect(hoof.boundingBox).not.toBeNull();
    expect(hoof.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(hoof.boundingBox!.min.y).toBeLessThanOrEqual(0.01);
    hoof.dispose();

    const ribbon = createManeRibbonGeometry(
      [
        new THREE.Vector3(0, 0.45, 0.1),
        new THREE.Vector3(-0.1, 0.28, 0.08),
        new THREE.Vector3(-0.14, 0.04, 0.12),
      ],
      [0.032, 0.038, 0.003],
      [0.011, 0.01, 0.002]
    );
    assertValidBufferGeometry(ribbon);
    ribbon.dispose();

    const arch = createGoldenArchGeometry();
    assertValidBufferGeometry(arch);
    arch.computeBoundingBox();
    expect(arch.boundingBox!.min.y).toBeLessThanOrEqual(-0.15);
    expect(arch.boundingBox!.max.y).toBeGreaterThan(1.3);
    arch.dispose();
  });

  it('ubica los 2 ojos al frente (z > 0) y los alimentos por encima de BOWL_INNER_FLOOR_Y en las 4 especies', () => {
    const speciesList: PetSpeciesId[] = ['caballo', 'gato', 'perro', 'conejo'];

    const bowl = createPetFoodBowlGeometry();
    assertValidBufferGeometry(bowl);
    bowl.computeBoundingBox();
    expect(bowl.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(bowl.boundingBox!.max.y).toBeGreaterThan(BOWL_INNER_FLOOR_Y);
    bowl.dispose();

    for (const species of speciesList) {
      const anchor = PET_EYE_ANCHORS[species];
      const placement = computeFrontEyePosition(anchor);

      expect(placement.left.x).toBeLessThan(0);
      expect(placement.right.x).toBeGreaterThan(0);
      expect(placement.left.z).toBeGreaterThan(0);
      expect(placement.right.z).toBeGreaterThan(0);
      expect(placement.forwardZ).toBeGreaterThanOrEqual(
        anchor.headRadiusZ * 0.92 + anchor.eyeRadius * 0.15
      );
      expect(Math.abs(anchor.yawAngle)).toBeLessThanOrEqual(0.36);

      const diet = getSpeciesDietLayout(species);
      expect(diet.length).toBeGreaterThanOrEqual(3);
      for (const piece of diet) {
        expect(piece.position[1]).toBeGreaterThan(BOWL_INNER_FLOOR_Y + 0.04);
      }
    }
  });
});

