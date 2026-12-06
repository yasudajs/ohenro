import { DataStore, resolveDefaultContactMethod } from './dataStore.js';
import { LANGUAGE_OPTIONS, VALUE_LABELS, t, translateValue } from './i18n.js';

const store = new DataStore();

const state = {
  lang: 'ja',
  view: 'home',
  searchMode: 'map',
  activeCase: null,
  filters: {
    keyword: '',
    prefecture: '',
    area: '',
    language: '',
    method: '',
    specialty: '',
    rank: ''
  },
  roadCategory: 'all',
  showTemples: true,
  map: null,
  mapMarkers: [],
  markerById: new Map(),
  templeLayerGroup: null,
  pickedLatLng: { lat: 33.95, lng: 134.35 },
  pendingBookingSendatsuId: null,
  deferredInstallPrompt: null
};

const AREAS_ALL = [
  '徳島北部', '徳島南部',
  '高知東部', '高知中部', '高知西部',
  '東予', '中予', '南予',
  '東讃', '中讃', '西讃'
];

const AREA_TO_PREF = {
  '徳島北部': '徳島', '徳島南部': '徳島',
  '高知東部': '高知', '高知中部': '高知', '高知西部': '高知',
  '東予': '愛媛', '中予': '愛媛', '南予': '愛媛',
  '東讃': '香川', '中讃': '香川', '西讃': '香川'
};

const AREA_META = {
  '徳島北部': {
    pref: '徳島', rangeJa: '1〜17番', rangeEn: '#1-17', fill: '#CDE6D5',
    points: '445,105 605,95 620,165 445,165', lx: 530, ly: 130
  },
  '徳島南部': {
    pref: '徳島', rangeJa: '18〜23番', rangeEn: '#18-23', fill: '#B4D9C1',
    points: '445,165 620,165 605,245 480,255 445,215', lx: 535, ly: 205
  },
  '高知東部': {
    pref: '高知', rangeJa: '24〜28番', rangeEn: '#24-28', fill: '#FADEC9',
    points: '380,215 445,215 480,255 495,335 455,345 425,280 375,270', lx: 432, ly: 262
  },
  '高知中部': {
    pref: '高知', rangeJa: '29〜36番', rangeEn: '#29-36', fill: '#F7C9AA',
    points: '225,215 380,215 375,270 250,295 220,275', lx: 302, ly: 252
  },
  '高知西部': {
    pref: '高知', rangeJa: '37〜39番', rangeEn: '#37-39', fill: '#F2B58D',
    points: '105,260 220,275 250,295 190,370 120,385 95,330', lx: 162, ly: 325
  },
  '南予': {
    pref: '愛媛', rangeJa: '40〜43番', rangeEn: '#40-43', fill: '#FFE5B4',
    points: '45,210 145,190 175,220 225,215 220,275 105,260 60,260', lx: 135, ly: 230
  },
  '中予': {
    pref: '愛媛', rangeJa: '44〜53番', rangeEn: '#44-53', fill: '#FFD584',
    points: '130,120 235,120 235,215 175,220 145,190', lx: 188, ly: 165
  },
  '東予': {
    pref: '愛媛', rangeJa: '54〜65番', rangeEn: '#54-65', fill: '#FBC25B',
    points: '185,62 275,62 340,115 340,215 235,215 235,120 185,120', lx: 285, ly: 150
  },
  '西讃': {
    pref: '香川', rangeJa: '66〜77番', rangeEn: '#66-77', fill: '#D2E7F5',
    points: '340,70 430,60 430,130 340,130', lx: 385, ly: 98
  },
  '中讃': {
    pref: '香川', rangeJa: '78〜82番', rangeEn: '#78-82', fill: '#B5D7EE',
    points: '430,55 510,50 510,105 445,105 430,115', lx: 470, ly: 80
  },
  '東讃': {
    pref: '香川', rangeJa: '83〜88番', rangeEn: '#83-88', fill: '#97C5E6',
    points: '510,50 605,60 605,95 510,105', lx: 558, ly: 78
  }
};

const LANGUAGES_ALL = ['日本語', '英語', 'フランス語', '中国語', 'ドイツ語', '韓国語'];
const SPECIALTIES_ALL = ['事前相談', '1日体験', '半日同行', '複数日同行', '通し打ち', '難所案内', '歴史解説', '講話', '親子向け'];
const RANKS_ALL = ['先達', '権中先達', '中先達', '権大先達', '大先達'];
const AVATAR_CHOICES = [
  'assets/images/sendatsu_01.svg',
  'assets/images/sendatsu_02.svg',
  'assets/images/sendatsu_03.svg',
  'assets/images/sendatsu_04.svg',
  'assets/images/sendatsu_06.svg',
  'assets/images/sendatsu_08.svg',
  'assets/images/sendatsu_default.svg'
];

const ROAD_PRESETS = [
  { labelJa: '1番 霊山寺周辺（鳴門市）', labelEn: 'Temple 1 Ryozenji (Naruto)', lat: 34.1597, lng: 134.5028 },
  { labelJa: '12番 焼山寺山道（神山町）', labelEn: 'Temple 12 Shosanji Trail (Kamiyama)', lat: 33.9852, lng: 134.3075 },
  { labelJa: '24番 最御崎寺（室戸岬）', labelEn: 'Temple 24 Hotsumisakiji (Muroto)', lat: 33.2494, lng: 134.1757 },
  { labelJa: '51番 石手寺周辺（松山市）', labelEn: 'Temple 51 Ishiteji (Matsuyama)', lat: 33.8479, lng: 132.7964 },
  { labelJa: '88番 大窪寺（さぬき市）', labelEn: 'Temple 88 Okuboji (Sanuki)', lat: 34.1914, lng: 134.2067 }
];

const ROAD_IMAGES = [
  { value: 'assets/images/road_rockfall.svg', labelJa: '落石・山道注意イラスト', labelEn: 'Rockfall / Trail Alert' },
  { value: 'assets/images/road_ropeway.svg', labelJa: 'ロープウェイ運休イラスト', labelEn: 'Ropeway Suspended' },
  { value: 'assets/images/road_flood.svg', labelJa: '潜水橋冠水・通行止イラスト', labelEn: 'Flooded Bridge / Closed' },
  { value: 'assets/images/road_osettai.svg', labelJa: 'お接待・休憩所イラスト', labelEn: 'Osettai / Rest Area' },
  { value: 'assets/images/road_steps.svg', labelJa: '石段滑り注意イラスト', labelEn: 'Slippery Steps' }
];

const CASE_DEFINITIONS = [
  { id: 'caseA', labelKey: 'caseALabel', textKey: 'caseAText', filters: { prefecture: '徳島', area: '', language: '', specialty: '', method: '', rank: '' } },
  { id: 'caseB', labelKey: 'caseBLabel', textKey: 'caseBText', filters: { prefecture: '香川', area: '西讃', language: '', specialty: '', method: '', rank: '' } },
  { id: 'caseC', labelKey: 'caseCLabel', textKey: 'caseCText', filters: { prefecture: '高知', area: '', language: 'ドイツ語', specialty: '', method: '', rank: '' } },
  { id: 'caseD', labelKey: 'caseDLabel', textKey: 'caseDText', filters: { prefecture: '', area: '', language: '', specialty: '', method: '', rank: '' } },
  { id: 'caseE', labelKey: 'caseELabel', textKey: 'caseEText', filters: { prefecture: '', area: '', language: '', specialty: '講話', method: '', rank: '' } },
  { id: 'caseF', labelKey: 'caseFLabel', textKey: 'caseFText', filters: { prefecture: '', area: '', language: '', specialty: '親子向け', method: '', rank: '' } }
];

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 3200);
}

function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

function tr(key, params) {
  return t(state.lang, key, params);
}

function pickLocalized(obj, baseField) {
  if (state.lang === 'en') {
    return obj[`${baseField}_en`] || obj[`${baseField}_ja`] || '';
  }
  return obj[`${baseField}_ja`] || obj[`${baseField}_en`] || '';
}

/* ---------------- Initialization ---------------- */

async function bootstrap() {
  state.lang = store.getLang();
  try {
    await store.init();
  } catch (err) {
    console.error(err);
    showToast('CSVデータの読み込みに失敗しました。HTTPサーバー経由で開いてください。');
    return;
  }

  setupLanguageSelector();
  setupNavigation();
  setupModalCloseHandlers();
  setupFilterEvents();
  setupSendatsuRegForm();
  setupPwa();
  setupGlobalActions();

  applyTranslations();
  renderAll();
}

