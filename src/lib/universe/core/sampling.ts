import { TAU, type RandomSource } from './math';

export interface Sample2 {
  x: number;
  y: number;
}

export const sampleDisk = (
  random: RandomSource,
  radialExponent = 0.5,
): Sample2 => {
  const radius = Math.pow(random(), radialExponent);
  const angle = random() * TAU;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
};
