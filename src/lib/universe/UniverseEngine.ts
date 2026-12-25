import * as THREE from 'three';
import type { ArticleStarDefinition, ResolvedNebulaDefinition } from '../../data/universe';
import { UNIVERSE_CONFIG } from './core/config';
import { clamp01, easeInOutCubic, smoothstep } from './core/math';
import { UniverseStateMachine, type UniverseState } from './core/UniverseStateMachine';
import { createGlowTexture } from './render/materials';
import { ArticleStarSystem } from './systems/ArticleStarSystem';
import { BackgroundStarField } from './systems/BackgroundStarField';
import { IntroStarField } from './systems/IntroStarField';
import { NebulaSystem } from './systems/NebulaSystem';
import { UniverseHud } from './ui/UniverseHud';

export type UniverseRoute = 'home' | 'post';

export interface UniverseContent {
  articleStars: ArticleStarDefinition[];
  nebulae: ResolvedNebulaDefinition[];
}

export interface UniverseEngineOptions {
  content: UniverseContent;
  initialRoute: UniverseRoute;
  initialSlug: string | null;
}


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
  private readonly clock = new THREE.Clock();
  private readonly stateMachine: UniverseStateMachine;
  private readonly reducedMotion: boolean;
  private readonly glowTexture: THREE.CanvasTexture;
  private readonly intro: IntroStarField;
  private readonly background: BackgroundStarField;
  private readonly nebulae: NebulaSystem;
  private readonly articleStars: ArticleStarSystem;
  private readonly hud: UniverseHud;

  private readonly mouseNdc = new THREE.Vector2();
  private readonly mouseWorld = new THREE.Vector3();
  private readonly pointerScreen = new THREE.Vector2(window.innerWidth * 0.5, window.innerHeight * 0.5);
  private readonly raycaster = new THREE.Raycaster();
  private readonly coverPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private raf = 0;
  private globalElapsed = 0;
  private pointerMoved = false;
  private contextLost = false;
  private route: UniverseRoute;
  private currentSlug: string | null;
  private selectedStarIntegrity = 1;
  private highlightedSlug: string | null = null;
  private readonly cosmosIdle = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    startElapsed: 0,
    active: false,
  };

  constructor(shell: HTMLElement, options: UniverseEngineOptions) {
    const canvas = shell.querySelector<HTMLCanvasElement>('#universe-canvas');
    if (!canvas) throw new Error('Universe canvas not found.');
    this.canvas = canvas;
    this.route = options.initialRoute;
    this.currentSlug = options.initialSlug;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.stateMachine = new UniverseStateMachine(options.initialRoute === 'post' ? 'article' : 'cover');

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
    const pixelRatio = this.getPixelRatio();
    this.intro = new IntroStarField(this.scene, this.camera, this.glowTexture, pixelRatio, this.reducedMotion);
    this.background = new BackgroundStarField(this.scene, pixelRatio, this.reducedMotion);
    this.nebulae = new NebulaSystem(this.scene, options.content.nebulae, pixelRatio, this.reducedMotion);
    this.articleStars = new ArticleStarSystem(this.scene, options.content.articleStars, options.content.nebulae, this.glowTexture);
    this.hud = new UniverseHud(shell);

    this.attachEvents();
    this.resize();

    if (options.initialRoute === 'post') {
      this.restoreDirectArticle(options.initialSlug);
    } else {
      this.syncStateVisuals();
    }
  }

  get state(): UniverseState {
    return this.stateMachine.state;
  }

  /** Index-card hover linkage: ignite the given article star in the cosmos view. */
  highlightStar(slug: string | null) {
    this.highlightedSlug = slug;
  }

  start() {
    if (this.raf || this.contextLost) return;
    this.clock.start();
    this.raf = requestAnimationFrame(this.tick);
  }

  handleRoute(route: UniverseRoute, slug: string | null) {
    const sameArticle = this.state === 'article' && this.currentSlug === slug;
    this.route = route;
    this.currentSlug = slug;
    document.documentElement.dataset.pageKind = route;

    if (route === 'post') {
      if (!sameArticle) this.restoreDirectArticle(slug);
    } else if (this.state !== 'cover' && this.state !== 'collapse' && this.state !== 'bigbang' && this.state !== 'cosmos') {
      this.restoreCosmos();
    }
    this.syncStateVisuals();
  }

  recoverNavigationFailure(route: UniverseRoute, slug: string | null) {
    this.route = route;
    if (route === 'home') this.restoreCosmos();
    else this.restoreDirectArticle(slug);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('mousemove', this.onCoverMouseMove);
    this.canvas.removeEventListener('click', this.onCanvasClick);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.intro.dispose();
    this.background.dispose();
    this.nebulae.dispose();
    this.articleStars.dispose();
    this.glowTexture.dispose();
    this.renderer.dispose();
  }

  private attachEvents() {
    window.addEventListener('resize', this.resize, { passive: true });
    window.addEventListener('mousemove', this.onCoverMouseMove, { passive: true });
    this.canvas.addEventListener('click', this.onCanvasClick);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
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
    if (this.state === 'cover' || this.state === 'collapse') this.intro.reflow(width, height);
    this.background.setPixelRatio(pixelRatio);
    this.nebulae.setPixelRatio(pixelRatio);
    if (this.state === 'cover' || this.state === 'collapse') this.refreshCoverPointer();
  };

  private onCoverMouseMove = (event: MouseEvent) => {
    if (this.state !== 'cover' && this.state !== 'collapse') return;
    this.pointerMoved = true;
    this.pointerScreen.set(event.clientX, event.clientY);
    this.hud.setPointerPosition(event.clientX, event.clientY);
    this.updatePointerWorld(event.clientX, event.clientY);
  };

  // Cosmos-state canvas clicks are intentionally inert: the article index owns navigation.
  private onCanvasClick = (event: MouseEvent) => {
    if (this.route === 'post' || this.state !== 'cover') return;

    this.pointerScreen.set(event.clientX, event.clientY);
    this.hud.setPointerPosition(event.clientX, event.clientY);
    this.updatePointerWorld(event.clientX, event.clientY);
    this.pointerMoved = true;
    this.intro.setPointer(this.mouseWorld, true);
    this.intro.beginCollapse(this.mouseWorld);
    this.stateMachine.transition('collapse');
    this.syncStateVisuals();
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

  private tick = () => {
    if (this.contextLost) return;
    const deltaSeconds = Math.min(this.clock.getDelta(), 0.033);
    this.globalElapsed += deltaSeconds;
    this.stateMachine.tick(deltaSeconds);
    this.update(deltaSeconds);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.tick);
  };

  private update(deltaSeconds: number) {
    this.nebulae.update(this.globalElapsed, deltaSeconds);

    switch (this.state) {
      case 'cover': this.updateCover(deltaSeconds); break;
      case 'collapse': this.updateCollapse(); break;
      case 'bigbang': this.updateBigBang(deltaSeconds); break;
      case 'cosmos': this.updateCosmos(deltaSeconds); break;
      case 'article': this.updateArticle(); break;
    }

    this.articleStars.updateAppearance(
      this.camera,
      this.state,
      this.globalElapsed,
      this.currentSlug,
      this.selectedStarIntegrity,
      this.highlightedSlug,
    );
  }

  private updateCover(deltaSeconds: number) {
    this.intro.setPointer(this.mouseWorld, this.pointerMoved);
    const gathered = this.intro.updateCover(deltaSeconds);
    this.hud.setCursorGlowOpacity(this.pointerMoved ? 0.28 + gathered * 0.36 : 0.08);
    this.background.setOpacity(0);
    this.nebulae.setOpacity(0);
  }

  private updateCollapse() {
    const duration = this.reducedMotion
      ? UNIVERSE_CONFIG.timings.collapseReduced
      : UNIVERSE_CONFIG.timings.collapse;
    const progress = clamp01(this.stateMachine.stateElapsed / duration);
    this.intro.updateCollapse(progress);
    this.hud.setCursorGlowOpacity(0);
    if (progress >= 1) {
      this.stateMachine.transition('bigbang');
      document.dispatchEvent(new CustomEvent('nebula:bigbang-start'));
      this.intro.beginBigBang();
      this.nebulae.setOrigin(this.intro.getExplosionOrigin());
      this.nebulae.setFormation(0);
      this.syncStateVisuals();
    }
  }

  private updateBigBang(deltaSeconds: number) {
    const duration = this.reducedMotion
      ? UNIVERSE_CONFIG.timings.bigBangReduced
      : UNIVERSE_CONFIG.timings.bigBang;
    const progress = clamp01(this.stateMachine.stateElapsed / duration);
    this.intro.updateBigBang(deltaSeconds, progress);

    const reveal = smoothstep(0.08, 0.78, progress);
    const backgroundReveal = smoothstep(0.22, 0.8, progress);
    const explosionOpacity = 1 - smoothstep(0.42, 0.82, progress);
    this.intro.setOpacity(explosionOpacity);
    this.background.setOpacity(backgroundReveal * 0.72);
    this.nebulae.setOpacity(reveal * 0.84);
    this.nebulae.setFormation(easeInOutCubic(reveal));
    this.camera.position.z = THREE.MathUtils.lerp(
      UNIVERSE_CONFIG.camera.coverZ,
      UNIVERSE_CONFIG.camera.cosmosZ,
      smoothstep(0.12, 0.82, progress),
    );

    if (progress >= 0.30) {
      // The paper layer has already covered the frame by this point. Switch to
      // the index state as soon as the white field is stable so the catalogue
      // does not sit in an empty pause before it can appear.
      this.stateMachine.transition('cosmos');
      this.enterCosmosAfterBigBang();
    }
  }

  private updateCosmos(_deltaSeconds: number) {
    this.intro.setOpacity(0);
    this.intro.setCursorOpacity(0);
    this.background.setOpacity(0.72);
    this.nebulae.setFormation(1);
    this.nebulae.setOpacity(0.82);
    this.updateCosmosIdle();
  }

  // Deterministic idle sway keeps the nebula field alive behind the article index.
  // Time is measured from the capture moment so every sine term starts at zero:
  // entering the cosmos state grows the sway out of the captured pose instead of
  // snapping to an arbitrary sine phase (which read as a one-frame camera jump).
  private updateCosmosIdle() {
    if (!this.cosmosIdle.active) return;
    const t = this.globalElapsed - this.cosmosIdle.startElapsed;
    this.camera.position.set(
      this.cosmosIdle.position.x + Math.sin(t * 0.07) * 0.35,
      this.cosmosIdle.position.y + Math.sin(t * 0.09) * 0.3,
      this.cosmosIdle.position.z,
    );
    this.camera.quaternion.copy(this.cosmosIdle.quaternion);
    this.camera.rotateY(Math.sin(t * 0.11) * 0.012);
    this.camera.rotateX(Math.sin(t * 0.08) * 0.008);
  }

  private updateArticle() {
    this.selectedStarIntegrity = 0;
    this.background.setOpacity(0.34);
    this.nebulae.setFormation(1);
    this.nebulae.setOpacity(0.42);
  }

  private enterCosmosAfterBigBang() {
    this.intro.setOpacity(0);
    this.intro.setCursorOpacity(0);
    this.background.setOpacity(0.72);
    this.nebulae.setFormation(1);
    this.nebulae.setOpacity(0.82);
    this.camera.position.z = UNIVERSE_CONFIG.camera.cosmosZ;
    this.captureCosmosIdle();
    this.syncStateVisuals();
  }

  private restoreCosmos() {
    this.stateMachine.force('cosmos');
    this.intro.setOpacity(0);
    this.intro.setCursorOpacity(0);
    this.background.setOpacity(0.72);
    this.nebulae.setFormation(1);
    this.nebulae.setOpacity(0.82);
    this.camera.position.set(0, 0, UNIVERSE_CONFIG.camera.cosmosZ);
    this.camera.lookAt(0, 0, -30);
    this.captureCosmosIdle();
    this.currentSlug = null;
    this.selectedStarIntegrity = 1;
    this.syncStateVisuals();
  }

  private restoreDirectArticle(slug: string | null) {
    const star = this.articleStars.findBySlug(slug);
    if (!star) {
      this.restoreCosmos();
      return;
    }
    this.stateMachine.force('article');
    this.currentSlug = star.def.slug;
    this.selectedStarIntegrity = 0;
    this.camera.position.set(0, 0, UNIVERSE_CONFIG.camera.cosmosZ);
    this.camera.lookAt(0, 0, -30);
    this.background.setOpacity(0.34);
    this.nebulae.setFormation(1);
    this.nebulae.setOpacity(0.42);
    this.intro.setOpacity(0);
    this.intro.setCursorOpacity(0);
    this.syncStateVisuals();
  }

  private captureCosmosIdle() {
    this.cosmosIdle.position.copy(this.camera.position);
    this.cosmosIdle.quaternion.copy(this.camera.quaternion);
    this.cosmosIdle.startElapsed = this.globalElapsed;
    this.cosmosIdle.active = true;
  }

  private updatePointerWorld(clientX: number, clientY: number) {
    this.mouseNdc.set(
      (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(clientY / Math.max(1, window.innerHeight)) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.coverPlane, this.mouseWorld);
    this.intro.setPointer(this.mouseWorld, true);
  }

  private refreshCoverPointer() {
    if (!this.pointerMoved) {
      this.mouseWorld.set(0, 0, 0);
      this.intro.setPointer(this.mouseWorld, false);
      return;
    }
    this.updatePointerWorld(this.pointerScreen.x, this.pointerScreen.y);
  }

  private syncStateVisuals() {
    this.hud.setState(this.state);
    const coverVisible = this.state === 'cover' || this.state === 'collapse';
    this.hud.setCursorGlowOpacity(coverVisible ? (this.pointerMoved ? 0.28 : 0.08) : 0);
    document.documentElement.dataset.pageKind = this.route;
  }

  private getPixelRatio() {
    return Math.min(window.devicePixelRatio || 1, UNIVERSE_CONFIG.renderer.maxPixelRatio);
  }
}