function setupLanguageSelector() {
  const select = document.getElementById('langSelect');
  select.innerHTML = LANGUAGE_OPTIONS.map(
    (opt) => `<option value="${opt.code}">${esc(opt.label)}</option>`
  ).join('');
  select.value = state.lang;

  select.addEventListener('change', () => {
    const selected = LANGUAGE_OPTIONS.find((o) => o.code === select.value);
    if (!selected) return;
    if (!selected.supported) {
      showToast(selected.comingSoonMsg);
      select.value = state.lang;
      return;
    }
    state.lang = selected.code;
    store.setLang(state.lang);
    document.documentElement.lang = state.lang;
    applyTranslations();
    renderAll();
  });
}

function setupNavigation() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
    });
  });

  const brand = document.getElementById('brandHomeBtn');
  brand.addEventListener('click', () => switchView('home'));
}

function switchView(viewName) {
  state.view = viewName;
  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  if (viewName === 'map') {
    ensureLeafletMap();
    setTimeout(() => {
      if (state.map) state.map.invalidateSize();
    }, 120);
  }
  if (viewName === 'mypage') {
    renderMyPage();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setupModalCloseHandlers() {
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  });
}

function setupGlobalActions() {
  document.getElementById('resetDemoBtn').addEventListener('click', () => {
    if (confirm(tr('resetConfirm'))) {
      store.resetDemoData();
      state.activeCase = null;
      resetFilters();
      renderAll();
      showToast(tr('resetDone'));
    }
  });

  document.getElementById('openPostRoadBtn').addEventListener('click', () => {
    openPostRoadModal();
  });

  const mobileToggle = document.getElementById('mobileFilterToggle');
  mobileToggle.addEventListener('click', () => {
    const panel = document.getElementById('filterPanel');
    panel.classList.toggle('collapsed');
    document.getElementById('filterToggleArrow').textContent = panel.classList.contains('collapsed') ? '▼' : '▲';
  });
}

function setupPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('ServiceWorker registration failed:', err);
    });
  }

  const installBtn = document.getElementById('pwaInstallBtn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    installBtn.classList.add('visible');
  });

  installBtn.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    installBtn.classList.remove('visible');
  });
}

/* ---------------- Translation & Global Re-render ---------------- */

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = tr(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = tr(el.dataset.i18nPlaceholder);
  });
}

function renderAll() {
  renderHeaderAuth();
  renderSearchModeTabs();
  renderShikokuAreaMap();
  renderCases();
  renderFilterOptions();
  renderSendatsuResults();
  renderSendatsuRegOptions();
  renderMapCategoryFilter();
  renderRoadInfo();
  if (state.view === 'mypage') renderMyPage();
}

function renderHeaderAuth() {
  const area = document.getElementById('headerAuthArea');
  const user = store.getCurrentUser();
  if (!user) {
    area.innerHTML = `<button type="button" class="btn btn-sm btn-primary" id="headerLoginBtn">${esc(tr('btnLogin'))}</button>`;
    document.getElementById('headerLoginBtn').addEventListener('click', () => openAuthModal());
    return;
  }

  const name = pickLocalized(user, 'name');
  area.innerHTML = `
    <div style="display:flex; align-items:center; gap:6px;">
      <button type="button" class="user-pill" id="headerMyPagePill">👤 ${esc(name)}</button>
      <button type="button" class="btn btn-sm btn-ghost" id="headerLogoutBtn">${esc(tr('btnLogout'))}</button>
    </div>
  `;
  document.getElementById('headerMyPagePill').addEventListener('click', () => switchView('mypage'));
  document.getElementById('headerLogoutBtn').addEventListener('click', () => {
    store.logout();
    renderAll();
    showToast(state.lang === 'en' ? 'Logged out.' : 'ログアウトしました');
  });
}

/* ---------------- Feature 1: Search & Model Cases ---------------- */

function renderCases() {
  const grid = document.getElementById('casesGrid');
  grid.innerHTML = CASE_DEFINITIONS.map((c) => `
    <button type="button" class="case-btn ${state.activeCase === c.id ? 'active' : ''}" data-case-id="${c.id}">
      <span class="case-btn-title">${esc(tr(c.labelKey))}</span>
      <span class="case-btn-quote">${esc(tr(c.textKey))}</span>
    </button>
  `).join('');

  grid.querySelectorAll('.case-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.caseId;
      if (state.activeCase === id) {
        state.activeCase = null;
        resetFilters();
      } else {
        state.activeCase = id;
        const def = CASE_DEFINITIONS.find((c) => c.id === id);
        state.filters = { keyword: '', ...def.filters };
      }
      renderCases();
      renderFilterOptions();
      renderSendatsuResults();
    });
  });
}

function resetFilters() {
  state.activeCase = null;
  state.filters = {
    keyword: '',
    prefecture: '',
    area: '',
    language: '',
    method: '',
    specialty: '',
    rank: ''
  };
}

function populateSelect(id, options, currentVal, groupKey) {
  const select = document.getElementById(id);
  const allLabel = tr('filterAll');
  select.innerHTML = `<option value="">${esc(allLabel)}</option>` +
    options.map((val) => {
      const label = groupKey ? translateValue(groupKey, val, state.lang) : val;
      return `<option value="${esc(val)}">${esc(label)}</option>`;
    }).join('');
  select.value = currentVal || '';
}

function renderFilterOptions() {
  document.getElementById('fKeyword').value = state.filters.keyword;
  populateSelect('fPrefecture', ['徳島', '香川', '愛媛', '高知'], state.filters.prefecture, 'prefectures');

  const areaOptions = state.filters.prefecture
    ? AREAS_ALL.filter((a) => AREA_TO_PREF[a] === state.filters.prefecture)
    : AREAS_ALL;
  const areaSelect = document.getElementById('fArea');
  areaSelect.innerHTML = `<option value="">${esc(tr('filterAll'))}</option>` +
    areaOptions.map((val) => {
      const meta = AREA_META[val];
      const range = state.lang === 'en' ? meta.rangeEn : meta.rangeJa;
      const label = `${translateValue('areas', val, state.lang)} (${range})`;
      return `<option value="${esc(val)}">${esc(label)}</option>`;
    }).join('');
  areaSelect.value = state.filters.area || '';

  populateSelect('fLanguage', LANGUAGES_ALL, state.filters.language, 'languages');
  populateSelect('fMethod', ['zoom', 'email', 'phone'], state.filters.method, 'methods');
  populateSelect('fSpecialty', SPECIALTIES_ALL, state.filters.specialty, 'specialties');
  populateSelect('fRank', RANKS_ALL, state.filters.rank, 'ranks');
}

function switchSearchMode(mode) {
  state.searchMode = mode === 'detail' ? 'detail' : 'map';
  renderSearchModeTabs();
}

