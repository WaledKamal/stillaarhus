'use strict';

/**
 * StillAarhus — Interactive Frontend Application (Vanilla ES6+ OOP)
 * Author: Walid Kamal Fekry Khodary (EAA26WKFK) · BAAA MDC-E26X Exam 2026
 *
 * Architecture:
 * - MobileNavDrawer: Accessible mobile slide-over menu with Escape & focus handling.
 * - SpotFilter: Instant client-side study spot filtering (driven by S1–S10 pre-trip needs).
 * - AmbientSoundEngine: Web Audio API rain & brown-noise generator (zero external MP3 dependencies).
 * - BreathingReset: 2-minute 4-4-4-4 Box Breathing ritual (driven by S1, S4, S6, S7).
 * - FocusSessionManager: 25/45/5m timer + Top 3 Tasks persisted in localStorage (#private state + try...catch).
 * - QuietTipForm: Accessible non-blaming form validation + persisted student tips preview.
 */

/* ==========================================================================
   1. Mobile Navigation Drawer (Used across all 4 pages)
   ========================================================================== */
class MobileNavDrawer {
  #drawer;
  #openBtn;
  #closeBtn;
  #isOpen = false;

  constructor() {
    this.#drawer = document.getElementById('mobile-drawer');
    this.#openBtn = document.getElementById('menu-open-btn');
    this.#closeBtn = document.getElementById('menu-close-btn');

    if (!this.#drawer || !this.#openBtn || !this.#closeBtn) return;

    this.#bindEvents();
  }

  #bindEvents() {
    this.#openBtn.addEventListener('click', () => this.open());
    this.#closeBtn.addEventListener('click', () => this.close());

    // Close drawer if user taps the dark backdrop outside the panel
    this.#drawer.addEventListener('click', (event) => {
      if (event.target === this.#drawer) {
        this.close();
      }
    });

    // Close drawer when selecting an on-page anchor (e.g. #calm-studio)
    const closeTriggers = this.#drawer.querySelectorAll('a[href^="#"], [data-drawer-close]');
    closeTriggers.forEach((link) => {
      link.addEventListener('click', () => this.close());
    });

    // Keyboard accessibility: Escape closes drawer and returns focus to Menu button
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.#isOpen) {
        this.close();
      }
    });
  }

  open() {
    this.#isOpen = true;
    this.#drawer.classList.add('is-open');
    this.#drawer.setAttribute('aria-hidden', 'false');
    this.#openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    this.#closeBtn.focus();
  }

  close() {
    if (!this.#isOpen) return;
    this.#isOpen = false;
    this.#drawer.classList.remove('is-open');
    this.#drawer.setAttribute('aria-hidden', 'true');
    this.#openBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    this.#openBtn.focus();
  }
}

/* ==========================================================================
   2. Interactive Spot Filter (Frontpage: S1–S6, S9, S10 pre-trip certainty)
   ========================================================================== */
class SpotFilter {
  #chips;
  #cards;
  #statusEl;
  #emptyEl;
  #resetBtn;

  constructor() {
    this.#chips = document.querySelectorAll('.filter-chip');
    this.#cards = document.querySelectorAll('.spot-card');
    this.#statusEl = document.getElementById('filter-status');
    this.#emptyEl = document.getElementById('spots-empty');
    this.#resetBtn = document.getElementById('reset-filter-btn');

    if (!this.#chips.length || !this.#cards.length) return;

    this.#bindEvents();
  }

  #bindEvents() {
    this.#chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const selectedTag = chip.dataset.filter || 'all';
        this.applyFilter(selectedTag);
      });
    });

    if (this.#resetBtn) {
      this.#resetBtn.addEventListener('click', () => this.applyFilter('all'));
    }
  }

  applyFilter(selectedTag) {
    let visibleCount = 0;

    // Update active pill styling and ARIA state so screen readers announce selection
    this.#chips.forEach((chip) => {
      const isMatch = chip.dataset.filter === selectedTag;
      chip.classList.toggle('is-active', isMatch);
      chip.setAttribute('aria-pressed', String(isMatch));
    });

    // Show or hide each spot card based on its verified data-tags list
    this.#cards.forEach((card) => {
      const tags = (card.dataset.tags || '').split(' ');
      const shouldShow = selectedTag === 'all' || tags.includes(selectedTag);
      card.hidden = !shouldShow;
      if (shouldShow) visibleCount += 1;
    });

    if (this.#statusEl) {
      const total = this.#cards.length;
      const label = visibleCount === 1 ? 'hidden study spot' : 'hidden study spots';
      this.#statusEl.textContent = `Showing ${visibleCount} of ${total} ${label}`;
    }

    if (this.#emptyEl) {
      this.#emptyEl.hidden = visibleCount > 0;
    }
  }
}

