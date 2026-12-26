import * as THREE from 'three';
import { UNIVERSE_CONFIG } from './core/config';
import { clamp01 } from './core/math';
import { createGlowTexture } from './render/materials';
import { IntroStarField } from './systems/IntroStarField';
import { UniverseHud } from './ui/UniverseHud';

export interface UniverseEngineEvents {
  /** The visitor clicked the cover; the field starts collapsing into this viewport point. */
  onCollapseStart(clientX: number, clientY: number): void;
  /** The field has fallen into the click point. Rendering has stopped; dispose the engine. */
  onCollapseEnd(): void;
}

/**
 * The cover: a circular star reservoir that gathers toward the pointer and
 * collapses into the clicked point. Everything after the collapse (the paper
 * burst and the index) is document CSS, so the engine only lives until then.
 */
export class UniverseEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(
    UNIVERSE_CONFIG.camera.fov,
    1,
    UNIVERSE_CONFIG.camera.near,
    UNIVERSE_CONFIG.camera.far,
  );
  private readonly events: UniverseEngineEvents;
  private readonly collapseDuration: number;
  private readonly glowTexture: THREE.CanvasTexture;
  private readonly intro: IntroStarField;
  private readonly hud: UniverseHud;

  private readonly mouseNdc = new THREE.Vector2();
  private readonly mouseWorld = new THREE.Vector3();
  private readonly pointerScreen = new THREE.Vector2(window.innerWidth * 0.5, window.innerHeight * 0.5);
  private readonly raycaster = new THREE.Raycaster();
  private readonly coverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private raf = 0;
  private lastFrame = 0;
  private pointerMoved = false;
  private contextLost = false;
  /** Seconds since the click, or null while the field is still gathering. */
  private collapseElapsed: number | null = null;

  constructor(shell: HTMLElement, events: UniverseEngineEvents) {
    const canvas = shell.querySelector<HTMLCanvasElement>('#universe-canvas');
    if (!canvas) throw new Error('Universe canvas not found.');
    this.canvas = canvas;
    this.events = events;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.collapseDuration = reducedMotion
      ? UNIVERSE_CONFIG.timings.collapseReduced
      : UNIVERSE_CONFIG.timings.collapse;

    this.camera.position.set(0, 0, UNIVERSE_CONFIG.camera.coverZ);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x02030a, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.glowTexture = createGlowTexture();
    this.intro = new IntroStarField(this.scene, this.camera, this.glowTexture, this.getPixelRatio(), reducedMotion);
    this.hud = new UniverseHud(shell);
    this.hud.setCursorGlowOpacity(0.08);

    window.addEventListener('resize', this.resize, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove, { passive: true });
    this.canvas.addEventListener('click', this.onCanvasClick);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.resize();
  }

  start() {
    if (this.raf || this.contextLost) return;
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Stops rendering and gives the GPU context back; the canvas stays hidden afterwards. */
  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('click', this.onCanvasClick);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.hud.setCursorGlowOpacity(0);
    this.intro.dispose();
    this.glowTexture.dispose();
    this.renderer.forceContextLoss();
    this.renderer.dispose();
  }

  private resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelRatio = this.getPixelRatio();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.intro.setPixelRatio(pixelRatio);
    this.intro.reflow(width, height);
    this.refreshPointer();
  };

  private onMouseMove = (event: MouseEvent) => {
    this.pointerMoved = true;
    this.pointerScreen.set(event.clientX, event.clientY);
    this.hud.setPointerPosition(event.clientX, event.clientY);
    this.updatePointerWorld(event.clientX, event.clientY);
  };

  private onCanvasClick = (event: MouseEvent) => {
    if (this.collapseElapsed !== null) return;
    this.pointerMoved = true;
    this.pointerScreen.set(event.clientX, event.clientY);
    this.hud.setPointerPosition(event.clientX, event.clientY);
    this.hud.setCursorGlowOpacity(0);
    this.updatePointerWorld(event.clientX, event.clientY);
    this.intro.beginCollapse(this.mouseWorld);
    this.collapseElapsed = 0;
    this.events.onCollapseStart(event.clientX, event.clientY);
  };

  private onContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.resize();
    this.start();
  };

  private tick = (now: number) => {
    if (this.contextLost) return;
    // Clamp the step so a stalled tab resumes the simulation instead of jumping it.
    const deltaSeconds = Math.min(Math.max(0, now - this.lastFrame) / 1000, 0.033);
    this.lastFrame = now;

    if (this.collapseElapsed === null) {
      this.intro.setPointer(this.mouseWorld, this.pointerMoved);
      const gathered = this.intro.updateCover(deltaSeconds);
      this.hud.setCursorGlowOpacity(this.pointerMoved ? 0.28 + gathered * 0.36 : 0.08);
    } else {
      this.collapseElapsed += deltaSeconds;
      const progress = clamp01(this.collapseElapsed / this.collapseDuration);
      this.intro.updateCollapse(progress);
      if (progress >= 1) {
        this.raf = 0;
        this.events.onCollapseEnd();
        return;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.tick);
  };

  private updatePointerWorld(clientX: number, clientY: number) {
    this.mouseNdc.set(
      (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(clientY / Math.max(1, window.innerHeight)) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.coverPlane, this.mouseWorld);
    this.intro.setPointer(this.mouseWorld, true);
  }

  private refreshPointer() {
    if (!this.pointerMoved) {
      this.mouseWorld.set(0, 0, 0);
      this.intro.setPointer(this.mouseWorld, false);
      return;
    }
    this.updatePointerWorld(this.pointerScreen.x, this.pointerScreen.y);
  }

  private getPixelRatio() {
    return Math.min(window.devicePixelRatio || 1, UNIVERSE_CONFIG.renderer.maxPixelRatio);
  }
}