function renderSearchModeTabs() {
  const mapPane = document.getElementById('searchMapPane');
  const detailPane = document.getElementById('searchDetailPane');
  if (!mapPane || !detailPane) return;

  const isMap = state.searchMode === 'map';
  mapPane.style.display = isMap ? 'block' : 'none';
  detailPane.style.display = isMap ? 'none' : 'block';

  document.querySelectorAll('.search-mode-tab').forEach((btn) => {
    const active = btn.dataset.searchMode === state.searchMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function renderShikokuAreaMap() {
  const container = document.getElementById('shikokuAreaMapCard');
  if (!container) return;

  const selectedArea = state.filters.area;
  const temples = store.getTemples();
  const areaTemples = selectedArea ? temples.filter((tp) => tp.area === selectedArea) : [];

  const regionsSvg = Object.entries(AREA_META).map(([areaKey, meta]) => {
    const isActive = selectedArea === areaKey;
    const areaLabel = translateValue('areas', areaKey, state.lang);
    const shortLabel = state.lang === 'en' ? areaLabel.replace(/^(Tokushima|Kochi|Ehime|Kagawa)\s+/, '') : areaKey;
    const rangeText = state.lang === 'en' ? meta.rangeEn : meta.rangeJa;
    return `
      <g class="area-region-group ${isActive ? 'active' : ''}" data-map-area="${esc(areaKey)}" role="button" tabindex="0" aria-label="${esc(areaLabel)} ${esc(rangeText)}">
        <polygon class="area-region ${isActive ? 'active' : ''}" points="${meta.points}" fill="${meta.fill}" />
        <text class="area-label-title" x="${meta.lx}" y="${meta.ly - 4}">${esc(shortLabel)}</text>
        <text class="area-label-range" x="${meta.lx}" y="${meta.ly + 13}">${esc(rangeText)}</text>
      </g>
    `;
  }).join('');

  const summaryHtml = selectedArea
    ? `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="color:var(--primary);">${esc(tr('areaMapSelectedLabel'))}:</strong>
          <span style="font-weight:800; font-size:1rem;">${esc(translateValue('areas', selectedArea, state.lang))}</span>
          <span class="tag" style="margin-left:4px;">${esc(state.lang === 'en' ? AREA_META[selectedArea].rangeEn : AREA_META[selectedArea].rangeJa)}</span>
        </div>
        <button type="button" class="btn btn-sm btn-outline" id="areaMapToDetailBtn">${esc(tr('areaMapSwitchDetail'))} →</button>
      </div>
      <div>
        <div style="font-size:0.78rem; color:var(--text-muted); font-weight:700; margin-bottom:4px;">${esc(tr('areaMapTemplesLabel'))}:</div>
        <div class="temple-chip-list">
          ${areaTemples.map((tp) => `<span class="temple-chip">${tp.number}. ${esc(pickLocalized(tp, 'name'))}</span>`).join('')}
        </div>
      </div>
    `
    : `<div style="font-size:0.86rem; color:var(--text-muted); font-weight:600;">${esc(tr('areaMapNoneSelected'))}</div>`;

  container.innerHTML = `
    <div class="shikoku-map-header">
      <div>
        <h3>🗺 ${esc(tr('areaMapTitle'))}</h3>
        <p>${esc(tr('areaMapHint'))}</p>
      </div>
      ${selectedArea ? `<button type="button" class="btn btn-sm btn-ghost" id="areaMapAllBtn">${esc(tr('areaMapAllBtn'))}</button>` : ''}
    </div>

    <div class="shikoku-svg-wrap">
      <svg viewBox="20 30 620 380" class="shikoku-svg" role="img" aria-label="${esc(tr('areaMapTitle'))}">
        ${regionsSvg}
      </svg>
    </div>

    <div class="area-selection-summary">
      ${summaryHtml}
    </div>
  `;

  container.querySelectorAll('[data-map-area]').forEach((el) => {
    const selectArea = () => {
      const areaKey = el.dataset.mapArea;
      state.activeCase = null;
      if (state.filters.area === areaKey) {
        state.filters.area = '';
        state.filters.prefecture = '';
      } else {
        state.filters.area = areaKey;
        state.filters.prefecture = AREA_TO_PREF[areaKey] || '';
      }
      renderCases();
      renderFilterOptions();
      renderShikokuAreaMap();
      renderSendatsuResults();
    };
    el.addEventListener('click', selectArea);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectArea();
      }
    });
  });

  const allBtn = document.getElementById('areaMapAllBtn');
  if (allBtn) {
    allBtn.addEventListener('click', () => {
      state.activeCase = null;
      state.filters.area = '';
      state.filters.prefecture = '';
      renderCases();
      renderFilterOptions();
      renderShikokuAreaMap();
      renderSendatsuResults();
    });
  }

  const toDetailBtn = document.getElementById('areaMapToDetailBtn');
  if (toDetailBtn) {
    toDetailBtn.addEventListener('click', () => switchSearchMode('detail'));
  }
}

function setupFilterEvents() {
  document.querySelectorAll('.search-mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchSearchMode(btn.dataset.searchMode));
  });

  document.getElementById('clearFiltersBtn').addEventListener('click', () => {
    resetFilters();
    renderCases();
    renderFilterOptions();
    renderShikokuAreaMap();
    renderSendatsuResults();
  });

  const bindings = [
    ['fKeyword', 'keyword', 'input'],
    ['fPrefecture', 'prefecture', 'change'],
    ['fArea', 'area', 'change'],
    ['fLanguage', 'language', 'change'],
    ['fMethod', 'method', 'change'],
    ['fSpecialty', 'specialty', 'change'],
    ['fRank', 'rank', 'change']
  ];

  bindings.forEach(([elId, key, evt]) => {
    document.getElementById(elId).addEventListener(evt, (e) => {
      state.activeCase = null;
      state.filters[key] = e.target.value;
      if (key === 'prefecture') {
        if (state.filters.area && AREA_TO_PREF[state.filters.area] !== state.filters.prefecture) {
          state.filters.area = '';
        }
        renderFilterOptions();
      } else if (key === 'area' && state.filters.area) {
        state.filters.prefecture = AREA_TO_PREF[state.filters.area] || '';
        renderFilterOptions();
      }
      renderCases();
      renderShikokuAreaMap();
      renderSendatsuResults();
    });
  });
}

