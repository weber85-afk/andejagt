// Styring på iPad (og andre skærme man trykker på):
// - Venstre side af skærmen: et joystick dukker op, der hvor tommelfingeren rører. Træk for at gå.
//   Trækker man det helt ud, løber man. I bilen styrer man med det.
// - Højre side: træk med fingeren for at kigge rundt.
// - Knapperne nederst til højre: skyd, brug (E), hop, lad om (R), skift våben og sigte.
// - ☰ åbner flere knapper (spis, kort, fløjte, lygte ...). Man ser kun dem, man har købt.
// Knapperne "trykker" på de samme taster som tastaturet (game.input.hold/press), så resten af
// spillet ikke behøver at vide, om man spiller på iPad eller computer.
// Det hele vises kun, når <body> har klassen "touch" (sat ved tryk på skærmen) og "in-game".
export function createTouch(game) {
  const { input, config } = game;
  const cfg = config.touch;
  const body = document.body;
  const isTouch = () => body.classList.contains('touch');

  // Har skærmen touch fra starten, viser vi knapperne med det samme.
  // Klikker man med en rigtig mus, skifter spillet tilbage til mus og tastatur.
  if ((navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && matchMedia('(any-pointer: coarse)').matches) body.classList.add('touch');
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') body.classList.add('touch');
    else if (e.pointerType === 'mouse') body.classList.remove('touch');
  }, true);
  // Ingen zoom med to fingre i Safari
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // --- Byg knapperne ---
  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = `
    <div id="touch-zone"></div>
    <div id="stick"><div id="stick-knob"></div></div>
    <div id="touch-buttons"></div>
    <div id="touch-top"></div>
    <div id="touch-more" class="hidden"></div>`;
  document.getElementById('hud').after(root);
  const $ = (id) => root.querySelector(`#${id}`);

  // Én knap. press() kaldes, når fingeren rører den, release() når den slipper
  function makeButton(parent, id, { press, release }) {
    const b = document.createElement('button');
    b.id = `t-${id}`;
    b.innerHTML = '<span class="icon"></span><span class="lbl"></span>';
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      b.classList.add('down');
      press();
    }, { passive: false });
    const up = (e) => {
      e.preventDefault();
      b.classList.remove('down');
      release?.();
    };
    b.addEventListener('touchend', up);
    b.addEventListener('touchcancel', up);
    parent.appendChild(b);
    const set = { icon: null, lbl: null, show: null };
    return {
      el: b,
      // Vis eller skjul knappen og skift ikon og tekst (kun når noget ændrer sig)
      set(show, icon, lbl) {
        if (show !== set.show) b.classList.toggle('hidden', !show);
        if (icon !== set.icon) b.firstChild.textContent = icon;
        if (lbl !== set.lbl) b.lastChild.textContent = lbl;
        Object.assign(set, { show, icon, lbl });
      },
    };
  }

  const tap = (code) => ({ press: () => input.press(code) });
  const holdKey = (code) => ({ press: () => input.hold(code, true), release: () => input.hold(code, false) });

  const buttonsEl = $('touch-buttons');
  const top = $('touch-top');
  const moreEl = $('touch-more');
  let moreOpen = false;
  function toggleMore(open = !moreOpen) {
    moreOpen = open;
    moreEl.classList.toggle('hidden', !open);
  }

  const shoot = makeButton(buttonsEl, 'shoot', { press: () => input.mouseButton(true), release: () => input.mouseButton(false) });
  const use = makeButton(buttonsEl, 'use', tap('KeyE'));
  const jump = makeButton(buttonsEl, 'jump', holdKey('Space'));
  const reload = makeButton(buttonsEl, 'reload', tap('KeyR'));
  const scope = makeButton(buttonsEl, 'scope', tap('KeyZ'));
  const weapon = makeButton(buttonsEl, 'weapon', {
    press() {
      // Skift til det næste våben, man har (som at trykke 1-6)
      const owned = game.weapon.owned;
      const i = owned.indexOf(game.weapon.current);
      for (let step = 1; step <= owned.length; step++) {
        const n = (i + step) % owned.length;
        if (owned[n]) {
          input.press(`Digit${n + 1}`);
          return;
        }
      }
    },
  });
  const photoStop = makeButton(buttonsEl, 'photo-stop', tap('KeyP'));

  const pause = makeButton(top, 'pause', {
    press() {
      toggleMore(false);
      game.save.save();
      game.screens.showPause();
    },
  });
  const more = makeButton(top, 'more', { press: () => toggleMore() });
  pause.set(true, '⏸️', '');
  more.set(true, '☰', '');

  // Knapperne under ☰: [ikon, tekst, tast, hvornår den vises]
  const shop = game.shop;
  const has = (id) => shop.has(id);
  const MORE = [
    ['🍗', 'Spis', 'KeyF', () => true],
    ['🗺️', 'Kort', 'KeyM', () => has('mapCompass')],
    ['🎥', 'Kamera', 'KeyV', () => true],
    ['🐕', 'Bliv / kom', 'KeyG', () => game.dogs?.owned],
    ['🎵', 'Fløjte', 'KeyQ', () => has('whistle')],
    ['🎺', 'Hjortekald', 'KeyC', () => has('deerCall')],
    ['🔦', 'Lygte', 'KeyL', () => has('flashlight')],
    ['👀', 'Kikkert', 'KeyB', () => has('binoculars')],
    ['🌙', 'Nattesyn', 'KeyN', () => has('nightVision')],
    ['🪤', 'Fælde', 'KeyT', () => (game.state.traps ?? 0) > 0],
    ['🐴', 'Kald ridedyr', 'KeyJ', () => Object.keys(config.rides).some(has)],
    ['🦅', 'Falk', 'KeyY', () => has('falcon')],
    ['📯', 'Horn', 'KeyH', () => game.player.vehicle?.drive],
    ['📷', 'Foto', 'KeyP', () => true],
  ].map(([icon, lbl, code, show]) => {
    const b = makeButton(moreEl, code, {
      press() {
        input.press(code);
        toggleMore(false);
      },
    });
    b.set(true, icon, lbl);
    return { b, icon, lbl, show };
  });

  // --- Joysticket og at kigge rundt ---
  const zone = $('touch-zone');
  const stickEl = $('stick');
  const knob = $('stick-knob');
  let stickId = null;    // Hvilken finger styrer joysticket
  let stickX = 0;
  let stickY = 0;
  let lookId = null;     // Hvilken finger kigger rundt
  let lookX = 0;
  let lookY = 0;

  function setStick(x, y) {
    let dx = x - stickX;
    let dy = y - stickY;
    const len = Math.hypot(dx, dy);
    if (len > cfg.stickSize) {
      dx = (dx / len) * cfg.stickSize;
      dy = (dy / len) * cfg.stickSize;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // Joysticket trykker på W, A, S og D (og Shift, når det er trukket helt ud)
    const nx = dx / cfg.stickSize;
    const ny = dy / cfg.stickSize;
    input.hold('KeyW', ny < -cfg.walkAt);
    input.hold('KeyS', ny > cfg.walkAt);
    input.hold('KeyA', nx < -cfg.walkAt);
    input.hold('KeyD', nx > cfg.walkAt);
    input.hold('ShiftLeft', Math.hypot(nx, ny) >= cfg.runAt);
  }

  function stopStick() {
    stickId = null;
    stickEl.classList.remove('active');
    knob.style.transform = '';
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) input.hold(code, false);
  }

  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (moreOpen) toggleMore(false);
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && stickId === null) {
        stickId = t.identifier;
        stickX = t.clientX;
        stickY = t.clientY;
        stickEl.style.left = `${stickX}px`;
        stickEl.style.top = `${stickY}px`;
        stickEl.classList.add('active');
        setStick(stickX, stickY);
      } else if (lookId === null) {
        lookId = t.identifier;
        lookX = t.clientX;
        lookY = t.clientY;
      }
    }
  }, { passive: false });

  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) setStick(t.clientX, t.clientY);
      if (t.identifier === lookId) {
        input.look(t.clientX - lookX, t.clientY - lookY);
        lookX = t.clientX;
        lookY = t.clientY;
      }
    }
  }, { passive: false });

  function release(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) stopStick();
      if (t.identifier === lookId) lookId = null;
    }
  }
  zone.addEventListener('touchend', release);
  zone.addEventListener('touchcancel', release);

  // Skifter man til en anden app på iPad'en, gemmes spillet, og det holder pause
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && body.classList.contains('in-game')) {
      game.save.save();
      game.screens.showPause();
    }
  });

  // Ikoner for tasterne, så teksterne i spillet passer til knapperne
  const ICONS = { E: '✋', R: '🔄', Q: '🎵', C: '🎺', N: '🌙', M: '🗺️', J: '🐴', Y: '🦅', T: '🪤', L: '🔦', B: '👀', G: '🐕', F: '🍗', V: '🎥', P: '📷', H: '📯', Z: '🔭' };
  const icon = (key) => ICONS[key] ?? (/^[1-6]$/.test(key) ? '🔫' : null);

  const GUN_ICON = { rifle: '🎯', shotgun: '🎯', bigRifle: '🎯', bow: '🏹', rod: '🎣' };

  return {
    // Spiller man med touch lige nu?
    get on() { return isTouch(); },

    // "Tryk E" bliver til "Tryk ✋" osv., når man spiller på iPad
    keyName(text) {
      if (!isTouch() || typeof text !== 'string') return text;
      return text
        .replace(/(Tryk|tryk|med) (<b>)?([A-Z1-6])(<\/b>)?(?![\wæøåÆØÅ])/g, (m, word, b1 = '', key, b2 = '') => (icon(key) ? `${word} ${b1}${icon(key)}${b2}` : m))
        .replace(/\(([A-Z])\)/g, (m, key) => (ICONS[key] ? `(${ICONS[key]})` : m))
        .replace(/WASD/g, '🕹️')
        .replace('klik for at skyde', 'tryk på 🎯 for at skyde')
        .replace('KLIK!', 'TRYK PÅ 🎣!');
    },

    // Slip alle knapper (når en menu åbner)
    reset() {
      stopStick();
      lookId = null;
      toggleMore(false);
      input.releaseAll();
    },

    // Opdater hvilke knapper der vises (kører kun, mens man spiller)
    update() {
      if (!isTouch()) return;
      const v = game.player.vehicle;
      const inCar = !!v?.drive;
      const photo = !!game.photo?.on;
      const current = game.weapon?.current;
      body.classList.toggle('touch-photo', photo);

      shoot.set(photo || (!inCar && GUN_ICON[current] !== undefined), photo ? '📷' : GUN_ICON[current] ?? '🎯', photo ? 'Billede' : current === 'rod' ? 'Kast' : 'Skyd');
      photoStop.set(photo, '✖', 'Stop foto');
      if (photo) return;

      use.set(true, '✋', 'Brug');
      use.el.classList.toggle('ready', game.hud.hasPrompt);
      jump.set(inCar || !v, inCar ? '🛑' : '⬆️', inCar ? 'Bremse' : 'Hop');
      const gun = ['rifle', 'shotgun', 'bigRifle'].includes(current);
      reload.set(inCar || gun, inCar ? '📻' : '🔄', inCar ? 'Radio' : 'Lad om');
      scope.set(!inCar && (has('scope') || has('bigRifle')), '🔭', 'Sigte');
      weapon.set(!inCar && game.weapon.owned.filter(Boolean).length > 1, '🔫', 'Våben');
      if (moreOpen) for (const m of MORE) m.b.set(!!m.show(), m.icon, m.lbl);
    },
  };
}
