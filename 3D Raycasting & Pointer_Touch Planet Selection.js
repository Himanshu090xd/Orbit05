/**
 * ORBIT — 3D Raycasting & Touch/Click Selection Engine
 */

export class InteractionManager {
  constructor(camera, canvas, selectableMeshes, onSelectBody) {
    this.camera = camera;
    this.canvas = canvas;
    this.selectableMeshes = selectableMeshes;
    this.onSelectBody = onSelectBody;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.downPos = { x: 0, y: 0 };
    this.downTime = 0;
    this.enabled = false;

    this.bindEvents();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.downPos.x = e.clientX;
      this.downPos.y = e.clientY;
      this.downTime = performance.now();
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.enabled) return;

      const moveDist = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
      const elapsed = performance.now() - this.downTime;

      if (moveDist < 10 && elapsed < 450) {
        this.castRay(e.clientX, e.clientY);
      }
    });

    this.canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!this.enabled || e.pointerType !== 'mouse') return;
        const hit = this.getIntersectedBody(e.clientX, e.clientY);
        this.canvas.style.cursor = hit ? 'pointer' : 'grab';
      },
      { passive: true }
    );
  }

  getIntersectedBody(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(this.selectableMeshes, false);

    if (intersects.length > 0) {
      return intersects[0].object.userData.bodyId;
    }
    return null;
  }

  castRay(clientX, clientY) {
    const bodyId = this.getIntersectedBody(clientX, clientY);
    if (bodyId && this.onSelectBody) {
      this.onSelectBody(bodyId);
    }
  }
}