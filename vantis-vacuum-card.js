/* Vantis Vacuum Card v1.1.6 */
(() => {
  const VERSION = '1.1.6';
  const TYPE = 'vantis-vacuum-card';
  const themes = ['vantis', 'classic', 'noctis'];
  const sizes = ['small', 'medium', 'large'];
  const restStates = new Set(['idle','docked','off','stopped','standby']);
  const fields = {
    entity: ['Vacuum', 'vacuum'],
    status_entity: ['Status', 'sensor', 'input_text', 'input_select', 'select', 'vacuum'],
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
  // Dock controls are scoped to one vacuum. Never infer them from the robot's name.
  const dockFields = {
    dock_emptying_entity: ['Dust emptying', 'delete-outline', /dust_emptying|empty_dustbin/, 'switch','button'],
    dock_drying_entity: ['Mop drying', 'heat-wave', /mop_drying$|dry_mop$/, 'switch','button'],
    dock_washing_entity: ['Mop washing', 'water-outline', /mop_washing$|wash_mop$/, 'switch','button'],
    dock_child_lock_entity: ['Child lock', 'lock-outline', /child_lock$/, 'switch'],
    dock_empty_mode_entity: ['Empty mode', 'tune-variant', /empty_mode$|emptying_mode$/, 'select'],
    dock_clean_water_entity: ['Clean water box', 'water-check-outline', /clean_water_(box|tank)/, 'binary_sensor','sensor'],
    dock_fluid_entity: ['Cleaning fluid', 'spray-bottle', /cleaning_fluid|detergent/, 'binary_sensor','sensor'],
    dock_dirty_water_entity: ['Dirty water box', 'water-alert-outline', /dirty_water_(box|tank)/, 'binary_sensor','sensor'],
    dock_error_entity: ['Dock error', 'alert-circle-outline', /dock_error$/, 'sensor','binary_sensor'],
    dock_drying_status_entity: ['Drying status', 'heat-wave', /mop_drying(_status)?$/, 'binary_sensor','sensor'],
    dock_drying_time_entity: ['Drying time left', 'timer-outline', /drying_(remaining_time|time_left)/, 'sensor'],
    dock_strainer_entity: ['Strainer time left', 'filter-outline', /strainer_(time_left|remaining_time)/, 'sensor'],
    dock_resolve_entity: ['Resolve dock error', 'check-circle-outline', /resolve_dock_error$/, 'button']
  };
  const dockKeys = Object.keys(dockFields);
  const dockActions = ['dock_emptying_entity','dock_drying_entity','dock_washing_entity'];
  const isDiagnostic = key => dockFields[key][3].includes('sensor') || key === 'dock_resolve_entity';
  function fillDock(h,profile) {
    const device = id => h?.entities?.[id]?.device_id;
    const devices = new Set(dockKeys.map(key => device(profile[key])).filter(Boolean));
    if (devices.size !== 1) return 0;
    const related = Object.keys(h.states).filter(id => devices.has(device(id)));
    let count = 0;
    for (const [key,[,,pattern,...domains]] of Object.entries(dockFields)) {
      if (profile[key]) continue;
      const matches = related.filter(id => domains.includes(id.split('.')[0]) &&
        (pattern.test(h.entities[id].translation_key || '') || pattern.test(id)));
      if (matches.length === 1) {
        profile[key] = matches[0];
        count++;
      }
    }
    return count;
  }
  const labels = {fan_speed:'Fan speed', robot:'Robot'};
  for (const [key, [title]] of Object.entries(fields)) {
    if (key !== 'entity') labels[key.slice(0, -7)] = title;
  }
  for (const key of dockKeys) labels[key.slice(0,-7)] = dockFields[key][0];
  // Sensors may supply a duration in their own unit or a preformatted clock.
  function isDuration(value) {
    return /^\d+(?:[.,]\d+)?$/.test(value) ||
      /^\d+:[0-5]\d(?::[0-5]\d)?$/.test(value) ||
      /^\d+\s*(?:h|min|s|m)(?:\s+\d+\s*(?:min|m|s))*$/i.test(value);
  }
  const dockRunning = s => available(s) && ['on','running','active','drying','washing','emptying'].includes(s.state.toLowerCase());
  const RO = {
    returning_home:'Revenire la stație', going_home:'Revenire la stație', returning_to_base:'Revenire la stație',
    returning_to_charge:'Revenire la stație', going_to_wash_the_mop:'Merge la spălarea mopului',
    charging_complete:'Încărcare completă', washing_the_mop:'Spală mopul', emptying_the_bin:'Golește recipientul',
    Station:'Stație', 'Add dock':'Adaugă stație', 'Show dock':'Afișează stația', 'Dock name':'Numele stației',
    'Fill from device':'Completează de pe dispozitiv',
    'Select one dock entity first. Only unique matches from the same device are added.':'Alege întâi o entitate a stației. Se completează doar potrivirile unice de pe același dispozitiv.',
    'No additional matches':'Nicio potrivire suplimentară', 'Entities added':'Entități adăugate',
    Controls:'Comenzi', Diagnostics:'Diagnostic', 'Dust emptying':'Golire praf', 'Mop drying':'Uscare mop',
    'Mop washing':'Spălare mop', 'Empty mode':'Mod de golire', 'Clean water box':'Rezervor apă curată',
    'Dirty water box':'Rezervor apă murdară', 'Cleaning fluid':'Soluție de curățare', 'Dock error':'Eroare stație',
    'Mop drying time remaining':'Timp rămas pentru uscarea mopului',
    'Optional. Leave empty to hide the countdown.':'Opțional. Lasă câmpul gol pentru a ascunde timpul rămas.',
    'Drying status':'Stare uscare', 'Drying time left':'Timp de uscare rămas', 'Strainer time left':'Timp rămas sită',
    'Resolve dock error':'Rezolvă eroarea stației', 'Robot docked':'Robot andocat', 'Robot away':'Robot plecat',
    'Docking status unknown':'Andocare necunoscută', 'Dock needs attention':'Verifică stația',
    'Configure dock entities in the card editor.':'Adaugă entitățile stației în editorul cardului.',
    Press:'Apasă', Running:'Rulează', Inactive:'Inactiv', Attention:'Verifică', smart:'Inteligent',
    light:'Redus', max_power:'Putere maximă', balanced_mode:'Echilibrat', strong:'Puternic',
    water_empty:'Apă insuficientă', water_emty:'Apă insuficientă',
    clean_water_box_empty:'Rezervorul de apă curată este gol', dirty_water_box_full:'Rezervorul de apă murdară este plin',
    dust_bag_full:'Sac de praf plin', water_tank_empty:'Rezervor gol', empty:'Gol', full:'Plin',
    Status:'Stare', charging:'Se încarcă', washing_mop:'Spală mopul', drying_mop:'Usucă mopul',
    emptying_dustbin:'Golește recipientul', returning_to_dock:'Revenire la stație', Language:'Limbă', Auto:'Automat', Appearance:'Aspect', Labels:'Etichete',
    Cleaning:'Curățare', Device:'Dispozitiv', 'Card settings':'Setări card',
    'Leave empty to use the default label.':'Lasă câmpul gol pentru eticheta implicită.',
    'Select a vacuum to save this profile.':'Selectează un aspirator pentru a salva profilul.',
    Progress:'Progres', Vacuums:'Aspiratoare', 'Add vacuum':'Adaugă aspirator',
    'Remove vacuum':'Elimină aspiratorul', 'Already added':'Aspiratorul este deja în listă',
    'Use a percentage from 0 to 100.':'Alege un senzor care indică un procent între 0 și 100.',
    'Edit vacuum':'Editează aspiratorul', Add:'Adaugă', Cancel:'Anulează',
    'Waiting for confirmation':'Se așteaptă confirmarea', 'No confirmation received':'Comandă neconfirmată',
    'No settings available':'Nu sunt disponibile setări',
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
    'Compact view':'Mod compact', 'Expand card':'Extinde cardul', 'Collapse card':'Restrânge cardul',
    Vacuum:'Aspirator', Battery:'Baterie', 'Show title':'Afișează titlul', Title:'Titlu',
    'Card size':'Dimensiune card', Theme:'Temă', Small:'Mic', Medium:'Mediu', Large:'Mare',
    Entities:'Entități', 'Select a vacuum entity':'Selectează un aspirator'
  };
  const lang = h => /^ro([-_]|$)/i.test(h?.language || h?.locale?.language || '') ? 'ro' : 'en';
  const language = (h,profile) => ['ro','en'].includes(profile?.language) ? profile.language : lang(h);
  const translate = (h, key, profile) => language(h,profile) === 'ro' && Object.hasOwn(RO,key) ? RO[key] : key;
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
  function appearance(profile) {
    return {
      theme:themes.includes(profile.theme) ? profile.theme : 'vantis',
      size:sizes.includes(profile.size) ? profile.size : 'medium',
      language:['en','ro'].includes(profile.language) ? profile.language : 'auto',
      show_title:profile.show_title !== false, compact:profile.compact === true
    };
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
  const robotDefs = prefix => `
        <linearGradient id="${prefix}lid" x1=".2" y1="0" x2=".8" y2="1">
          <stop stop-color="#f6f9ff"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#c1cddc"/>
        </linearGradient>
        <linearGradient id="${prefix}body">
          <stop stop-color="#8294aa"/><stop offset=".12" stop-color="#d0dae6"/>
          <stop offset=".32" stop-color="#f3f6fa"/><stop offset=".72" stop-color="#c3cfde"/>
          <stop offset="1" stop-color="#758aa2"/>
        </linearGradient>
        <radialGradient id="${prefix}shadow"><stop stop-color="#020911" stop-opacity=".96"/>
          <stop offset=".82" stop-color="#020911" stop-opacity=".74"/><stop offset="1" stop-color="#020911" stop-opacity="0"/>
        </radialGradient>
    `;
  const robotShadow = prefix => `<ellipse cx="180" cy="147" rx="153" ry="53" fill="url(#${prefix}shadow)"/>`;
  const robotBody = prefix => `
        <ellipse cx="180" cy="145" rx="130" ry="44" fill="#172333"/>
        <path d="M46 102V140A134 45 0 0 0 314 140V102Z" fill="url(#${prefix}body)"/>
        <path d="M46 109A134 45 0 0 0 314 109" stroke="#64758a" stroke-opacity=".5" stroke-width="1.5" fill="none"/>
        <ellipse cx="180" cy="102" rx="134" ry="45" fill="url(#${prefix}lid)" stroke="#fff" stroke-width="2"/>
        <ellipse cx="180" cy="102" rx="121" ry="40" fill="none" stroke="#a8b8cb" stroke-width="1.4"/>
        <ellipse cx="180" cy="89" rx="37" ry="13" fill="#29394a"/>
        <path d="M143 73V83A37 12 0 0 0 217 83V73Z" fill="url(#${prefix}body)"/>
        <ellipse cx="180" cy="73" rx="37" ry="12" fill="url(#${prefix}lid)" stroke="#fff" stroke-width="1.6"/>
        <rect x="162" y="114" width="36" height="7" rx="3.5" fill="#afbecd"/>
        <rect x="171" y="116" width="18" height="3" rx="1.5" fill="#f3faff"/>
        <rect x="136" y="158" width="88" height="21" rx="10" fill="#152131" stroke="#77899e"/>
        <circle cx="180" cy="168.5" r="7.5" fill="#364b64"/><circle cx="180" cy="168.5" r="4" fill="#081322"/>
        <circle cx="182" cy="167" r="1.6" fill="#a5dfff"/>
        <path d="M147 168H156M204 168H213" stroke="#526982" stroke-width="3" stroke-linecap="round"/>
    `;
  const stationDefs = prefix => `
        <linearGradient id="${prefix}porcelain">
          <stop stop-color="#8696ac"/><stop offset=".045" stop-color="#cedae7"/>
          <stop offset=".17" stop-color="#f8fbff"/><stop offset=".4" stop-color="#edf2f8"/>
          <stop offset=".76" stop-color="#d4deeb"/><stop offset=".95" stop-color="#b2c1d3"/><stop offset="1" stop-color="#8496ac"/>
        </linearGradient>
        <linearGradient id="${prefix}cavity" x2="0" y2="1">
          <stop stop-color="#070f1c"/><stop offset=".8" stop-color="#47586d"/><stop offset="1" stop-color="#7286a0"/>
        </linearGradient>
        <pattern id="${prefix}flutes" patternUnits="userSpaceOnUse" width="13" height="12">
          <path d="M2 0V12" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
          <path d="M9 0V12" stroke="#617792" stroke-opacity=".13" stroke-width="4"/>
        </pattern>
        <radialGradient id="${prefix}plinth">
          <stop stop-color="currentColor" stop-opacity=".38"/><stop offset=".72" stop-color="currentColor" stop-opacity=".17"/>
          <stop offset="1" stop-color="currentColor" stop-opacity="0"/>
        </radialGradient>`;
  const stationGlow = prefix => `
      <ellipse cx="180" cy="271" rx="178" ry="45" fill="url(#${prefix}plinth)"/>`;
  const stationBase = prefix => `
      <ellipse cx="180" cy="268" rx="112" ry="23" fill="url(#${prefix}shadow)"/>
      <rect x="94" y="46" width="172" height="208" rx="12" fill="url(#${prefix}porcelain)"/>
      <path d="M100 173H260V251H100Z" fill="url(#${prefix}cavity)"/>
      <path d="M97 241H263L273 269Q273 278 261 279H99Q87 278 87 269Z" fill="url(#${prefix}body)"/>
      <path d="M99 235H261L272 265Q274 273 262 273H98Q86 273 88 265Z" fill="url(#${prefix}lid)"/>
      <path d="M109 238H251L256 263H104Z" fill="#48596c"/>
      <path d="M113 243H247M112 249H248M111 255H249" stroke="#18283c" stroke-width="2"/>
      <path d="M148 231H159M201 231H212" stroke="#e3c18d" stroke-width="4" stroke-linecap="round"/>`;
  const stationFront = prefix => `
      <rect x="94" y="120" width="172" height="60" rx="6" fill="url(#${prefix}porcelain)"/>
      <path d="M96 131H264" stroke="#7f8ea1"/>
      <path d="M96 132H264" stroke="#fff" stroke-opacity=".86"/>
      <rect x="164" y="152" width="32" height="7" rx="3.5" fill="#33445b"/>
      <rect class="lamp" x="170" y="154" width="20" height="3" rx="1.5" fill="currentColor"/>
      <path d="M94 30L101 18Q104 13 112 13H169Q177 13 179 22L182 17Q184 13 191 13H248Q256 13 259 18L266 30Z" fill="url(#${prefix}lid)"/>
      <path d="M112 21H164M196 21H248" stroke="#9eafbf" stroke-width="3" stroke-linecap="round"/>
      <rect x="94" y="27" width="172" height="103" rx="6" fill="url(#${prefix}porcelain)"/>
      <rect x="96" y="28" width="168" height="101" rx="5" fill="url(#${prefix}flutes)"/>
      <path d="M180 18V130" stroke="#75859c" stroke-opacity=".46" stroke-width="1.5"/>
      <path d="M181 27V129" stroke="#fff" stroke-opacity=".6"/>`;
  const artwork = `
    <div class="floor"><div class="grid"></div></div>
    <svg viewBox="0 0 360 224" aria-hidden="true">
      <defs>
        ${robotDefs('home-')}
        ${stationDefs('home-')}
      </defs>
      <g class="station">
        ${stationGlow('home-')}
        ${stationBase('home-')}
      </g>
      <g class="pose">
        <g class="unit">
          <ellipse class="halo" cx="180" cy="147" rx="153" ry="54" fill="none" stroke="currentColor" stroke-width="2.5"/>
          ${robotShadow('home-')}
          ${robotBody('home-')}
        </g>
      </g>
      <g class="station">${stationFront('home-')}</g>
    </svg>`;
  // Both scenes share the robot's geometry. Compensate for this uniform scale
  // in the station viewport so it occupies the same pixels on either tab.
  const bayScale = 0.67;
  const parkedPose = `translate(180 142) scale(${bayScale}) translate(-180 0)`;
  // A full wavelength per loop keeps the current continuous at the seam.
  const washSurface = 'M0 0' + ' q8 -5 16 0 t16 0'.repeat(11) + ' v28 H0 Z';
  const dockArt = `
    <svg viewBox="0 0 360 316" aria-hidden="true">
      <defs>
        ${robotDefs('bay-')}
        ${stationDefs('bay-')}
        <clipPath id="wash-basin">
          <path d="M104 237H256L267 266Q269 271 259 271H101Q91 271 93 266Z"/>
        </clipPath>
        <linearGradient id="wash-depth" x2="0" y1="248" y2="272" gradientUnits="userSpaceOnUse">
          <stop stop-color="#163f76"/><stop offset=".62" stop-color="#178aca"/><stop offset="1" stop-color="#73ebfd"/>
        </linearGradient>
        <radialGradient id="wash-pearl" cx=".32" cy=".24" r=".8">
          <stop stop-color="#fff"/><stop offset=".27" stop-color="#a7edff" stop-opacity=".85"/>
          <stop offset=".7" stop-color="#269fe6" stop-opacity=".38"/><stop offset="1" stop-color="#77eaff"/>
        </radialGradient>
      </defs>
      ${stationGlow('bay-')}
      <ellipse class="beacon" cx="180" cy="271" rx="139" ry="32" fill="none" stroke="currentColor" stroke-width="2"/>
      ${stationBase('bay-')}
      <g class="parked-shadow" transform="${parkedPose}">${robotShadow('bay-')}</g>
      <!-- Water sits above the tray shadow and behind every part of the vacuum. -->
      <g class="rinse">
        <g clip-path="url(#wash-basin)">
          <path d="M90 241H270V273H90Z" fill="url(#wash-depth)"/>
          <g transform="translate(0 254)">
            <path class="current" d="${washSurface}" fill="#38d7ef" fill-opacity=".54" stroke="#92f4ff" stroke-width="1.6"/>
          </g>
          <g transform="translate(-32 261)">
            <path class="current counter" d="${washSurface}" fill="#1173be" fill-opacity=".62" stroke="#cefaff" stroke-width="1.8"/>
          </g>
          <path class="glints" opacity=".7" d="M95 267Q180 273 265 267" fill="none" stroke="#a5faff" stroke-width="2.2"
            stroke-linecap="round" stroke-dasharray="6 7 15 11 2 7"/>
        </g>
        <g fill="url(#wash-pearl)" stroke="#abedff" stroke-width=".65">
          <g transform="translate(95 259)">
            <circle class="suds" r="5"/><circle class="suds" cx="-5" r="2.5"/><circle class="suds" cx="3" r="3.6"/>
          </g>
          <g class="right" transform="translate(265 259) scale(-1 1)">
            <circle class="suds" cx="3" r="3.6"/><circle class="suds" r="5"/><circle class="suds" cx="-5" r="2.5"/>
          </g>
        </g>
      </g>
      <g class="parked" transform="${parkedPose}">${robotBody('bay-')}</g>
      ${stationFront('bay-')}
      <g class="steam" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3">
        <path d="M67 216q-7 -8 0 -16t0 -16"/><path d="M78 212q-7 -8 0 -16t0 -16"/>
        <path d="M282 212q7 -8 0 -16t0 -16"/><path d="M293 216q7 -8 0 -16t0 -16"/>
      </g>
      <g class="airflow" stroke="currentColor" stroke-linecap="round" stroke-width="4" fill="none">
        <path d="M74 241Q42 206 74 164M286 241Q318 206 286 164"/>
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
      display:block; --pad:17px; --stage:clamp(128px,43cqw,180px); --rest:84px; --robot:46%;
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
    .status {color:var(--signal);justify-content:start;font-size:13px;font-weight:560}
    .status:before {content:''; width:6px; height:6px; border-radius:50%; background:currentColor; flex:none}
    .battery {color:var(--mint); gap:4px; font-size:13px; font-weight:600; max-width:48%}
    ha-icon {--mdc-icon-size:20px; flex:none; display:inline-flex; align-items:center; justify-content:center}
    .view-tabs,.dock-tabs {display:flex; gap:4px; background:var(--base); border-radius:14px; padding:4px}
    .view-tabs {margin-bottom:var(--gap)}
    .view-tabs button,.dock-tabs button {display:flex; align-items:center; justify-content:center; gap:6px; flex:1;
      min-height:34px; font-size:13px; padding:4px; color:var(--sub); background:transparent; border-color:transparent}
    .view-tabs ha-icon {--mdc-icon-size:17px}
    .view-tabs [aria-pressed=true],.dock-tabs [aria-pressed=true] {
      color:var(--accent); background:var(--surface); border-color:var(--line); font-weight:600}
    .dock-view {--signal:var(--accent)}
    .dock-view.occupied {--signal:var(--mint)}
    .dock-visual[data-task=drying] {--signal:#ffb660}
    .dock-visual[data-task=washing] {--signal:#5bbfff}
    .dock-visual[data-task=emptying] {--signal:#a99aff}
    .dock-visual.fault {--signal:#f67174}
    .dock-view header {gap:10px}
    .dock-title {font-size:var(--title); letter-spacing:-.02em; font-weight:600}
    .dock-summary {color:var(--sub); font-size:12px; margin-top:3px}
    .dock-summary::before {content:''; display:inline-block; width:7px; height:7px; border-radius:50%;
      background:var(--signal); margin-right:6px; vertical-align:1px}
    .remaining {color:var(--ink); font-size:13px; white-space:nowrap; padding:5px 10px;
      background:var(--surface); border-radius:12px; border:1px solid var(--line)}
    .dock-stage {color:var(--signal); background:radial-gradient(ellipse closest-side,var(--glow),transparent);
      margin:4px 0 var(--gap)}
    .has-station {--robot-width:min(var(--robot),calc(var(--rest) * 2.1))}
    .dock-stage svg {display:block; width:calc(var(--robot-width) / ${bayScale}); height:auto; margin:auto}
    .dock-visual:not(.occupied) .parked,.dock-visual:not(.occupied) .parked-shadow,.steam,.rinse,.airflow {display:none}
    .lamp {filter:drop-shadow(0 0 3px currentColor)}
    .beacon {opacity:.45; filter:drop-shadow(0 0 4px currentColor)}
    .occupied .beacon,.fault .lamp {animation:signal 2.8s ease-in-out infinite}
    [data-task=drying] .steam {display:block}
    .steam path {animation:rise 1.9s ease-in-out infinite}
    .steam path:nth-child(even) {animation-delay:-.95s}
    [data-task=washing] .beacon {display:none}
    [data-task=washing] .rinse {display:block}
    .rinse .current {animation:current 2.3s linear infinite}
    .rinse .counter {animation:current 1.7s linear infinite reverse}
    .rinse .glints {animation:glint 2.8s linear infinite}
    .suds {opacity:0; animation:float-up 2.6s linear infinite}
    .suds:nth-child(2) {animation-delay:-.85s}
    .suds:nth-child(3) {animation-delay:-1.7s}
    .right > .suds:first-child {animation-delay:-.45s}
    .right > .suds:nth-child(2) {animation-delay:-1.3s}
    .right > .suds:nth-child(3) {animation-delay:-2.15s}
    [data-task=emptying] .airflow {display:block; stroke-dasharray:3 10; animation:flow .65s linear infinite}
    @keyframes signal {50% {opacity:.95}}
    @keyframes rise {0% {transform:translateY(12px); opacity:0} 50% {opacity:.95} 100% {transform:translateY(-13px); opacity:0}}
    @keyframes current {from {transform:translateX(0)} to {transform:translateX(-32px)}}
    @keyframes glint {to {stroke-dashoffset:-48}}
    @keyframes float-up {
      0% {transform:translate(1px,0) scale(.35); opacity:0}
      22% {transform:translate(-12px,-6px) scale(.8); opacity:.95}
      52% {transform:translate(-20px,-19px) scale(1); opacity:.85}
      78% {transform:translate(-17px,-33px) scale(.9); opacity:.62}
      100% {transform:translate(-24px,-47px) scale(.55); opacity:0}
    }
    @keyframes flow {to {stroke-dashoffset:-26}}
    .dock-actions {display:grid; grid-template-columns:repeat(auto-fit,minmax(min(30%,100px),1fr)); gap:6px}
    .dock-actions:not(:empty) {margin:var(--gap) 0 6px}
    .dock-actions button {display:flex; flex-direction:column; align-items:center; justify-content:center;
      gap:6px; padding:9px 4px; min-width:0; font-size:12px; min-height:68px}
    .dock-actions ha-icon,.dock-caption ha-icon {color:var(--accent)}
    .dock-view button[aria-pressed=true].dock-command {background:var(--glow); border-color:var(--accent)}
    .dock-entry {display:flex; align-items:center; justify-content:space-between; gap:8px;
      min-height:44px; font-size:13px; padding:6px 0; border-top:1px solid var(--line)}
    .dock-entry:first-child {border-top:0}
    .dock-entry button {font-size:12px; min-width:68px; max-width:48%}
    .dock-caption {display:flex; align-items:center; gap:8px; color:var(--sub)}
    .dock-caption ha-icon {--mdc-icon-size:17px}
    .reading {max-width:48%; text-align:right; font-weight:500}
    .reading.good {color:var(--mint)}
    .reading.warn {color:#eb7979}
    .scene,.map-view {position:relative; overflow:hidden; display:grid; place-items:center; height:var(--stage)}
    /* Fade in screen space so the perspective transform never clips the horizon. */
    .floor {
      position:absolute; inset:0; pointer-events:none; overflow:hidden;
      background:radial-gradient(ellipse at 50% 63%,var(--glow),transparent 68%);
      mask-image:radial-gradient(ellipse 50% 48% at 50% 52%,#000 26%,#0009 60%,transparent 100%)
    }
    .grid {
      position:absolute; inset:-155% -115% -163%; color:var(--accent); opacity:.29;
      background:linear-gradient(currentColor 1px,transparent 1px),linear-gradient(90deg,currentColor 1px,transparent 1px);
      background-size:32px 32px; transform:perspective(310px) rotateX(68deg);
      mask-image:linear-gradient(transparent 0%,#0002 15%,#000 48%)
    }
    .scene svg {position:absolute; width:var(--robot); height:94%; color:var(--accent); overflow:visible}
    .halo {opacity:.55; transform-origin:180px 147px}
    .docked .halo {color:var(--mint)}
    .error .halo {color:#fa757b}
    .cleaning .grid {animation:travel 1.65s linear infinite}
    .cleaning .halo,.error .halo {animation:pulse 2s ease-in-out infinite}
    .station {display:none}
    .returning .station {display:block}
    .returning .halo {display:none}
    ha-card .front .scene.returning svg {width:100%;height:100%}
    .returning .lamp {animation:guide 5s ease-in-out -.4s infinite}
    .returning .unit {transform-origin:180px 147px; transform:translateY(90px) scale(1.24);
      animation:approach 5s ease-in-out -.4s infinite}
    @keyframes travel {to {background-position:0 -32px,0 -32px}}
    @keyframes pulse {50% {opacity:.2; transform:scale(1.09)}}
    @keyframes approach {
      0%,100% {transform:translateY(116px) scale(1.32);opacity:0}
      8% {transform:translateY(116px) scale(1.32);opacity:1}
      76%,90% {transform:translateY(0) scale(1);opacity:1}
      99% {transform:translateY(0) scale(1);opacity:0}
    }
    @keyframes guide {
      0%,58%,100% {color:var(--accent)}
      76%,90% {color:var(--mint)}
    }
    @media(prefers-reduced-motion:reduce) {* {animation:none!important}}
    .rest .scene {height:var(--rest)}
    .rest .scene svg {height:99%}
    .has-station .scene svg {width:var(--robot-width); height:auto}
    .has-station.rest .scene svg {transform:translateY(-7%)}
    .rest:not(.mapping) {--gap:8px}
    .map-view {height:calc(var(--stage) + 60px); background:var(--base); border-radius:14px; margin-top:10px}
    .map-view img {position:absolute; width:100%; height:100%; object-fit:contain; transform:scale(1.12)}
    .map-view.fit img {transform:none}
    .map-status {color:var(--sub)}
    button {-webkit-appearance:none; appearance:none; -webkit-tap-highlight-color:transparent;
      background:var(--surface); color:var(--ink); font:inherit; border:1px solid var(--line);
      border-radius:12px; padding:0 11px; cursor:pointer; min-height:38px; touch-action:manipulation}
    button > * {pointer-events:none}
    button:disabled {opacity:.4; cursor:default}
    button:hover:not(:disabled),button:focus-visible {border-color:var(--accent)}
    button:focus-visible,input:focus-visible {outline:2px solid var(--accent); outline-offset:-2px}
    .fit-toggle {position:absolute; bottom:8px; right:8px; padding:0 9px}
    .map-toggle {display:flex; margin:5px auto 0; align-items:center; gap:6px; min-height:32px;
      padding:5px 16px; border-radius:22px; font-size:12px; color:var(--accent)}
    .stats,.controls {display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; text-align:center}
    .stats {margin:var(--gap) 0; grid-template-rows:auto auto; row-gap:3px}
    .stats small {align-self:end; font-size:11px; letter-spacing:.04em; color:var(--sub); text-transform:uppercase}
    .stats strong {align-self:center;font-weight:560;letter-spacing:-.025em;font-size:min(var(--num),4.6cqw)}
    #robot-face {
      --bar:linear-gradient(90deg,#489cff,#66d5ed 60%,#84e5bb);
      --tip:#caffea;--light:#61f5c69e;--unit:var(--mint);--signal:var(--accent)
    }
    #robot-face[data-phase=paused] {
      --bar:linear-gradient(90deg,#f09656,#ffce85);--tip:#ffdfb4;--light:#f6a64f99;
      --unit:#ffce85;--signal:#ffce85
    }
    :host([data-theme=classic]) #robot-face {
      --bar:linear-gradient(90deg,var(--accent),var(--mint));--unit:var(--mint);
      --tip:var(--mint);--light:var(--glow);--signal:var(--accent)
    }
    .progress {margin:0 6px calc(var(--gap) + 4px)}
    .progress-heading {display:flex;align-items:center;justify-content:space-between;
      gap:10px;margin-bottom:8px;font-size:13px;font-weight:560;color:var(--sub)}
    .progress-heading strong {font-size:clamp(19px,5.5cqw,24px);font-weight:620;letter-spacing:-.045em;
      color:var(--ink);line-height:1.1;white-space:nowrap}
    .progress-heading small {font-size:.57em;letter-spacing:-.01em;color:var(--unit);margin-left:2px}
    .track {height:6px;border-radius:8px;background:var(--line);position:relative}
    .fill {width:var(--percent);height:100%;border-radius:inherit;background:var(--bar);position:relative;overflow:hidden}
    .tip {position:absolute;top:50%;left:var(--percent);transform:translate(-50%,-50%);border-radius:50%;
      width:8px;height:8px;background:var(--tip);box-shadow:0 0 8px var(--light)}
    @media(prefers-reduced-motion:no-preference) {
      .fill {transition:width .4s ease}
      .tip {transition:left .4s ease}
      [data-phase=cleaning] .fill:after {content:'';position:absolute;inset:0;
        background:linear-gradient(100deg,transparent 25%,#ffffff66,transparent 75%);animation:sweep 3.2s ease infinite}
    }
    @keyframes sweep {0% {transform:translateX(-100%)} 75%,100% {transform:translateX(100%)}}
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
    .dock-alert {display:flex;align-items:center;justify-content:center;gap:6px;margin-bottom:var(--gap);
      color:var(--error-color,#ff9595);font-size:13px;font-weight:560;line-height:1.35;min-width:0}
    .dock-alert span {min-width:0}
    .dock-alert ha-icon,.last-clean ha-icon,.map-toggle ha-icon {--mdc-icon-size:16px}
    .rest .map-toggle:not([hidden]) ~ :is(.last-clean,.dock-alert) {margin-top:calc(var(--gap) + 10px)}
    .controls {place-items:center; --diameter:min(var(--main),22cqw); --secondary:min(var(--side),16cqw);
      grid-template-columns:1fr var(--diameter) var(--diameter) 1fr; gap:clamp(4px,2.4cqw,14px)}
    .rest .controls {margin-top:var(--gap); grid-template-columns:1fr var(--diameter) 1fr}
    .stop ha-icon {--mdc-icon-size:calc(var(--main)*.43)}
    @container (max-width:320px) {.controls {gap:4px}}
    .controls button,.close {display:grid; place-items:center; width:var(--secondary,var(--side)); height:var(--secondary,var(--side)); padding:0}
    .controls .main,.controls .stop {width:var(--diameter); height:var(--diameter); border-radius:50%; overflow:hidden}
    .controls .main {border:2px solid var(--accent);
      color:var(--accent); box-shadow:0 0 17px var(--glow)}
    .main ha-icon {--mdc-icon-size:calc(var(--main)*.5)}
    .panel {position:absolute; inset:0; display:flex; flex-direction:column; padding:var(--pad); z-index:2}
    .toolbar {flex:none; padding-bottom:9px; border-bottom:1px solid var(--line)}
    .version {font-size:11px; color:var(--sub); margin-right:auto}
    .sections {display:flex; gap:5px; padding:6px 0}
    .sections button {flex:1; min-height:32px; font-size:12px}
    .sections [aria-pressed=true] {border-color:var(--accent); color:var(--accent); background:var(--glow)}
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
    .empty {color:var(--sub); text-align:center; font-size:13px}
    button:active:not(:disabled) {background:var(--glow); border-color:var(--accent)}
    @media(prefers-reduced-motion:no-preference) {
      button {transition:transform .12s,background-color .12s,border-color .12s}
      button:active:not(:disabled) {transform:scale(.94)}
    }
    [aria-busy=true] {position:relative; cursor:progress; border-color:var(--accent)}
    button[aria-busy=true] {opacity:1; background:var(--glow); color:transparent}
    button[aria-busy=true]>* {visibility:hidden}
    [aria-busy=true]::after {
      content:''; position:absolute; inset:0; margin:auto; width:16px; height:16px;
      border:2px solid var(--accent); border-right-color:transparent; border-radius:50%;
      animation:spin .72s linear infinite
    }
    .volume[aria-busy=true]::after {margin-right:0}
    .volume[aria-busy=true] output {visibility:hidden}
    @keyframes spin {to {transform:rotate(360deg)}}
    .notice {position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%)}
    .error-text {font-size:12px; color:var(--ink); position:absolute; bottom:5px; inset-inline:8px;
      z-index:3; padding:9px; border:1px solid #e86b79; border-radius:10px; background:var(--base); margin:0}
    .error-text:empty {display:none}
    ha-card.compact {padding:8px 34px 8px 9px;border-radius:20px}
    /* Equal outer rows center the text as a group, even when only one line remains. */
    .compact #robot-face {display:grid;grid-template-columns:clamp(62px,23cqw,90px) minmax(0,1fr) fit-content(32%);
      --art-height:clamp(64px,22cqw,84px);min-height:var(--art-height);
      grid-template-rows:1fr auto auto auto 1fr;column-gap:clamp(7px,3cqw,14px)}
    .compact .scene,.compact .mini-station {grid-area:1/1/-1/2;align-self:center;height:var(--art-height)}
    ha-card.compact .scene svg {width:118%;height:auto;transform:none}
    .compact .mini-station .dock-stage {height:100%;margin:0}
    .compact .mini-station svg {width:100%;height:100%}
    .compact .grid {background-size:16px 16px}
    .compact .view-tabs,.compact .stats,.compact .controls,.compact .map-toggle,.compact + nav {display:none}
    .compact #robot-face>header {display:contents}
    .compact #robot-face>header>div {grid-area:2/2;min-width:0}
    ha-card.compact #robot-face .dock-alert {grid-area:4/2/5/-1;justify-content:start;margin:5px 0 0;font-size:12px}
    .compact .last-clean,.compact .mini-time {grid-area:3/2/4/-1;min-width:0}
    .compact .front:before {content:'';position:absolute;inset:0;pointer-events:none;
      background:radial-gradient(ellipse 42% 140% at 11% 60%,var(--glow),transparent 82%)}
    .compact h2 {font-size:clamp(14px,4.25cqw,17px);font-weight:620;letter-spacing:-.025em;line-height:1.28;margin:0 0 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .compact .battery {grid-area:1/3/3/4;align-self:start;justify-self:end;min-width:0;max-width:100%;
      font-size:12px;gap:3px;padding-top:2px}
    .compact .battery span {min-width:0}
    .compact .battery ha-icon,.mini-time ha-icon {--mdc-icon-size:16px}
    .compact .status {font-size:clamp(12px,3.45cqw,14px);gap:6px;line-height:1.4;font-weight:560;color:var(--signal)}
    .compact .status:before {background:var(--signal)}
    .compact h2[hidden]+.metrics .status {font-size:clamp(14px,4.25cqw,17px);font-weight:620;letter-spacing:-.025em;color:var(--ink)}
    .elapsed {display:none}
    @container (min-width:360px) {
      .compact .with-progress .metrics {display:flex;align-items:center;flex-wrap:wrap;gap:3px 9px}
      .compact .with-progress .elapsed {display:flex;align-items:center;gap:5px;font-size:clamp(12px,3.45cqw,14px);
        line-height:1.4;color:var(--sub);white-space:nowrap}
      .elapsed ha-icon {--mdc-icon-size:14px}
    }
    .mini-time {display:flex;align-items:center;gap:5px;font-size:12px;color:var(--sub);margin-top:5px}
    /* The battery and percentage share the right column; the bar spans both text columns. */
    .compact #robot-face.with-progress {grid-template-rows:auto 1fr auto auto}
    .compact #robot-face.with-progress>header>div {grid-area:1/2/3/3;align-self:center}
    .compact .with-progress .battery {grid-row:1;padding-top:0}
    .compact .progress {display:contents}
    .compact .progress-heading {grid-area:2/3;justify-self:end;align-self:center;margin:0}
    .compact .progress-heading>span {display:none}
    .compact .progress-heading strong {font-size:clamp(25px,8cqw,34px)}
    .compact .track {grid-area:3/2/4/-1;margin:7px 0 2px}
    @container (max-width:325px) {
      .compact #robot-face {column-gap:6px}
      .compact h2 {font-size:13px}
      .compact .progress-heading strong {font-size:23px}
      .compact .track {height:5px;margin-top:5px}
    }
    @container (max-width:280px) {.compact .progress-heading strong {font-size:19px}}
    ha-card.compact #robot-face .last-clean {justify-content:start;flex-wrap:nowrap;margin:5px 0 0;font-size:11.5px}
    .mini-open,.shrink {position:absolute;z-index:2;background:transparent;border:none;color:var(--sub)}
    .mini-open {inset:0;width:100%;height:100%;display:flex;align-items:center;justify-content:end;padding:0 5px}
    .mini-open:focus-visible {outline-offset:-4px}
    .shrink {top:var(--pad);right:var(--pad);width:36px;padding:0}
    .expanded .view-tabs,.expanded #robot-face>header {margin-right:40px;min-height:38px}
    .expanded.has-station #robot-face>header {margin-right:0}
    @container (max-width:240px) {
      .compact #robot-face {grid-template-columns:0 minmax(0,1fr) fit-content(36%);column-gap:5px}
      .compact .scene,.compact .mini-station {display:none}
    }
    @container (max-width:320px) {ha-card {padding:12px} .stats small {font-size:10px} .stats strong {font-size:16px}}
  `;

  class VantisVacuumCard extends HTMLElement {
    static getConfigElement() { return document.createElement('vantis-vacuum-editor'); }
    static getStubConfig(h) {
      return {entity:Object.keys(h?.states || {}).find(id => id.startsWith('vacuum.')) || 'vacuum.robot'};
    }
    get mini() { return this.config?.compact === true && !this.expanded; }
    toggleView(open) {
      this.expanded = open;
      if (!open) {
        this._showMap = false;
        if (this.config.show_dock) this.q('.robot-tab').click();
      }
      this.refresh();
      this.q(open ? '.shrink' : '.mini-open').focus({preventScroll:true});
    }
    getCardSize() {
      if (this.mini && !this.isConnected) return 2;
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
      this.expanded = false;
      this.profiles = list.map(p => ({...appearance(c), ...p}));
      this.activate(Math.max(current,0));
    }
    activate(index) {
      this.closeMenu();
      clearTimeout(this._errorTimer);
      this._index = index;
      this.config = this.profiles[index];
      if (!this.config.compact) this.expanded = false;
      const {theme,size} = appearance(this.config);
      this.dataset.theme = theme;
      this.dataset.size = size;
      this._showMap = false;
      this._registry = null;
      this._choices = null;
      this._dragging = false;
      if (!this.shadowRoot) this.attachShadow({mode:'open'});
      this.render();
      this.refresh();
    }
    buildDock() {
      const q = s => this.q(s);
      this._dockRows = [];
      if (!this.config.show_dock) return;
      q('ha-card').classList.add('has-station');
      q('.view-tabs').hidden = false;
      q('.dock-stage').innerHTML = dockArt;
      const show = dock => {
        this.closeMenu();
        q('#robot-face').hidden = dock;
        q('.dock-view').hidden = !dock;
        q('.robot-tab').setAttribute('aria-pressed',String(!dock));
        q('.station-tab').setAttribute('aria-pressed',String(dock));
      };
      q('.robot-tab').onclick = () => show(false);
      q('.station-tab').onclick = () => show(true);
      show(false);
      for (const key of dockKeys) {
        const id = this.config[key];
        if (!id) continue;
        const [,icon,,...domains] = dockFields[key];
        const domain = id.split('.')[0];
        if (!domains.includes(domain)) continue;
        const quick = dockActions.includes(key);
        const diagnostic = isDiagnostic(key);
        const control = ['switch','select','button'].includes(domain);
        const value = el(control ? 'button' : 'span',control ? 'dock-command' : 'reading');
        const symbol = el('ha-icon');
        symbol.setAttribute('icon','mdi:'+icon);
        const name = el('span');
        const row = quick ? value : el('div','dock-entry');
        row.dataset.field = key;
        if (quick) {
          value.append(symbol,name);
          q('.dock-actions').append(row);
        } else {
          const caption = el('span','dock-caption');
          caption.append(symbol,name);
          row.append(caption,value);
          q(diagnostic ? '#dock-diagnostics' : '.dock-config').append(row);
        }
        if (control) {
          value.dataset.target = id;
          value.onclick = () => {
            const s = this._hass.states[id];
            if (domain === 'button') return this.send('button','press',id);
            if (domain === 'switch') return this.send('switch',s.state === 'on' ? 'turn_off' : 'turn_on',id);
            this.openMenu(value,s.attributes.options,s.state,option => this.send('select','select_option',id,{option}));
          };
        }
        this._dockRows.push({id,key,domain,value,name,control,quick,diagnostic});
      }
      const controls = this._dockRows.some(row => !row.diagnostic);
      const diagnostics = this._dockRows.some(row => row.diagnostic);
      q('.dock-hint').hidden = controls || diagnostics;
      q('.dock-tabs').hidden = !(controls && diagnostics);
      const section = diagnostic => {
        this.closeMenu();
        q('#dock-commands').hidden = diagnostic;
        q('#dock-diagnostics').hidden = !diagnostic;
        q('.commands-tab').setAttribute('aria-pressed',String(!diagnostic));
        q('.diagnostics-tab').setAttribute('aria-pressed',String(diagnostic));
      };
      q('.commands-tab').onclick = () => section(false);
      q('.diagnostics-tab').onclick = () => section(true);
      section(!controls && diagnostics);
    }

    dockReading(key,s) {
      if (!available(s)) return [this.tr('unavailable'),''];
      const raw = s.state.trim(), code = raw.toLowerCase().replace(/[\s-]+/g,'_');
      if (key === 'dock_error_entity') {
        if (!code || ['unknown','unavailable'].includes(code)) return [this.tr('unavailable'),''];
        if (['ok','off','none','normal','no_error','0','false'].includes(code)) return ['OK','good'];
        if (['on','true'].includes(code)) return [this.tr('Attention'),'warn'];
        const translated = this.tr(code);
        return [translated === code ? pretty(raw) : translated,'warn'];
      }
      const unit = s.attributes.unit_of_measurement || '';
      if (key === 'dock_drying_time_entity' || key === 'dock_strainer_entity') {
        const n = Number(raw);
        if (!raw || !Number.isFinite(n)) return [raw || '—',''];
        if (['s','min','h'].includes(unit)) {
          const minutes = Math.round(Math.abs(n)*({s:1/60,min:1,h:60}[unit]));
          const hours = Math.floor(minutes/60), rest = minutes%60;
          const time = [hours && hours+' h',(rest || !hours) && rest+' min'].filter(Boolean).join(' ');
          return [(n < 0 ? '−' : '')+time,n < 0 ? 'warn' : ''];
        }
      }
      if (key === 'dock_drying_status_entity')
        return [this.tr(dockRunning(s) ? 'Running' : ['off','idle','inactive','stopped'].includes(code) ? 'Inactive' : pretty(raw)),''];
      if (['ok','off','none','normal','no_error','0'].includes(code) && !unit) return ['OK','good'];
      if (code === 'on') return [this.tr('Attention'),'warn'];
      const text = pretty(this.tr(Object.hasOwn(RO,code) ? code : raw));
      return [text+(unit ? ' '+unit : ''),unit ? '' : 'warn'];
    }

    updateDock(state) {
      if (!this.config.show_dock) return;
      const q = s => this.q(s), t = key => this.tr(key);
      const c = this.config, states = this._hass.states;
      const view = q('.dock-view');
      const occupied = state === 'docked';
      view.classList.toggle('occupied',occupied);
      const active = key => dockRunning(states[c[key]]);
      const drying = states[c.dock_drying_status_entity];
      const dry = available(drying) ? dockRunning(drying) : active('dock_drying_entity');
      const task = active('dock_washing_entity') ? 'washing' : active('dock_emptying_entity') ? 'emptying' : dry ? 'drying' : '';
      view.dataset.task = task;
      const remaining = task === 'drying' && c.dock_drying_time_entity
        ? states[c.dock_drying_time_entity] : null;
      const rawTime = available(remaining) ? remaining.state.trim() : '';
      const countdown = isDuration(rawTime) ? this.dockReading('dock_drying_time_entity',remaining)[0] : '';
      q('.remaining').hidden = !countdown;
      q('.remaining').textContent = countdown;
      q('.view-tabs').setAttribute('aria-label',vacuumName(this._hass,c));
      q('.robot-tab span').textContent = this.label('robot');
      q('.station-tab span').textContent = t('Station');
      q('.dock-title').textContent = c.dock_name || t('Station');
      q('.dock-tabs').setAttribute('aria-label',t('Station'));
      q('.commands-tab').textContent = t('Controls');
      q('.diagnostics-tab').textContent = t('Diagnostics');
      q('.dock-hint').textContent = t('Configure dock entities in the card editor.');
      let warning = '';
      for (const {key,id,value,name,domain,quick,control} of this._dockRows) {
        const s = states[id], label = this.label(key.slice(0,-7));
        name.textContent = label;
        if (!control) {
          const [text,tone] = this.dockReading(key,s);
          value.textContent = text;
          value.className = 'reading '+tone;
          if (tone === 'warn' && key === 'dock_error_entity') warning = label+' - '+text;
          continue;
        }
        value.setAttribute('aria-label',label);
        if (domain === 'switch') {
          value.disabled = !['on','off'].includes(s?.state);
          value.setAttribute('aria-pressed',String(s?.state === 'on'));
          if (!quick) value.textContent = t(value.disabled ? 'unavailable' : s.state === 'on' ? 'On' : 'Off');
        } else if (domain === 'button') {
          value.disabled = !s || s.state === 'unavailable';
          if (!quick) value.textContent = t('Press');
        } else {
          value.disabled = !available(s) || !s.attributes.options?.length;
          value.textContent = value.disabled ? t('unavailable') : pretty(t(s.state))+' ▾';
          if (value.disabled && this._trigger === value) this.closeMenu();
        }
      }
      const fault = !!warning;
      const alert = q('.dock-alert');
      alert.hidden = !fault;
      if (q('.dock-alert span').textContent !== warning) q('.dock-alert span').textContent = warning;
      if (fault) q('.last-clean').hidden = true;
      view.classList.toggle('fault',fault);
      const presence = occupied ? 'Robot docked' : ['unavailable','unknown'].includes(state) ? 'Docking status unknown' : 'Robot away';
      const activity = {drying:'Mop drying',washing:'Mop washing',emptying:'Dust emptying'}[task];
      const summary = [t(presence),warning || (activity && t(activity))].filter(Boolean).join(' · ');
      if (q('.dock-summary').textContent !== summary) q('.dock-summary').textContent = summary;

      // Move the existing SVG only on transitions. This keeps IDs unique and
      // avoids restarting the animation on unrelated Home Assistant updates.
      const slot = q('.mini-station'), stage = q('.dock-stage');
      const show = this.mini && !!task;
      slot.hidden = !show;
      if (show) {
        if (stage.parentNode !== slot) slot.append(stage);
        slot.dataset.task = task;
        slot.classList.toggle('occupied',occupied);
        slot.classList.toggle('fault',fault);
        q('.scene').hidden = true;
        q('.progress').hidden = q('.last-clean').hidden = true;
        q('.status').textContent = this.label('dock_'+task);
        if (countdown) {
          q('.mini-time').hidden = false;
          q('.mini-time span').textContent = countdown;
        }
      } else if (stage.parentNode !== view) {
        view.insertBefore(stage,q('.dock-tabs'));
      }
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
    disconnectedCallback() {
      this.closeMenu();
      clearTimeout(this._errorTimer);
      for (const job of this.pending.values()) clearTimeout(job.timer);
      this.pending.clear();
    }
    connectedCallback() { if (this.config) this.refresh(); }
    q(selector) { return this.shadowRoot.querySelector(selector); }
    tr(key) { return translate(this._hass,key,this.config); }
    label(key) { return String(this.config[key+'_label'] ?? '').trim() || this.tr(labels[key]); }
    render() {
      this.shadowRoot.innerHTML = `<style>${css}</style>
        <div class="deck">
        <ha-card>
          <button class="mini-open" hidden><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          <div class="front">
            <button class="shrink" hidden><ha-icon icon="mdi:chevron-up"></ha-icon></button>
            <div class="view-tabs" role="group" hidden>
              <button class="robot-tab" aria-controls="robot-face"><ha-icon icon="mdi:robot-vacuum"></ha-icon><span></span></button>
              <button class="station-tab" aria-controls="dock-face"><ha-icon icon="mdi:home-import-outline"></ha-icon><span></span></button>
            </div>
            <div id="robot-face">
            <header>
              <div><h2></h2><div class="metrics">
                <span class="status"></span>
                <span class="elapsed" hidden><ha-icon icon="mdi:clock-outline"></ha-icon><span></span></span>
              </div></div>
              <span class="battery"><ha-icon icon="mdi:battery"></ha-icon><span></span></span>
            </header>
            <div class="scene">${artwork}</div>
            <div class="mini-station dock-visual" hidden></div>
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
              <div class="progress-heading"><span id="progress-label"></span><strong><span></span><small>%</small></strong></div>
              <div class="track" role="progressbar" aria-labelledby="progress-label" aria-valuemin="0" aria-valuemax="100">
                <div class="fill"></div><i class="tip" aria-hidden="true"></i>
              </div>
            </div>
            <div class="mini-time" hidden><ha-icon icon="mdi:timer-outline"></ha-icon><span></span></div>
            <div class="dock-alert" role="status" hidden><ha-icon icon="mdi:alert-circle-outline"></ha-icon><span></span></div>
            <div class="last-clean" hidden><ha-icon icon="mdi:history"></ha-icon><span></span></div>
            <div class="controls">
              <button class="settings" aria-controls="panel" aria-expanded="false"><ha-icon icon="mdi:tune-variant"></ha-icon></button>
              <button class="main"><ha-icon></ha-icon></button>
              <button class="stop"><ha-icon icon="mdi:stop"></ha-icon></button>
              <button class="dock"><ha-icon icon="mdi:home-import-outline"></ha-icon></button>
            </div>
            </div>
            <section class="dock-view dock-visual" id="dock-face" hidden>
              <header>
                <div><div class="dock-title"></div><div class="dock-summary" role="status"></div></div>
                <span class="remaining"></span>
              </header>
              <div class="dock-stage"></div>
              <div class="dock-tabs" role="group" hidden>
                <button class="commands-tab" aria-controls="dock-commands"></button>
                <button class="diagnostics-tab" aria-controls="dock-diagnostics"></button>
              </div>
              <div id="dock-commands"><div class="dock-actions"></div><div class="dock-config"></div></div>
              <div id="dock-diagnostics"></div>
              <p class="dock-hint"></p>
            </section>
          </div>
          <section class="panel" id="panel" hidden aria-labelledby="heading">
            <div class="toolbar"><h3 id="heading"></h3><span class="version">v${VERSION}</span>
              <button class="close"><ha-icon icon="mdi:close"></ha-icon></button>
            </div>
            <div class="sections" role="group" hidden>
              <button class="clean-tab" aria-controls="clean-options"></button>
              <button class="device-tab" aria-controls="device-options"></button>
            </div>
            <div class="scroll">
              <div class="options" id="clean-options"></div>
              <div class="device-options" id="device-options">
                <div class="row lock-row" hidden><span></span><button class="lock"></button></div>
                <label class="row volume-row" hidden><span></span><div class="volume"><input type="range"><output></output></div></label>
              </div>
              <p class="empty" hidden></p>
            </div>
          </section>
          <div class="picker-menu" hidden></div>
          <span class="notice" role="status"></span>
          <p class="error-text" role="alert"></p>
        </ha-card>
        <nav class="vacuum-nav" hidden></nav>
        </div>`;
      this.buildDock();
      this.bindNavigation();
      this.q('.mini-open').onclick = () => this.toggleView(true);
      this.q('.shrink').onclick = () => this.toggleView(false);
      this._deviceTab = false;
      this.q('.clean-tab').onclick = () => this.section(false);
      this.q('.device-tab').onclick = () => this.section(true);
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
        else if (this.expanded) this.toggleView(false);
        else return;
        e.stopPropagation();
        e.preventDefault();
      };
    }

    // Keep the original face in layout. Only the controls inside the reverse face scroll.
    section(device) {
      this.closeMenu();
      this._deviceTab = device;
      this.q('.scroll').scrollTop = 0;
      this.updateSections();
    }
    updateSections() {
      const options = this.q('.options');
      const cleaning = options.children.length > 0;
      const device = !this.q('.lock-row').hidden || !this.q('.volume-row').hidden;
      const both = cleaning && device;
      this.q('.sections').hidden = !both;
      this.q('.sections').setAttribute('aria-label',this.tr('Settings'));
      const active = device && (!cleaning || this._deviceTab);
      this.q('.clean-tab').textContent = this.tr('Cleaning');
      this.q('.device-tab').textContent = this.tr('Device');
      this.q('.clean-tab').setAttribute('aria-pressed',String(!active));
      this.q('.device-tab').setAttribute('aria-pressed',String(active));
      options.hidden = active;
      this.q('.device-options').hidden = !active;
      this.q('.empty').hidden = cleaning || device;
      this.q('.empty').textContent = this.tr('No settings available');
    }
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
    pending = new Map();

    // Track a command until HA reports the requested state, even after a swipe.
    confirmed(job) {
      if (job.action === 'press') return job.sent === true;
      const s = this._hass.states[job.entity_id];
      if (!available(s)) return false;
      switch (job.action) {
        case 'start': return s.state === 'cleaning';
        case 'pause': return s.state === 'paused';
        case 'stop': return restStates.has(s.state);
        case 'return_to_base': return ['returning','docked'].includes(s.state);
        case 'set_fan_speed': return s.attributes.fan_speed === job.data.fan_speed;
        case 'select_option': return s.state === job.data.option;
        case 'turn_on': return s.state === 'on';
        case 'turn_off': return s.state === 'off';
        case 'set_value': return Number(s.state) === job.data.value;
      }
    }
    updatePending() {
      const id = this.config.entity;
      for (const [key,job] of this.pending) {
        if (this.confirmed(job) && (job.sent || !job.already)) {
          clearTimeout(job.timer);
          this.pending.delete(key);
        }
      }
      const current = key => this.pending.get(id+'/'+key);
      const movement = current('motion')?.action;
      let waiting = false;
      const busy = (node,on) => {
        waiting ||= on;
        node.setAttribute('aria-busy',String(on));
        if (on && node !== this.q('.volume')) node.disabled = true;
      };
      busy(this.q('.main'),movement === 'start' || movement === 'pause');
      busy(this.q('.stop'),movement === 'stop');
      busy(this.q('.dock'),movement === 'return_to_base');
      for (const trigger of this.shadowRoot.querySelectorAll('.picker-trigger')) {
        trigger.disabled = false;
        busy(trigger,!!current(trigger.dataset.target));
      }
      for (const row of this._dockRows) if (row.control) busy(row.value,!!current(row.id));
      busy(this.q('.lock'),!!current(this.ids.child_lock_entity));
      busy(this.q('.volume'),!!current(this.ids.voice_volume_entity));
      const notice = this.q('.notice');
      const text = waiting ? this.tr('Waiting for confirmation') : '';
      if (notice.textContent !== text) notice.textContent = text;
    }
    async send(domain,action,entity_id,data = {}) {
      const vacuum = this.config.entity;
      const key = vacuum+'/'+(domain === 'vacuum' ? (action === 'set_fan_speed' ? 'fan' : 'motion') : entity_id);
      const previous = this.pending.get(key);
      if (previous?.action === action && action !== 'set_value') return;
      clearTimeout(previous?.timer);
      const job = {action,entity_id,data};
      job.already = this.confirmed(job);
      const fail = message => {
        if (this.pending.get(key) !== job) return;
        this.pending.delete(key);
        clearTimeout(job.timer);
        if (vacuum !== this.config.entity) return;
        const error = this.q('.error-text');
        error.textContent = message;
        clearTimeout(this._errorTimer);
        this._errorTimer = setTimeout(() => { error.textContent = ''; },4500);
        this.refresh();
      };
      this.q('.error-text').textContent = '';
      job.timer = setTimeout(() => fail(this.tr('No confirmation received')),12000);
      this.pending.set(key,job);
      this.refresh();
      try {
        await this._hass.callService(domain,action,{entity_id,...data});
        job.sent = true;
        if (this.pending.get(key) === job) this.refresh();
      } catch (e) {
        fail(e?.message || this.tr('Command failed'));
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
      const signature = JSON.stringify([language(this._hass,this.config),choices]);
      if (this._choices === signature) return;
      this._choices = signature;
      this.closeMenu();
      const root = this.q('.options');
      root.replaceChildren();
      for (const [key,items,value,id] of choices) {
        const row = el('div','row');
        const text = this.label(key);
        const trigger = el('button','picker-trigger');
        trigger.dataset.target = id || 'fan';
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
        const requested = this.pending.get(this.config.entity+'/'+this.ids.voice_volume_entity);
        if (!slider.disabled) slider.value = requested?.data.value ?? volume.state;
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
      // A descriptive status sensor may lag or use vendor-specific states.
      // Keep controls, availability and animations tied to the vacuum itself.
      const source = h.states[c.status_entity];
      const status = (available(source) && source.state?.trim()) || state;
      const key = status.toLowerCase().replace(/[\s_-]+/g,'_');
      const text = key === 'returning' && language(h,c) === 'en' ? 'Returning to dock'
        : pretty(this.tr(Object.hasOwn(RO,key) ? key : status));
      const prefix = String(c.status_label ?? '').trim();
      q('.status').textContent = prefix ? prefix+' · '+text : text;
      const scene = q('.scene');
      const visualState = !c.show_dock && state === 'returning' ? 'idle' : state;
      if (scene.className !== 'scene '+visualState) {
        scene.className = 'scene '+visualState;
        const returning = visualState === 'returning';
        scene.querySelector('svg').setAttribute('viewBox',returning ? '0 0 360 366' : '0 0 360 224');
        // Finish at exactly the same position as the parked robot in the Station tab.
        if (returning) scene.querySelector('.pose').setAttribute('transform',parkedPose);
        else scene.querySelector('.pose').removeAttribute('transform');
      }
      this.updateMap();
      const sensor = (key,fallback) => {
        const s = h.states[this.ids[key]];
        if (!available(s)) return fallback ?? '—';
        const unit = s.attributes.unit_of_measurement;
        return s.state + (unit ? (unit === '%' ? '' : ' ')+unit : '');
      };
      const battery = sensor('battery_entity',a.battery_level == null ? '—' : a.battery_level+'%');
      q('.battery span').textContent = (String(c.battery_label ?? '').trim() ? this.label('battery')+' ' : '')+battery;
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
        q('.progress-heading strong span').textContent = String(progress);
        q('.track').setAttribute('aria-valuenow',String(progress));
        q('.track').style.setProperty('--percent',progress+'%');
        q('.tip').hidden = progress === 0;
      }
      const raw = h.states[this.ids.last_clean_entity]?.state || a.last_clean_end || a.last_clean;
      const date = new Date(raw || '');
      q('.last-clean').hidden = !resting || !Number.isFinite(date.getTime());
      if (!q('.last-clean').hidden) {
        const time = date.toLocaleString(language(h,c),{dateStyle:'medium',timeStyle:'short'});
        q('.last-clean span').textContent = this.label('last_clean')+' · '+time;
      }
      const main = q('.main');
      main.dataset.action = cleaning ? 'pause' : 'start';
      main.querySelector('ha-icon').setAttribute('icon',cleaning ? 'mdi:pause' : 'mdi:play');
      main.setAttribute('aria-label',this.tr(cleaning ? 'Pause' : 'Start'));
      main.disabled = !ok || !(f & (cleaning ? 4 : 8192));
      q('.stop').hidden = resting;
      q('.stop').disabled = resting || !ok || !(f & 8);
      q('.dock').disabled = !ok || !(f & 16);
      q('.stop').title = this.tr('Stop');
      q('h3').textContent = this.tr('Settings');
      for (const key of ['settings','close','dock','stop']) q('.'+key).setAttribute('aria-label',this.tr(pretty(key)));
      this.updateOptions(a,ok);
      this.updateDevice();
      this.updateSections();
      q('.mini-time').hidden = true;
      this.updateDock(state);
      const mini = this.mini;
      const face = q('#robot-face');
      face.dataset.phase = state;
      face.classList.toggle('with-progress',!q('.progress').hidden);
      const elapsed = q('.duration').textContent;
      q('.elapsed').hidden = !(cleaning || state === 'paused') || !elapsed || elapsed === '—';
      q('.elapsed span').textContent = elapsed;
      q('ha-card').classList.toggle('compact',mini);
      q('ha-card').classList.toggle('expanded',this.expanded);
      q('.shrink').hidden = !this.expanded;
      q('.shrink').setAttribute('aria-label',this.tr('Collapse card'));
      q('.mini-open').hidden = !mini;
      if (mini) q('.mini-open').setAttribute('aria-label',[vacuumName(h,c),q('.status').textContent,
        q('.dock-alert span').textContent,q('.mini-time').hidden ? '' : q('.mini-time span').textContent,
        q('.battery span').textContent,q('.progress').hidden ? '' : progress+'%',this.tr('Expand card')].filter(Boolean).join(' · '));
      this.updatePending();
    }
  }

  class VantisVacuumEditor extends HTMLElement {
    editIndex = 0;
    section = 'appearance';

    setConfig(c) {
      // Home Assistant may echo the edit while the user is still typing.
      if (this.lastSaved && JSON.stringify(c) === this.lastSaved) return;
      this.lastSaved = null;
      const {vacuums, ...base} = c;
      const first = {};
      for (const key of [...Object.keys(fields), ...dockKeys, 'show_dock','dock_name','name','duration_unit', ...Object.keys(appearance(c)),
                         ...Object.keys(labels).map(k => k+'_label')]) {
        if (key in base) {
          first[key] = base[key];
          delete base[key];
        }
      }
      this.base = base;
      const extra = profiles({vacuums}).map(p => ({...appearance(c), ...p}));
      this.items = first.entity || !extra.length ? [first,...extra] : extra;
      this.editIndex = Math.min(this.editIndex,this.items.length-1);
      this.draw();
    }
    set hass(h) {
      const old = lang(this._hass);
      this._hass = h;
      if (!this.shadowRoot || old !== lang(h)) this.draw();
      else this.shadowRoot.querySelectorAll('ha-entity-picker').forEach(p => p.hass = h);
    }
    save() {
      const [first,...others] = this.items.filter(p => p.entity);
      if (!first) return;
      const config = {...this.base,...first};
      if (others.length) config.vacuums = others.map(p => ({...p}));
      this.lastSaved = JSON.stringify(config);
      this.dispatchEvent(new CustomEvent('config-changed',{detail:{config},bubbles:true,composed:true}));
    }
    emit(key,value) {
      const target = this.items[this.editIndex];
      if (value == null || value === '') delete target[key];
      else target[key] = value;
      if (target.entity) this.save();
      if (key === 'entity' || key === 'language') this.draw();
    }
    addVacuum() {
      const draft = this.items.findIndex(p => !p.entity);
      if (draft === -1) this.items.push(appearance(this.items[this.editIndex]));
      this.editIndex = draft === -1 ? this.items.length-1 : draft;
      this.section = 'appearance';
      this.draw();
      this.shadowRoot.querySelector('.vacuum-picker').focus();
    }
    removeVacuum() {
      const [removed] = this.items.splice(this.editIndex,1);
      this.editIndex = Math.max(0,this.editIndex-1);
      if (removed.entity) this.save();
      this.draw();
    }
    draw() {
      if (!this.items) return;
      if (!this.shadowRoot) this.attachShadow({mode:'open'});
      const root = this.shadowRoot;
      const editing = this.items[this.editIndex];
      const t = key => translate(this._hass,key,editing);
      root.innerHTML = `<style>
        * {box-sizing:border-box}
        :host {display:block; color:var(--primary-text-color)}
        ha-entity-picker,.field,.switch {display:block; margin:12px 0}
        .switch,.profiles {display:flex; align-items:center; justify-content:space-between; gap:8px}
        .field {font-size:13px; color:var(--secondary-text-color)}
        input {display:block; width:100%; padding:11px 12px; margin-top:5px; font:inherit; font-size:16px;
          border-radius:9px; color:var(--primary-text-color); background:var(--secondary-background-color);
          border:1px solid var(--divider-color,#9996)}
        .choices,.sections,.tabs {display:flex; gap:5px; margin:6px 0 16px}
        button {min-width:0; flex:1; min-height:40px; font:inherit; font-size:14px; border-radius:10px;
          cursor:pointer; background:var(--secondary-background-color); color:var(--primary-text-color);
          border:1px solid var(--divider-color,#9996); overflow-wrap:anywhere}
        button[aria-pressed=true],button[aria-selected=true] {border-color:var(--primary-color);
          color:var(--primary-color); box-shadow:inset 0 0 0 1px var(--primary-color)}
        :focus-visible {outline:2px solid var(--primary-color); outline-offset:-2px}
        small {color:var(--secondary-text-color)}
        .tabs {overflow-x:auto; min-width:0; margin:0; flex:1; padding:3px 0}
        .profile,.add-vacuum {flex:none; padding:0 12px; white-space:nowrap}
        .add-vacuum {color:var(--primary-color)}
        .sections {background:var(--secondary-background-color); border-radius:12px; padding:4px}
        .sections button {font-size:13px; border-color:transparent; min-height:34px}
        .sections [aria-selected=true] {background:var(--card-background-color); box-shadow:0 1px 5px #0001}
        .dock-note {display:block; line-height:1.45}
        .add-dock,.fill-dock {width:100%; margin:8px 0 16px; color:var(--primary-color)}
        summary {cursor:pointer; padding:10px 0}
        .remove {color:var(--error-color); padding-inline:12px; margin-top:10px}
        .warning {color:var(--error-color)}
        footer {margin-top:16px; text-align:right}
      </style>`;
      const tabs = (cls,caption,entries,selected,change) => {
        const group = el('div',cls);
        group.setAttribute('role','tablist');
        group.setAttribute('aria-label',caption);
        entries.forEach(([key,title],index) => {
          const tab = el('button',cls === 'tabs' ? 'profile' : 'section',title);
          tab.type = 'button';
          tab.id = cls+'-'+index;
          tab.dataset.value = key;
          tab.setAttribute('role','tab');
          tab.setAttribute('aria-selected',String(selected === key));
          tab.setAttribute('aria-controls',cls+'-panel');
          tab.tabIndex = selected === key ? 0 : -1;
          const select = i => {
            change(entries[i][0]);
            this.draw();
            const next = root.querySelector('.'+cls).children[i];
            next.focus({preventScroll:true});
          };
          tab.onclick = () => select(index);
          tab.onkeydown = e => {
            const n = entries.length;
            const i = {ArrowLeft:(index+n-1)%n, ArrowRight:(index+1)%n, Home:0, End:n-1}[e.key];
            if (i == null) return;
            e.preventDefault();
            select(i);
          };
          group.append(tab);
        });
        const panel = el('div');
        panel.id = cls+'-panel';
        panel.setAttribute('role','tabpanel');
        panel.setAttribute('aria-labelledby',cls+'-'+entries.findIndex(([key]) => key === selected));
        return [group,panel];
      };
      const top = el('div','profiles');
      const [profilesBar,profilePanel] = tabs('tabs',t('Edit vacuum'),
        this.items.map((p,i) => [i,t('Vacuum')+' '+(i+1)]),this.editIndex,i => this.editIndex = i);
      const add = el('button','add-vacuum','+ '+t('Add'));
      add.setAttribute('aria-label',t('Add vacuum'));
      add.type = 'button';
      add.onclick = () => this.addVacuum();
      top.append(profilesBar,add);
      root.append(top,profilePanel);
      const active = profilesBar.children[this.editIndex];
      profilesBar.scrollLeft = active.offsetLeft - profilesBar.children[0].offsetLeft -
        (profilesBar.clientWidth - active.offsetWidth)/2;
      const warning = el('div','warning');
      warning.setAttribute('role','alert');
      const pickerFor = key => {
        const [caption,...domains] = fields[key] || [dockFields[key][0],...dockFields[key].slice(3)];
        const picker = el('ha-entity-picker',key === 'entity' ? 'vacuum-picker' : key);
        picker.hass = this._hass;
        picker.label = t(key === 'dock_drying_time_entity' ? 'Mop drying time remaining' : caption);
        picker.includeDomains = domains;
        picker.value = editing[key] || '';
        picker.allowCustomEntity = true;
        if (key === 'entity') picker.excludeEntities = this.items.filter(p => p !== editing && p.entity).map(p=>p.entity);
        picker.addEventListener('value-changed',e => {
          if (this.items[this.editIndex] !== editing) return;
          const value = e.detail.value;
          if (key === 'entity') {
            if (value === editing.entity) return;
            const duplicate = this.items.some(p => p !== editing && p.entity === value);
            if (!/^vacuum\.\w+$/.test(value) || duplicate) {
              warning.textContent = t(duplicate ? 'Already added' : 'Select a vacuum entity');
              picker.value = editing.entity || '';
              return;
            }
          }
          this.emit(key,value);
        });
        return picker;
      };
      profilePanel.append(pickerFor('entity'),warning);
      if (!editing.entity) profilePanel.append(el('small','',t('Select a vacuum to save this profile.')));
      const [sections,panel] = tabs('sections',t('Card settings'),[
        ['appearance',t('Appearance')],['entities',t('Entities')],['dock',t('Station')],['labels',t('Labels')]
      ],this.section,key => this.section = key);
      profilePanel.append(sections,panel);
      const field = (key,caption) => {
        const label = el('label','field',t(caption));
        const input = el('input');
        input.type = 'text';
        input.name = key;
        input.value = editing[key] ?? '';
        input.placeholder = t(caption);
        input.addEventListener('input',() => {
          if (this.items[this.editIndex] === editing) this.emit(key,input.value);
        });
        label.append(input);
        return label;
      };
      if (this.section === 'appearance') {
        panel.append(field('name','Title'));
        const label = el('label','switch',t('Show title'));
        const toggle = el('ha-switch');
        toggle.checked = editing.show_title !== false;
        toggle.addEventListener('change',() => this.emit('show_title',toggle.checked));
        label.append(toggle);
        panel.append(label);
        const compact = el('label','switch',t('Compact view'));
        const switcher = el('ha-switch','compact-toggle');
        switcher.checked = editing.compact === true;
        switcher.addEventListener('change',() => this.emit('compact',switcher.checked));
        compact.append(switcher);
        panel.append(compact);
        for (const [key,caption,items] of [['language','Language',['auto','ro','en']],['size','Card size',sizes],['theme','Theme',themes]]) {
          const group = el('div','choices '+key);
          group.setAttribute('role','group');
          group.setAttribute('aria-label',t(caption));
          panel.append(el('div','',t(caption)),group);
          for (const item of items) {
            const button = el('button','',item === 'ro' ? 'Română' : item === 'en' ? 'English' : t(pretty(item)));
            button.type = 'button';
            button.dataset.value = item;
            button.setAttribute('aria-pressed',String(appearance(editing)[key] === item));
            button.onclick = () => {
              for (const b of group.children) b.setAttribute('aria-pressed',String(button === b));
              this.emit(key,item);
            };
            group.append(button);
          }
        }
      } else if (this.section === 'dock') {
        if (!editing.show_dock) {
          const add = el('button','add-dock','+ '+t('Add dock'));
          add.type = 'button';
          add.onclick = () => { this.emit('show_dock',true); this.draw(); };
          panel.append(add);
        } else {
          const enabled = el('label','switch',t('Show dock'));
          const toggle = el('ha-switch','show-dock');
          toggle.checked = true;
          toggle.addEventListener('change',() => { this.emit('show_dock',toggle.checked); this.draw(); });
          enabled.append(toggle);
          panel.append(enabled,field('dock_name','Dock name'));
          const fill = el('button','fill-dock',t('Fill from device'));
          fill.type = 'button';
          const note = el('small','dock-note',t('Select one dock entity first. Only unique matches from the same device are added.'));
          note.setAttribute('role','status');
          fill.onclick = () => {
            const count = fillDock(this._hass,editing);
            if (!count) { note.textContent = t('No additional matches'); return; }
            if (editing.entity) this.save();
            this.draw();
            root.querySelector('.dock-note').textContent = t('Entities added')+' · '+count;
          };
          panel.append(note,fill);
          const drying = ['dock_drying_status_entity','dock_drying_time_entity'];
          panel.append(el('strong','',t('Mop drying')), ...drying.map(pickerFor),
            el('small','',t('Optional. Leave empty to hide the countdown.')));
          for (const diagnostic of [false,true]) {
            panel.append(el('strong','',t(diagnostic ? 'Diagnostics' : 'Controls')));
            for (const key of dockKeys) {
              if (!drying.includes(key) && isDiagnostic(key) === diagnostic) panel.append(pickerFor(key));
            }
          }
          const custom = el('details');
          custom.append(el('summary','',t('Labels')));
          for (const key of dockKeys) custom.append(field(key.slice(0,-7)+'_label',dockFields[key][0]));
          panel.append(custom);
        }
      } else if (this.section === 'entities') {
        for (const key of Object.keys(fields)) {
          if (key === 'entity') continue;
          panel.append(pickerFor(key));
          if (key === 'progress_entity') panel.append(el('small','',t('Use a percentage from 0 to 100.')));
        }
      } else {
        panel.append(el('small','',t('Leave empty to use the default label.')));
        for (const [key,caption] of Object.entries(labels)) {
          if (!key.startsWith('dock_')) panel.append(field(key+'_label',caption));
        }
      }
      if (!editing.entity || this.items.filter(p => p.entity).length > 1) {
        const remove = el('button','remove',editing.entity
          ? t('Remove vacuum')+' · '+vacuumName(this._hass,editing) : t('Cancel'));
        remove.type = 'button';
        remove.onclick = () => this.removeVacuum();
        if (this.items.length > 1) profilePanel.append(remove);
      }
      const footer = el('footer');
      footer.append(el('small','', 'Vantis Vacuum Card · v'+VERSION));
      root.append(footer);
    }
  }
  if (!customElements.get('vantis-vacuum-editor')) customElements.define('vantis-vacuum-editor',VantisVacuumEditor);
  if (!customElements.get(TYPE)) customElements.define(TYPE,VantisVacuumCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some(card => card.type === TYPE)) window.customCards.push({
    type:TYPE, name:'Vantis Vacuum Card', description:'Robot vacuum controls and map · v'+VERSION
  });
})();