function getFilteredSendatsu() {
  const f = state.filters;
  const kw = f.keyword.trim().toLowerCase();

  return store.getSendatsuList().filter((s) => {
    if (state.activeCase && !s.case_tags.includes(state.activeCase)) return false;
    if (f.prefecture && !s.prefectures.includes(f.prefecture)) return false;
    if (f.area && !s.areas.includes(f.area)) return false;
    if (f.language && !s.languages.includes(f.language)) return false;
    if (f.method === 'zoom' && !s.can_zoom) return false;
    if (f.method === 'email' && !s.can_email) return false;
    if (f.method === 'phone' && !s.can_phone) return false;
    if (f.specialty && !s.specialties.includes(f.specialty)) return false;
    if (f.rank && s.rank_ja !== f.rank) return false;

    if (kw) {
      const hay = [
        s.name_ja, s.name_en, s.address_ja, s.address_en,
        s.bio_ja, s.bio_en, s.areas.join(' '), s.specialties.join(' ')
      ].join(' ').toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
}

function renderMethodBadges(s) {
  const items = [
    { key: 'zoom', label: 'ZOOM', ok: s.can_zoom },
    { key: 'email', label: translateValue('methods', 'email', state.lang), ok: s.can_email },
    { key: 'phone', label: translateValue('methods', 'phone', state.lang), ok: s.can_phone }
  ];
  return `
    <div class="method-badges">
      ${items.map((m) => `<span class="method-pill ${m.key} ${m.ok ? 'on' : 'off'}">${esc(m.label)}</span>`).join('')}
    </div>
  `;
}

function renderSendatsuResults() {
  const list = getFilteredSendatsu();
  document.getElementById('resultsCountText').textContent = `${list.length} ${tr('resultCount')}`;

  const grid = document.getElementById('sendatsuGrid');
  if (list.length === 0) {
    grid.innerHTML = `<div class="panel-card" style="grid-column:1/-1; text-align:center;">${esc(tr('noResults'))}</div>`;
    return;
  }

  grid.innerHTML = list.map((s) => {
    const name = pickLocalized(s, 'name');
    const address = pickLocalized(s, 'address');
    const rank = pickLocalized(s, 'rank');
    const bio = pickLocalized(s, 'bio');
    const comment = pickLocalized(s, 'case_comment');

    const bubbleHtml = state.activeCase && comment
      ? `<div class="case-bubble">💬 ${esc(comment)}</div>`
      : '';

    const areaTags = s.areas.slice(0, 3).map((a) => `<span class="tag">${esc(translateValue('areas', a, state.lang))}</span>`).join('');
    const langTags = s.languages.map((l) => `<span class="tag tag-lang">${esc(translateValue('languages', l, state.lang))}</span>`).join('');

    return `
      <article class="sendatsu-card">
        ${bubbleHtml}
        <div class="sendatsu-card-top">
          <img src="./${esc(s.avatar || 'assets/images/sendatsu_default.svg')}" alt="${esc(name)}" class="sendatsu-avatar">
          <div class="sendatsu-head-info">
            <div class="badge-row">
              <span class="rank-badge">${esc(rank)}</span>
              <span class="verified-badge">✓ ${esc(tr('verifiedBadge'))}</span>
            </div>
            <h3 class="sendatsu-name">${esc(name)}</h3>
            <div class="sendatsu-meta">${esc(address)} ・ No.${esc(s.cert_number)}</div>
          </div>
        </div>
        <div class="tag-list">${areaTags}${langTags}</div>
        ${renderMethodBadges(s)}
        <p class="sendatsu-bio">${esc(bio)}</p>
        <div class="sendatsu-card-footer">
          <span class="rating-text">★ ${s.rating.toFixed(1)}</span>
          <button type="button" class="btn btn-sm btn-primary view-detail-btn" data-id="${esc(s.id)}">${esc(tr('btnViewDetail'))}</button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.view-detail-btn').forEach((btn) => {
    btn.addEventListener('click', () => openSendatsuDetailModal(btn.dataset.id));
  });
}

/* ---------------- Sendatsu Detail Modal ---------------- */

function openSendatsuDetailModal(sendatsuId) {
  const s = store.getSendatsuById(sendatsuId);
  if (!s) return;

  const name = pickLocalized(s, 'name');
  const address = pickLocalized(s, 'address');
  const rank = pickLocalized(s, 'rank');
  const bio = pickLocalized(s, 'bio');
  const schedule = pickLocalized(s, 'schedule');
  const fee = pickLocalized(s, 'fee');

  document.getElementById('modalDetailTitle').textContent = name;
  document.getElementById('modalDetailBody').innerHTML = `
    <div style="display:flex; gap:14px; align-items:center; margin-bottom:16px;">
      <img src="./${esc(s.avatar || 'assets/images/sendatsu_default.svg')}" alt="${esc(name)}" style="width:84px; height:84px; border-radius:14px; border:2px solid var(--secondary-light);">
      <div>
        <div class="badge-row">
          <span class="rank-badge">${esc(rank)}</span>
          <span class="verified-badge">✓ ${esc(tr('verifiedBadge'))}</span>
        </div>
        <h3 style="margin:2px 0;">${esc(name)} (${s.age})</h3>
        <div style="font-size:0.86rem; color:var(--text-muted);">${esc(address)} / ${esc(s.nationality)}</div>
      </div>
    </div>

    <p style="background:var(--bg); padding:12px; border-radius:8px; margin-bottom:14px;">${esc(bio)}</p>

    <div class="panel-card" style="padding:14px;">
      <h4 style="margin:0 0 8px; color:var(--primary);">${esc(tr('detailCertTitle'))}</h4>
      <div style="font-size:0.86rem;">
        <div><strong>${esc(tr('detailCertNo'))}:</strong> ${esc(s.cert_number)} / <strong>${esc(tr('detailCertYear'))}:</strong> ${s.cert_year}</div>
        <div style="font-size:0.78rem; color:var(--text-muted); margin-top:4px;">${esc(tr('detailCertOrg'))}</div>
      </div>
    </div>

    <div style="display:grid; gap:10px; font-size:0.88rem; margin-bottom:16px;">
      <div><strong>${esc(tr('detailAreas'))}:</strong> ${s.areas.map((a) => esc(translateValue('areas', a, state.lang))).join(' / ')}</div>
      <div><strong>${esc(tr('detailLanguages'))}:</strong> ${s.languages.map((l) => esc(translateValue('languages', l, state.lang))).join(' / ')}</div>
      <div><strong>${esc(tr('detailSpecialties'))}:</strong> ${s.specialties.map((sp) => esc(translateValue('specialties', sp, state.lang))).join(' / ')}</div>
      <div><strong>${esc(tr('detailSchedule'))}:</strong> ${esc(schedule)}</div>
      <div>
        <strong>${esc(tr('detailMethods'))}:</strong>
        <div style="margin-top:5px;">${renderMethodBadges(s)}</div>
      </div>
    </div>

    <div class="warn-box">
      <strong>🛡 ${esc(tr('detailSafetyTitle'))}</strong><br>
      <div><strong>${esc(tr('detailFeeLabel'))}:</strong> ${esc(fee)}</div>
      <div style="margin-top:4px;">${esc(tr('detailSafetyNote'))}</div>
      <div style="font-size:0.76rem; margin-top:4px; opacity:0.85;">${esc(tr('detailLegalNote'))}</div>
    </div>

    <button type="button" class="btn btn-primary btn-block" id="modalRequestMatchBtn">${esc(tr('btnRequestMatch'))}</button>
  `;

  document.getElementById('modalRequestMatchBtn').addEventListener('click', () => {
    closeModal('modalDetail');
    const user = store.getCurrentUser();
    if (!user) {
      state.pendingBookingSendatsuId = s.id;
      openAuthModal({ requireReason: true });
    } else {
      openBookingModal(s.id);
    }
  });

  openModal('modalDetail');
}

/* ---------------- Auth Modal (Login / Register) ---------------- */

function openAuthModal({ requireReason = false } = {}) {
  const users = store.getUsers();
  const titleEl = document.getElementById('modalAuthTitle');
  const bodyEl = document.getElementById('modalAuthBody');
  titleEl.textContent = tr('authTitleLogin');

  const reasonBanner = requireReason
    ? `<div class="info-box">${esc(tr('authLoginRequired'))}</div>`
    : '';

  bodyEl.innerHTML = `
    ${reasonBanner}
    <div class="tabs-row">
      <button type="button" class="tab-btn active" id="tabLoginBtn">${esc(tr('authTabLogin'))}</button>
      <button type="button" class="tab-btn" id="tabRegBtn">${esc(tr('authTabRegister'))}</button>
    </div>

    <div id="authLoginPane">
      <form id="loginForm">
        <div class="filter-group">
          <label for="loginEmail">${esc(tr('authEmail'))}</label>
          <input type="email" id="loginEmail" class="form-control" required>
        </div>
        <div class="filter-group">
          <label for="loginPass">${esc(tr('authPassword'))}</label>
          <input type="password" id="loginPass" class="form-control" required>
        </div>
        <div id="loginErrorMsg" style="color:#C62828; font-size:0.84rem; margin-bottom:10px; display:none;"></div>
        <button type="submit" class="btn btn-primary btn-block">${esc(tr('authBtnLogin'))}</button>
      </form>

      <div class="warn-box" style="margin-top:16px;">
        <strong>💡 ${esc(tr('authDemoHelperTitle'))}</strong>
        <div style="font-size:0.78rem; margin-top:2px;">${esc(tr('authDemoHelperDesc'))}</div>
        <div class="demo-user-list">
          ${users.slice(0, 6).map((u) => `
            <button type="button" class="demo-user-btn" data-email="${esc(u.email)}" data-pass="${esc(u.password)}">
              <strong>${esc(pickLocalized(u, 'name'))}</strong> (${esc(u.email)})<br>
              <span style="color:var(--text-muted);">${esc(pickLocalized(u, 'persona'))}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <div id="authRegPane" style="display:none;">
      <form id="registerUserForm">
        <div class="form-grid">
          <div class="form-field">
            <label for="uRegName">${esc(tr('authName'))} *</label>
            <input type="text" id="uRegName" class="form-control" required placeholder="山田 花子">
          </div>
          <div class="form-field">
            <label for="uRegNationality">${esc(tr('authNationality'))} *</label>
            <input type="text" id="uRegNationality" class="form-control" required value="日本">
          </div>
          <div class="form-field">
            <label for="uRegEmail">${esc(tr('authEmail'))} *</label>
            <input type="email" id="uRegEmail" class="form-control" required placeholder="hanako@example.com">
          </div>
          <div class="form-field">
            <label for="uRegPass">${esc(tr('authPassword'))} *</label>
            <input type="password" id="uRegPass" class="form-control" required value="demo1234">
          </div>
          <div class="form-field">
            <label for="uRegLang">${esc(tr('authLanguages'))}</label>
            <input type="text" id="uRegLang" class="form-control" value="日本語">
          </div>
          <div class="form-field">
            <label for="uRegPhone">${esc(tr('authPhone'))}</label>
            <input type="text" id="uRegPhone" class="form-control" placeholder="090-0000-0000">
          </div>
        </div>

        <div class="info-box" style="margin-top:14px;">
          <strong>${esc(tr('authContactPrefTitle'))}</strong><br>
          <span style="font-size:0.78rem;">${esc(tr('authContactPrefDesc'))}</span>
        </div>

        <div class="form-field" style="margin-bottom:12px;">
          <label>${esc(tr('authCanUse'))}</label>
          <div class="check-grid">
            <label class="check-chip"><input type="checkbox" id="uCanZoom" checked> ZOOM</label>
            <label class="check-chip"><input type="checkbox" id="uCanEmail" checked> ${esc(translateValue('methods', 'email', state.lang))}</label>
            <label class="check-chip"><input type="checkbox" id="uCanPhone" checked> ${esc(translateValue('methods', 'phone', state.lang))}</label>
          </div>
        </div>

        <div class="form-grid" style="grid-template-columns:repeat(3,1fr);">
          <div class="form-field">
            <label for="uPref1">${esc(tr('authPref1'))}</label>
            <select id="uPref1" class="form-control">${methodOptionsHtml('zoom')}</select>
          </div>
          <div class="form-field">
            <label for="uPref2">${esc(tr('authPref2'))}</label>
            <select id="uPref2" class="form-control">${methodOptionsHtml('email')}</select>
          </div>
          <div class="form-field">
            <label for="uPref3">${esc(tr('authPref3'))}</label>
            <select id="uPref3" class="form-control">${methodOptionsHtml('phone')}</select>
          </div>
        </div>

        <div id="uRegError" style="color:#C62828; font-size:0.84rem; margin-top:8px; display:none;"></div>
        <button type="submit" class="btn btn-primary btn-block" style="margin-top:14px;">${esc(tr('authBtnRegister'))}</button>
      </form>
    </div>
  `;

  const tabLogin = document.getElementById('tabLoginBtn');
  const tabReg = document.getElementById('tabRegBtn');
  const paneLogin = document.getElementById('authLoginPane');
  const paneReg = document.getElementById('authRegPane');

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('active');
    tabReg.classList.remove('active');
    paneLogin.style.display = 'block';
    paneReg.style.display = 'none';
    titleEl.textContent = tr('authTitleLogin');
  });

  tabReg.addEventListener('click', () => {
    tabReg.classList.add('active');
    tabLogin.classList.remove('active');
    paneReg.style.display = 'block';
    paneLogin.style.display = 'none';
    titleEl.textContent = tr('authTitleRegister');
  });

  bodyEl.querySelectorAll('.demo-user-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('loginEmail').value = btn.dataset.email;
      document.getElementById('loginPass').value = btn.dataset.pass;
    });
  });

  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const pass = document.getElementById('loginPass').value;
    const user = store.login(email, pass);
    if (!user) {
      const err = document.getElementById('loginErrorMsg');
      err.textContent = tr('authErrorInvalid');
      err.style.display = 'block';
      return;
    }
    onAuthCompleted();
  });

  document.getElementById('registerUserForm').addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      store.registerUser({
        name_ja: document.getElementById('uRegName').value.trim(),
        email: document.getElementById('uRegEmail').value.trim(),
        password: document.getElementById('uRegPass').value,
        nationality_ja: document.getElementById('uRegNationality').value.trim(),
        languages: document.getElementById('uRegLang').value.split(/[,、|]/).map((x) => x.trim()).filter(Boolean),
        phone_number: document.getElementById('uRegPhone').value.trim(),
        can_zoom: document.getElementById('uCanZoom').checked,
        can_email: document.getElementById('uCanEmail').checked,
        can_phone: document.getElementById('uCanPhone').checked,
        pref_1: document.getElementById('uPref1').value,
        pref_2: document.getElementById('uPref2').value,
        pref_3: document.getElementById('uPref3').value
      });
      onAuthCompleted();
    } catch (err) {
      const errEl = document.getElementById('uRegError');
      errEl.textContent = err.message === 'DUPLICATE_EMAIL' ? tr('authDupEmail') : err.message;
      errEl.style.display = 'block';
    }
  });

  openModal('modalAuth');
}

