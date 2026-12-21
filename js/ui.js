/* RIFT ARENA – DOM interface: HUD, menus, scoreboard, settings and feeds */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.round(n).toString();
  const hasNumber = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const psBlock = (label, value, tone) =>
    '<div class="ps"><span>' + label + '</span><b' + (tone ? ' class="' + tone + '"' : '') + '>' + value + '</b></div>';

  class UI {
    constructor(game) {
      this.game = game;
      this.el = {};
      this._cache = {};
      this._annTimer = 0;
      this._shieldOn = false;
      this._zoomOn = false;
      this._zoomId = null;
      this._speedFx = -1;
      this._hintTimer = 0;
      this._openModal = null;
      this._modalReturn = null;
      this._scoreSig = '';
      this._scoreRowsSig = '';
      this._objSig = '';
      this._capture();
      this._bind();
    }

    _capture() {
      const ids = [
        'hud', 'zoom-overlay', 'hurt-vignette', 'kill-flash', 'speed-lines', 'crosshair', 'hitmarker', 'damage-indicator', 'killfeed', 'pickup-feed',
        'center-announce', 'announce-main', 'announce-sub', 'spawn-shield', 'spawn-shield-time', 'low-ammo',
        'health-value', 'armor-value', 'health-bar', 'armor-bar', 'weapon-slot-label', 'weapon-kind', 'weapon-name',
        'ammo-count', 'ammo-type', 'weapon-slots', 'hud-timer', 'hud-fraglimit', 'hud-miniboard', 'scoreboard',
        'score-body', 'score-fraglimit', 'score-time', 'death-overlay', 'death-by', 'death-title', 'respawn-count',
        'respawn-fill', 'fps-counter', 'hud-hint', 'menu', 'pause', 'end', 'settings-modal', 'howto-modal', 'loading',
        'btn-play', 'btn-howto', 'btn-settings', 'btn-resume', 'btn-pause-settings', 'btn-restart', 'btn-pause-menu',
        'btn-again', 'btn-end-menu', 'pause-stats', 'end-title', 'end-sub', 'end-eyebrow', 'end-card', 'end-body',
        'end-recap',
        'hud-mode-name', 'hud-mode-sub-label', 'hud-objective', 'obj-scores', 'obj-zones',
        'score-mode', 'score-limit-label',
        'set-sensitivity', 'out-sensitivity', 'set-fov', 'out-fov', 'set-volume', 'out-volume',
        'set-music', 'out-music', 'set-music-choice', 'setup-limit-label', 'setup-foot',
        'menu-eyebrow', 'menu-blurb', 'map-note',
      ];
      for (const id of ids) this.el[id] = $(id);
      this.el.healthBlock = this.el['health-value'].closest('.stat-block');
      this.el.armorBlock = this.el['armor-value'].closest('.stat-block');
      this.el.dmgArrow = this.el['damage-indicator'].querySelector('.dmg-arrow');
      this.el.slots = {};
      this.el['weapon-slots'].querySelectorAll('.wslot').forEach((s) => {
        this.el.slots[s.dataset.weapon] = { root: s, ammo: s.querySelector('.wammo') };
      });
      this.segmented = {};
      document.querySelectorAll('.segmented[data-setting]').forEach((seg) => {
        const key = seg.dataset.setting;
        if (!this.segmented[key]) this.segmented[key] = [];
        this.segmented[key].push(seg);
      });
    }

    _bind() {
      const g = this.game, el = this.el;
      const click = (node, fn) => { if (node) node.addEventListener('click', (e) => { g.sfxUi('uiClick'); fn(e); }); };
      const hover = (node) => { if (node) node.addEventListener('mouseenter', () => g.sfxUi('uiHover')); };

      click(el['btn-play'], () => g.startMatch());
      click(el['btn-howto'], (e) => this.openModal('howto-modal', e.currentTarget));
      click(el['btn-settings'], (e) => this.openModal('settings-modal', e.currentTarget));
      click(el['btn-resume'], () => g.resume());
      click(el['btn-pause-settings'], (e) => this.openModal('settings-modal', e.currentTarget));
      click(el['btn-restart'], () => g.startMatch());
      click(el['btn-pause-menu'], () => g.toMenu());
      click(el['btn-again'], () => g.startMatch());
      click(el['btn-end-menu'], () => g.toMenu());

      document.querySelectorAll('.btn').forEach(hover);

      document.querySelectorAll('[data-close]').forEach((b) => {
        b.addEventListener('click', () => this.closeModal(b.dataset.close));
      });
      [el['settings-modal'], el['howto-modal']].forEach((m) => {
        m.addEventListener('mousedown', (e) => { if (e.target === m) this.closeModal(m.id); });
      });

      // Keep keyboard focus inside an open dialog; the menu/pause screens stay in the DOM behind it.
      document.addEventListener('keydown', (e) => {
        if ((e.key !== 'Tab' && e.code !== 'Tab') || !this._openModal) return;
        const modal = this.el[this._openModal];
        if (!modal) return;
        const items = Array.from(modal.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
          .filter((n) => !n.disabled);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        const current = document.activeElement;
        const inside = modal.contains(current);
        if (e.shiftKey) {
          if (!inside || current === first) { e.preventDefault(); last.focus(); }
        } else if (!inside || current === last) {
          e.preventDefault(); first.focus();
        }
      });

      // segmented controls
      Object.keys(this.segmented).forEach((key) => {
        this.segmented[key].forEach((seg) => {
          seg.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-value]');
            if (!btn || btn.disabled) return;
            if (key === 'map' && g.state !== 'menu') return;
            let val = btn.dataset.value;
            if (key === 'bots' || key === 'fragLimit') val = parseInt(val, 10);
            else if (key === 'showFps') val = val === 'true';
            g.changeSetting(key, val);
            this.syncSettings(g.settings);
            g.sfxUi('uiClick');
          });
        });
      });

      // sliders
      const bindRange = (input, out, key, format, map) => {
        input.addEventListener('input', () => {
          const v = parseFloat(input.value);
          g.changeSetting(key, map ? map(v) : v);
          out.textContent = format(v);
          this._rangeFill(input);
        });
      };
      bindRange(el['set-sensitivity'], el['out-sensitivity'], 'sensitivity', (v) => v.toFixed(2));
      bindRange(el['set-fov'], el['out-fov'], 'fov', (v) => Math.round(v) + '°');
      bindRange(el['set-volume'], el['out-volume'], 'volume', (v) => Math.round(v) + '%', (v) => v / 100);
      bindRange(el['set-music'], el['out-music'], 'musicVolume', (v) => Math.round(v) + '%', (v) => v / 100);

      // soundtrack selector (populated from RA.MUSIC_CHOICES)
      const musicSel = el['set-music-choice'];
      if (musicSel) {
        musicSel.innerHTML = (RA.MUSIC_CHOICES || []).map((c) => '<option value="' + c.id + '">' + c.label + '</option>').join('');
        musicSel.addEventListener('change', () => {
          g.changeSetting('musicChoice', musicSel.value);
          this.syncSettings(g.settings);
          g.sfxUi('uiClick');
        });
      }
    }

    _rangeFill(input) {
      const min = parseFloat(input.min), max = parseFloat(input.max), v = parseFloat(input.value);
      input.style.setProperty('--fill', ((v - min) / (max - min)) * 100 + '%');
    }

    syncSettings(s) {
      const seg = this.segmented;
      const mark = (key, value) => {
        if (!seg[key]) return;
        seg[key].forEach((el) => {
          el.querySelectorAll('button').forEach((b) => {
            const bv = b.dataset.value;
            const match = typeof value === 'boolean' ? (bv === 'true') === value : bv === String(value);
            b.classList.toggle('active', match);
            b.setAttribute('aria-pressed', match ? 'true' : 'false');
          });
        });
      };
      mark('difficulty', s.difficulty);
      mark('bots', s.bots);
      mark('fragLimit', s.fragLimit);
      mark('quality', s.quality);
      mark('showFps', !!s.showFps);
      mark('map', s.map);
      mark('mode', s.mode);
      mark('loadout', s.loadout);

      const set = (input, out, value, format) => {
        input.value = value;
        out.textContent = format(parseFloat(value));
        this._rangeFill(input);
      };
      set(this.el['set-sensitivity'], this.el['out-sensitivity'], s.sensitivity, (v) => v.toFixed(2));
      set(this.el['set-fov'], this.el['out-fov'], s.fov, (v) => Math.round(v) + '°');
      set(this.el['set-volume'], this.el['out-volume'], s.volume * 100, (v) => Math.round(v) + '%');
      set(this.el['set-music'], this.el['out-music'], (s.musicVolume === undefined ? 0.55 : s.musicVolume) * 100, (v) => Math.round(v) + '%');
      if (this.el['set-music-choice']) {
        const want = s.musicChoice || 'auto';
        this.el['set-music-choice'].value = Array.from(this.el['set-music-choice'].options).some((o) => o.value === want) ? want : 'auto';
      }

      this._cache.fpsOn = s.showFps;
      if (!s.showFps) this.el['fps-counter'].classList.add('hidden');
      this.syncModeLabels(s);
      this.syncMap();
    }

    // Mode-dependent menu/HUD text: goal label, goal limit (frag / score) and rules footer.
    syncModeLabels(s) {
      const mode = (RA.MODES && RA.MODES[s.mode]) || (RA.MODES && RA.MODES.dm) || { name: 'DEATHMATCH', goalLabel: 'FRAG-GRÄNS', goalScale: 1, foot: '' };
      const limit = s.fragLimit * (mode.goalScale || 1);
      const el = this.el;
      const setText = (node, val) => { if (node) node.textContent = val; };
      setText(el['hud-mode-name'], mode.name);
      setText(el['hud-mode-sub-label'], mode.goalLabel);
      setText(el['hud-fraglimit'], String(limit));
      setText(el['score-mode'], mode.name);
      setText(el['score-limit-label'], mode.goalLabel);
      setText(el['score-fraglimit'], String(limit));
      setText(el['setup-limit-label'], mode.goalLabel);
      if (el['setup-foot']) el['setup-foot'].innerHTML = (mode.foot || '').replace('MATCHTID 10:00', 'MATCHTID <b>10:00</b>');
      if (this.segmented.fragLimit) {
        this.segmented.fragLimit.forEach((seg) => {
          seg.querySelectorAll('button[data-value]').forEach((b) => {
            const base = parseInt(b.dataset.value, 10);
            b.textContent = String(base * (mode.goalScale || 1));
          });
        });
      }
    }

    // Refresh map branding, selection and whether the map switch is available.
    syncMap() {
      const g = this.game, s = g.settings, el = this.el;
      const def = RA.MAPS && RA.MAPS[s.map];
      const mode = (RA.MODES && RA.MODES[s.mode]) || null;
      if (def) {
        const sector = def.sector || def.eyebrow || '';
        if (el['menu-eyebrow']) el['menu-eyebrow'].innerHTML = '<span class="eyebrow-line"></span> ' + sector + (mode ? ' // ' + mode.eyebrow : '');
        if (el['menu-blurb']) el['menu-blurb'].textContent = def.blurb + (mode && mode.desc ? ' ' + mode.desc : '');
      }
      const canSwitch = g.state === 'menu';
      if (this.segmented.map) {
        this.segmented.map.forEach((seg) => {
          seg.classList.toggle('is-locked', !canSwitch);
          seg.querySelectorAll('button').forEach((b) => {
            b.disabled = !canSwitch;
            const active = b.dataset.value === s.map;
            b.classList.toggle('active', active);
            b.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
        });
      }
      if (el['map-note']) el['map-note'].textContent = canSwitch ? 'Byts direkt – sparas automatiskt' : 'Kan bara bytas i huvudmenyn';
    }

    openModal(id, opener) {
      const modal = this.el[id];
      if (!modal) return;
      // Remember who opened the dialog so focus can return there when it closes.
      const active = document.activeElement;
      const from = opener && typeof opener.focus === 'function' ? opener : active;
      if (!this._openModal) this._modalReturn = from && from !== document.body && !modal.contains(from) ? from : null;
      modal.classList.remove('hidden');
      this._openModal = id;
      if (id === 'settings-modal') this.syncMap();
      const target = modal.querySelector('.modal-close') || modal.querySelector('button');
      if (target) target.focus();
    }

    closeModal(id) {
      const modal = this.el[id];
      if (!modal) return;
      modal.classList.add('hidden');
      if (this._openModal === id) {
        this._openModal = null;
        this._restoreModalFocus();
      }
    }

    _restoreModalFocus() {
      const target = this._modalReturn;
      this._modalReturn = null;
      if (target && target.isConnected && !target.closest('.hidden') && typeof target.focus === 'function') target.focus();
    }

    anyModalOpen() {
      return !this.el['settings-modal'].classList.contains('hidden') || !this.el['howto-modal'].classList.contains('hidden');
    }

    closeAllModals() {
      const wasOpen = this.anyModalOpen();
      this.el['settings-modal'].classList.add('hidden');
      this.el['howto-modal'].classList.add('hidden');
      this._openModal = null;
      if (wasOpen) this._restoreModalFocus();
      else this._modalReturn = null;
    }

    hideLoading() {
      const l = this.el.loading;
      if (!l) return;
      l.classList.add('done');
      setTimeout(() => { l.style.display = 'none'; }, 700);
    }

    showMenu() {
      this.el.menu.classList.remove('hidden');
      this.el.pause.classList.add('hidden');
      this.el.end.classList.add('hidden');
      this.closeAllModals();
      this.setHud(false);
      this.setZoom(false);
      this.updateObjective(null);
      this.syncMap();
    }

    showHud(on) {
      this.el.hud.classList.toggle('hidden', !on);
    }

    setHud(on) {
      this.el.hud.classList.toggle('hidden', !on);
      if (on) {
        this.el['hud-hint'].classList.remove('fade');
        clearTimeout(this._hintTimer);
        this._hintTimer = setTimeout(() => this.el['hud-hint'].classList.add('fade'), 14000);
        this._cache = {};
        this._scoreSig = '';
        this._scoreRowsSig = '';
        this._objSig = '';
      }
    }

    setZoom(on, wdef) {
      const id = on && wdef ? wdef.id : null;
      if (this._zoomOn === on && this._zoomId === id) return;
      this._zoomOn = on;
      this._zoomId = id;
      const ov = this.el['zoom-overlay'];
      ov.classList.toggle('on', on);
      ov.classList.toggle('rail', on && id === 'rail');
      ov.classList.toggle('lite', on && id !== 'rail');
      if (on && wdef) {
        const base = this.game.settings.fov || 100;
        const mult = base / (wdef.zoomFov || base);
        const readout = ov.querySelector('.scope-readout');
        if (readout) readout.textContent = (wdef.short || wdef.id).toUpperCase() + ' // OPTIK ' + mult.toFixed(1).replace('.', ',') + 'x';
      }
      this.el.crosshair.classList.toggle('zoom', on);
    }

    // Screen-space kill celebration: a short warm flash on every frag, a stronger golden
    // burst for streak / multi-kill awards.
    killFlash(kind) {
      const el = this.el['kill-flash'];
      if (!el) return;
      el.className = '';
      void el.offsetWidth;
      el.className = kind === 'streak' ? 'streak' : 'kill';
    }

    // Radial speed lines and FOV kick when the player is launched / flying fast.
    setSpeedFx(k) {
      const el = this.el['speed-lines'];
      if (!el) return;
      const v = Math.round(Math.max(0, Math.min(1, k)) * 100) / 100;
      if (v === this._speedFx) return;
      this._speedFx = v;
      el.style.opacity = v > 0.01 ? String(v) : '0';
      el.classList.toggle('on', v > 0.02);
    }

    // ------------------------------------------------------------- per-frame HUD
    updateHud(d) {
      const c = this._cache, el = this.el;
      const setText = (key, node, val) => {
        if (c[key] !== val) { c[key] = val; node.textContent = val; }
      };
      setText('hp', el['health-value'], fmt(d.health));
      setText('ar', el['armor-value'], fmt(d.armor));
      if (c.hpPct !== d.health) {
        c.hpPct = d.health;
        el['health-bar'].style.width = Math.max(0, Math.min(100, d.health / 2)) + '%';
      }
      if (c.arPct !== d.armor) {
        c.arPct = d.armor;
        el['armor-bar'].style.width = Math.min(100, (d.armor / 150) * 100) + '%';
      }
      const healthCls = d.health > 100 ? 'mega' : d.health <= 30 ? 'low' : '';
      if (c.hpCls !== healthCls) {
        c.hpCls = healthCls;
        el.healthBlock.classList.toggle('low', healthCls === 'low');
        el.healthBlock.classList.toggle('mega', healthCls === 'mega');
      }
      if (c.armorZero !== (d.armor <= 0)) {
        c.armorZero = d.armor <= 0;
        el.armorBlock.classList.toggle('none', d.armor <= 0);
      }
      setText('wname', el['weapon-name'], d.weapon.name.toUpperCase());
      setText('wslot', el['weapon-slot-label'], 'VAPEN 0' + d.weapon.slot);
      setText('wkind', el['weapon-kind'], d.weaponKind);
      const ammoStr = d.ammoInfinite ? '∞' : String(d.ammo);
      setText('ammo', el['ammo-count'], ammoStr);
      setText('ammotype', el['ammo-type'], d.weapon.ammo ? (d.ammoInfinite ? 'OÄNDLIGT' : RA.AMMO[d.weapon.ammo].name.toUpperCase()) : 'OÄNDLIGT');
      const low = !d.ammoInfinite && d.ammo <= 5;
      if (c.ammoLow !== low) { c.ammoLow = low; el['ammo-count'].classList.toggle('low', low); }
      if (c.weaponId !== d.weapon.id) {
        c.weaponId = d.weapon.id;
        el.crosshair.className = d.weapon.id;
        if (this._zoomOn) el.crosshair.classList.add('zoom');
      }
      // weapon slots
      for (const id of RA.WEAPON_ORDER) {
        const slot = el.slots[id], st = d.slots[id];
        const key = 'slot_' + id;
        const sig = st.owned ? (st.active ? 2 : 1) : 0;
        const sigFull = sig + (st.empty ? 'e' : '') + ':' + st.ammoText;
        if (c[key] !== sigFull) {
          c[key] = sigFull;
          slot.root.classList.toggle('owned', st.owned);
          slot.root.classList.toggle('active', !!st.active);
          slot.root.classList.toggle('empty', !!st.empty);
          slot.ammo.textContent = st.ammoText;
        }
      }
      // timer
      setText('timer', el['hud-timer'], d.timeStr);
      const lowTime = d.timeLeft <= 30;
      if (c.lowTime !== lowTime) { c.lowTime = lowTime; el['hud-timer'].classList.toggle('low', lowTime); }
      // spawn shield
      const shield = d.spawnProtect > 0.02 && d.alive;
      if (shield !== this._shieldOn) { this._shieldOn = shield; el['spawn-shield'].classList.toggle('on', shield); }
      if (shield) setText('shieldT', el['spawn-shield-time'], d.spawnProtect.toFixed(1));
      // low ammo warning
      const lowAmmo = d.alive && !d.ammoInfinite && d.ammo <= 0;
      if (c.lowAmmo !== lowAmmo) {
        c.lowAmmo = lowAmmo;
        el['low-ammo'].classList.toggle('on', lowAmmo);
        el['low-ammo'].textContent = lowAmmo ? 'SLUT PÅ AMMUNITION – BYT VAPEN' : '';
      }
      // hurt vignette + low-health pulse
      const crit = d.alive && d.health > 0 && d.health <= 30;
      const pulse = crit ? 0.13 + 0.1 * (0.5 + 0.5 * Math.sin((d.time || 0) * (d.health <= 15 ? 8.2 : 5.6))) : 0;
      const op = Math.max(Math.min(0.95, d.hurt), pulse);
      if (op > 0.01) el['hurt-vignette'].style.opacity = op.toFixed(2);
      else if (c.hurtOn) el['hurt-vignette'].style.opacity = '0';
      c.hurtOn = op > 0.01;
    }

    clearFeeds() {
      this.el.killfeed.innerHTML = '';
      this.el['pickup-feed'].innerHTML = '';
      this.el.hitmarker.className = '';
      this.el['damage-indicator'].className = '';
      this.clearAnnounce();
    }

    setHealthDamageFlash() {}

    updateMiniboard(rows, playerId) {
      const box = this.el['hud-miniboard'];
      const sig = rows.map((r) => r.id + ':' + r.frags + ':' + r.rank).join('|');
      if (this._cache.miniSig === sig) return;
      this._cache.miniSig = sig;
      let html = '';
      for (const r of rows) {
        html += '<div class="mini-row' + (r.id === playerId ? ' you' : '') + (r.rank === 1 ? ' leader' : '') + '">' +
          '<span class="mr-rank">' + r.rank + '</span>' +
          '<span class="mr-name" style="color:' + r.css + '">' + r.name + '</span>' +
          '<span class="mr-frags">' + r.frags + '</span></div>';
      }
      box.innerHTML = html;
    }

    // Team scores and (in Domination) the three capture-zone chips with progress bars.
    updateObjective(info) {
      const box = this.el['hud-objective'];
      if (!box) return;
      if (!info) {
        if (this._objSig !== 'off') { this._objSig = 'off'; box.classList.add('hidden'); }
        return;
      }
      const zs = info.zones || null;
      const sig = info.mode + '|' + info.scores.join(',') + '|' + info.limit + '|' + (zs
        ? zs.map((z) => z.id + ':' + z.owner + ':' + Math.round(z.progress * 50) + ':' + (z.contested ? 1 : 0) + ':' + (z.capturing === undefined ? -1 : z.capturing)).join(',')
        : '');
      if (this._objSig === sig) return;
      this._objSig = sig;
      box.classList.remove('hidden');
      this.el['obj-scores'].innerHTML =
        '<span class="obj-team blue"><i>BLÅ</i><b>' + info.scores[0] + '</b></span>' +
        '<span class="obj-sep">–</span>' +
        '<span class="obj-team red"><i>RÖD</i><b>' + info.scores[1] + '</b></span>' +
        '<span class="obj-goal">MÅL ' + info.limit + '</span>';
      if (zs && zs.length) {
        let h = '';
        for (const z of zs) {
          const owner = z.owner === 0 ? 'blue' : z.owner === 1 ? 'red' : 'neutral';
          const cap = z.capturing === 0 || z.capturing === 1 ? ' cap-' + (z.capturing === 0 ? 'blue' : 'red') : '';
          const pct = Math.round(Math.max(0, Math.min(1, z.progress)) * 100);
          h += '<span class="zone-chip ' + owner + cap + (z.contested ? ' contested' : '') + '">' +
            '<b>' + z.id + '</b><em>' + z.name + '</em>' +
            '<i class="zone-bar"><u style="width:' + pct + '%"></u></i></span>';
        }
        this.el['obj-zones'].innerHTML = h;
        this.el['obj-zones'].classList.remove('hidden');
      } else {
        this.el['obj-zones'].innerHTML = '';
        this.el['obj-zones'].classList.add('hidden');
      }
    }

    setFps(fps) {
      if (!this.game.settings.showFps) return;
      const el = this.el['fps-counter'];
      el.classList.remove('hidden');
      if (this._cache.fps !== fps) { this._cache.fps = fps; el.textContent = fps + ' FPS'; }
    }

    // ------------------------------------------------------------- feeds & feedback
    hitmarker(kill) {
      const h = this.el.hitmarker;
      h.classList.remove('show', 'kill');
      void h.offsetWidth;
      h.classList.add('show');
      if (kill) h.classList.add('kill');
    }

    damageFrom(dx, dz, yaw) {
      // dx,dz: vector from the player toward the attacker in world space
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      const dotF = dx * -sin + dz * -cos;
      const dotR = dx * cos + dz * -sin;
      const rel = Math.atan2(dotR, dotF);
      const ind = this.el['damage-indicator'];
      ind.style.transform = 'rotate(' + (rel * 180 / Math.PI).toFixed(1) + 'deg)';
      ind.classList.remove('show');
      void ind.offsetWidth;
      ind.classList.add('show');
    }

    killfeed(killerName, killerCss, weaponLabel, victimName, victimCss, mine, suicide) {
      const box = this.el.killfeed;
      const row = document.createElement('div');
      row.className = 'kf-row' + (mine ? ' mine' : '');
      if (suicide) {
        row.innerHTML =
          '<span style="color:' + victimCss + '">' + victimName + '</span>' +
          '<span class="kf-verb">självmord</span>' +
          '<span class="kf-weapon">' + weaponLabel + '</span>';
      } else {
        row.innerHTML =
          '<span style="color:' + killerCss + '">' + killerName + '</span>' +
          '<span class="kf-weapon">' + weaponLabel + '</span>' +
          '<span class="kf-verb">›</span>' +
          '<span style="color:' + victimCss + '">' + victimName + '</span>';
      }
      box.appendChild(row);
      while (box.children.length > 6) box.removeChild(box.firstChild);
      setTimeout(() => { row.classList.add('out'); }, 5200);
      setTimeout(() => { if (row.parentNode) row.parentNode.removeChild(row); }, 5680);
    }

    pickupFeed(text, sub, color) {
      const box = this.el['pickup-feed'];
      const row = document.createElement('div');
      row.className = 'pk-row';
      row.style.setProperty('--pk-color', color || '#36e2ff');
      row.innerHTML = (sub ? '<small>' + sub + '</small>' : '') + '<span>' + text + '</span>';
      box.appendChild(row);
      while (box.children.length > 6) box.removeChild(box.firstChild);
      setTimeout(() => { row.classList.add('out'); }, 2400);
      setTimeout(() => { if (row.parentNode) row.parentNode.removeChild(row); }, 2900);
    }

    announce(main, sub, kind, hold) {
      const box = this.el['center-announce'];
      this.el['announce-main'].textContent = main;
      this.el['announce-sub'].textContent = sub || '';
      box.className = '';
      box.style.setProperty('--ann-hold', (hold === undefined ? 1.1 : hold) + 's');
      void box.offsetWidth;
      box.className = 'show ' + (kind || '');
      this._annKind = kind;
    }

    clearAnnounce() {
      this.el['center-announce'].className = '';
    }

    // ------------------------------------------------------------- scoreboard
    _rowHtml(r, idx, playerId) {
      const kd = r.deaths > 0 ? (r.frags / r.deaths).toFixed(2) : r.frags.toFixed(2);
      const team = (r.team === 0 || r.team === 1) ? RA.TEAMS[r.team] : null;
      const cls = 'score-row' + (r.id === playerId ? ' you' : '') + (idx === 0 ? ' leader' : '') + (team ? ' team-' + r.team : '');
      let sub;
      if (r.isPlayer) sub = 'SPELARE' + (team ? ' · ' + team.name : '');
      else if (team) sub = 'BOT ' + (r.role || String(r.title || '').toUpperCase()) + ' · ' + team.name;
      else sub = 'BOT ' + String(r.title || '').toUpperCase() + (r.role ? ' · ' + r.role : '');
      return '<div class="' + cls + '" style="animation-delay:' + (idx * 0.035) + 's">' +
        '<span class="col-rank">' + String(idx + 1).padStart(2, '0') + '</span>' +
        '<span class="col-name"><span class="nm"><i style="background:' + r.css + ';box-shadow:0 0 8px ' + r.css + '"></i>' + r.name +
        '<small>' + sub + '</small></span></span>' +
        '<span class="col-frags">' + r.frags + '</span>' +
        '<span class="col-deaths">' + r.deaths + '</span>' +
        '<span class="col-kd">' + kd + '</span></div>';
    }

    updateScoreboard(rows, playerId, timeLeft, fragLimit) {
      // The clock (and frag limit) tick while Tab is held; only rewrite the rows when the
      // standings actually change so the rowIn animation is not restarted every 0.22 s.
      const timeStr = RA.formatTime(timeLeft);
      const rowsSig = String(playerId) + '|' + rows.map((r) => r.id + ':' + r.frags + ':' + r.deaths + ':' + (r.role || '') + ':' + (r.team === undefined || r.team === null ? '' : r.team)).join('|');
      const sig = rowsSig + '|' + timeStr + '|' + fragLimit;
      if (this._scoreSig === sig) return;
      this._scoreSig = sig;
      if (this._scoreRowsSig !== rowsSig) {
        this._scoreRowsSig = rowsSig;
        this.el['score-body'].innerHTML = rows.map((r, i) => this._rowHtml(r, i, playerId)).join('');
      }
      this.el['score-time'].textContent = timeStr;
      this.el['score-fraglimit'].textContent = fragLimit;
    }

    showScoreboard(on) {
      this.el.scoreboard.classList.toggle('hidden', !on);
    }

    // ------------------------------------------------------------- pause / death / end
    showPause(on) {
      this.el.pause.classList.toggle('hidden', !on);
      if (!on) {
        if (this.el.pause.contains(document.activeElement)) document.activeElement.blur();
        this.closeAllModals();
        return;
      }
      // Move keyboard focus into the dialog so Tab/Enter work directly on the pause actions.
      if (!this.el.pause.contains(document.activeElement)) {
        const first = this.el['btn-resume'];
        if (first) first.focus();
      }
    }

    fillPauseStats(stats) {
      let html =
        psBlock('DIN PLACERING', '#' + stats.rank, 'cy') +
        psBlock('FRAGS', stats.frags, 'or') +
        psBlock('DÖDSFALL', stats.deaths);
      if (hasNumber(stats.accuracy)) html += psBlock('TRÄFFSÄKERHET', Math.round(Number(stats.accuracy)) + ' %');
      if (hasNumber(stats.damage)) html += psBlock('SKADA', fmt(Number(stats.damage)), 'or');
      if (stats.teamText) html += psBlock('LAGSTÄLLNING', stats.teamText);
      html += psBlock('TID KVAR', stats.timeStr);
      this.el['pause-stats'].innerHTML = html;
    }

    showDeath(on, data) {
      const el = this.el['death-overlay'];
      if (on) {
        this.el['death-title'].textContent = data && data.self ? 'SJÄLVMORD' : 'ELIMINERAD';
        if (data && data.self) {
          this.el['death-by'].innerHTML = 'DU SPRÄNGDE DIG SJÄLV MED <span>' + data.weapon + '</span>';
        } else if (data) {
          this.el['death-by'].innerHTML = 'AV <b style="color:' + data.css + '">' + data.name + '</b> MED <span>' + data.weapon + '</span>';
        }
        this.el['respawn-count'].textContent = '2.2';
        this.el['respawn-fill'].style.width = '0%';
      }
      el.classList.toggle('hidden', !on);
    }

    updateRespawn(t, total) {
      this.el['respawn-count'].textContent = Math.max(0, t).toFixed(1);
      this.el['respawn-fill'].style.width = Math.max(0, Math.min(100, (1 - t / total) * 100)) + '%';
    }

    showEnd(data) {
      const card = this.el['end-card'];
      const draw = !!data.draw;
      card.classList.toggle('win', !!data.win && !draw);
      card.classList.toggle('lose', !data.win && !draw);
      card.classList.toggle('draw', draw);
      this.el['end-title'].textContent = draw ? 'OAVGJORT' : data.win ? 'DU VANN!' : 'DU FÖRLORADE';
      this.el['end-eyebrow'].textContent = data.reason === 'time' ? '// TIDEN ÄR UTE' : data.reason === 'score' ? '// POÄNGGRÄNSEN NÅDD' : '// FRAG-GRÄNSEN NÅDD';
      if (data.teams && data.teamScores) {
        const lead = draw ? 'Oavgjort · ' : 'Placering <b>#' + data.rank + '</b> av <b>' + data.total + '</b> lag · ';
        this.el['end-sub'].innerHTML = lead + 'Lag Blå <b>' + data.teamScores[0] + '</b> – <b>' + data.teamScores[1] + '</b> Lag Röd · speltid <b>' + data.duration + '</b>';
      } else {
        this.el['end-sub'].innerHTML = 'Placering <b>#' + data.rank + '</b> av <b>' + data.total + '</b> · <b>' + data.frags + '</b> frags · <b>' + data.deaths + '</b> dödsfall · speltid <b>' + data.duration + '</b>';
      }
      const recap = [];
      if (hasNumber(data.accuracy)) recap.push(['TRÄFFSÄKERHET', Math.round(Number(data.accuracy)) + ' %', 'cy']);
      if (hasNumber(data.damage)) recap.push(['SKADA', fmt(Number(data.damage)), 'or']);
      if (hasNumber(data.bestStreak)) recap.push(['BÄSTA STREAK', fmt(Number(data.bestStreak)), 'or']);
      if (hasNumber(data.shots)) recap.push(['SKOTT', fmt(Number(data.shots)), '']);
      this.el['end-recap'].innerHTML = recap.map((c) =>
        '<div class="rc"><span>' + c[0] + '</span><b' + (c[2] ? ' class="' + c[2] + '"' : '') + '>' + c[1] + '</b></div>'
      ).join('');
      this.el['end-recap'].classList.toggle('hidden', !recap.length);
      this.el['end-body'].innerHTML = data.rows.map((r, i) => this._rowHtml(r, i, data.playerId)).join('');
      this.el.pause.classList.add('hidden');
      this.el.end.classList.remove('hidden');
      this.setZoom(false);
      // Keyboard users land on "SPELA IGEN" instead of the hidden canvas.
      if (!this.el.end.contains(document.activeElement)) {
        const first = this.el['btn-again'];
        if (first) first.focus();
      }
    }
  }

  RA.UI = UI;
})();
