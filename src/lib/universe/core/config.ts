export const UNIVERSE_CONFIG = {
  camera: {
    fov: 54,
    near: 0.05,
    far: 900,
    coverZ: 24,
  },
  particles: {
    intro: 18000,
    introReduced: 6000,
  },
  timings: {
    collapse: 0.74,
    collapseReduced: 0.24,
  },
  renderer: {
    maxPixelRatio: 1.75,
  },
} as const;
