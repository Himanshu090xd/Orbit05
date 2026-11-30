/**
 * ORBIT — 3D Celestial Body Builder & Procedural Surface Texture Generator
 */

import { CELESTIAL_DATA } from './planetData.js';

export class CelestialFactory {
  constructor(scene, performanceManager) {
    this.scene = scene;
    this.perf = performanceManager;
    this.bodies = new Map();
    this.selectableMeshes = [];
    this.orbitLines = [];
    this.solarSystemGroup = new THREE.Group();
    this.scene.add(this.solarSystemGroup);
  }

  buildAll() {
    const { sphereSegments, textureSize } = this.perf.getSettings();

    CELESTIAL_DATA.forEach((data) => {
      const container = new THREE.Group();
      container.name = `container_${data.id}`;

      if (data.orbitRadius > 0) {
        const orbitLine = this.createOrbitRing(data.orbitRadius, data.accentColor);
        this.solarSystemGroup.add(orbitLine);
        this.orbitLines.push(orbitLine);
      }

      const geometry = new THREE.SphereGeometry(
        data.visualRadius,
        sphereSegments,
        sphereSegments
      );

      let material;
      if (data.id === 'sun') {
        const sunTex = this.generatePlanetTexture('sun', textureSize);
        material = new THREE.MeshBasicMaterial({
          map: sunTex,
          color: 0xffdd99
        });
      } else {
        const surfaceTex = this.generatePlanetTexture(data.id, textureSize);
        material = new THREE.MeshStandardMaterial({
          map: surfaceTex,
          roughness: data.type === 'Gas Giant' || data.type === 'Ice Giant' ? 0.65 : 0.82,
          metalness: 0.05
        });
      }

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData = { bodyId: data.id, bodyData: data };

      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(data.axialTiltDeg || 0);
      tiltGroup.add(mesh);

      let sunCorona = null;
      let earthClouds = null;
      let moonPivot = null;
      let saturnRings = null;

      if (data.id === 'sun') {
        sunCorona = this.createSunCorona(data.visualRadius);
        tiltGroup.add(sunCorona);
      }

      if (data.id === 'earth') {
        const cloudGeo = new THREE.SphereGeometry(
          data.visualRadius * 1.022,
          sphereSegments,
          sphereSegments
        );
        const cloudMat = new THREE.MeshStandardMaterial({
          map: this.generateCloudTexture(textureSize),
          transparent: true,
          opacity: 0.55,
          depthWrite: false
        });
        earthClouds = new THREE.Mesh(cloudGeo, cloudMat);
        tiltGroup.add(earthClouds);

        const atmo = this.createAtmosphereHalo(data.visualRadius, 0x44d7ff, 0.22);
        tiltGroup.add(atmo);

        moonPivot = new THREE.Group();
        const moonGeo = new THREE.SphereGeometry(0.32, 20, 20);
        const moonMat = new THREE.MeshStandardMaterial({
          map: this.generatePlanetTexture('mercury', 128),
          roughness: 0.9
        });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(data.visualRadius + 1.35, 0.15, 0);
        moonPivot.add(moonMesh);
        container.add(moonPivot);
      }

      if (data.id === 'venus' || data.id === 'neptune' || data.id === 'uranus') {
        const atmo = this.createAtmosphereHalo(
          data.visualRadius,
          new THREE.Color(data.accentColor).getHex(),
          0.16
        );
        tiltGroup.add(atmo);
      }

      if (data.hasRings) {
        saturnRings = this.createSaturnRings(data.visualRadius, textureSize);
        tiltGroup.add(saturnRings);
      }

      const selectionRing = this.createSelectionReticle(data.visualRadius * 1.45, data.accentColor);
      selectionRing.visible = false;
      container.add(selectionRing);

      container.add(tiltGroup);
      this.solarSystemGroup.add(container);

      const initialAngle = data.id === 'sun' ? 0 : (CELESTIAL_DATA.indexOf(data) * 1.15) % (Math.PI * 2);

      this.selectableMeshes.push(mesh);
      this.bodies.set(data.id, {
        data,
        container,
        tiltGroup,
        mesh,
        sunCorona,
        earthClouds,
        moonPivot,
        saturnRings,
        selectionRing,
        angle: initialAngle
      });
    });

    return this.bodies;
  }