/* ==========================================================================
   3. Calm Ambient Soundscape Engine (Web Audio API — S1, S5, S7, S8, S10)
   ========================================================================== */
class AmbientSoundEngine {
  #audioCtx = null;
  #activeSource = null;
  #activeGain = null;
  #currentMode = 'off';
  #volume = 0.55;
  #pills;
  #volumeSlider;
  #statusEl;

  constructor() {
    this.#pills = document.querySelectorAll('.audio-pill');
    this.#volumeSlider = document.getElementById('audio-volume');
    this.#statusEl = document.getElementById('audio-status');

    if (!this.#pills.length) return;

    if (this.#volumeSlider) {
      this.#volume = Number(this.#volumeSlider.value) / 100;
      this.#volumeSlider.addEventListener('input', () => {
        this.#volume = Number(this.#volumeSlider.value) / 100;
        this.#applyVolume();
      });
    }

    this.#pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const mode = pill.dataset.sound || 'off';
        this.setMode(mode);
      });
    });
  }

  #targetGainForMode(mode) {
    // Scale comfortable max gain per texture so rain and brown noise feel evenly calm
    const baseMax = mode === 'brown' ? 0.28 : 0.20;
    return Math.max(0.0001, baseMax * this.#volume);
  }

  #applyVolume() {
    if (!this.#activeGain || !this.#audioCtx) return;
    try {
      const target = this.#targetGainForMode(this.#currentMode);
      this.#activeGain.gain.setTargetAtTime(target, this.#audioCtx.currentTime, 0.08);
    } catch (_error) {
      // Ignore gain update errors silently
    }
  }

  setMode(mode) {
    this.stop();
    this.#currentMode = mode;

    this.#pills.forEach((pill) => {
      const isSelected = pill.dataset.sound === mode;
      pill.classList.toggle('is-active', isSelected);
      pill.setAttribute('aria-pressed', String(isSelected));
    });

    if (mode === 'off') {
      this.#updateStatus('');
      return;
    }

    // Wrap Web Audio setup in try...catch so unsupported browsers never throw errors
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) {
        this.#updateStatus('Audio not supported in this browser.');
        return;
      }

      if (!this.#audioCtx) {
        this.#audioCtx = new AudioContextCtor();
      }
      if (this.#audioCtx.state === 'suspended') {
        this.#audioCtx.resume();
      }

      const bufferSize = this.#audioCtx.sampleRate * 3;
      const buffer = this.#audioCtx.createBuffer(1, bufferSize, this.#audioCtx.sampleRate);
      const output = buffer.getChannelData(0);

      if (mode === 'brown') {
        // Generate warm low-frequency brown noise by integrating white noise smoothly
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 2.8;
        }
      } else {
        // Soft rain texture using gentle pink-tinted random noise
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
        }
      }

      const source = this.#audioCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = this.#audioCtx.createBiquadFilter();
      filter.type = mode === 'brown' ? 'lowpass' : 'bandpass';
      filter.frequency.value = mode === 'brown' ? 320 : 950;
      filter.Q.value = mode === 'brown' ? 0.7 : 0.45;

      const gainNode = this.#audioCtx.createGain();
      const targetGain = this.#targetGainForMode(mode);
      gainNode.gain.setValueAtTime(0.0001, this.#audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(targetGain, this.#audioCtx.currentTime + 0.5);

      source.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.#audioCtx.destination);
      source.start();

      this.#activeSource = source;
      this.#activeGain = gainNode;
      this.#updateStatus(mode === 'rain' ? 'Playing soft rain' : 'Playing warm brown noise');
    } catch (_error) {
      this.#updateStatus('Audio unavailable in this browser.');
    }
  }

  /**
   * Gentle completion bell when a focus sprint finishes (non-jarring low sine tone).
   */
  playSoftChime() {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!this.#audioCtx) {
        this.#audioCtx = new AudioContextCtor();
      }
      const osc = this.#audioCtx.createOscillator();
      const gain = this.#audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(432, this.#audioCtx.currentTime);
      gain.gain.setValueAtTime(0.001, this.#audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.09, this.#audioCtx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.#audioCtx.currentTime + 1.4);
      osc.connect(gain);
      gain.connect(this.#audioCtx.destination);
      osc.start();
      osc.stop(this.#audioCtx.currentTime + 1.45);
    } catch (_error) {
      // Ignore audio errors silently to keep console clean
    }
  }

  stop() {
    try {
      if (this.#activeSource) {
        this.#activeSource.stop();
        this.#activeSource.disconnect();
      }
      if (this.#activeGain) {
        this.#activeGain.disconnect();
      }
    } catch (_error) {
      // Source was already stopped
    }
    this.#activeSource = null;
    this.#activeGain = null;
  }

  #updateStatus(text) {
    if (this.#statusEl) {
      this.#statusEl.textContent = text;
    }
  }

  get currentMode() {
    return this.#currentMode;
  }
}

