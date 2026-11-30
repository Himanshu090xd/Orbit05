/**
 * ORBIT — Three.js Scene, Camera, Renderer, Lighting & Deep-Space Starfield
 */

export class SpaceScene {
  constructor(canvas, performanceManager) {
    this.canvas = canvas;
    this.perf = performanceManager;
    this.settings = this.perf.getSettings();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03050b);
    this.scene.fog = new THREE.FogExp2(0x03050b, 0.0016);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 1200);
    this.camera.position.set(0, 85, 210);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.settings.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(this.settings.maxPixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.starLayers = [];
    this.nebulaGroup = new THREE.Group();
    this.scene.add(this.nebulaGroup);

    this.setupLighting();
    this.buildEnvironment();
    this.bindEvents();
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight(0x283655, 0.55);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.PointLight(0xfff4dc, 2.4, 320, 0.65);
    this.sunLight.position.set(0, 0, 0);
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x6d8cff, 0x080d18, 0.28);
    this.scene.add(this.hemiLight);
  }

  buildEnvironment() {
    this.clearEnvironment();
    const { starCount, nebulaParticles } = this.perf.getSettings();

    this.starLayers.push(
      this.createStarLayer(Math.floor(starCount * 0.75), 320, 680, 0.9, 0.85)
    );

    this.starLayers.push(
      this.createStarLayer(Math.floor(starCount * 0.25), 140, 340, 1.5, 0.95)
    );

    this.buildNebulaClouds(nebulaParticles);
  }

  createStarLayer(count, minRadius, maxRadius, size, opacity) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color(0xf4f7ff),
      new THREE.Color(0xb9c8ff),
      new THREE.Color(0x44d7ff),
      new THREE.Color(0xffdfb0)
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const r = minRadius + Math.random() * (maxRadius - minRadius);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i3 + 2] = r * Math.cos(phi);

      const tint = palette[Math.floor(Math.random() * palette.length)];
      colors[i3] = tint.r;
      colors[i3 + 1] = tint.g;
      colors[i3 + 2] = tint.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false
    });

    const points = new THREE.Points(geometry, material);
    this.scene.add(points);
    return points;
  }

  buildNebulaClouds(count) {
    const texture = this.createSoftGlowTexture();
    const nebulaColors = [0x1c2b59, 0x12384d, 0x261d4a];

    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        color: nebulaColors[i % nebulaColors.length],
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const sprite = new THREE.Sprite(mat);
      const angle = Math.random() * Math.PI * 2;
      const dist = 130 + Math.random() * 190;
      sprite.position.set(
        Math.cos(angle) * dist,
        (Math.random() - 0.5) * 90,
        Math.sin(angle) * dist
      );
      const scale = 55 + Math.random() * 65;
      sprite.scale.set(scale, scale, 1);
      this.nebulaGroup.add(sprite);
    }
  }

  createSoftGlowTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(185,200,255,0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
  }

  clearEnvironment() {
    this.starLayers.forEach((points) => {
      this.scene.remove(points);
      points.geometry.dispose();
      points.material.dispose();
    });
    this.starLayers = [];

    while (this.nebulaGroup.children.length > 0) {
      const child = this.nebulaGroup.children[0];
      this.nebulaGroup.remove(child);
      if (child.material.map) child.material.map.dispose();
      child.material.dispose();
    }
  }

  setDeepSpaceEmphasis(isDeepSpace) {
    this.nebulaGroup.children.forEach((sprite) => {
      sprite.material.opacity = isDeepSpace ? 0.19 : 0.08;
    });
  }

  update(delta) {
    if (this.starLayers[0]) {
      this.starLayers[0].rotation.y += delta * 0.004;
    }
    if (this.starLayers[1]) {
      this.starLayers[1].rotation.y += delta * 0.008;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.onResize(), { passive: true });
    this.perf.onQualityChange((newSettings) => {
      this.renderer.setPixelRatio(newSettings.maxPixelRatio);
      this.buildEnvironment();
    });
  }

  onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}