  createOrbitRing(radius, colorHex) {
    const segments = 128;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.24
    });
    return new THREE.LineLoop(geometry, material);
  }

  createSunCorona(radius) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 235, 160, 0.95)');
    grad.addColorStop(0.32, 'rgba(255, 168, 45, 0.45)');
    grad.addColorStop(0.7, 'rgba(255, 105, 20, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const spriteMat = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    const scale = radius * 4.4;
    sprite.scale.set(scale, scale, 1);
    return sprite;
  }

  createAtmosphereHalo(radius, hexColor, opacity) {
    const geo = new THREE.SphereGeometry(radius * 1.06, 32, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.Mesh(geo, mat);
  }

  createSaturnRings(planetRadius, size) {
    const inner = planetRadius * 1.32;
    const outer = planetRadius * 2.38;
    const geo = new THREE.RingGeometry(inner, outer, 72);

    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dist = Math.sqrt(x * x + y * y);
      const u = (dist - inner) / (outer - inner);
      uv.setXY(i, u, 0.5);
    }

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');

    for (let x = 0; x < size; x++) {
      const t = x / size;
      const isGap = t > 0.6 && t < 0.65;
      const alpha = isGap
        ? 0.08
        : Math.sin(t * Math.PI) * (0.55 + 0.35 * Math.sin(t * 48));
      ctx.fillStyle = `rgba(232, 206, 154, ${Math.max(0.05, alpha)})`;
      ctx.fillRect(x, 0, 1, 32);
    }

    const mat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(canvas),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      roughness: 0.75
    });

    const ringMesh = new THREE.Mesh(geo, mat);
    ringMesh.rotation.x = Math.PI / 2;
    return ringMesh;
  }

  createSelectionReticle(radius, colorHex) {
    const geo = new THREE.RingGeometry(radius * 0.95, radius, 64);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    return ring;
  }

  generatePlanetTexture(id, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    if (id === 'sun') {
      ctx.fillStyle = '#FF9E1B';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 3 + Math.random() * 14;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 240, 150, 0.28)' : 'rgba(225, 85, 10, 0.25)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'earth') {
      ctx.fillStyle = '#184E9E';
      ctx.fillRect(0, 0, w, h);
      const landColors = ['#2E7D4F', '#3E8E5A', '#8B7D5B'];
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = landColors[i % landColors.length];
        ctx.beginPath();
        ctx.ellipse(
          Math.random() * w,
          h * 0.2 + Math.random() * (h * 0.6),
          14 + Math.random() * 34,
          10 + Math.random() * 22,
          Math.random() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#EAF4FF';
      ctx.fillRect(0, 0, w, h * 0.08);
      ctx.fillRect(0, h * 0.92, w, h * 0.08);
    } else if (id === 'jupiter' || id === 'saturn' || id === 'venus' || id === 'uranus' || id === 'neptune') {
      const palettes = {
        jupiter: ['#C99A6B', '#E6CFAF', '#A86E44', '#D9B382', '#8F5634'],
        saturn: ['#E7CE9C', '#D4B47C', '#F2DFB6', '#C29F67'],
        venus: ['#E5BF73', '#D4A857', '#F0D290', '#C79646'],
        uranus: ['#7BE0EC', '#65C9D6', '#98EDF7'],
        neptune: ['#2B52C4', '#3E6BE0', '#1E3C99', '#5482F5']
      };
      const bands = palettes[id];
      const bandCount = 18;
      const bandH = h / bandCount;
      for (let i = 0; i < bandCount; i++) {
        ctx.fillStyle = bands[i % bands.length];
        ctx.fillRect(0, i * bandH, w, bandH + 1);
      }
      if (id === 'jupiter') {
        ctx.fillStyle = 'rgba(196, 77, 47, 0.85)';
        ctx.beginPath();
        ctx.ellipse(w * 0.62, h * 0.64, w * 0.06, h * 0.075, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = id === 'mars' ? '#C95233' : '#96938C';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 140; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 2 + Math.random() * 11;
        ctx.fillStyle = id === 'mars' ? 'rgba(110, 35, 18, 0.28)' : 'rgba(70, 68, 64, 0.32)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (id === 'mars') {
        ctx.fillStyle = '#F2F6FF';
        ctx.fillRect(0, 0, w, h * 0.06);
        ctx.fillRect(0, h * 0.94, w, h * 0.06);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    return texture;
  }

  generateCloudTexture(size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size / 2;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 95; i++) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * canvas.width,
        Math.random() * canvas.height,
        12 + Math.random() * 35,
        3 + Math.random() * 9,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return new THREE.CanvasTexture(canvas);
  }

  setOrbitLinesVisible(visible) {
    this.orbitLines.forEach((line) => {
      line.visible = visible;
    });
  }

  setSolarSystemVisible(visible) {
    this.solarSystemGroup.visible = visible;
  }

  setSelectedBody(bodyId) {
    this.bodies.forEach((entry, id) => {
      entry.selectionRing.visible = id === bodyId;
    });
  }
}