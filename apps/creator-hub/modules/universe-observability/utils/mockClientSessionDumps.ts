import {
  CLIENT_SESSION_MAX_FRAMES_PER_SECOND,
  type ClientSessionMemorySection,
  type ClientSessionMicroprofilerFrame,
} from '../types/ClientSessionDump';
import { MILLISECONDS_PER_SECOND } from './clientSessionFormatters';

// TODO: Delete this module once the MicroProfiler and memory dump endpoints are available.

const MICROPROFILER_SEED_SALT = 1_597_463_007;
const MEMORY_SEED_SALT = 625_341_585;
const MULBERRY32_INCREMENT = 1_831_565_813;
const UINT32_RANGE = 4_294_967_296;

// Most seconds render close to a full 60 frames; a minority degrade, and a few nearly freeze.
const HITCH_SECOND_PROBABILITY = 0.08;
const DEGRADED_SECOND_PROBABILITY = 0.2;
const HITCH_MAX_FRAMES = 10;
const DEGRADED_MIN_FRAMES = 10;
const HEALTHY_MIN_FRAMES = 45;
const FRAME_WEIGHT_MIN = 0.7;
const FRAME_WEIGHT_RANGE = 0.6;
const SPIKE_FRAME_PROBABILITY = 0.05;
const SPIKE_MIN_MULTIPLIER = 3;
const SPIKE_MULTIPLIER_RANGE = 3;

const OPTIONAL_SECTION_PROBABILITY = 0.75;
const CHILD_SECTION_PROBABILITY = 0.8;
// Memory drifts over tens of seconds instead of jumping, with a little per-second noise on top.
const MEMORY_DRIFT_AMPLITUDE = 0.25;
const MEMORY_DRIFT_PERIOD_SECONDS = 45;
const MEMORY_NOISE_MIN = 0.9;
const MEMORY_NOISE_RANGE = 0.2;

type MockMemorySectionSpec = {
  readonly id: string;
  readonly name: string;
  readonly isAlwaysPresent?: boolean;
} & (
  | { readonly baseMegabytes: number; readonly children?: never }
  | {
      readonly baseMegabytes?: never;
      readonly children: ReadonlyArray<{
        readonly id: string;
        readonly name: string;
        readonly baseMegabytes: number;
      }>;
    }
);

// Names follow the Developer Console memory categories so the mock reads like a real dump.
const MOCK_MEMORY_SECTIONS: readonly MockMemorySectionSpec[] = [
  { id: 'internal', name: 'Internal', baseMegabytes: 120, isAlwaysPresent: true },
  { id: 'instances', name: 'Instances', baseMegabytes: 40, isAlwaysPresent: true },
  { id: 'lua-heap', name: 'LuaHeap', baseMegabytes: 60, isAlwaysPresent: true },
  {
    id: 'graphics',
    name: 'Graphics',
    children: [
      { id: 'graphics-texture', name: 'GraphicsTexture', baseMegabytes: 90 },
      { id: 'graphics-mesh-parts', name: 'GraphicsMeshParts', baseMegabytes: 45 },
      { id: 'graphics-terrain', name: 'GraphicsTerrain', baseMegabytes: 30 },
      { id: 'graphics-particles', name: 'GraphicsParticles', baseMegabytes: 10 },
    ],
  },
  {
    id: 'physics',
    name: 'Physics',
    children: [
      { id: 'physics-parts', name: 'PhysicsParts', baseMegabytes: 25 },
      { id: 'physics-collision', name: 'PhysicsCollision', baseMegabytes: 20 },
    ],
  },
  {
    id: 'audio',
    name: 'Audio',
    children: [
      { id: 'sounds', name: 'Sounds', baseMegabytes: 18 },
      { id: 'streaming-sounds', name: 'StreamingSounds', baseMegabytes: 8 },
    ],
  },
  { id: 'terrain-voxels', name: 'TerrainVoxels', baseMegabytes: 35 },
  { id: 'gui', name: 'Gui', baseMegabytes: 14 },
  { id: 'animation', name: 'Animation', baseMegabytes: 12 },
  { id: 'navigation', name: 'Navigation', baseMegabytes: 6 },
];

