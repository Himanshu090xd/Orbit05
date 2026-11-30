/**
 * ORBIT — Main Application Orchestrator & WebGL Render Loop
 */

import { PerformanceManager } from './performance.js';
import { SpaceScene } from './scene.js';
import { CelestialFactory } from './planets.js';
import { OrbitEngine } from './orbit.js';
import { CameraController } from './controls.js';
import { InteractionManager } from './interactions.js';
import { AnimationManager } from './animations.js';
import { UIManager } from './ui.js';

class OrbitApplication {
  constructor() {
    this.clock = new THREE.Clock();
    this.init();
  }

  init() {
    const fallbackEl = document.getElementById('webgl-fallback');
    const canvas = document.getElementById('orbit-canvas');

    if (!this.isWebGLAvailable()) {
      fallbackEl.classList.remove('hidden');
      document.getElementById('cinematic-intro').classList.add('hidden');
      document.getElementById('btn-retry-webgl').addEventListener('click', () => window.location.reload());
      return;
    }

    try {
      this.perf = new PerformanceManager();
      document.getElementById('quality-badge').textContent =
        this.perf.quality === 'high' ? 'High' : 'Low';

      this.spaceScene = new SpaceScene(canvas, this.perf);

      this.celestialFactory = new CelestialFactory(this.spaceScene.scene, this.perf);
      this.bodies = this.celestialFactory.buildAll();

      this.orbitEngine = new OrbitEngine(this.bodies);

      this.animManager = new AnimationManager(this.perf);
      this.camController = new CameraController(
        this.spaceScene.camera,
        canvas,
        this.bodies,
        this.animManager
      );

      this.ui = new UIManager({
        onSelectPlanet: (bodyId) => this.selectPlanet(bodyId),
        onResetSolarSystem: () => this.resetSolarSystem(),
        onSpeedChange: (speed) => this.orbitEngine.setSpeed(speed),
        onTogglePause: () => this.orbitEngine.togglePause(),
        onToggleOrbits: (visible) => this.celestialFactory.setOrbitLinesVisible(visible),
        onZoom: (factor) => this.camController.zoomBy(factor),
        onToggleQuality: () => this.perf.toggleQuality(),
        onModeChange: (mode) => this.handleModeChange(mode)
      });

      this.interactions = new InteractionManager(
        this.spaceScene.camera,
        canvas,
        this.celestialFactory.selectableMeshes,
        (bodyId) => this.selectPlanet(bodyId)
      );

      if (window.lucide) {
        window.lucide.createIcons();
      }

      this.animManager.playCinematicIntro(this.spaceScene.camera, () => {
        this.camController.enableUserControl();
        this.interactions.setEnabled(true);
      });

      this.animate();
    } catch (error) {
      console.error('ORBIT Initialization Error:', error);
      fallbackEl.classList.remove('hidden');
      document.getElementById('fallback-message').textContent =
        'An unexpected graphics error occurred while loading ORBIT. Please tap Retry or refresh your browser.';
      document.getElementById('btn-retry-webgl').addEventListener('click', () => window.location.reload());
    }
  }

  isWebGLAvailable() {
    try {
      const testCanvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl'))
      );
    } catch (e) {
      return false;
    }
  }

  selectPlanet(bodyId) {
    this.celestialFactory.setSolarSystemVisible(true);
    this.celestialFactory.setSelectedBody(bodyId);
    this.camController.focusOnBody(bodyId);
    this.ui.openPlanetDetail(bodyId);

    if (this.ui.currentMode !== 'planet-focus' && this.ui.currentMode !== 'scientific') {
      this.ui.setMode('planet-focus');
    }
  }

  resetSolarSystem() {
    this.celestialFactory.setSolarSystemVisible(true);
    this.celestialFactory.setSelectedBody(null);
    this.ui.closePlanetDetail();
    this.camController.resetToSolarSystem();

    if (this.ui.currentMode === 'planet-focus' || this.ui.currentMode === 'deep-space') {
      this.ui.setMode('solar-system');
    }
  }

  handleModeChange(mode) {
    if (mode === 'deep-space') {
      this.celestialFactory.setSolarSystemVisible(false);
      this.spaceScene.setDeepSpaceEmphasis(true);
      this.ui.closePlanetDetail();
    } else {
      this.celestialFactory.setSolarSystemVisible(true);
      this.spaceScene.setDeepSpaceEmphasis(false);

      if (mode === 'planet-focus' && !this.ui.selectedBodyId) {
        this.selectPlanet('earth');
      } else if (mode === 'scientific') {
        this.celestialFactory.setOrbitLinesVisible(true);
        this.ui.labelsVisible = true;
      }
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    if (this.perf.isPageHidden) {
      this.clock.getDelta();
      return;
    }

    const delta = Math.min(this.clock.getDelta(), 0.1);

    this.spaceScene.update(delta);
    this.orbitEngine.update(delta);
    this.camController.update();
    this.ui.update3DLabels(this.bodies, this.spaceScene.camera);
    this.spaceScene.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new OrbitApplication();
});