function methodOptionsHtml(selected) {
  return ['zoom', 'email', 'phone'].map((m) => `
    <option value="${m}" ${m === selected ? 'selected' : ''}>${esc(translateValue('methods', m, state.lang))}</option>
  `).join('');
}

function onAuthCompleted() {
  closeModal('modalAuth');
  renderAll();
  if (state.pendingBookingSendatsuId) {
    const targetId = state.pendingBookingSendatsuId;
    state.pendingBookingSendatsuId = null;
    openBookingModal(targetId);
  }
}

/* ---------------- Booking Modal (Auto Contact Method Selection) ---------------- */

function openBookingModal(sendatsuId) {
  const user = store.getCurrentUser();
  const s = store.getSendatsuById(sendatsuId);
  if (!user || !s) return;

  const resolution = resolveDefaultContactMethod(user, s);
  const firstLabel = translateValue('methods', resolution.firstChoice, state.lang);
  const selectedLabel = translateValue('methods', resolution.selected, state.lang);

  let autoNoteText = '';
  let autoBoxClass = 'info-box';
  if (resolution.matchType === 'exact') {
    autoNoteText = tr('bookingAutoMatchOk', { rank: resolution.matchedRank, method: selectedLabel });
  } else if (resolution.matchType === 'fallback') {
    autoBoxClass = 'warn-box';
    autoNoteText = tr('bookingAutoFallback', {
      first: firstLabel,
      rank: resolution.matchedRank,
      selected: selectedLabel
    });
  } else {
    autoBoxClass = 'warn-box';
    autoNoteText = tr('bookingNoMatch');
  }

  const sendatsuMethods = [
    { key: 'zoom', ok: s.can_zoom },
    { key: 'email', ok: s.can_email },
    { key: 'phone', ok: s.can_phone }
  ];

  const todayPlus7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const body = document.getElementById('modalBookingBody');
  body.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px; background:var(--bg); padding:10px; border-radius:8px;">
      <img src="./${esc(s.avatar || 'assets/images/sendatsu_default.svg')}" alt="" style="width:48px; height:48px; border-radius:10px;">
      <div>
        <div style="font-size:0.78rem; color:var(--text-muted);">${esc(tr('bookingTarget'))}</div>
        <strong>${esc(pickLocalized(s, 'name'))}</strong> (${esc(pickLocalized(s, 'rank'))})
      </div>
    </div>

    <form id="bookingSubmitForm">
      <div class="form-field" style="margin-bottom:14px;">
        <label>${esc(tr('bookingMethodTitle'))}</label>
        <div class="${autoBoxClass}" style="margin:6px 0 10px;">${esc(autoNoteText)}</div>
        <div class="check-grid">
          ${sendatsuMethods.map((m) => {
            const label = translateValue('methods', m.key, state.lang);
            const checked = m.key === resolution.selected ? 'checked' : '';
            const disabled = m.ok ? '' : 'disabled';
            return `
              <label class="check-chip" style="${m.ok ? '' : 'opacity:0.45; cursor:not-allowed;'}">
                <input type="radio" name="bookingMethod" value="${m.key}" ${checked} ${disabled}>
                <span>${esc(label)} (${m.ok ? esc(tr('methodOk')) : esc(tr('methodNg'))})</span>
              </label>
            `;
          }).join('')}
        </div>
      </div>

      <div class="form-grid" style="margin-bottom:12px;">
        <div class="form-field">
          <label for="bkScene">${esc(tr('bookingScene'))}</label>
          <select id="bkScene" class="form-control">
            ${Object.keys(VALUE_LABELS.scenes).map((sc) => `<option value="${esc(sc)}">${esc(translateValue('scenes', sc, state.lang))}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="bkDate">${esc(tr('bookingDate'))}</label>
          <input type="date" id="bkDate" class="form-control" value="${todayPlus7}" required>
        </div>
      </div>

      <div class="form-field" style="margin-bottom:12px;">
        <label for="bkMsg">${esc(tr('bookingMessage'))}</label>
        <textarea id="bkMsg" class="form-control" rows="3" required placeholder="${esc(tr('bookingMessagePlaceholder'))}"></textarea>
      </div>

      <div style="font-size:0.82rem; margin-bottom:14px;">
        <label style="display:flex; gap:8px; align-items:flex-start; cursor:pointer;">
          <input type="checkbox" required checked>
          <span>${esc(tr('bookingSafetyAgree'))}</span>
        </label>
      </div>

      <button type="submit" class="btn btn-primary btn-block">${esc(tr('bookingSubmit'))}</button>
    </form>
  `;

  document.getElementById('bookingSubmitForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const chosenMethod = document.querySelector('input[name="bookingMethod"]:checked')?.value || resolution.selected;
    const isAutoSelected = chosenMethod === resolution.selected;
    const noteJa = isAutoSelected && resolution.matchType === 'fallback'
      ? `※第1希望（${translateValue('methods', resolution.firstChoice, 'ja')}）は先達さんが非対応のため、第${resolution.matchedRank}希望（${translateValue('methods', chosenMethod, 'ja')}）が自動選択されました`
      : `マイページ設定の希望（${translateValue('methods', chosenMethod, 'ja')}）で申込`;
    const noteEn = isAutoSelected && resolution.matchType === 'fallback'
      ? `* 1st preference (${translateValue('methods', resolution.firstChoice, 'en')}) unavailable; #${resolution.matchedRank} (${translateValue('methods', chosenMethod, 'en')}) auto-selected`
      : `Selected via My Page preference (${translateValue('methods', chosenMethod, 'en')})`;

    store.addBooking({
      user_id: user.id,
      sendatsu_id: s.id,
      selected_method: chosenMethod,
      auto_fallback_note_ja: noteJa,
      auto_fallback_note_en: noteEn,
      scene: document.getElementById('bkScene').value,
      preferred_date: document.getElementById('bkDate').value,
      message: document.getElementById('bkMsg').value.trim()
    });

    body.innerHTML = `
      <div style="text-align:center; padding:16px 8px;">
        <div style="font-size:2.6rem; margin-bottom:8px;">🙏</div>
        <h3 style="color:var(--primary); margin:0 0 8px;">${esc(tr('bookingDoneTitle'))}</h3>
        <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:18px;">${esc(tr('bookingDoneDesc'))}</p>
        <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="goMyPageAfterBooking">${esc(tr('bookingGoMyPage'))}</button>
          <button type="button" class="btn btn-ghost" id="closeAfterBooking">${esc(tr('close'))}</button>
        </div>
      </div>
    `;
    document.getElementById('goMyPageAfterBooking').addEventListener('click', () => {
      closeModal('modalBooking');
      switchView('mypage');
    });
    document.getElementById('closeAfterBooking').addEventListener('click', () => closeModal('modalBooking'));
  });

  openModal('modalBooking');
}

/* ---------------- My Page ---------------- */

function renderMyPage() {
  const container = document.getElementById('mypageContent');
  const user = store.getCurrentUser();

  if (!user) {
    container.innerHTML = `
      <div class="panel-card" style="text-align:center; padding:36px 20px;">
        <h2 style="color:var(--primary); margin-top:0;">${esc(tr('mypageLoginPromptTitle'))}</h2>
        <p style="color:var(--text-muted); max-width:520px; margin:0 auto 20px;">${esc(tr('mypageLoginPromptDesc'))}</p>
        <button type="button" class="btn btn-primary" id="mypageOpenLoginBtn">${esc(tr('btnLogin'))}</button>
      </div>
    `;
    document.getElementById('mypageOpenLoginBtn').addEventListener('click', () => openAuthModal());
    return;
  }

  const bookings = store.getBookingsForUser(user.id);

  container.innerHTML = `
    <div class="section-header-card">
      <div>
        <h2>👤 ${esc(pickLocalized(user, 'name'))}</h2>
        <p>${esc(user.email)} ・ ${esc(pickLocalized(user, 'persona'))}</p>
      </div>
      <span class="verified-badge">${esc(tr('navMyPage'))}</span>
    </div>

    <div class="tabs-row">
      <button type="button" class="tab-btn active" id="mpTabProfile">${esc(tr('mypageProfileTab'))}</button>
      <button type="button" class="tab-btn" id="mpTabBookings">${esc(tr('mypageBookingsTab'))} (${bookings.length})</button>
    </div>

    <div id="mpPaneProfile" class="panel-card">
      <h3>${esc(tr('mypageContactTitle'))}</h3>
      <p style="font-size:0.86rem; color:var(--text-muted); margin-top:0;">${esc(tr('mypageContactDesc'))}</p>
      <form id="mypageSettingsForm">
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-field">
            <label for="mpName">${esc(tr('authName'))}</label>
            <input type="text" id="mpName" class="form-control" value="${esc(pickLocalized(user, 'name'))}" required>
          </div>
          <div class="form-field">
            <label for="mpPhone">${esc(tr('authPhone'))}</label>
            <input type="text" id="mpPhone" class="form-control" value="${esc(user.phone_number || '')}">
          </div>
        </div>

        <div class="form-field" style="margin-bottom:14px;">
          <label>${esc(tr('authCanUse'))}</label>
          <div class="check-grid">
            <label class="check-chip"><input type="checkbox" id="mpCanZoom" ${user.can_zoom ? 'checked' : ''}> ZOOM</label>
            <label class="check-chip"><input type="checkbox" id="mpCanEmail" ${user.can_email ? 'checked' : ''}> ${esc(translateValue('methods', 'email', state.lang))}</label>
            <label class="check-chip"><input type="checkbox" id="mpCanPhone" ${user.can_phone ? 'checked' : ''}> ${esc(translateValue('methods', 'phone', state.lang))}</label>
          </div>
        </div>

        <div class="form-grid" style="grid-template-columns:repeat(3,1fr); margin-bottom:16px;">
          <div class="form-field">
            <label for="mpPref1">${esc(tr('authPref1'))}</label>
            <select id="mpPref1" class="form-control">${methodOptionsHtml(user.pref_1)}</select>
          </div>
          <div class="form-field">
            <label for="mpPref2">${esc(tr('authPref2'))}</label>
            <select id="mpPref2" class="form-control">${methodOptionsHtml(user.pref_2)}</select>
          </div>
          <div class="form-field">
            <label for="mpPref3">${esc(tr('authPref3'))}</label>
            <select id="mpPref3" class="form-control">${methodOptionsHtml(user.pref_3)}</select>
          </div>
        </div>

        <button type="submit" class="btn btn-primary">${esc(tr('mypageSave'))}</button>
      </form>
    </div>

    <div id="mpPaneBookings" class="panel-card" style="display:none;">
      <h3>${esc(tr('mypageBookingsTab'))}</h3>
      ${bookings.length === 0 ? `<p>${esc(tr('mypageNoBookings'))}</p>` : bookings.map((b) => renderBookingCard(b)).join('')}
    </div>
  `;

  const tabProf = document.getElementById('mpTabProfile');
  const tabBk = document.getElementById('mpTabBookings');
  const paneProf = document.getElementById('mpPaneProfile');
  const paneBk = document.getElementById('mpPaneBookings');

  tabProf.addEventListener('click', () => {
    tabProf.classList.add('active');
    tabBk.classList.remove('active');
    paneProf.style.display = 'block';
    paneBk.style.display = 'none';
  });

  tabBk.addEventListener('click', () => {
    tabBk.classList.add('active');
    tabProf.classList.remove('active');
    paneBk.style.display = 'block';
    paneProf.style.display = 'none';
  });

  document.getElementById('mypageSettingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const patch = {
      can_zoom: document.getElementById('mpCanZoom').checked,
      can_email: document.getElementById('mpCanEmail').checked,
      can_phone: document.getElementById('mpCanPhone').checked,
      pref_1: document.getElementById('mpPref1').value,
      pref_2: document.getElementById('mpPref2').value,
      pref_3: document.getElementById('mpPref3').value,
      phone_number: document.getElementById('mpPhone').value.trim()
    };
    const nameVal = document.getElementById('mpName').value.trim();
    if (state.lang === 'en') patch.name_en = nameVal;
    else patch.name_ja = nameVal;

    store.updateUser(user.id, patch);
    renderHeaderAuth();
    showToast(tr('mypageSaved'));
  });
}

