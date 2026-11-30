/**
 * ORBIT — Performance & Adaptive Quality Manager
 * Automatically detects Android/mobile hardware capabilities, manages pixel ratio,
 * particle counts, texture resolution, and visibility-change throttling.
 */

export class PerformanceManager {
  constructor() {
    this.isMobile = this.detectMobile();
    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.quality = this.isMobile ? 'low' : 'high';
    this.isPageHidden = false;
    this.listeners = new Set();

    this.setupVisibilityListener();
  }

  detectMobile() {
    const ua = navigator.userAgent || '';
    const isSmallScreen = window.innerWidth <= 820;
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || (isSmallScreen && isTouchDevice);
  }

  getSettings() {
    if (this.quality === 'low') {
      return {
        quality: 'low',
        maxPixelRatio: 1.25,
        starCount: 1600,
        nebulaParticles: 120,
        sphereSegments: 32,
        textureSize: 256,
        antialias: false
      };
    }

    return {
      quality: 'high',
      maxPixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      starCount: 4200,
      nebulaParticles: 320,
      sphereSegments: 56,
      textureSize: 512,
      antialias: true
    };
  }

  toggleQuality() {
    this.quality = this.quality === 'high' ? 'low' : 'high';
    const settings = this.getSettings();
    this.listeners.forEach((cb) => cb(settings));
    return settings;
  }

  onQualityChange(callback) {
    this.listeners.add(callback);
  }

  setupVisibilityListener() {
    document.addEventListener('visibilitychange', () => {
      this.isPageHidden = document.hidden;
    });
  }
}