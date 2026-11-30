/**
 * ORBIT — GSAP Cinematic Intro & Smooth Camera Flight Controller
 */

export class AnimationManager {
  constructor(performanceManager) {
    this.perf = performanceManager;
    this.activeCamTween = null;
    this.introTimeline = null;
  }

  playCinematicIntro(camera, onEnterComplete) {
    const introOverlay = document.getElementById('cinematic-intro');
    const appHud = document.getElementById('app-hud');
    const enterBtn = document.getElementById('btn-enter-universe');
    const skipBtn = document.getElementById('btn-skip-intro');

    const finishIntro = () => {
      if (this.introTimeline) {
        this.introTimeline.kill();
      }
      gsap.killTweensOf(camera.position);

      gsap.to(introOverlay, {
        opacity: 0,
        duration: this.perf.prefersReducedMotion ? 0.05 : 0.65,
        ease: 'power2.out',
        onComplete: () => {
          introOverlay.classList.add('hidden');
          appHud.classList.remove('hud-hidden');
          if (onEnterComplete) onEnterComplete();
        }
      });

      gsap.to(camera.position, {
        x: 0,
        y: 48,
        z: 92,
        duration: this.perf.prefersReducedMotion ? 0.05 : 1.6,
        ease: 'power3.inOut',
        onUpdate: () => camera.lookAt(0, 0, 0)
      });
    };

    enterBtn.addEventListener('click', finishIntro, { once: true });
    skipBtn.addEventListener('click', finishIntro, { once: true });

    if (this.perf.prefersReducedMotion) {
      camera.position.set(0, 48, 92);
      camera.lookAt(0, 0, 0);
      return;
    }

    this.introTimeline = gsap.timeline();

    this.introTimeline
      .fromTo(
        camera.position,
        { x: 0, y: 95, z: 220 },
        {
          x: 0,
          y: 64,
          z: 138,
          duration: 3.2,
          ease: 'power2.out',
          onUpdate: () => camera.lookAt(0, 0, 0)
        },
        0
      )
      .fromTo(
        '#intro-kicker',
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' },
        0.4
      )
      .fromTo(
        '#intro-title',
        { opacity: 0, scale: 0.92, letterSpacing: '0.36em' },
        { opacity: 1, scale: 1, letterSpacing: '0.24em', duration: 1.1, ease: 'power3.out' },
        0.7
      )
      .fromTo(
        '#intro-tagline',
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' },
        1.2
      )
      .fromTo(
        '#intro-subtext',
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' },
        1.5
      )
      .fromTo(
        '#intro-cta-wrap',
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'back.out(1.4)' },
        1.8
      );
  }

  flyCameraTo(camera, controls, targetCamPos, targetLookAt, onComplete) {
    if (this.activeCamTween) {
      this.activeCamTween.kill();
    }

    const duration = this.perf.prefersReducedMotion ? 0.05 : 1.25;
    const startLookAt = controls.target.clone();
    const proxy = { t: 0 };

    this.activeCamTween = gsap.to(proxy, {
      t: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        controls.target.lerpVectors(startLookAt, targetLookAt, proxy.t);
      }
    });

    gsap.to(camera.position, {
      x: targetCamPos.x,
      y: targetCamPos.y,
      z: targetCamPos.z,
      duration,
      ease: 'power3.inOut',
      onComplete: () => {
        controls.target.copy(targetLookAt);
        controls.update();
        if (onComplete) onComplete();
      }
    });
  }
}