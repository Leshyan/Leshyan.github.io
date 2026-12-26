export const STAR_VERTEX = /* glsl */`
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  uniform float uPixelRatio;

  void main() {
    vColor = color;
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float pointSize = aSize * uPixelRatio * (95.0 / max(1.0, -mvPosition.z));
    gl_PointSize = min(pointSize, 30.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const STAR_FRAGMENT = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p) * 2.0;
    if (r > 1.0) discard;
    float core = pow(max(0.0, 1.0 - r), 2.6);
    float halo = pow(max(0.0, 1.0 - r), 7.0) * 0.75;
    float alpha = (core + halo) * vAlpha;
    gl_FragColor = vec4(vColor * (1.0 + halo * 1.8), alpha);
  }
`;
