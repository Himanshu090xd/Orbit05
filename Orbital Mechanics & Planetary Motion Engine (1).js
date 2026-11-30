/**
 * ORBIT — Orbital Mechanics & Planetary Rotation Controller
 */

export class OrbitEngine {
  constructor(bodiesMap) {
    this.bodies = bodiesMap;
    this.speedMultiplier = 1;
    this.isPaused = false;
    this.elapsedTime = 0;
  }

  setSpeed(multiplier) {
    this.speedMultiplier = multiplier;
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    return this.isPaused;
  }

  setPaused(paused) {
    this.isPaused = paused;
  }

  update(delta) {
    const effectiveDelta = this.isPaused ? 0 : delta * this.speedMultiplier;
    this.elapsedTime += effectiveDelta;

    this.bodies.forEach((entry) => {
      const { data, container, mesh, earthClouds, moonPivot, sunCorona } = entry;

      mesh.rotation.y += data.rotationSpeed * (this.isPaused ? delta * 0.15 : effectiveDelta);

      if (earthClouds) {
        earthClouds.rotation.y += 0.38 * (this.isPaused ? delta * 0.15 : effectiveDelta);
      }

      if (moonPivot) {
        moonPivot.rotation.y += 1.65 * effectiveDelta;
      }

      if (sunCorona) {
        const pulse = 1 + Math.sin(this.elapsedTime * 2.2) * 0.035;
        const baseScale = data.visualRadius * 4.4;
        sunCorona.scale.set(baseScale * pulse, baseScale * pulse, 1);
      }

      if (data.orbitRadius > 0) {
        entry.angle += data.orbitSpeed * effectiveDelta;
        container.position.x = Math.cos(entry.angle) * data.orbitRadius;
        container.position.z = Math.sin(entry.angle) * data.orbitRadius;
      }
    });
  }
}