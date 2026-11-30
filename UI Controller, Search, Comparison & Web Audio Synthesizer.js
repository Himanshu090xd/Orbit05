/**
 * ORBIT — User Interface, Search, Planet Comparison, Modes & Web Audio Engine
 */

import { CELESTIAL_DATA, CELESTIAL_MAP } from './planetData.js';

export class UIManager {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.selectedBodyId = null;
    this.labelsVisible = true;
    this.orbitsVisible = true;
    this.currentMode = 'solar-system';
    this.labelElements = new Map();

    this.audioCtx = null;
    this.isAudioPlaying = false;

    this.populatePlanetLists();
    this.create3DLabels();
    this.setupComparisonTool();
    this.bindUIEvents();
  }

  populatePlanetLists() {
    const desktopList = document.getElementById('planet-nav-list');
    const mobileBar = document.getElementById('mobile-planet-bar');

    desktopList.innerHTML = '';
    mobileBar.innerHTML = '';

    CELESTIAL_DATA.forEach((body) => {
      const li = document.createElement('li');
      li.dataset.name = body.name.toLowerCase();
      li.dataset.id = body.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'planet-item-btn';
      btn.dataset.bodyId = body.id;
      btn.innerHTML = `
        <span class="planet-item-left">
          <span class="planet-dot" style="background:${body.colorHex}; box-shadow: 0 0 8px ${body.colorHex};"></span>
          <span class="planet-item-name">${body.name}</span>
        </span>
        <span class="planet-item-order">${body.orderLabel}</span>
      `;
      btn.addEventListener('click', () => this.callbacks.onSelectPlanet(body.id));
      li.appendChild(btn);
      desktopList.appendChild(li);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'mobile-planet-chip';
      chip.dataset.bodyId = body.id;
      chip.innerHTML = `
        <span class="planet-dot" style="background:${body.colorHex};"></span>
        <span>${body.name}</span>
      `;
      chip.addEventListener('click', () => this.callbacks.onSelectPlanet(body.id));
      mobileBar.appendChild(chip);
    });
  }

  create3DLabels() {
    const layer = document.getElementById('planet-labels-layer');
    layer.innerHTML = '';

    CELESTIAL_DATA.forEach((body) => {
      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'planet-3d-label';
      label.textContent = body.name;
      label.addEventListener('click', () => this.callbacks.onSelectPlanet(body.id));
      layer.appendChild(label);
      this.labelElements.set(body.id, label);
    });
  }

  update3DLabels(bodiesMap, camera) {
    const layer = document.getElementById('planet-labels-layer');
    if (!this.labelsVisible || this.currentMode === 'deep-space') {
      layer.classList.add('hidden');
      return;
    }
    layer.classList.remove('hidden');

    const widthHalf = window.innerWidth / 2;
    const heightHalf = window.innerHeight / 2;
    const tempVec = new THREE.Vector3();

    bodiesMap.forEach((entry, id) => {
      const el = this.labelElements.get(id);
      if (!el) return;

      tempVec.copy(entry.container.position);
      tempVec.y += entry.data.visualRadius + 0.85;
      tempVec.project(camera);

      if (tempVec.z > 1) {
        el.style.display = 'none';
        return;
      }

      const x = tempVec.x * widthHalf + widthHalf;
      const y = -(tempVec.y * heightHalf) + heightHalf;

      el.style.display = 'block';
      el.style.left = `${x.toFixed(1)}px`;
      el.style.top = `${y.toFixed(1)}px`;
      el.classList.toggle('selected', id === this.selectedBodyId);
    });
  }

  openPlanetDetail(bodyId) {
    const data = CELESTIAL_MAP[bodyId];
    if (!data) return;

    this.selectedBodyId = bodyId;
    this.highlightActivePlanet(bodyId);

    document.getElementById('detail-type').textContent = data.type;
    document.getElementById('detail-name').textContent = data.name;
    document.getElementById('detail-description').textContent = data.description;
    document.getElementById('stat-diameter').textContent = data.diameter;
    document.getElementById('stat-distance').textContent = data.distanceFromSun;
    document.getElementById('stat-orbit').textContent = data.orbitalPeriod;
    document.getElementById('stat-rotation').textContent = data.rotationPeriod;
    document.getElementById('stat-temp').textContent = data.temperature;
    document.getElementById('stat-moons').textContent = data.moons;

    const factsList = document.getElementById('detail-facts-list');
    factsList.innerHTML = '';
    data.facts.forEach((fact) => {
      const li = document.createElement('li');
      li.textContent = fact;
      factsList.appendChild(li);
    });

    const panel = document.getElementById('planet-detail-panel');
    panel.classList.remove('detail-closed');
    panel.setAttribute('aria-hidden', 'false');

    this.announce(`Selected ${data.name}. ${data.type}.`);
  }

  closePlanetDetail() {
    this.selectedBodyId = null;
    this.highlightActivePlanet(null);
    const panel = document.getElementById('planet-detail-panel');
    panel.classList.add('detail-closed');
    panel.setAttribute('aria-hidden', 'true');
  }

  highlightActivePlanet(bodyId) {
    document.querySelectorAll('.planet-item-btn, .mobile-planet-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bodyId === bodyId);
    });
  }

  setMode(mode) {
    this.currentMode = mode;

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      const isMatch = btn.dataset.mode === mode;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });

    const sciHud = document.getElementById('scientific-hud');
    sciHud.classList.toggle('hidden', mode !== 'scientific');

    this.callbacks.onModeChange(mode);
  }

  setupComparisonTool() {
    const selectA = document.getElementById('compare-select-a');
    const selectB = document.getElementById('compare-select-b');
    const planetsOnly = CELESTIAL_DATA.filter((b) => b.id !== 'sun');

    planetsOnly.forEach((planet) => {
      selectA.add(new Option(planet.name, planet.id));
      selectB.add(new Option(planet.name, planet.id));
    });

    selectA.value = 'earth';
    selectB.value = 'mars';

    const renderComparison = () => {
      const pA = CELESTIAL_MAP[selectA.value];
      const pB = CELESTIAL_MAP[selectB.value];
      const grid = document.getElementById('compare-grid');

      const rows = [
        { label: 'Diameter', a: pA.diameter, b: pB.diameter },
        { label: 'Sun Distance', a: pA.distanceFromSun, b: pB.distanceFromSun },
        { label: 'Orbital Period', a: pA.orbitalPeriod, b: pB.orbitalPeriod },
        { label: 'Rotation', a: pA.rotationPeriod, b: pB.rotationPeriod },
        { label: 'Temperature', a: pA.temperature, b: pB.temperature },
        { label: 'Known Moons', a: pA.moons, b: pB.moons }
      ];

      grid.innerHTML = rows
        .map(
          (r) => `
          <div class="compare-row">
            <span class="compare-val">${r.a}</span>
            <span class="compare-metric">${r.label}</span>
            <span class="compare-val">${r.b}</span>
          </div>
        `
        )
        .join('');
    };

    selectA.addEventListener('change', renderComparison);
    selectB.addEventListener('change', renderComparison);
    renderComparison();
  }

  toggleAmbientSound() {
    const btn = document.getElementById('btn-sound-toggle');
    const icon = document.getElementById('sound-icon');

    try {
      if (!this.isAudioPlaying) {
        if (!this.audioCtx) {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          this.audioCtx = new AudioContext();

          const masterGain = this.audioCtx.createGain();
          masterGain.gain.value = 0.06;
          masterGain.connect(this.audioCtx.destination);

          [55, 82.41, 110].forEach((freq) => {
            const osc = this.audioCtx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            osc.connect(masterGain);
            osc.start();
          });
        }

        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }
        this.isAudioPlaying = true;
        btn.setAttribute('aria-pressed', 'true');
        icon.setAttribute('data-lucide', 'volume-2');
      } else {
        if (this.audioCtx) {
          this.audioCtx.suspend();
        }
        this.isAudioPlaying = false;
        btn.setAttribute('aria-pressed', 'false');
        icon.setAttribute('data-lucide', 'volume-x');
      }

      if (window.lucide) {
        window.lucide.createIcons();
      }
    } catch (err) {
      this.announce('Ambient audio is not supported on this browser.');
    }
  }

  toggleFullscreen() {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen().catch(() => {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  announce(message) {
    const sr = document.getElementById('sr-announcer');
    if (sr) sr.textContent = message;
  }

  bindUIEvents() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    });

    const searchInput = document.getElementById('planet-search-input');
    const clearSearchBtn = document.getElementById('btn-clear-search');
    const feedback = document.getElementById('search-feedback');

    const filterPlanets = () => {
      const query = searchInput.value.trim().toLowerCase();
      clearSearchBtn.classList.toggle('hidden', query.length === 0);

      let matches = 0;
      document.querySelectorAll('#planet-nav-list li').forEach((li) => {
        const isMatch = li.dataset.name.includes(query);
        li.classList.toggle('hidden', !isMatch);
        if (isMatch) matches++;
      });

      if (query && matches === 0) {
        feedback.textContent = `No celestial body matching "${searchInput.value}".`;
        feedback.classList.remove('hidden');
      } else {
        feedback.classList.add('hidden');
      }
    };

    searchInput.addEventListener('input', filterPlanets);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const query = searchInput.value.trim().toLowerCase();
        const exact = CELESTIAL_DATA.find((b) => b.name.toLowerCase().startsWith(query));
        if (exact) {
          this.callbacks.onSelectPlanet(exact.id);
        }
      }
    });

    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      filterPlanets();
      searchInput.focus();
    });

    document.getElementById('btn-focus-sun').addEventListener('click', () => this.callbacks.onSelectPlanet('sun'));
    document.getElementById('btn-focus-earth').addEventListener('click', () => this.callbacks.onSelectPlanet('earth'));
    document.getElementById('btn-logo-reset').addEventListener('click', () => this.callbacks.onResetSolarSystem());
    document.getElementById('btn-back-solar').addEventListener('click', () => this.callbacks.onResetSolarSystem());
    document.getElementById('btn-reset-camera').addEventListener('click', () => this.callbacks.onResetSolarSystem());
    document.getElementById('btn-close-detail').addEventListener('click', () => this.closePlanetDetail());

    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onSpeedChange(parseFloat(btn.dataset.speed));
      });
    });

    const playPauseBtn = document.getElementById('btn-play-pause');
    const playPauseIcon = document.getElementById('play-pause-icon');
    playPauseBtn.addEventListener('click', () => {
      const paused = this.callbacks.onTogglePause();
      playPauseBtn.setAttribute('aria-pressed', String(paused));
      playPauseIcon.setAttribute('data-lucide', paused ? 'play' : 'pause');
      if (window.lucide) window.lucide.createIcons();
    });

    const orbitsBtn = document.getElementById('btn-toggle-orbits');
    orbitsBtn.addEventListener('click', () => {
      this.orbitsVisible = !this.orbitsVisible;
      orbitsBtn.classList.toggle('active', this.orbitsVisible);
      orbitsBtn.setAttribute('aria-pressed', String(this.orbitsVisible));
      this.callbacks.onToggleOrbits(this.orbitsVisible);
    });

    const labelsBtn = document.getElementById('btn-toggle-labels');
    labelsBtn.addEventListener('click', () => {
      this.labelsVisible = !this.labelsVisible;
      labelsBtn.classList.toggle('active', this.labelsVisible);
      labelsBtn.setAttribute('aria-pressed', String(this.labelsVisible));
    });

    document.getElementById('btn-zoom-in').addEventListener('click', () => this.callbacks.onZoom(0.8));
    document.getElementById('btn-zoom-out').addEventListener('click', () => this.callbacks.onZoom(1.25));

    document.getElementById('btn-sound-toggle').addEventListener('click', () => this.toggleAmbientSound());
    document.getElementById('btn-fullscreen-toggle').addEventListener('click', () => this.toggleFullscreen());

    document.getElementById('btn-quality-toggle').addEventListener('click', () => {
      const settings = this.callbacks.onToggleQuality();
      document.getElementById('quality-badge').textContent = settings.quality === 'high' ? 'High' : 'Low';
    });

    const compareModal = document.getElementById('compare-modal');
    const aboutModal = document.getElementById('about-modal');

    document.getElementById('btn-open-compare').addEventListener('click', () => compareModal.classList.remove('hidden'));
    document.getElementById('btn-close-compare').addEventListener('click', () => compareModal.classList.add('hidden'));
    document.getElementById('btn-open-about').addEventListener('click', () => aboutModal.classList.remove('hidden'));
    document.getElementById('btn-close-about').addEventListener('click', () => aboutModal.classList.add('hidden'));

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        compareModal.classList.add('hidden');
        aboutModal.classList.add('hidden');
      }
    });
  }
}