function renderBookingCard(b) {
  const s = store.getSendatsuById(b.sendatsu_id);
  const sName = s ? pickLocalized(s, 'name') : b.sendatsu_id;
  const sRank = s ? pickLocalized(s, 'rank') : '';
  const methodLabel = translateValue('methods', b.selected_method, state.lang);
  const note = state.lang === 'en' ? b.auto_fallback_note_en : b.auto_fallback_note_ja;
  const statusLabel = b.status === 'confirmed' ? tr('bookingStatusConfirmed') : tr('bookingStatusPending');

  let demoContact = '';
  if (b.selected_method === 'zoom') demoContact = 'https://zoom.us/j/demo-ohenro-88';
  else if (b.selected_method === 'email') demoContact = `sendatsu-${b.sendatsu_id.toLowerCase()}@example.com`;
  else demoContact = '088-000-8888 (Demo)';

  return `
    <div class="booking-card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
        <div><strong>${esc(sName)}</strong> (${esc(sRank)})</div>
        <span class="status-pill ${esc(b.status)}">${esc(statusLabel)}</span>
      </div>
      <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
        <span class="method-pill ${esc(b.selected_method)} on">${esc(methodLabel)}</span>
        <span style="font-size:0.82rem; color:var(--text-muted);">📅 ${esc(b.preferred_date)} ・ ${esc(translateValue('scenes', b.scene, state.lang))}</span>
      </div>
      ${note ? `<div style="font-size:0.78rem; color:var(--primary); margin-bottom:6px;">${esc(note)}</div>` : ''}
      <div style="font-size:0.85rem; margin-bottom:6px;">${esc(b.message)}</div>
      <div style="font-size:0.78rem; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:6px;">
        <strong>${esc(tr('bookingDemoContactInfo'))}:</strong> ${esc(demoContact)}
      </div>
    </div>
  `;
}

/* ---------------- Feature 2: Sendatsu Registration Bank ---------------- */

function renderSendatsuRegOptions() {
  const rankSel = document.getElementById('regRank');
  const currentRank = rankSel.value;
  rankSel.innerHTML = RANKS_ALL.map((r) => `
    <option value="${esc(r)}">${esc(translateValue('ranks', r, state.lang))}</option>
  `).join('');
  if (currentRank) rankSel.value = currentRank;

  document.getElementById('regLanguagesGrid').innerHTML = LANGUAGES_ALL.map((l) => `
    <label class="check-chip"><input type="checkbox" name="regLang" value="${esc(l)}" ${l === '日本語' ? 'checked' : ''}> ${esc(translateValue('languages', l, state.lang))}</label>
  `).join('');

  document.getElementById('regAreasGrid').innerHTML = AREAS_ALL.map((a) => `
    <label class="check-chip"><input type="checkbox" name="regArea" value="${esc(a)}"> ${esc(translateValue('areas', a, state.lang))}</label>
  `).join('');

  document.getElementById('regSpecialtiesGrid').innerHTML = SPECIALTIES_ALL.map((sp) => `
    <label class="check-chip"><input type="checkbox" name="regSpec" value="${esc(sp)}"> ${esc(translateValue('specialties', sp, state.lang))}</label>
  `).join('');

  const picker = document.getElementById('regAvatarPicker');
  picker.innerHTML = AVATAR_CHOICES.map((src, idx) => `
    <label class="avatar-opt ${idx === 0 ? 'selected' : ''}">
      <input type="radio" name="regAvatar" value="${esc(src)}" ${idx === 0 ? 'checked' : ''}>
      <img src="./${esc(src)}" alt="avatar">
    </label>
  `).join('');
  picker.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('change', () => {
      picker.querySelectorAll('.avatar-opt').forEach((el) => el.classList.remove('selected'));
      inp.closest('.avatar-opt').classList.add('selected');
    });
  });
}