/* ==========================================================================
   4. 2-Minute 4-4-4-4 Box Breathing Reset (S1, S4, S6, S7)
   ========================================================================== */
class BreathingReset {
  static #TOTAL_SECONDS = 120;
  static #PHASES = [
    { label: 'Inhale', className: 'phase-inhale', duration: 4 },
    { label: 'Hold', className: 'phase-hold-in', duration: 4 },
    { label: 'Exhale', className: 'phase-exhale', duration: 4 },
    { label: 'Hold', className: 'phase-hold-out', duration: 4 }
  ];

  #ringEl;
  #phaseEl;
  #countdownEl;
  #feedbackEl;
  #toggleBtn;
  #resetBtn;

  #remainingSeconds = BreathingReset.#TOTAL_SECONDS;
  #elapsedSeconds = 0;
  #isRunning = false;
  #intervalId = null;

  constructor() {
    this.#ringEl = document.getElementById('breathing-ring');
    this.#phaseEl = document.getElementById('breathing-phase');
    this.#countdownEl = document.getElementById('breathing-countdown');
    this.#feedbackEl = document.getElementById('breathing-feedback');
    this.#toggleBtn = document.getElementById('breathing-toggle-btn');
    this.#resetBtn = document.getElementById('breathing-reset-btn');

    if (!this.#ringEl || !this.#toggleBtn) return;

    this.#bindEvents();
    this.#render();
  }

  #bindEvents() {
    this.#toggleBtn.addEventListener('click', () => {
      if (this.#isRunning) {
        this.pause();
      } else {
        this.start();
      }
    });

    if (this.#resetBtn) {
      this.#resetBtn.addEventListener('click', () => this.reset());
    }

    // Hero "2-Min Stress Reset" shortcut focuses the Start Breathing button cleanly
    const heroShortcut = document.getElementById('hero-reset-link');
    if (heroShortcut) {
      heroShortcut.addEventListener('click', () => {
        window.setTimeout(() => this.#toggleBtn.focus({ preventScroll: true }), 400);
      });
    }
  }

  start() {
    if (this.#remainingSeconds <= 0) {
      this.#remainingSeconds = BreathingReset.#TOTAL_SECONDS;
      this.#elapsedSeconds = 0;
    }

    this.#isRunning = true;
    this.#toggleBtn.textContent = 'Pause Breathing';
    if (this.#resetBtn) this.#resetBtn.hidden = false;
    if (this.#feedbackEl) this.#feedbackEl.textContent = 'Follow the circle slowly.';

    this.#render();
    this.#intervalId = window.setInterval(() => this.#tick(), 1000);
  }

  pause() {
    this.#isRunning = false;
    if (this.#intervalId) {
      window.clearInterval(this.#intervalId);
      this.#intervalId = null;
    }
    this.#toggleBtn.textContent = 'Resume Breathing';
    if (this.#feedbackEl) this.#feedbackEl.textContent = 'Paused. Resume whenever you feel ready.';
  }

  reset() {
    this.pause();
    this.#remainingSeconds = BreathingReset.#TOTAL_SECONDS;
    this.#elapsedSeconds = 0;
    this.#toggleBtn.textContent = 'Start Breathing';
    if (this.#resetBtn) this.#resetBtn.hidden = true;
    if (this.#feedbackEl) this.#feedbackEl.textContent = '';
    this.#clearPhaseClasses();
    this.#render();
  }

  #tick() {
    this.#elapsedSeconds += 1;
    this.#remainingSeconds -= 1;

    if (this.#remainingSeconds <= 0) {
      this.pause();
      this.#remainingSeconds = 0;
      this.#toggleBtn.textContent = 'Start Again';
      this.#clearPhaseClasses();
      this.#phaseEl.textContent = 'Done';
      this.#countdownEl.textContent = '0:00';
      if (this.#feedbackEl) {
        this.#feedbackEl.textContent = 'Stress reset complete. Ready to start your focus sprint.';
      }
      return;
    }

    this.#render();
  }

  #clearPhaseClasses() {
    this.#ringEl.classList.remove('phase-inhale', 'phase-hold-in', 'phase-exhale', 'phase-hold-out');
  }

  #render() {
    const cycleSecond = this.#elapsedSeconds % 16;
    const phaseIndex = Math.floor(cycleSecond / 4);
    const secondsIntoPhase = cycleSecond % 4;
    const phaseRemaining = 4 - secondsIntoPhase;
    const currentPhase = BreathingReset.#PHASES[phaseIndex];

    this.#phaseEl.textContent = `${currentPhase.label} · ${phaseRemaining}s`;

    const mins = Math.floor(this.#remainingSeconds / 60);
    const secs = String(this.#remainingSeconds % 60).padStart(2, '0');
    this.#countdownEl.textContent = `${mins}:${secs}`;

    this.#clearPhaseClasses();
    if (this.#isRunning) {
      this.#ringEl.classList.add(currentPhase.className);
    }
  }
}

/* ==========================================================================
   5. Focus Session Timer & Top-3 Task Checklist (OOP + #private + localStorage)
   ========================================================================== */
class FocusSessionManager {
  static #STORAGE_KEY = 'stillaarhus_top3_tasks_v1';
  static #MAX_TASKS = 3;
  static #DEFAULT_TITLE = document.title;

  #soundEngine;
  #modeTabs;
  #displayEl;
  #noticeEl;
  #startBtn;
  #pauseBtn;
  #resetBtn;

  #taskListEl;
  #taskInput;
  #addTaskBtn;
  #clearTasksBtn;
  #emptyHintEl;
  #tasksCountEl;
  #taskFeedbackEl;

  #modeMinutes = 25;
  #remainingSeconds = 25 * 60;
  #isRunning = false;
  #intervalId = null;
  #tasks = [];

  constructor(soundEngine) {
    this.#soundEngine = soundEngine;
    this.#modeTabs = document.querySelectorAll('.mode-tab');
    this.#displayEl = document.getElementById('timer-display');
    this.#noticeEl = document.getElementById('timer-notice');
    this.#startBtn = document.getElementById('timer-start-btn');
    this.#pauseBtn = document.getElementById('timer-pause-btn');
    this.#resetBtn = document.getElementById('timer-reset-btn');

    this.#taskListEl = document.getElementById('task-list');
    this.#taskInput = document.getElementById('task-input');
    this.#addTaskBtn = document.getElementById('add-task-btn');
    this.#clearTasksBtn = document.getElementById('clear-tasks-btn');
    this.#emptyHintEl = document.getElementById('tasks-empty-hint');
    this.#tasksCountEl = document.getElementById('tasks-count');
    this.#taskFeedbackEl = document.getElementById('task-feedback');

    if (!this.#displayEl || !this.#startBtn) return;

    this.#tasks = this.#loadTasks();
    this.#bindTimerEvents();
    this.#bindTaskEvents();
    this.#applySpotContextFromUrl();
    this.#renderTimer();
    this.#renderTasks();
  }

  /**
   * Reads optional ?spot=folkestedet query param when arriving from a spot subpage
   * so the user sees a clear Red Thread connection between the chosen spot and session.
   */
  #applySpotContextFromUrl() {
    const badgeEl = document.getElementById('studio-spot-badge');
    if (!badgeEl) return;

    const spotLabels = {
      folkestedet: 'Session linked to Folkestedet · 0 DKK Riverfront Oasis',
      lynfabrikken: 'Session linked to LYNfabrikken · Creative Rooftop Loft',
      loves: "Session linked to Løve's · Warm Bookshop Café"
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const slug = params.get('spot');
      if (slug && spotLabels[slug]) {
        badgeEl.textContent = spotLabels[slug];
        badgeEl.hidden = false;
      }
    } catch (_error) {
      // Ignore malformed query strings
    }
  }

  #bindTimerEvents() {
    this.#modeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const mins = Number(tab.dataset.minutes) || 25;
        this.switchMode(mins);
      });
    });

    this.#startBtn.addEventListener('click', () => this.startTimer());
    this.#pauseBtn.addEventListener('click', () => this.pauseTimer());
    this.#resetBtn.addEventListener('click', () => this.resetTimer());
  }

  switchMode(minutes) {
    this.pauseTimer();
    this.#modeMinutes = minutes;
    this.#remainingSeconds = minutes * 60;

    this.#modeTabs.forEach((tab) => {
      const isSelected = Number(tab.dataset.minutes) === minutes;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-pressed', String(isSelected));
    });

    this.#setTimerNotice('');
    this.#renderTimer();
  }

  startTimer() {
    if (this.#isRunning) return;
    if (this.#remainingSeconds <= 0) {
      this.#remainingSeconds = this.#modeMinutes * 60;
    }

    this.#isRunning = true;
    this.#setTimerNotice('Stay gentle and focus on one small step.');
    this.#intervalId = window.setInterval(() => {
      this.#remainingSeconds -= 1;
      if (this.#remainingSeconds <= 0) {
        this.#remainingSeconds = 0;
        this.pauseTimer();
        this.#renderTimer();
        if (this.#soundEngine) {
          this.#soundEngine.playSoftChime();
        }
        const nextMsg = this.#modeMinutes === 5
          ? 'Break complete. Ready for your next calm sprint.'
          : 'Sprint complete! Step away for a 5-minute restorative break.';
        this.#setTimerNotice(nextMsg);
        document.title = FocusSessionManager.#DEFAULT_TITLE;
        return;
      }
      this.#renderTimer();
    }, 1000);
  }

  pauseTimer() {
    if (!this.#isRunning) return;
    this.#isRunning = false;
    if (this.#intervalId) {
      window.clearInterval(this.#intervalId);
      this.#intervalId = null;
    }
    this.#setTimerNotice('Timer paused.');
    document.title = FocusSessionManager.#DEFAULT_TITLE;
  }

  resetTimer() {
    this.pauseTimer();
    this.#remainingSeconds = this.#modeMinutes * 60;
    this.#setTimerNotice('');
    this.#renderTimer();
  }

  #renderTimer() {
    const mins = String(Math.floor(this.#remainingSeconds / 60)).padStart(2, '0');
    const secs = String(this.#remainingSeconds % 60).padStart(2, '0');
    const formatted = `${mins}:${secs}`;
    this.#displayEl.textContent = formatted;

    if (this.#isRunning) {
      document.title = `${formatted} · StillAarhus Focus`;
    }
  }

  #setTimerNotice(message) {
    if (this.#noticeEl) {
      this.#noticeEl.textContent = message;
    }
  }

  /* --- Top 3 Session Tasks (Hick's Law anti-overwhelm cap + localStorage) --- */
  #bindTaskEvents() {
    if (!this.#addTaskBtn || !this.#taskInput) return;

    this.#addTaskBtn.addEventListener('click', () => this.#handleAddTask());
    this.#taskInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.#handleAddTask();
      }
    });

    if (this.#clearTasksBtn) {
      this.#clearTasksBtn.addEventListener('click', () => {
        this.#tasks = [];
        this.#saveTasks();
        this.#renderTasks();
        this.#setTaskFeedback('Task list cleared.', false);
      });
    }
  }

  #handleAddTask() {
    const text = this.#taskInput.value.trim();

    if (!text) {
      this.#setTaskFeedback('Write a short task first before clicking Add.', true);
      this.#taskInput.focus();
      return;
    }

    if (this.#tasks.length >= FocusSessionManager.#MAX_TASKS) {
      this.#setTaskFeedback('Limit reached (3 / 3): finishing or removing one task keeps exam focus calm.', true);
      return;
    }

    this.#tasks.push({
      id: `task-${Date.now()}`,
      text,
      done: false
    });

    this.#taskInput.value = '';
    this.#saveTasks();
    this.#renderTasks();

    if (this.#tasks.length === FocusSessionManager.#MAX_TASKS) {
      this.#setTaskFeedback('3 / 3 priorities set — keeping it to three helps prevent study overwhelm.', false);
    } else {
      this.#setTaskFeedback('Task saved for your calm session.', false);
    }
  }

  #toggleTask(id) {
    this.#tasks = this.#tasks.map((item) => (
      item.id === id ? { ...item, done: !item.done } : item
    ));
    this.#saveTasks();
    this.#renderTasks();
  }

  #removeTask(id) {
    this.#tasks = this.#tasks.filter((item) => item.id !== id);
    this.#saveTasks();
    this.#renderTasks();
    this.#setTaskFeedback('', false);
  }

  #loadTasks() {
    try {
      const saved = window.localStorage.getItem(FocusSessionManager.#STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.slice(0, FocusSessionManager.#MAX_TASKS);
        }
      }
    } catch (_error) {
      // Storage blocked or corrupted: fall back gracefully to starter tasks
    }

    // Start clean (0 / 3) per Think-Aloud feedback (Participant 3) so users see all 3 slots open
    return [];
  }

  #saveTasks() {
    try {
      window.localStorage.setItem(FocusSessionManager.#STORAGE_KEY, JSON.stringify(this.#tasks));
    } catch (_error) {
      this.#setTaskFeedback('Note: Browser storage is disabled; tasks stay for this visit.', false);
    }
  }

  #renderTasks() {
    if (!this.#taskListEl) return;
    this.#taskListEl.innerHTML = '';

    this.#tasks.forEach((task) => {
      const li = document.createElement('li');
      li.className = task.done ? 'task-item is-done' : 'task-item';

      const label = document.createElement('label');
      label.className = 'task-item__label';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-item__checkbox';
      checkbox.checked = task.done;
      checkbox.addEventListener('change', () => this.#toggleTask(task.id));

      const span = document.createElement('span');
      span.className = 'task-item__text';
      span.textContent = task.text;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'task-remove-btn';
      removeBtn.setAttribute('aria-label', `Remove task: ${task.text}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => this.#removeTask(task.id));

      label.append(checkbox, span);
      li.append(label, removeBtn);
      this.#taskListEl.appendChild(li);
    });

    if (this.#tasksCountEl) {
      this.#tasksCountEl.textContent = `${this.#tasks.length} / ${FocusSessionManager.#MAX_TASKS}`;
    }

    if (this.#emptyHintEl) {
      this.#emptyHintEl.hidden = this.#tasks.length > 0;
    }

    if (this.#clearTasksBtn) {
      this.#clearTasksBtn.hidden = this.#tasks.length === 0;
    }
  }

  #setTaskFeedback(message, isWarning) {
    if (!this.#taskFeedbackEl) return;
    this.#taskFeedbackEl.textContent = message;
    this.#taskFeedbackEl.classList.toggle('is-warning', Boolean(isWarning));
  }
}

/* ==========================================================================
   6. Validated "Share a Quiet Study Tip" Form (S8 + Will Grant #50–54)
   ========================================================================== */
class QuietTipForm {
  static #STORAGE_KEY = 'stillaarhus_student_tips_v1';
  static #OTHER_OPTION = 'Other quiet spot in Aarhus';

  #form;
  #spotInput;
  #customSpotField;
  #customSpotInput;
  #customSpotError;
  #tipInput;
  #spotError;
  #tipError;
  #statusEl;
  #tipsSection;
  #tipsList;
  #tips = [];

  constructor() {
    this.#form = document.getElementById('tip-form');
    this.#spotInput = document.getElementById('tip-spot');
    this.#customSpotField = document.getElementById('custom-spot-field');
    this.#customSpotInput = document.getElementById('tip-custom-spot');
    this.#customSpotError = document.getElementById('tip-custom-spot-error');
    this.#tipInput = document.getElementById('tip-text');
    this.#spotError = document.getElementById('tip-spot-error');
    this.#tipError = document.getElementById('tip-text-error');
    this.#statusEl = document.getElementById('tip-form-status');
    this.#tipsSection = document.getElementById('submitted-tips');
    this.#tipsList = document.getElementById('submitted-tips-list');

    if (!this.#form) return;

    this.#tips = this.#loadTips();
    this.#renderTips();
    this.#syncCustomSpotField();
    this.#bindEvents();
  }

  #isOtherSelected() {
    return this.#spotInput.value === QuietTipForm.#OTHER_OPTION;
  }

  /**
   * Conditionally reveals the Spot Name field when "Other quiet spot in Aarhus"
   * is selected (Think-Aloud iteration from Participant 4).
   */
  #syncCustomSpotField() {
    if (!this.#customSpotField || !this.#customSpotInput) return;
    const showCustom = this.#isOtherSelected();
    this.#customSpotField.hidden = !showCustom;
    this.#customSpotInput.required = showCustom;

    if (!showCustom) {
      this.#customSpotInput.value = '';
      this.#customSpotInput.classList.remove('is-invalid');
      if (this.#customSpotError) this.#customSpotError.textContent = '';
    }
  }

  #bindEvents() {
    this.#spotInput.addEventListener('change', () => {
      this.#syncCustomSpotField();
      this.#validateSpot();
    });

    if (this.#customSpotInput) {
      this.#customSpotInput.addEventListener('input', () => {
        if (this.#customSpotInput.classList.contains('is-invalid')) {
          this.#validateCustomSpot();
        }
      });
    }

    this.#tipInput.addEventListener('input', () => {
      if (this.#tipInput.classList.contains('is-invalid')) {
        this.#validateTip();
      }
    });

    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      const spotOk = this.#validateSpot();
      const customOk = this.#validateCustomSpot();
      const tipOk = this.#validateTip();

      if (!spotOk || !customOk || !tipOk) {
        this.#statusEl.textContent = '';
        if (!spotOk) {
          this.#spotInput.focus();
        } else if (!customOk && this.#customSpotInput) {
          this.#customSpotInput.focus();
        } else {
          this.#tipInput.focus();
        }
        return;
      }

      const resolvedSpot = this.#isOtherSelected() && this.#customSpotInput
        ? this.#customSpotInput.value.trim()
        : this.#spotInput.value;

      const newTip = {
        spot: resolvedSpot,
        text: this.#tipInput.value.trim()
      };

      this.#tips.unshift(newTip);
      this.#tips = this.#tips.slice(0, 5);
      this.#saveTips();
      this.#renderTips();

      this.#form.reset();
      this.#syncCustomSpotField();
      this.#spotInput.classList.remove('is-invalid');
      this.#tipInput.classList.remove('is-invalid');
      this.#statusEl.textContent = 'Saved locally in your browser and added to Recent Student Tips below.';
    });
  }

  #validateSpot() {
    const valid = Boolean(this.#spotInput.value);
    this.#spotInput.classList.toggle('is-invalid', !valid);
    this.#spotError.textContent = valid ? '' : 'Please choose a study spot from the list.';
    return valid;
  }

  #validateCustomSpot() {
    if (!this.#isOtherSelected() || !this.#customSpotInput) return true;
    const valid = this.#customSpotInput.value.trim().length >= 3;
    this.#customSpotInput.classList.toggle('is-invalid', !valid);
    if (this.#customSpotError) {
      this.#customSpotError.textContent = valid ? '' : 'Please enter the name of your quiet study spot (at least 3 characters).';
    }
    return valid;
  }

  #validateTip() {
    const len = this.#tipInput.value.trim().length;
    const valid = len >= 10;
    this.#tipInput.classList.toggle('is-invalid', !valid);
    this.#tipError.textContent = valid ? '' : 'Please share at least 10 characters so other students can use your tip.';
    return valid;
  }

  #loadTips() {
    try {
      const saved = window.localStorage.getItem(QuietTipForm.#STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_error) {
      // Ignore storage errors
    }
    return [];
  }

  #saveTips() {
    try {
      window.localStorage.setItem(QuietTipForm.#STORAGE_KEY, JSON.stringify(this.#tips));
    } catch (_error) {
      // Ignore storage errors
    }
  }

  #renderTips() {
    if (!this.#tipsSection || !this.#tipsList) return;
    this.#tipsSection.hidden = this.#tips.length === 0;
    this.#tipsList.innerHTML = '';

    this.#tips.forEach((entry) => {
      const li = document.createElement('li');
      li.className = 'submitted-tip-card';

      const strong = document.createElement('strong');
      strong.textContent = entry.spot;

      const p = document.createElement('p');
      p.textContent = entry.text;

      li.append(strong, p);
      this.#tipsList.appendChild(li);
    });
  }
}

/* ==========================================================================
   Initialize Application on DOMContentLoaded
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  new MobileNavDrawer();
  new SpotFilter();
  const soundEngine = new AmbientSoundEngine();
  new BreathingReset();
  new FocusSessionManager(soundEngine);
  new QuietTipForm();
});