/** mulberry32: a small deterministic PRNG, so the same second always produces the same dump. */
const createSeededRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + MULBERRY32_INCREMENT) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  };
};

const getSecondIndex = (timestampMs: number): number =>
  Math.floor(timestampMs / MILLISECONDS_PER_SECOND);

const randomInteger = (random: () => number, min: number, max: number): number =>
  min + Math.floor(random() * (max - min + 1));

const roundToHundredths = (value: number): number => Math.round(value * 100) / 100;

const getMockFrameCount = (random: () => number): number => {
  const roll = random();
  if (roll < HITCH_SECOND_PROBABILITY) {
    return randomInteger(random, 0, HITCH_MAX_FRAMES);
  }
  if (roll < HITCH_SECOND_PROBABILITY + DEGRADED_SECOND_PROBABILITY) {
    return randomInteger(random, DEGRADED_MIN_FRAMES, HEALTHY_MIN_FRAMES);
  }
  return randomInteger(random, HEALTHY_MIN_FRAMES, CLIENT_SESSION_MAX_FRAMES_PER_SECOND);
};

/**
 * Frames rendered during the second containing `timestampMs`: between 0 and 60 of them, whose
 * durations share that second, with the occasional spike.
 */
export const getMockMicroprofilerFrames = (
  timestampMs: number,
): ClientSessionMicroprofilerFrame[] => {
  const random = createSeededRandom(getSecondIndex(timestampMs) ^ MICROPROFILER_SEED_SALT);
  const frameCount = getMockFrameCount(random);
  const weights = Array.from({ length: frameCount }, () => {
    const weight = FRAME_WEIGHT_MIN + random() * FRAME_WEIGHT_RANGE;
    return random() < SPIKE_FRAME_PROBABILITY
      ? weight * (SPIKE_MIN_MULTIPLIER + random() * SPIKE_MULTIPLIER_RANGE)
      : weight;
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  return weights.map((weight, index) => ({
    frameNumber: index + 1,
    durationMilliseconds: roundToHundredths((weight / totalWeight) * MILLISECONDS_PER_SECOND),
  }));
};

const getMockMegabytes = (
  random: () => number,
  baseMegabytes: number,
  secondIndex: number,
  sectionIndex: number,
): number => {
  const drift =
    1 +
    MEMORY_DRIFT_AMPLITUDE *
      Math.sin((2 * Math.PI * secondIndex) / MEMORY_DRIFT_PERIOD_SECONDS + sectionIndex);
  const noise = MEMORY_NOISE_MIN + random() * MEMORY_NOISE_RANGE;
  return roundToHundredths(baseMegabytes * drift * noise);
};

/**
 * Memory sections reported during the second containing `timestampMs`. Which optional sections
 * and subsections appear changes from second to second, and their sizes drift over time.
 */
export const getMockMemorySections = (timestampMs: number): ClientSessionMemorySection[] => {
  const secondIndex = getSecondIndex(timestampMs);
  const random = createSeededRandom(secondIndex ^ MEMORY_SEED_SALT);
  const sections: ClientSessionMemorySection[] = [];

  MOCK_MEMORY_SECTIONS.forEach((spec, sectionIndex) => {
    if (!spec.isAlwaysPresent && random() >= OPTIONAL_SECTION_PROBABILITY) {
      return;
    }
    if (!spec.children) {
      sections.push({
        id: spec.id,
        name: spec.name,
        megabytes: getMockMegabytes(random, spec.baseMegabytes, secondIndex, sectionIndex),
      });
      return;
    }

    const children = spec.children.flatMap((child, childIndex) =>
      random() < CHILD_SECTION_PROBABILITY
        ? [
            {
              id: child.id,
              name: child.name,
              parentId: spec.id,
              megabytes: getMockMegabytes(
                random,
                child.baseMegabytes,
                secondIndex,
                sectionIndex + childIndex,
              ),
            },
          ]
        : [],
    );
    if (children.length === 0) {
      return;
    }
    sections.push(
      {
        id: spec.id,
        name: spec.name,
        megabytes: roundToHundredths(children.reduce((sum, { megabytes }) => sum + megabytes, 0)),
      },
      ...children,
    );
  });

  return sections;
};
