/* Vantis Vacuum Card v0.5.0 */
(() => {
  const VERSION = '0.5.0';
  const TYPE = 'vantis-vacuum-card';
  const themes = ['vantis', 'classic', 'noctis'];
  const sizes = ['small', 'medium', 'large'];
  const restStates = new Set(['idle','docked','off','stopped','standby']);
  const fields = {
    entity: ['Vacuum', 'vacuum'],
    map_entity: ['Map', 'image', 'camera'],
    battery_entity: ['Battery', 'sensor'],
    area_entity: ['Area', 'sensor'],
    duration_entity: ['Duration', 'sensor'],
    progress_entity: ['Progress', 'sensor', 'number', 'input_number'],
    last_clean_entity: ['Last clean', 'sensor'],
    mop_mode_entity: ['Mop mode', 'select'],
    water_level_entity: ['Water level', 'select'],
    cleaning_mode_entity: ['Cleaning mode', 'select'],
    child_lock_entity: ['Child lock', 'switch'],
    voice_volume_entity: ['Voice volume', 'number']
  };
  const labels = {fan_speed:'Fan speed', robot:'Robot'};
  for (const [key, [title]] of Object.entries(fields)) {
    if (key !== 'entity') labels[key.slice(0, -7)] = title;
  }
  const RO = {
    Progress:'Progres', Vacuums:'Aspiratoare', 'Add vacuum':'Adaugă aspirator',
    'Remove vacuum':'Elimină aspiratorul', 'Already added':'Aspiratorul este deja în listă',
    'Use a percentage from 0 to 100.':'Alege un senzor care indică un procent între 0 și 100.',
    'Edit vacuum':'Editează aspiratorul',
    'Child lock':'Blocare copii', 'Voice volume':'Volum voce', 'Last clean':'Ultima curățare',
    On:'Activat', Off:'Dezactivat', Area:'Suprafață', Duration:'Durată', 'Fan speed':'Putere',
    'Mop mode':'Mod mop', 'Water level':'Nivel apă', 'Cleaning mode':'Mod curățare',
    Map:'Hartă', Robot:'Robot', Settings:'Setări', Stop:'Oprire', Start:'Pornire', Pause:'Pauză',
    Dock:'La stație', cleaning:'În curățare', docked:'La stație', returning:'Revenire la stație',
    idle:'Inactiv', paused:'Pauză', error:'Eroare', unavailable:'Indisponibil', unknown:'Necunoscut',
    quiet:'Silențios', balanced:'Echilibrat', turbo:'Turbo', max:'Maxim', max_plus:'Maxim plus',
    off:'Oprit', stopped:'Oprit', standby:'În așteptare', smart_mode:'Mod inteligent',
    custom:'Personalizat', standard:'Standard', deep:'Intensiv', deep_plus:'Intensiv plus',
    fast:'Rapid', medium:'Mediu', low:'Scăzut', high:'Ridicat', vac_and_mop:'Aspirare și mop',
    vacuum:'Aspirare', mop:'Mop', 'Map unavailable':'Hartă indisponibilă',
    'Map image could not be loaded':'Harta nu a putut fi încărcată', Close:'Închide',
    'Fit map':'Arată harta completă', 'Zoom in':'Mărește', 'Command failed':'Comanda a eșuat',
    Vacuum:'Aspirator', Battery:'Baterie', 'Show title':'Afișează titlul', Title:'Titlu',
    'Card size':'Dimensiune card', Theme:'Temă', Small:'Mic', Medium:'Mediu', Large:'Mare',
    'Custom labels':'Etichete personalizate', Entities:'Entități', 'Select a vacuum entity':'Selectează un aspirator'
  };
  const lang = h => /^ro([-_]|$)/i.test(h?.language || h?.locale?.language || '') ? 'ro' : 'en';
  const translate = (h, key) => lang(h) === 'ro' && Object.hasOwn(RO,key) ? RO[key] : key;
  const pretty = value => String(value ?? '—').replaceAll('_',' ').replace(/^./, c => c.toUpperCase());
  const available = s => s && !['unavailable','unknown'].includes(s.state);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const patterns = {
    progress_entity:/(?:clean(?:ing)?|curățare)[_ -]?(?:progress|progres)|(?:^|[. _])progress$/i,
    child_lock_entity:/child.lock|blocare.copii/i, voice_volume_entity:/voice.volume|volume|volum/i,
    last_clean_entity:/last.clean.*(end|finish)|last.clean\b|ultima.curățare/i,
    battery_entity:/battery|baterie/i, area_entity:/clean.*area|supraf/i,
    duration_entity:/clean.*(duration|time)|durat/i, map_entity:/map|hart/i,
    mop_mode_entity:/mop.*mode|mod.*mop/i, water_level_entity:/water|mop.*intensity|intensitate/i,
    cleaning_mode_entity:/cleaning.mode|mod.cur[ăa][țt]/i
  };
  function discover(h, config) {
    const ids = {...config};
    const registry = h.entities;
    const device = registry?.[config.entity]?.device_id;
    if (!device) return ids;
    const related = Object.entries(registry).filter(([id,e]) => e.device_id === device && h.states[id]);
    for (const [key, pattern] of Object.entries(patterns)) {
      if (ids[key]) continue;
      const matches = related.filter(([id]) => fields[key].slice(1).includes(id.split('.')[0])
        && (key !== 'progress_entity' || h.states[id].attributes.unit_of_measurement === '%')
        && pattern.test(id + ' ' + (h.states[id].attributes.friendly_name || '')));
      if (matches.length === 1) ids[key] = matches[0][0];
    }
    return ids;
  }

  // Keep the existing single-robot configuration as the first profile. Other
  // profiles never inherit the first vacuum's sensors or service targets.
  function profiles(config) {
    const {vacuums = [], ...first} = config;
    const items = (vacuums || []).map(item => typeof item === 'string' ? {entity:item} : item);
    if (first.entity) items.unshift(first);
    return items;
  }
  function vacuumName(h, profile) {
    return profile.name || h?.states[profile.entity]?.attributes.friendly_name || profile.entity;
  }
  function percent(sensor) {
    if (!available(sensor)) return null;
    const raw = String(sensor.state).trim().replace(/\s*%$/, '').replace(',', '.');
    const n = Number(raw);
    return raw && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null;
  }

  // The lid, bumper and contact shadow share the same horizontal radius and perspective.
  const artwork = `
    <div class="grid"></div>
    <svg viewBox="0 0 360 224" aria-hidden="true">
      <defs>
        <linearGradient id="lid" x1=".2" y1="0" x2=".8" y2="1">
          <stop stop-color="#f6f9ff"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#c1cddc"/>
        </linearGradient>
        <linearGradient id="body">
          <stop stop-color="#8294aa"/><stop offset=".12" stop-color="#d0dae6"/>
          <stop offset=".32" stop-color="#f3f6fa"/><stop offset=".72" stop-color="#c3cfde"/>
          <stop offset="1" stop-color="#758aa2"/>
        </linearGradient>
        <radialGradient id="shadow"><stop stop-color="#020911" stop-opacity=".96"/>
          <stop offset=".82" stop-color="#020911" stop-opacity=".74"/><stop offset="1" stop-color="#020911" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g class="station">
        <rect x="106" y="12" width="148" height="67" rx="14" fill="#758aa2"/>
        <rect x="110" y="17" width="140" height="58" rx="11" fill="#263649"/>
        <rect x="163" y="25" width="34" height="4" rx="2" fill="#7ef6cb"/>
        <path d="M92 79H268" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
      </g>
      <g class="unit">
        <ellipse class="halo" cx="180" cy="147" rx="153" ry="54" fill="none" stroke="currentColor" stroke-width="2.5"/>
        <ellipse cx="180" cy="147" rx="153" ry="53" fill="url(#shadow)"/>
        <ellipse cx="180" cy="145" rx="130" ry="44" fill="#172333"/>
        <path d="M46 102V140A134 45 0 0 0 314 140V102Z" fill="url(#body)"/>
        <path d="M46 109A134 45 0 0 0 314 109" stroke="#64758a" stroke-opacity=".5" stroke-width="1.5" fill="none"/>
        <ellipse cx="180" cy="102" rx="134" ry="45" fill="url(#lid)" stroke="#fff" stroke-width="2"/>
        <ellipse cx="180" cy="102" rx="121" ry="40" fill="none" stroke="#a8b8cb" stroke-width="1.4"/>
        <ellipse cx="180" cy="89" rx="37" ry="13" fill="#29394a"/>
        <path d="M143 73V83A37 12 0 0 0 217 83V73Z" fill="url(#body)"/>
        <ellipse cx="180" cy="73" rx="37" ry="12" fill="url(#lid)" stroke="#fff" stroke-width="1.6"/>
        <rect x="162" y="114" width="36" height="7" rx="3.5" fill="#afbecd"/>
        <rect x="171" y="116" width="18" height="3" rx="1.5" fill="#f3faff"/>
        <rect x="136" y="158" width="88" height="21" rx="10" fill="#152131" stroke="#77899e"/>
        <circle cx="180" cy="168.5" r="7.5" fill="#364b64"/><circle cx="180" cy="168.5" r="4" fill="#081322"/>
        <circle cx="182" cy="167" r="1.6" fill="#a5dfff"/>
        <path d="M147 168H156M204 168H213" stroke="#526982" stroke-width="3" stroke-linecap="round"/>
      </g>
    </svg>`;
  const css = `
    :host {display:block; container-type:inline-size}
    * {box-sizing:border-box}
    [hidden] {display:none!important}
    .deck {
      --ink:#eef5ff; --sub:#a4b7ce; --line:#ffffff19; --surface:#182638;
      --base:#0c1421; --accent:#8dbfff; --mint:#84e5bb; --glow:#2277c738;
      font:14px/1.35 var(--primary-font-family,system-ui,sans-serif);
    }
    ha-card {
      --pad:17px; --stage:clamp(128px,43cqw,180px); --rest:84px; --robot:46%;
      --main:58px; --side:42px; --title:18px; --num:19px; --gap:13px;
      position:relative; padding:var(--pad); border-radius:22px; border:1px solid var(--line);
      color:var(--ink); background:var(--vantis-background,linear-gradient(155deg,#162233,#0a111c 75%));
      font:14px/1.35 var(--primary-font-family,system-ui,sans-serif); overflow:hidden;
      box-shadow:0 6px 22px #0002; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;
    }
    :host([data-theme=classic]) .deck {
      --ink:var(--primary-text-color,#202834); --sub:var(--secondary-text-color,#526174);
      --line:var(--divider-color,#8593a044); --base:var(--card-background-color,#fff);
      --surface:var(--secondary-background-color,#edf2f6); --accent:var(--primary-color,#1475ac);
      --mint:var(--success-color,#16835d); --glow:#2792d426;
    }
    :host([data-theme=classic]) ha-card {
      background:var(--ha-card-background,var(--base)); box-shadow:var(--ha-card-box-shadow,none);
      border-radius:var(--ha-card-border-radius,14px)
    }
    :host([data-theme=noctis]) .deck {
      --base:var(--card-background-color,#202b3d); --ink:var(--primary-text-color,#e0e9fa);
      --sub:var(--secondary-text-color,#aabbd0); --surface:var(--secondary-background-color,#2c3b50);
      --line:var(--divider-color,#36465d); --accent:var(--primary-color,#82aaff); --mint:var(--accent-color,#85dfc7);
    }
    :host([data-theme=noctis]) ha-card {
      background:var(--ha-card-background,var(--base)); border-radius:var(--ha-card-border-radius,18px)
    }
    :host([data-size=small]) ha-card {
      --pad:12px; --stage:clamp(104px,34cqw,142px); --rest:62px; --robot:40%;
      --main:48px; --side:38px; --title:16px; --num:16px; --gap:9px
    }
    :host([data-size=large]) ha-card {
      --pad:21px; --stage:clamp(166px,54cqw,242px); --rest:112px; --robot:52%;
      --main:70px; --side:50px; --title:21px; --num:22px; --gap:17px
    }
    header,.battery,.status,.last-clean,.toolbar,.row,.picker-trigger,.picker-option,.volume {
      display:flex; align-items:center; gap:7px; justify-content:space-between
    }
    header>div,.row>* {min-width:0}
    h2,h3 {font-size:var(--title); letter-spacing:-.025em; font-weight:600; line-height:1.25; margin:0}
    h2 {margin-bottom:4px}
    .status {color:var(--accent); justify-content:start; font-size:13px}
    .status:before {content:''; width:6px; height:6px; border-radius:50%; background:currentColor; flex:none}
    .battery {color:var(--mint); gap:4px; font-size:13px; font-weight:600; max-width:48%}
    ha-icon {--mdc-icon-size:20px; flex:none; display:inline-flex; align-items:center; justify-content:center}
    .scene,.map-view {position:relative; overflow:hidden; display:grid; place-items:center; height:var(--stage)}
    .scene {background:radial-gradient(ellipse at 50% 63%,var(--glow),transparent 68%)}
    .grid {
      position:absolute; inset:-30% -55% -38%; color:var(--accent); opacity:.32;
      background:linear-gradient(currentColor 1px,transparent 1px),linear-gradient(90deg,currentColor 1px,transparent 1px);
      background-size:32px 32px; transform:perspective(280px) rotateX(69deg);
      mask-image:radial-gradient(ellipse closest-side,#000 22%,transparent 100%)
    }
    .scene svg {position:absolute; width:var(--robot); height:94%; color:var(--accent); overflow:visible}
    .halo {opacity:.55; transform-origin:180px 147px}
    .docked .halo {color:var(--mint)}
    .error .halo {color:#fa757b}
    .cleaning .grid {animation:travel 1.65s linear infinite}
    .cleaning .halo,.error .halo {animation:pulse 2s ease-in-out infinite}
    .station {display:none}
    .returning .station {display:block}
    .returning .unit {transform-origin:180px 147px; animation:approach 4s ease-in-out infinite}
    .returning .grid {animation:travel 2.4s linear infinite reverse}
    @keyframes travel {to {background-position:0 -32px,0 -32px}}
    @keyframes pulse {50% {opacity:.2; transform:scale(1.09)}}
    @keyframes approach {
      0% {transform:translateY(14px)} 76%,92% {transform:translateY(-28px) scale(.8); opacity:1}
      98% {transform:translateY(-28px) scale(.8); opacity:0} 99% {transform:translateY(14px); opacity:0}
    }
    @media(prefers-reduced-motion:reduce) {* {animation:none!important}}
    .rest .scene {height:var(--rest)}
    .rest .scene svg {height:99%}
    .rest:not(.mapping) {--gap:8px}
    .map-view {height:calc(var(--stage) + 60px); background:var(--base); border-radius:14px; margin-top:10px}
    .map-view img {position:absolute; width:100%; height:100%; object-fit:contain; transform:scale(1.12)}
    .map-view.fit img {transform:none}
    .map-status {color:var(--sub)}
    button {background:var(--surface); color:var(--ink); font:inherit; border:1px solid var(--line);
      border-radius:12px; padding:0 11px; cursor:pointer; min-height:38px; touch-action:manipulation}
    button:disabled {opacity:.4; cursor:default}
    button:hover:not(:disabled),button:focus-visible {border-color:var(--accent)}
    button:focus-visible,input:focus-visible {outline:2px solid var(--accent); outline-offset:-2px}
    .fit-toggle {position:absolute; bottom:8px; right:8px; padding:0 9px}
    .map-toggle {display:flex; margin:5px auto 0; align-items:center; gap:6px; min-height:32px;
      padding:5px 16px; border-radius:22px; font-size:12px; color:var(--accent)}
    .stats,.controls {display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; text-align:center}
    .stats {margin:var(--gap) 0; grid-template-rows:auto auto; row-gap:3px}
    .stats small {align-self:end; font-size:11px; letter-spacing:.04em; color:var(--sub); text-transform:uppercase}
    .stats strong {font-weight:550; letter-spacing:-.025em; font-size:var(--num)}
    .rest .controls {margin-top:var(--gap)}
    .progress {margin:0 6px var(--gap)}
    .progress-heading {display:flex; align-items:baseline; justify-content:space-between;
      gap:10px; margin-bottom:6px; font-size:12px; color:var(--sub)}
    .progress-heading strong {font-weight:600; color:var(--ink)}
    .track {height:5px; background:var(--surface); border-radius:8px; overflow:hidden}
    .fill {height:100%; background:linear-gradient(90deg,var(--accent),var(--mint)); border-radius:inherit}
    @media(prefers-reduced-motion:no-preference) {.fill {transition:width .4s ease}}
    .multiple .front {touch-action:pan-y pinch-zoom; user-select:none; -webkit-user-select:none}
    .vacuum-nav {display:flex; justify-content:center; flex-wrap:wrap; gap:5px;
      padding:5px; border-radius:16px; background:var(--base); border:1px solid var(--line); margin-top:7px}
    .vacuum-nav button {flex:1 1 auto; max-width:100%; overflow-wrap:anywhere; color:var(--sub);
      border:1px solid transparent; background:transparent; min-height:36px; padding:6px 12px; font-size:13px}
    .vacuum-nav button[aria-pressed=true] {background:var(--surface); color:var(--ink);
      border-color:var(--accent); font-weight:600}
    .vacuum-nav button[aria-pressed=true]::before {content:''; display:inline-block; margin-right:7px;
      width:6px; height:6px; vertical-align:2px; background:var(--accent); border-radius:50%}
    .last-clean {justify-content:center; flex-wrap:wrap; font-size:12px; color:var(--sub); margin-bottom:var(--gap); gap:5px}
    .last-clean ha-icon,.map-toggle ha-icon {--mdc-icon-size:16px}
    .controls {place-items:center}
    .controls button,.close {display:grid; place-items:center; width:var(--side); height:var(--side); padding:0}
    .controls .main {width:var(--main); height:var(--main); border-radius:50%; border:2px solid var(--accent);
      color:var(--accent); box-shadow:0 0 17px var(--glow)}
    .main ha-icon {--mdc-icon-size:calc(var(--main)*.5)}
    .panel {position:absolute; inset:0; display:flex; flex-direction:column; padding:var(--pad); z-index:2}
    .toolbar {flex:none; padding-bottom:9px; border-bottom:1px solid var(--line)}
    .version {font-size:11px; color:var(--sub); margin-right:auto}
    .scroll {overflow:auto; overscroll-behavior:contain; min-height:0; padding:3px 4px 8px}
    .row {display:grid; grid-template-columns:minmax(0,1fr) minmax(0,54%); min-height:50px; font-size:13px; gap:8px}
    .picker-trigger,.picker-option {width:100%; text-align:left; font-size:13px}
    .picker-trigger[aria-expanded=true] {border-color:var(--accent)}
    .picker-menu {position:fixed; inset:auto; margin:0; box-sizing:border-box; width:180px; padding:5px;
      color:var(--ink); background:var(--base); border:1px solid var(--line); border-radius:14px;
      overflow:auto; overscroll-behavior:contain; box-shadow:0 12px 32px #0005; z-index:10000}
    .picker-menu:not(.shown) {display:none}
    .picker-option {border-color:transparent; background:transparent; min-height:42px}
    .picker-option[aria-pressed=true],.lock[aria-pressed=true] {background:var(--surface); color:var(--accent); border-color:var(--accent)}
    .volume input {min-width:0; width:100%; margin:0; accent-color:var(--accent)}
    .stop {width:100%; margin-top:6px}
    .error-text {font-size:12px; color:var(--ink); position:absolute; bottom:5px; inset-inline:8px;
      z-index:3; padding:9px; border:1px solid #e86b79; border-radius:10px; background:var(--base); margin:0}
    .error-text:empty {display:none}
    @container (max-width:320px) {ha-card {padding:12px} .stats small {font-size:10px} .stats strong {font-size:16px}}
  `;

  class VantisVacuumCard extends HTMLElement {
    static getConfigElement() { return document.createElement('vantis-vacuum-editor'); }
    static getStubConfig(h) {
      return {entity:Object.keys(h?.states || {}).find(id => id.startsWith('vacuum.')) || 'vacuum.robot'};
    }
    getCardSize() {
      const height = this.shadowRoot?.querySelector('.deck')?.offsetHeight;
      return height ? Math.ceil(height / 50) : ({small:6, medium:7, large:9}[this.dataset.size] || 7);
    }
    getGridOptions() { return {columns:12, rows:'auto'}; }
    setConfig(c) {
      if (c.vacuums != null && !Array.isArray(c.vacuums)) throw Error(this.tr('Select a vacuum entity'));
      const list = profiles(c);
      if (!list.length || list.some(p => !/^vacuum\.\w+$/.test(p?.entity)))
        throw Error(this.tr('Select a vacuum entity'));
      if (new Set(list.map(p => p.entity)).size !== list.length) throw Error(this.tr('Already added'));
      const current = list.findIndex(p => p.entity === this.config?.entity);
      this.profiles = list.map(p => ({show_title:c.show_title, ...p}));
      this.dataset.theme = themes.includes(c.theme) ? c.theme : 'vantis';
      this.dataset.size = sizes.includes(c.size) ? c.size : 'medium';
      this.activate(Math.max(current,0));
    }
    activate(index) {
      this.closeMenu();
      clearTimeout(this._errorTimer);
      this._index = index;
      this.config = this.profiles[index];
      this._showMap = false;
      this._registry = null;
      this._choices = null;
      this._dragging = false;
      if (!this.shadowRoot) this.attachShadow({mode:'open'});
      this.render();
      this.refresh();
    }
    bindNavigation() {
      const count = this.profiles.length;
      if (count < 2) return;
      const nav = this.q('.vacuum-nav');
      nav.hidden = false;
      this.q('.deck').classList.add('multiple');
      this.profiles.forEach((profile,index) => {
        const button = el('button','vacuum-choice',vacuumName(this._hass,profile));
        button.type = 'button';
        button.setAttribute('aria-pressed',String(index === this._index));
        button.onclick = event => {
          if (index === this._index) return;
          this.activate(index);
          if (!event.detail) this.q('.vacuum-nav').children[index].focus({preventScroll:true});
        };
        nav.append(button);
      });

      // Only the front face handles horizontal gestures. The volume slider,
      // floating menus and the dashboard's vertical scrolling keep their own events.
      const front = this.q('.front');
      let start;
      front.onpointerdown = e => {
        start = null;
        if (!e.isPrimary || e.button !== 0 || e.target.closest('button,input')) return;
        start = {id:e.pointerId,x:e.clientX,y:e.clientY};
        if (front.hasPointerCapture?.(e.pointerId) === false && e.isTrusted)
          front.setPointerCapture(e.pointerId);
      };
      front.onpointercancel = front.onlostpointercapture = () => { start = null; };
      front.onpointerup = e => {
        if (!start || e.pointerId !== start.id) return;
        const dx = e.clientX-start.x, dy = e.clientY-start.y;
        start = null;
        if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy)*1.5) return;
        this.activate((this._index + (dx < 0 ? 1 : -1) + count) % count);
      };
    }
    set hass(h) { this._hass = h; this.refresh(); }
    disconnectedCallback() { this.closeMenu(); clearTimeout(this._errorTimer); }
    q(selector) { return this.shadowRoot.querySelector(selector); }
    tr(key) { return translate(this._hass,key); }
    label(key) { return this.config[key+'_label'] || this.tr(labels[key]); }
    render() {
      this.shadowRoot.innerHTML = `<style>${css}</style>
        <div class="deck">
        <ha-card>
          <div class="front">
            <header>
              <div><h2></h2><span class="status"></span></div>
              <span class="battery"><ha-icon icon="mdi:battery"></ha-icon><span></span></span>
            </header>
            <div class="scene">${artwork}</div>
            <div class="map-view" hidden>
              <img hidden draggable="false"><small class="map-status"></small>
              <button class="fit-toggle"><ha-icon></ha-icon></button>
            </div>
            <button class="map-toggle" hidden><ha-icon></ha-icon><span></span></button>
            <div class="stats">
              <small></small><small></small><small></small>
              <strong class="area"></strong><strong class="duration"></strong><strong class="speed"></strong>
            </div>
            <div class="progress" hidden>
              <div class="progress-heading"><span id="progress-label"></span><strong></strong></div>
              <div class="track" role="progressbar" aria-labelledby="progress-label" aria-valuemin="0" aria-valuemax="100">
                <div class="fill"></div>
              </div>
            </div>
            <div class="last-clean" hidden><ha-icon icon="mdi:history"></ha-icon><span></span></div>
            <div class="controls">
              <button class="settings" aria-controls="panel" aria-expanded="false"><ha-icon icon="mdi:tune-variant"></ha-icon></button>
              <button class="main"><ha-icon></ha-icon></button>
              <button class="dock"><ha-icon icon="mdi:home-import-outline"></ha-icon></button>
            </div>
          </div>
          <section class="panel" id="panel" hidden aria-labelledby="heading">
            <div class="toolbar"><h3 id="heading"></h3><span class="version">v${VERSION}</span>
              <button class="close"><ha-icon icon="mdi:close"></ha-icon></button>
            </div>
            <div class="scroll">
              <div class="options"></div>
              <div class="row lock-row" hidden><span></span><button class="lock"></button></div>
              <label class="row volume-row" hidden><span></span><div class="volume"><input type="range"><output></output></div></label>
              <button class="stop"></button>
            </div>
          </section>
          <div class="picker-menu" hidden></div>
          <p class="error-text" role="alert"></p>
        </ha-card>
        <nav class="vacuum-nav" hidden></nav>
        </div>`;
      this.bindNavigation();
      this.q('.settings').onclick = () => this.settings(true);
      this.q('.close').onclick = () => this.settings(false);
      this.q('.map-toggle').onclick = () => {
        this._showMap = !this._showMap;
        this.q('.map-view').classList.remove('fit');
        this.refresh();
      };
      this.q('.fit-toggle').onclick = () => {
        this.q('.map-view').classList.toggle('fit');
        this.refresh();
      };
      this.q('.main').onclick = () => this.vacuum(this.q('.main').dataset.action);
      this.q('.dock').onclick = () => this.vacuum('return_to_base');
      this.q('.stop').onclick = () => this.vacuum('stop');
      this.q('.lock').onclick = () => {
        const id = this.ids.child_lock_entity;
        const state = this._hass.states[id]?.state;
        if (['on','off'].includes(state)) this.send('switch',state === 'on' ? 'turn_off' : 'turn_on',id);
      };
      const slider = this.q('input');
      slider.oninput = () => {
        this._dragging = true;
        this.q('output').textContent = slider.value + slider.dataset.unit;
      };
      slider.onchange = () => {
        this._dragging = false;
        this.send('number','set_value',this.ids.voice_volume_entity,{value:slider.valueAsNumber});
      };
      slider.onpointercancel = () => { this._dragging = false; this.refresh(); };
      this.q('ha-card').onkeydown = e => {
        if (e.key !== 'Escape') return;
        if (this._trigger) this.closeMenu(true);
        else if (!this.q('.panel').hidden) this.settings(false);
        else return;
        e.stopPropagation();
        e.preventDefault();
      };
    }

    // Keep the original face in layout. Only the controls inside the reverse face scroll.
    settings(open) {
      this.closeMenu();
      this.q('.front').style.visibility = open ? 'hidden' : '';
      this.q('.front').inert = open;
      this.q('.panel').hidden = !open;
      this.q('.settings').setAttribute('aria-expanded', String(open));
      this.q('.error-text').textContent = '';
      if (open) this.q('.scroll').scrollTop = 0;
      this.q(open ? '.close' : '.settings').focus({preventScroll:true});
    }

    closeMenu(restore = false) {
      if (!this._trigger) return;
      this._listeners.abort();
      const menu = this.q('.picker-menu');
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
      menu.hidden = true;
      menu.classList.remove('shown');
      this._trigger.setAttribute('aria-expanded','false');
      if (restore) this._trigger.focus({preventScroll:true});
      this._trigger = null;
    }
    openMenu(trigger, values, active, change) {
      const same = trigger === this._trigger;
      this.closeMenu();
      if (same) return;
      const menu = this.q('.picker-menu');
      this._trigger = trigger;
      trigger.setAttribute('aria-expanded','true');
      menu.replaceChildren();
      for (const value of values) {
        const option = el('button','picker-option',pretty(this.tr(value)));
        option.setAttribute('aria-pressed',String(value === active));
        if (value === active) {
          const check = el('ha-icon');
          check.setAttribute('icon','mdi:check');
          option.append(check);
        }
        option.onclick = () => { this.closeMenu(true); change(value); };
        menu.append(option);
      }
      menu.hidden = false;
      menu.classList.add('shown');
      if (menu.showPopover) {
        menu.popover = 'manual';
        menu.showPopover();
      }
      const r = trigger.getBoundingClientRect();
      const width = Math.min(innerWidth - 16, Math.max(r.width,176));
      const below = innerHeight - r.bottom - 14;
      const above = r.top - 14;
      menu.style.width = width+'px';
      menu.style.left = Math.max(8,Math.min(innerWidth-width-8,r.right-width))+'px';
      const up = below < Math.min(256,menu.scrollHeight+2) && above > below;
      menu.style.maxHeight = Math.min(256,up ? above : below)+'px';
      menu.style.top = (up ? r.top-menu.offsetHeight-6 : r.bottom+6)+'px';
      this._listeners = new AbortController();
      const opts = {capture:true,signal:this._listeners.signal};
      const dismiss = e => {
        const path = e.composedPath();
        if (!path.includes(menu) && !path.includes(trigger)) this.closeMenu();
      };
      document.addEventListener('pointerdown',dismiss,opts);
      document.addEventListener('focusin',dismiss,opts);
      window.addEventListener('resize',() => this.closeMenu(),opts);
      window.addEventListener('scroll',dismiss,opts);
      this.q('.scroll').addEventListener('scroll',dismiss,opts);
      const current = menu.querySelector('[aria-pressed=true]') || menu.firstElementChild;
      current.focus({preventScroll:true});
      menu.scrollTop = current.offsetTop - menu.clientHeight/2 + current.offsetHeight/2;
    }
    vacuum(action,data) { return this.send('vacuum',action,this.config.entity,data); }
    async send(domain,action,entity_id,data = {}) {
      const error = this.q('.error-text');
      error.textContent = '';
      try {
        await this._hass.callService(domain,action,{entity_id,...data});
      } catch (e) {
        if (this.q('.error-text') !== error) return;
        error.textContent = e?.message || this.tr('Command failed');
        clearTimeout(this._errorTimer);
        this._errorTimer = setTimeout(() => { error.textContent = ''; },4500);
        this.refresh();
      }
    }

    updateOptions(a,ok) {
      const choices = [];
      if (ok && (a.supported_features & 32) && Array.isArray(a.fan_speed_list) && a.fan_speed_list.length)
        choices.push(['fan_speed',a.fan_speed_list,a.fan_speed,null]);
      for (const key of ['mop_mode','water_level','cleaning_mode']) {
        const id = this.ids[key+'_entity'];
        const s = this._hass.states[id];
        if (available(s) && Array.isArray(s.attributes.options) && s.attributes.options.length)
          choices.push([key,s.attributes.options,s.state,id]);
      }
      const signature = JSON.stringify([lang(this._hass),choices]);
      if (this._choices === signature) return;
      this._choices = signature;
      this.closeMenu();
      const root = this.q('.options');
      root.replaceChildren();
      for (const [key,items,value,id] of choices) {
        const row = el('div','row');
        const text = this.label(key);
        const trigger = el('button','picker-trigger');
        const icon = el('ha-icon');
        icon.setAttribute('icon','mdi:chevron-down');
        trigger.append(el('span','',pretty(this.tr(value))),icon);
        trigger.setAttribute('aria-label',text+' '+trigger.textContent);
        trigger.setAttribute('aria-expanded','false');
        trigger.onclick = () => this.openMenu(trigger,items,value,option => id
          ? this.send(id.split('.')[0],'select_option',id,{option})
          : this.vacuum('set_fan_speed',{fan_speed:option}));
        row.append(el('span','',text),trigger);
        root.append(row);
      }
    }
    updateDevice() {
      const states = this._hass.states;
      const lock = states[this.ids.child_lock_entity];
      this.q('.lock-row').hidden = !lock;
      if (lock) {
        const button = this.q('.lock');
        this.q('.lock-row span').textContent = this.label('child_lock');
        button.setAttribute('aria-label',this.label('child_lock'));
        button.disabled = !['on','off'].includes(lock.state);
        button.textContent = this.tr(button.disabled ? 'unavailable' : lock.state === 'on' ? 'On' : 'Off');
        button.setAttribute('aria-pressed',String(lock.state === 'on'));
      }
      const volume = states[this.ids.voice_volume_entity];
      this.q('.volume-row').hidden = !volume;
      if (volume && !this._dragging) {
        const a = volume.attributes, slider = this.q('input');
        this.q('.volume-row span').textContent = this.label('voice_volume');
        slider.min = a.min ?? 0;
        slider.max = a.max ?? 100;
        slider.step = a.step ?? 1;
        slider.dataset.unit = a.unit_of_measurement || '';
        slider.disabled = !available(volume);
        if (!slider.disabled) slider.value = volume.state;
        this.q('output').textContent = slider.disabled ? '—' : volume.state + slider.dataset.unit;
      }
    }

    updateMap() {
      const id = this.ids.map_entity;
      const toggle = this.q('.map-toggle'), view = this.q('.map-view'), img = this.q('img');
      const show = !!id && this._showMap;
      this.q('ha-card').classList.toggle('mapping',show);
      toggle.hidden = !id;
      toggle.querySelector('span').textContent = this.label(show ? 'robot' : 'map');
      toggle.querySelector('ha-icon').setAttribute('icon',show ? 'mdi:robot-vacuum' : 'mdi:map-outline');
      toggle.setAttribute('aria-pressed',String(show));
      this.q('.scene').hidden = show;
      view.hidden = !show;
      if (!show) return;
      const fit = view.classList.contains('fit');
      const zoom = this.q('.fit-toggle');
      zoom.setAttribute('aria-label',this.tr(fit ? 'Zoom in' : 'Fit map'));
      zoom.querySelector('ha-icon').setAttribute('icon',fit ? 'mdi:magnify-plus-outline' : 'mdi:magnify-minus-outline');
      img.alt = this.label('map');
      const map = this._hass.states[id], status = this.q('.map-status');
      const url = map?.attributes.entity_picture;
      if (!available(map) || !url) {
        img.removeAttribute('src');
        img.hidden = zoom.hidden = true;
        status.textContent = this.tr('Map unavailable');
        return;
      }
      const src = url.startsWith('/') && this._hass.hassUrl ? this._hass.hassUrl(url) : url;
      if (img.getAttribute('src') !== src) {
        img.onload = () => { img.hidden = zoom.hidden = false; status.textContent = ''; };
        img.onerror = () => {
          img.hidden = zoom.hidden = true;
          status.textContent = this.tr('Map image could not be loaded');
        };
        img.src = src;
      }
    }

    refresh() {
      const h = this._hass, c = this.config;
      if (!h || !c) return;
      if (!this.ids || this._registry !== h.entities || this._config !== c) {
        this.ids = discover(h,c);
        this._registry = h.entities;
        this._config = c;
      }
      const v = h.states[c.entity], a = v?.attributes || {}, state = v?.state || 'unavailable';
      const cleaning = state === 'cleaning', f = a.supported_features || 0, ok = available(v);
      const q = s => this.q(s);
      const resting = restStates.has(state);
      q('ha-card').classList.toggle('rest',resting);
      q('h2').textContent = vacuumName(h,c);
      const nav = q('.vacuum-nav');
      nav.setAttribute('aria-label',this.tr('Vacuums'));
      Array.from(nav.children).forEach((button,index) => {
        const text = vacuumName(h,this.profiles[index]);
        if (button.textContent !== text) button.textContent = text;
      });
      q('h2').hidden = c.show_title === false;
      q('.status').textContent = state === 'returning' && lang(h) === 'en' ? 'Returning to dock' : pretty(this.tr(state));
      q('.scene').className = 'scene '+state;
      this.updateMap();
      const sensor = (key,fallback) => {
        const s = h.states[this.ids[key]];
        if (!available(s)) return fallback ?? '—';
        const unit = s.attributes.unit_of_measurement;
        return s.state + (unit ? (unit === '%' ? '' : ' ')+unit : '');
      };
      q('.battery span').textContent = (c.battery_label ? c.battery_label+' ' : '')+
        sensor('battery_entity',a.battery_level == null ? '—' : a.battery_level+'%');
      q('.stats').hidden = resting;
      q('.area').textContent = sensor('area_entity',a.cleaned_area);
      const ds = h.states[this.ids.duration_entity];
      const dv = available(ds) ? ds.state : a.cleaning_time;
      const du = ds?.attributes.unit_of_measurement || c.duration_unit || 'min';
      q('.duration').textContent = dv == null ? '—' : Number.isFinite(Number(dv)) ? Math.round(Number(dv))+' '+du : String(dv);
      q('.speed').textContent = pretty(this.tr(a.fan_speed ?? '—'));
      q('.stats').querySelectorAll('small').forEach((caption,i) => {
        caption.textContent = this.label(['area','duration','fan_speed'][i]);
      });
      const progress = !resting && ok ? percent(h.states[this.ids.progress_entity]) : null;
      q('.progress').hidden = progress == null;
      if (progress != null) {
        q('.progress-heading span').textContent = this.label('progress');
        q('.progress-heading strong').textContent = progress+'%';
        q('.track').setAttribute('aria-valuenow',String(progress));
        q('.fill').style.width = progress+'%';
      }
      const raw = h.states[this.ids.last_clean_entity]?.state || a.last_clean_end || a.last_clean;
      const date = new Date(raw || '');
      q('.last-clean').hidden = !resting || !Number.isFinite(date.getTime());
      if (!q('.last-clean').hidden) {
        const time = date.toLocaleString(lang(h),{dateStyle:'medium',timeStyle:'short'});
        q('.last-clean span').textContent = this.label('last_clean')+' · '+time;
      }
      const main = q('.main');
      main.dataset.action = cleaning ? 'pause' : 'start';
      main.querySelector('ha-icon').setAttribute('icon',cleaning ? 'mdi:pause' : 'mdi:play');
      main.setAttribute('aria-label',this.tr(cleaning ? 'Pause' : 'Start'));
      main.disabled = !ok || !(f & (cleaning ? 4 : 8192));
      q('.stop').disabled = !ok || !(f & 8);
      q('.dock').disabled = !ok || !(f & 16);
      q('.stop').textContent = this.tr('Stop');
      q('h3').textContent = this.tr('Settings');
      for (const key of ['settings','close','dock']) q('.'+key).setAttribute('aria-label',this.tr(pretty(key)));
      this.updateOptions(a,ok);
      this.updateDevice();
    }
  }

  class VantisVacuumEditor extends HTMLElement {
    setConfig(c) {
      const [first, ...others] = profiles(c);
      this.config = {...c, ...first};
      if (others.length) this.config.vacuums = others;
      else delete this.config.vacuums;
      this.editIndex = Math.min(this.editIndex || 0, others.length);
      this.draw();
    }
    set hass(h) {
      const old = lang(this._hass);
      this._hass = h;
      if (!this.shadowRoot || old !== lang(h)) this.draw();
      else this.shadowRoot.querySelectorAll('ha-entity-picker').forEach(p => p.hass = h);
    }
    save(config) {
      this.config = config;
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config},bubbles:true,composed:true}));
    }
    emit(key,value,local = false) {
      const config = {...this.config};
      const extra = local && this.editIndex > 0;
      const target = extra ? {...config.vacuums[this.editIndex-1]} : config;
      if (value == null || value === '') delete target[key];
      else target[key] = value;
      if (extra) {
        config.vacuums = [...config.vacuums];
        config.vacuums[this.editIndex-1] = target;
      }
      this.save(config);
      if (key === 'name' || key === 'entity') this.draw();
    }
    addVacuum(id) {
      const config = {...this.config, vacuums:[...(this.config.vacuums || []),{entity:id}]};
      this.editIndex = config.vacuums.length;
      this.save(config);
      this.draw();
    }
    removeVacuum() {
      const config = {...this.config};
      const others = [...config.vacuums];
      if (this.editIndex === 0) {
        // Promote the next vacuum without carrying over the removed robot's controls.
        for (const key of [...Object.keys(fields),'name','duration_unit',...Object.keys(labels).map(k=>k+'_label')])
          delete config[key];
        Object.assign(config,others.shift());
      } else others.splice(this.editIndex-1,1);
      if (others.length) config.vacuums = others;
      else delete config.vacuums;
      this.editIndex = Math.max(0,this.editIndex-1);
      this.save(config);
      this.draw();
    }
    draw() {
      if (!this.config) return;
      if (!this.shadowRoot) this.attachShadow({mode:'open'});
      const root = this.shadowRoot;
      const expanded = root.querySelector('details')?.open;
      root.innerHTML = `<style>
        ha-textfield,ha-entity-picker,details {display:block; margin:12px 0}
        label {display:flex; align-items:center; justify-content:space-between; margin:12px 0}
        summary {cursor:pointer; padding:10px 0}
        .choices {display:flex; gap:5px; margin:6px 0 16px}
        button {flex:1; min-height:40px; font:inherit; border-radius:10px; cursor:pointer;
          background:var(--secondary-background-color); color:var(--primary-text-color); border:1px solid var(--divider-color)}
        button[aria-pressed=true] {border-color:var(--primary-color); box-shadow:inset 0 0 0 1px var(--primary-color)}
        small {color:var(--secondary-text-color)}
        .profiles {flex-wrap:wrap}
        .profiles button {min-width:90px; overflow-wrap:anywhere}
        .remove {color:var(--error-color); padding-inline:12px}
        .warning {color:var(--error-color)}
      </style>`;
      const t = key => translate(this._hass,key);
      const list = profiles(this.config);
      const editing = list[this.editIndex] || {};
      const field = (key,caption) => {
        const input = el('ha-textfield');
        input.label = t(caption);
        input.value = editing[key] || '';
        input.addEventListener('change',() => this.emit(key,input.value,true));
        return input;
      };
      root.append(el('small','', 'Vantis Vacuum Card · v'+VERSION));
      const label = el('label','',t('Show title'));
      const toggle = el('ha-switch');
      toggle.checked = this.config.show_title !== false;
      toggle.addEventListener('change',() => this.emit('show_title',toggle.checked));
      label.append(toggle);
      root.append(label);
      for (const [key,caption,items,fallback] of [['size','Card size',sizes,'medium'],['theme','Theme',themes,'vantis']]) {
        const group = el('div','choices');
        group.setAttribute('role','group');
        group.setAttribute('aria-label',t(caption));
        root.append(el('div','',t(caption)),group);
        for (const item of items) {
          const button = el('button','',t(pretty(item)));
          button.dataset.value = item;
          button.setAttribute('aria-pressed',String((this.config[key] || fallback) === item));
          button.onclick = () => {
            for (const b of group.children) b.setAttribute('aria-pressed',String(button === b));
            this.emit(key,item);
          };
          group.append(button);
        }
      }
      const group = el('div','choices profiles');
      root.append(el('strong','',t('Vacuums')),group);
      group.setAttribute('role','group');
      group.setAttribute('aria-label',t('Edit vacuum'));
      list.forEach((profile,index) => {
        const button = el('button','profile',vacuumName(this._hass,profile));
        button.setAttribute('aria-pressed',String(index === this.editIndex));
        button.onclick = () => { this.editIndex = index; this.draw(); };
        group.append(button);
      });
      const warning = el('div','warning');
      warning.setAttribute('role','alert');
      if (list.length) {
        const add = el('ha-entity-picker','add-vacuum');
        add.hass = this._hass;
        add.label = t('Add vacuum');
        add.includeDomains = ['vacuum'];
        add.excludeEntities = list.map(p=>p.entity);
        add.addEventListener('value-changed',event => {
          const id = event.detail.value;
          if (!id) return;
          if (list.some(p => p.entity === id)) {
            warning.textContent = t('Already added');
            add.value = '';
          } else if (/^vacuum\.\w+$/.test(id)) this.addVacuum(id);
        });
        root.append(add);
      }
      root.append(warning,field('name','Title'),el('strong','',t('Entities')));
      for (const [key,[caption,...domains]] of Object.entries(fields)) {
        const picker = el('ha-entity-picker');
        picker.hass = this._hass;
        picker.label = t(caption);
        picker.includeDomains = domains;
        picker.value = editing[key] || '';
        picker.allowCustomEntity = true;
        picker.addEventListener('value-changed',e => {
          const value = e.detail.value;
          if (key === 'entity') {
            if (value === editing.entity) return;
            const duplicate = list.some((p,i) => i !== this.editIndex && p.entity === value);
            if (!/^vacuum\.\w+$/.test(value) || duplicate) {
              warning.textContent = t(duplicate ? 'Already added' : 'Select a vacuum entity');
              picker.value = editing.entity || '';
              return;
            }
          }
          this.emit(key,value,true);
        });
        root.append(picker);
        if (key === 'progress_entity') root.append(el('small','',t('Use a percentage from 0 to 100.')));
      }
      const more = el('details');
      more.open = !!expanded;
      more.append(el('summary','',t('Custom labels')));
      for (const [key,caption] of Object.entries(labels)) more.append(field(key+'_label',caption));
      root.append(more);
      if (list.length > 1) {
        const remove = el('button','remove',t('Remove vacuum')+' · '+vacuumName(this._hass,editing));
        remove.onclick = () => this.removeVacuum();
        root.append(remove);
      }
    }
  }
  if (!customElements.get('vantis-vacuum-editor')) customElements.define('vantis-vacuum-editor',VantisVacuumEditor);
  if (!customElements.get(TYPE)) customElements.define(TYPE,VantisVacuumCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some(card => card.type === TYPE)) window.customCards.push({
    type:TYPE, name:'Vantis Vacuum Card', description:'Robot vacuum controls and map · v'+VERSION
  });
})();