function setupSendatsuRegForm() {
  document.getElementById('autofillSendatsuBtn').addEventListener('click', () => {
    document.getElementById('regName').value = '阿波 太郎';
    document.getElementById('regAge').value = '56';
    document.getElementById('regAddress').value = '徳島県美馬市';
    document.getElementById('regNationality').value = '日本';
    document.getElementById('regCertNo').value = '16420';
    document.getElementById('regRank').value = '中先達';
    document.getElementById('regCertYear').value = '2019';
    document.getElementById('regSchedule').value = '土日・祝日の事前相談・同行対応可';
    document.getElementById('regFee').value = '事前相談無料 / 半日同行 3,000円〜';
    document.getElementById('regBio').value = '徳島県西部（切幡寺〜焼山寺周辺）の自然や歴史を分かりやすくご案内します！';
    document.querySelectorAll('input[name="regArea"]').forEach((el) => {
      el.checked = el.value === '徳島北部';
    });
    document.querySelectorAll('input[name="regSpec"]').forEach((el) => {
      el.checked = ['事前相談', '1日体験', '歴史解説'].includes(el.value);
    });
    showToast(state.lang === 'en' ? 'Sample data filled!' : 'デモ入力例をセットしました');
  });

  document.getElementById('sendatsuRegForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const langs = Array.from(document.querySelectorAll('input[name="regLang"]:checked')).map((el) => el.value);
    const otherLang = document.getElementById('regOtherLang').value.trim();
    if (otherLang) langs.push(otherLang);

    const areas = Array.from(document.querySelectorAll('input[name="regArea"]:checked')).map((el) => el.value);
    const prefs = Array.from(new Set(areas.map((a) => AREA_TO_PREF[a]).filter(Boolean)));
    const specs = Array.from(document.querySelectorAll('input[name="regSpec"]:checked')).map((el) => el.value);

    if (areas.length === 0) {
      showToast(state.lang === 'en' ? 'Please select at least one active area.' : '活動できる地域を1つ以上選択してください');
      return;
    }

    const rankJa = document.getElementById('regRank').value;
    const nameVal = document.getElementById('regName').value.trim();
    const addrVal = document.getElementById('regAddress').value.trim();
    const bioVal = document.getElementById('regBio').value.trim();

    store.addSendatsu({
      name_ja: nameVal,
      name_en: nameVal,
      age: Number(document.getElementById('regAge').value),
      address_ja: addrVal,
      address_en: addrVal,
      nationality: document.getElementById('regNationality').value.trim(),
      cert_number: document.getElementById('regCertNo').value.trim(),
      rank_ja: rankJa,
      rank_en: translateValue('ranks', rankJa, 'en'),
      cert_year: Number(document.getElementById('regCertYear').value),
      languages: langs.length ? langs : ['日本語'],
      prefectures: prefs,
      areas,
      can_zoom: document.querySelector('input[name="regZoom"]:checked').value === 'true',
      can_email: document.querySelector('input[name="regEmail"]:checked').value === 'true',
      can_phone: document.querySelector('input[name="regPhone"]:checked').value === 'true',
      specialties: specs.length ? specs : ['事前相談'],
      schedule_ja: document.getElementById('regSchedule').value.trim() || '要相談',
      schedule_en: document.getElementById('regSchedule').value.trim() || 'By appointment',
      fee_ja: document.getElementById('regFee').value.trim() || '事前相談無料',
      fee_en: document.getElementById('regFee').value.trim() || 'Consultation free',
      bio_ja: bioVal,
      bio_en: bioVal,
      case_tags: [],
      case_comment_ja: '',
      case_comment_en: '',
      avatar: document.querySelector('input[name="regAvatar"]:checked')?.value || 'assets/images/sendatsu_default.svg'
    });

    e.target.reset();
    resetFilters();
    renderAll();
    showToast(tr('regSuccess'));
    switchView('search');
  });
}

/* ---------------- Feature 3: Leaflet Road Info Map ---------------- */

function renderMapCategoryFilter() {
  const cats = [
    { key: 'all', labelKey: 'mapCatAll' },
    { key: 'rockfall', labelKey: 'mapCatRockfall' },
    { key: 'transport', labelKey: 'mapCatTransport' },
    { key: 'flood', labelKey: 'mapCatFlood' },
    { key: 'info', labelKey: 'mapCatInfo' }
  ];
  const bar = document.getElementById('mapCategoryFilter');
  bar.innerHTML = cats.map((c) => `
    <button type="button" class="cat-chip ${state.roadCategory === c.key ? 'active' : ''}" data-cat="${c.key}">
      ${esc(tr(c.labelKey))}
    </button>
  `).join('') + `
    <button type="button" id="toggleTemplesBtn" class="cat-chip temple-toggle ${state.showTemples ? 'active' : ''}" aria-pressed="${state.showTemples}">
      ⛩ ${esc(tr('mapToggleTemples'))}
    </button>
  `;

  bar.querySelectorAll('.cat-chip[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.roadCategory = btn.dataset.cat;
      renderMapCategoryFilter();
      renderRoadInfo();
    });
  });

  document.getElementById('toggleTemplesBtn').addEventListener('click', () => {
    state.showTemples = !state.showTemples;
    renderMapCategoryFilter();
    renderTempleMarkers();
  });
}

function ensureLeafletMap() {
  if (state.map || typeof L === 'undefined') return;
  state.map = L.map('leafletMap').setView([33.90, 133.95], 8);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(state.map);

  state.map.on('click', (e) => {
    state.pickedLatLng = {
      lat: Number(e.latlng.lat.toFixed(4)),
      lng: Number(e.latlng.lng.toFixed(4))
    };
  });

  renderRoadInfo();
  renderTempleMarkers();
}

