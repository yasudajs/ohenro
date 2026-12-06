const STORAGE_KEYS = {
  SENDATSU_ADDED: 'ohenro_v1_sendatsu_added',
  USERS_OVERRIDE: 'ohenro_v1_users_override',
  ROAD_ADDED: 'ohenro_v1_road_added',
  BOOKINGS_ADDED: 'ohenro_v1_bookings_added',
  SESSION_USER_ID: 'ohenro_v1_session_user_id',
  LANG: 'ohenro_v1_lang'
};

/**
 * RFC4180-compatible CSV parser
 */
export function parseCSV(text) {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  if (!cleanText) return [];

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = (r[idx] ?? '').trim();
      });
      return obj;
    });
}

function toBool(val) {
  return String(val).toLowerCase() === 'true';
}

function splitPipe(val) {
  return val ? val.split('|').map((s) => s.trim()).filter(Boolean) : [];
}

function normalizeSendatsu(raw) {
  return {
    ...raw,
    age: Number(raw.age) || 0,
    cert_year: Number(raw.cert_year) || 2020,
    rating: Number(raw.rating) || 4.8,
    can_zoom: typeof raw.can_zoom === 'boolean' ? raw.can_zoom : toBool(raw.can_zoom),
    can_email: typeof raw.can_email === 'boolean' ? raw.can_email : toBool(raw.can_email),
    can_phone: typeof raw.can_phone === 'boolean' ? raw.can_phone : toBool(raw.can_phone),
    languages: Array.isArray(raw.languages) ? raw.languages : splitPipe(raw.languages),
    prefectures: Array.isArray(raw.prefectures) ? raw.prefectures : splitPipe(raw.prefectures),
    areas: Array.isArray(raw.areas) ? raw.areas : splitPipe(raw.areas),
    specialties: Array.isArray(raw.specialties) ? raw.specialties : splitPipe(raw.specialties),
    case_tags: Array.isArray(raw.case_tags) ? raw.case_tags : splitPipe(raw.case_tags)
  };
}

function normalizeUser(raw) {
  return {
    ...raw,
    can_zoom: typeof raw.can_zoom === 'boolean' ? raw.can_zoom : toBool(raw.can_zoom),
    can_email: typeof raw.can_email === 'boolean' ? raw.can_email : toBool(raw.can_email),
    can_phone: typeof raw.can_phone === 'boolean' ? raw.can_phone : toBool(raw.can_phone),
    languages: Array.isArray(raw.languages) ? raw.languages : splitPipe(raw.languages)
  };
}

function normalizeRoadInfo(raw) {
  return {
    ...raw,
    lat: Number(raw.lat),
    lng: Number(raw.lng)
  };
}

function normalizeTemple(raw) {
  return {
    ...raw,
    number: Number(raw.number),
    lat: Number(raw.lat),
    lng: Number(raw.lng)
  };
}

async function fetchCSV(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
  const text = await res.text();
  return parseCSV(text);
}

function readStorageJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export class DataStore {
  constructor() {
    this.baseSendatsu = [];
    this.baseUsers = [];
    this.baseRoadInfo = [];
    this.baseBookings = [];
    this.baseTemples = [];
    this.loaded = false;
  }

  async init() {
    const [sRaw, uRaw, rRaw, bRaw, tRaw] = await Promise.all([
      fetchCSV('./data/sendatsu.csv'),
      fetchCSV('./data/users.csv'),
      fetchCSV('./data/road_info.csv'),
      fetchCSV('./data/bookings.csv'),
      fetchCSV('./data/temples.csv')
    ]);

    this.baseSendatsu = sRaw.map(normalizeSendatsu);
    this.baseUsers = uRaw.map(normalizeUser);
    this.baseRoadInfo = rRaw.map(normalizeRoadInfo);
    this.baseBookings = bRaw;
    this.baseTemples = tRaw.map(normalizeTemple);
    this.loaded = true;
  }

  getTemples() {
    return this.baseTemples;
  }

  getSendatsuList() {
    const added = readStorageJSON(STORAGE_KEYS.SENDATSU_ADDED, []).map(normalizeSendatsu);
    return [...added, ...this.baseSendatsu];
  }

  getSendatsuById(id) {
    return this.getSendatsuList().find((s) => s.id === id) || null;
  }

  addSendatsu(data) {
    const existing = this.getSendatsuList();
    const newId = `S${String(existing.length + 1).padStart(3, '0')}`;
    const item = normalizeSendatsu({
      ...data,
      id: newId,
      rating: 5.0
    });
    const added = readStorageJSON(STORAGE_KEYS.SENDATSU_ADDED, []);
    added.unshift(item);
    writeStorageJSON(STORAGE_KEYS.SENDATSU_ADDED, added);
    return item;
  }

  getUsers() {
    const overrides = readStorageJSON(STORAGE_KEYS.USERS_OVERRIDE, {});
    const map = new Map();
    for (const u of this.baseUsers) {
      map.set(u.id, normalizeUser(overrides[u.id] ? { ...u, ...overrides[u.id] } : u));
    }
    for (const [id, u] of Object.entries(overrides)) {
      if (!map.has(id)) {
        map.set(id, normalizeUser(u));
      }
    }
    return Array.from(map.values());
  }

  getCurrentUser() {
    const id = localStorage.getItem(STORAGE_KEYS.SESSION_USER_ID);
    if (!id) return null;
    return this.getUsers().find((u) => u.id === id) || null;
  }

  login(email, password) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = this.getUsers().find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
    );
    if (!user) return null;
    localStorage.setItem(STORAGE_KEYS.SESSION_USER_ID, user.id);
    return user;
  }

  logout() {
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER_ID);
  }

  registerUser(userData) {
    const users = this.getUsers();
    const normalizedEmail = userData.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('DUPLICATE_EMAIL');
    }
    const newId = `U${String(users.length + 1).padStart(3, '0')}`;
    const newUser = normalizeUser({
      ...userData,
      id: newId,
      name_en: userData.name_en || userData.name_ja,
      nationality_en: userData.nationality_en || userData.nationality_ja,
      persona_ja: '新規登録ユーザー',
      persona_en: 'Registered User'
    });
    const overrides = readStorageJSON(STORAGE_KEYS.USERS_OVERRIDE, {});
    overrides[newId] = newUser;
    writeStorageJSON(STORAGE_KEYS.USERS_OVERRIDE, overrides);
    localStorage.setItem(STORAGE_KEYS.SESSION_USER_ID, newId);
    return newUser;
  }

  updateUser(userId, patch) {
    const current = this.getUsers().find((u) => u.id === userId);
    if (!current) return null;
    const updated = normalizeUser({ ...current, ...patch });
    const overrides = readStorageJSON(STORAGE_KEYS.USERS_OVERRIDE, {});
    overrides[userId] = updated;
    writeStorageJSON(STORAGE_KEYS.USERS_OVERRIDE, overrides);
    return updated;
  }

  getRoadInfoList() {
    const added = readStorageJSON(STORAGE_KEYS.ROAD_ADDED, []).map(normalizeRoadInfo);
    return [...added, ...this.baseRoadInfo];
  }

  addRoadInfo(info) {
    const existing = this.getRoadInfoList();
    const newId = `R${String(existing.length + 1).padStart(3, '0')}`;
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newItem = normalizeRoadInfo({
      ...info,
      id: newId,
      posted_at: timestamp
    });
    const added = readStorageJSON(STORAGE_KEYS.ROAD_ADDED, []);
    added.unshift(newItem);
    writeStorageJSON(STORAGE_KEYS.ROAD_ADDED, added);
    return newItem;
  }

  getBookingsForUser(userId) {
    const added = readStorageJSON(STORAGE_KEYS.BOOKINGS_ADDED, []);
    return [...added, ...this.baseBookings].filter((b) => b.user_id === userId);
  }

  addBooking(booking) {
    const added = readStorageJSON(STORAGE_KEYS.BOOKINGS_ADDED, []);
    const totalCount = added.length + this.baseBookings.length;
    const newId = `B${String(totalCount + 1).padStart(3, '0')}`;
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const item = {
      ...booking,
      id: newId,
      status: 'pending',
      created_at: timestamp
    };
    added.unshift(item);
    writeStorageJSON(STORAGE_KEYS.BOOKINGS_ADDED, added);
    return item;
  }

  getLang() {
    return localStorage.getItem(STORAGE_KEYS.LANG) || 'ja';
  }

  setLang(lang) {
    localStorage.setItem(STORAGE_KEYS.LANG, lang);
  }

  resetDemoData() {
    localStorage.removeItem(STORAGE_KEYS.SENDATSU_ADDED);
    localStorage.removeItem(STORAGE_KEYS.USERS_OVERRIDE);
    localStorage.removeItem(STORAGE_KEYS.ROAD_ADDED);
    localStorage.removeItem(STORAGE_KEYS.BOOKINGS_ADDED);
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER_ID);
  }
}

/**
 * ユーザーの連絡手段優先順位と先達の対応可否を照合してデフォルトの連絡手段を決定する
 */
export function resolveDefaultContactMethod(user, sendatsu) {
  const sendatsuSupports = {
    zoom: Boolean(sendatsu.can_zoom),
    email: Boolean(sendatsu.can_email),
    phone: Boolean(sendatsu.can_phone)
  };
  const availableOnSendatsu = ['zoom', 'email', 'phone'].filter((m) => sendatsuSupports[m]);

  if (!user) {
    return {
      selected: availableOnSendatsu[0] || 'email',
      matchType: 'guest',
      matchedRank: null,
      firstChoice: null
    };
  }

  const userSupports = {
    zoom: Boolean(user.can_zoom),
    email: Boolean(user.can_email),
    phone: Boolean(user.can_phone)
  };

  const prefs = [user.pref_1, user.pref_2, user.pref_3].filter(Boolean);
  const firstChoice = prefs[0] || 'zoom';

  for (let i = 0; i < prefs.length; i++) {
    const method = prefs[i];
    if (userSupports[method] && sendatsuSupports[method]) {
      return {
        selected: method,
        matchType: i === 0 ? 'exact' : 'fallback',
        matchedRank: i + 1,
        firstChoice
      };
    }
  }

  // ユーザーが有効化している手段になくても、先達が対応できるものから選ぶ
  for (let i = 0; i < prefs.length; i++) {
    const method = prefs[i];
    if (sendatsuSupports[method]) {
      return {
        selected: method,
        matchType: 'fallback',
        matchedRank: i + 1,
        firstChoice
      };
    }
  }

  return {
    selected: availableOnSendatsu[0] || 'email',
    matchType: 'none',
    matchedRank: null,
    firstChoice
  };
}