function renderTempleMarkers() {
  if (!state.map) return;
  if (state.templeLayerGroup) {
    state.templeLayerGroup.remove();
    state.templeLayerGroup = null;
  }
  if (!state.showTemples) return;

  const group = L.layerGroup();
  const temples = store.getTemples();

  temples.forEach((tp) => {
    if (Number.isNaN(tp.lat) || Number.isNaN(tp.lng)) return;
    const name = pickLocalized(tp, 'name');
    const areaLabel = translateValue('areas', tp.area, state.lang);
    const titleText = state.lang === 'en' ? `Temple #${tp.number} ${name}` : `第${tp.number}番 ${name}`;

    const icon = L.divIcon({
      className: 'custom-temple-pin',
      html: `<div class="temple-pin-badge">${tp.number}</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      popupAnchor: [0, -10]
    });

    const popupHtml = `
      <div class="road-popup">
        <div style="font-size:0.74rem; color:#2E5A44; font-weight:700;">⛩ ${esc(areaLabel)}</div>
        <h4>${esc(titleText)}</h4>
        <button type="button" class="btn btn-sm btn-primary temple-jump-btn" data-jump-area="${esc(tp.area)}" style="margin-top:6px; width:100%;">
          ${esc(tr('mapTempleFindSendatsu'))}
        </button>
      </div>
    `;

    const marker = L.marker([tp.lat, tp.lng], { icon, zIndexOffset: -200 }).bindPopup(popupHtml, { maxWidth: 230 });
    marker.on('popupopen', (evt) => {
      const btn = evt.popup.getElement()?.querySelector('.temple-jump-btn');
      if (btn) {
        btn.addEventListener('click', () => {
          const areaKey = btn.dataset.jumpArea;
          state.activeCase = null;
          state.filters.area = areaKey;
          state.filters.prefecture = AREA_TO_PREF[areaKey] || '';
          state.searchMode = 'map';
          renderCases();
          renderFilterOptions();
          renderSearchModeTabs();
          renderShikokuAreaMap();
          renderSendatsuResults();
          switchView('search');
        });
      }
    });
    group.addLayer(marker);
  });

  group.addTo(state.map);
  state.templeLayerGroup = group;
}

function createPinIcon(category) {
  const colorMap = {
    rockfall: { bg: '#E65100', emoji: '⚠' },
    transport: { bg: '#0277BD', emoji: '🚡' },
    flood: { bg: '#C62828', emoji: '🌊' },
    info: { bg: '#2E5A44', emoji: '🍵' }
  };
  const cfg = colorMap[category] || colorMap.info;
  return L.divIcon({
    className: 'custom-road-pin',
    html: `<div style="background:${cfg.bg}; color:#fff; width:34px; height:34px; border-radius:50% 50% 50% 0; transform:rotate(-45deg); display:flex; align-items:center; justify-content:center; border:2px solid #fff; box-shadow:0 3px 8px rgba(0,0,0,0.35);">
      <span style="transform:rotate(45deg); font-size:15px;">${cfg.emoji}</span>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32]
  });
}

function renderRoadInfo() {
  const allItems = store.getRoadInfoList();
  const items = state.roadCategory === 'all'
    ? allItems
    : allItems.filter((r) => r.category === state.roadCategory);

  // Render list
  const listEl = document.getElementById('roadInfoList');
  listEl.innerHTML = items.map((r) => {
    const title = pickLocalized(r, 'title');
    const location = pickLocalized(r, 'location');
    const body = pickLocalized(r, 'body');
    const sender = store.getSendatsuById(r.sendatsu_id);
    const senderName = sender ? pickLocalized(sender, 'name') : '公認先達';
    const senderRank = sender ? pickLocalized(sender, 'rank') : '';
    const senderLabel = senderRank ? `${senderName}（${senderRank}）` : senderName;

    return `
      <div class="road-card" data-road-id="${esc(r.id)}">
        <img src="./${esc(r.image || 'assets/images/road_rockfall.svg')}" alt="" class="road-card-thumb">
        <div style="min-width:0; flex:1;">
          <span class="road-cat-badge ${esc(r.category)}">${esc(translateValue('categories', r.category, state.lang))}</span>
          <div style="font-weight:700; font-size:0.92rem;">${esc(title)}</div>
          <div class="road-meta-bar">
            <span>👤 ${esc(senderLabel)}</span>
            <span>📅 ${esc(r.posted_at)}</span>
          </div>
          <div style="font-size:0.78rem; color:var(--primary); font-weight:600;">📍 ${esc(location)}</div>
          <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${esc(body)}</div>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.road-card').forEach((card) => {
    card.addEventListener('click', () => {
      const marker = state.markerById.get(card.dataset.roadId);
      if (marker && state.map) {
        state.map.setView(marker.getLatLng(), 11, { animate: true });
        marker.openPopup();
      }
    });
  });

  // Render Leaflet markers
  if (!state.map) return;
  state.mapMarkers.forEach((m) => m.remove());
  state.mapMarkers = [];
  state.markerById.clear();

  items.forEach((r) => {
    if (Number.isNaN(r.lat) || Number.isNaN(r.lng)) return;
    const title = pickLocalized(r, 'title');
    const location = pickLocalized(r, 'location');
    const body = pickLocalized(r, 'body');
    const altBody = state.lang === 'en' ? r.body_ja : r.body_en;
    const sender = store.getSendatsuById(r.sendatsu_id);
    const senderName = sender ? pickLocalized(sender, 'name') : '公認先達';
    const senderRank = sender ? pickLocalized(sender, 'rank') : '';
    const senderLabel = senderRank ? `${senderName}（${senderRank}）` : senderName;

    const popupHtml = `
      <div class="road-popup">
        <img src="./${esc(r.image || 'assets/images/road_rockfall.svg')}" alt="${esc(title)}">
        <span class="road-cat-badge ${esc(r.category)}">${esc(translateValue('categories', r.category, state.lang))}</span>
        <h4>${esc(title)}</h4>
        <div class="road-meta-bar">
          <span>👤 ${esc(senderLabel)}</span>
          <span>📅 ${esc(r.posted_at)}</span>
        </div>
        <div style="font-size:0.75rem; color:#2E5A44; font-weight:600; margin-bottom:4px;">📍 ${esc(location)}</div>
        <p>${esc(body)}</p>
        ${altBody ? `<p style="font-size:0.72rem; color:#666; border-top:1px dashed #ddd; padding-top:4px;">🌐 ${esc(altBody)}</p>` : ''}
      </div>
    `;

    const marker = L.marker([r.lat, r.lng], { icon: createPinIcon(r.category) })
      .addTo(state.map)
      .bindPopup(popupHtml, { maxWidth: 255, autoPanPadding: [16, 16] });

    state.mapMarkers.push(marker);
    state.markerById.set(r.id, marker);
  });
}

function openPostRoadModal() {
  const sendatsuList = store.getSendatsuList();
  const body = document.getElementById('modalPostRoadBody');

  body.innerHTML = `
    <div class="info-box">${esc(tr('postCoordHint'))}</div>
    <form id="postRoadForm">
      <div class="form-grid" style="margin-bottom:12px;">
        <div class="form-field full">
          <label for="prPreset">${esc(tr('postPresetLabel'))}</label>
          <select id="prPreset" class="form-control">
            <option value="">${esc(tr('postPresetCustom'))} (${state.pickedLatLng.lat}, ${state.pickedLatLng.lng})</option>
            ${ROAD_PRESETS.map((p, idx) => `<option value="${idx}">${esc(state.lang === 'en' ? p.labelEn : p.labelJa)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="prLat">Latitude</label>
          <input type="number" step="0.0001" id="prLat" class="form-control" value="${state.pickedLatLng.lat}" required>
        </div>
        <div class="form-field">
          <label for="prLng">Longitude</label>
          <input type="number" step="0.0001" id="prLng" class="form-control" value="${state.pickedLatLng.lng}" required>
        </div>
        <div class="form-field">
          <label for="prCat">${esc(tr('postCategory'))}</label>
          <select id="prCat" class="form-control">
            <option value="rockfall">${esc(translateValue('categories', 'rockfall', state.lang))}</option>
            <option value="transport">${esc(translateValue('categories', 'transport', state.lang))}</option>
            <option value="flood">${esc(translateValue('categories', 'flood', state.lang))}</option>
            <option value="info">${esc(translateValue('categories', 'info', state.lang))}</option>
          </select>
        </div>
        <div class="form-field">
          <label for="prSender">${esc(tr('mapPostedBy'))}</label>
          <select id="prSender" class="form-control">
            ${sendatsuList.map((s) => `<option value="${esc(s.id)}">${esc(pickLocalized(s, 'name'))}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="prLocJa">${esc(tr('postLocationJa'))} *</label>
          <input type="text" id="prLocJa" class="form-control" required placeholder="例：1番 霊山寺前">
        </div>
        <div class="form-field">
          <label for="prLocEn">${esc(tr('postLocationEn'))}</label>
          <input type="text" id="prLocEn" class="form-control" placeholder="e.g., Front of Temple 1">
        </div>
        <div class="form-field">
          <label for="prTitleJa">${esc(tr('postTitleJa'))} *</label>
          <input type="text" id="prTitleJa" class="form-control" required placeholder="例：工事による迂回案内">
        </div>
        <div class="form-field">
          <label for="prTitleEn">${esc(tr('postTitleEn'))}</label>
          <input type="text" id="prTitleEn" class="form-control" placeholder="e.g., Detour due to road work">
        </div>
        <div class="form-field full">
          <label for="prBodyJa">${esc(tr('postBodyJa'))} *</label>
          <textarea id="prBodyJa" class="form-control" rows="2" required placeholder="歩道が一部通行止めのため南側道路をご利用ください。"></textarea>
        </div>
        <div class="form-field full">
          <label for="prBodyEn">${esc(tr('postBodyEn'))}</label>
          <textarea id="prBodyEn" class="form-control" rows="2" placeholder="Sidewalk partially closed; please use the south path."></textarea>
        </div>
        <div class="form-field full">
          <label for="prImg">${esc(tr('postImage'))}</label>
          <select id="prImg" class="form-control">
            ${ROAD_IMAGES.map((img) => `<option value="${esc(img.value)}">${esc(state.lang === 'en' ? img.labelEn : img.labelJa)}</option>`).join('')}
          </select>
        </div>
      </div>
      <button type="submit" class="btn btn-primary btn-block">${esc(tr('postSubmit'))}</button>
    </form>
  `;

  document.getElementById('prPreset').addEventListener('change', (e) => {
    const idx = e.target.value;
    if (idx === '') return;
    const p = ROAD_PRESETS[Number(idx)];
    document.getElementById('prLat').value = p.lat;
    document.getElementById('prLng').value = p.lng;
    if (!document.getElementById('prLocJa').value) {
      document.getElementById('prLocJa').value = p.labelJa;
      document.getElementById('prLocEn').value = p.labelEn;
    }
  });

  document.getElementById('postRoadForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const locJa = document.getElementById('prLocJa').value.trim();
    const titleJa = document.getElementById('prTitleJa').value.trim();
    const bodyJa = document.getElementById('prBodyJa').value.trim();

    const item = store.addRoadInfo({
      category: document.getElementById('prCat').value,
      lat: Number(document.getElementById('prLat').value),
      lng: Number(document.getElementById('prLng').value),
      location_ja: locJa,
      location_en: document.getElementById('prLocEn').value.trim() || locJa,
      title_ja: titleJa,
      title_en: document.getElementById('prTitleEn').value.trim() || titleJa,
      body_ja: bodyJa,
      body_en: document.getElementById('prBodyEn').value.trim() || bodyJa,
      image: document.getElementById('prImg').value,
      sendatsu_id: document.getElementById('prSender').value
    });

    state.roadCategory = 'all';
    closeModal('modalPostRoad');
    renderMapCategoryFilter();
    renderRoadInfo();
    if (state.map) {
      state.map.setView([item.lat, item.lng], 11, { animate: true });
      const marker = state.markerById.get(item.id);
      if (marker) marker.openPopup();
    }
    showToast(tr('postSuccess'));
  });

  openModal('modalPostRoad');
}

document.addEventListener('DOMContentLoaded', bootstrap);
