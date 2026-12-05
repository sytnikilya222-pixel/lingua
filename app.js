/* Lingua 20261205-142726 — собранный файл. Не редактируй: исходники лежат в папке js/ */

/* ===== js/core.js ===== */
/* Lingua · core — состояние, хранилище, утилиты и общие элементы интерфейса */
(function () {
  'use strict';
  const L = (window.L = window.L || {});
  L.views = {};

  /* ---------- Языки ---------- */
  L.LANGS = {
    ru: { short: 'RU', name: 'Русский', en: 'Russian', gen: 'русского', prep: 'русском', tts: 'ru-RU' },
    de: { short: 'DE', name: 'Немецкий', en: 'German', gen: 'немецкого', prep: 'немецком', tts: 'de-DE' },
    en: { short: 'EN', name: 'Английский', en: 'English', gen: 'английского', prep: 'английском', tts: 'en-US' },
    pl: { short: 'PL', name: 'Польский', en: 'Polish', gen: 'польского', prep: 'польском', tts: 'pl-PL' },
  };
  L.ALL = ['ru', 'de', 'en', 'pl'];
  L.LEARN = ['de', 'en', 'pl'];
  L.LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
  // адрес сайта — тот, с которого открыто приложение (старый github.io или новый адрес Polly)
  L.SITE_URL = /^https?:$/.test(location.protocol)
    ? location.origin + location.pathname.replace(/[^/]*$/, '')
    : 'https://sytnikilya222-pixel.github.io/lingua/';
  // посредник ИИ: с кодом приглашения друзья пользуются ИИ без своего ключа (ключ спрятан на сервере)
  // на Cloudflare Pages посредник живёт по тому же адресу (_worker.js), на старом github.io его нет
  L.PROXY_URL = /\.pages\.dev$/.test(location.hostname) ? location.origin : '';
  L.isFileCopy = () => location.protocol === 'file:';

  /* ---------- Мелочи ---------- */
  L.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  L.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  L.plural = (n, f) => {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
  };
  L.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  L.$ = (sel, root) => (root || document).querySelector(sel);
  L.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------- Даты (ключ дня — местное время, ГГГГ-ММ-ДД) ---------- */
  L.dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  L.today = () => L.dayKey(new Date());
  L.addDays = (key, n) => {
    const [y, m, d] = key.split('-').map(Number);
    return L.dayKey(new Date(y, m - 1, d + n));
  };
  L.fmtDate = (iso) => {
    try { return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  };
  L.fmtIn = (days) => {
    if (days <= 0) return 'сегодня';
    if (days === 1) return 'завтра';
    if (days < 7) return `через ${days} ${L.plural(days, ['день', 'дня', 'дней'])}`;
    if (days < 30) return `через ${Math.round(days / 7)} нед.`;
    if (days < 365) return `через ${Math.round(days / 30)} мес.`;
    return 'через год';
  };
  L.daysUntil = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    const [ty, tm, td] = L.today().split('-').map(Number);
    return Math.round((new Date(y, m - 1, d) - new Date(ty, tm - 1, td)) / 864e5);
  };

  /* ---------- Текст ---------- */
  L.normText = (s) => String(s || '').toLowerCase().replace(/[.!?…,;:"'«»„“”()[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
  L.cleanT = (t) => {
    const o = {};
    L.ALL.forEach((l) => { o[l] = t && typeof t[l] === 'string' ? t[l].trim() : ''; });
    return o;
  };
  L.cleanTags = (tags) => [...new Set((Array.isArray(tags) ? tags : String(tags || '').split(','))
    .map((s) => String(s).trim().replace(/^#/, '').toLowerCase())
    .filter(Boolean))];

  /* ---------- Хранилище: localStorage этого браузера ---------- */
  const PREFIX = 'lingua.';
  L.PREFIX = PREFIX;
  L.load = function (key, def) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : def;
    } catch (e) {
      console.warn('Lingua: не прочитал', key, e);
      return def;
    }
  };
  L.store = function (key, val) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.error(e);
      L.toast('Не получилось сохранить: память браузера переполнена. Скачай резервную копию (Настройки → Данные) и очисти старые чаты.', 'error', 9000);
      return false;
    }
  };

  const DEFAULT_SETTINGS = {
    provider: 'gemini',
    geminiKey: '',
    invite: '',
    geminiModel: '',
    geminiModels: [],
    openaiKey: '',
    openaiModel: '',
    openaiModels: [],
    translateEngine: 'auto', // auto | ai | browser
    trSource: 'auto',
    trTargets: { ru: true, de: true, en: true, pl: true },
    levels: { de: 'B1', en: 'B2', pl: 'A1' },
    learn: { de: true, en: true, pl: true },
    voices: { ru: '', de: '', en: '', pl: '' },
    enVariant: 'en-US',
    rate: 0.95,
    autoSpeak: true,
    newPerDay: 15,
    theme: 'dark', // dark | light | auto
    bg: 'topo', // фон приложения (js/backgrounds.js); по умолчанию «Линии» — как у Илюхи
    bgDim: 0, // затемнение фона, 0…0.85
    tutorLang: 'pl',
    tutorThread: { de: '', en: '', pl: '' }, // открытый чат репетитора на каждом языке ('' — последний, 'new' — новый пустой)
    prefsUpdated: '', // когда менялись уровни/языки — для синхронизации между устройствами
  };
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  function merge(def, val) {
    if (!isObj(def)) return val === undefined ? def : val;
    const v = isObj(val) ? val : {};
    const out = {};
    for (const k of new Set([...Object.keys(def), ...Object.keys(v)])) {
      out[k] = isObj(def[k]) ? merge(def[k], v[k]) : (v[k] === undefined ? def[k] : v[k]);
    }
    return out;
  }
  L.merge = merge;

  /* ---------- Чаты репетитора: несколько на каждый язык (как в ChatGPT) ----------
     Чат = { id, lang, title, titleAt, created, updated, msgs: [{ role, content, at }] }.
     titleAt — когда название задали (при слиянии побеждает более позднее), updated — последнее изменение.
     Удалённые чаты помнятся в threadsDeleted (id → когда удалён), чтобы не «воскресали» при синхронизации. */
  L.CHAT_MAX = 200;
  const isoStr = (x) => String(x || '');
  L.msgKey = (m) => isoStr(m.at) + '|' + m.role + '|' + String(m.content).slice(0, 80);
  L.cleanMsg = (m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content), at: isoStr(m.at) });
  const cutTitle = (s, n = 46) => {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    const cut = s.slice(0, n - 1);
    return (cut.lastIndexOf(' ') > n * 0.6 ? cut.slice(0, cut.lastIndexOf(' ')) : cut).replace(/[\s,.;:!?—–-]+$/, '') + '…';
  };
  // Название чата — из первого сообщения; для быстрых кнопок — короткая подпись
  L.autoTitle = function (text) {
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    const lvl = (s.match(/уровн[яеь]\s+(A1|A2|B1|B2|C1)/i) || [])[1];
    const tail = lvl ? ' · ' + lvl.toUpperCase() : '';
    if (/^Дай мне одно задание на перевод/i.test(s)) return '🎯 Задание на перевод' + tail;
    if (/^Давай поговорим/i.test(s)) return '💬 Разговор' + tail;
    if (/^Вот фразы из моего блокнота/i.test(s)) return '📒 По моим записям';
    let m = s.match(/^Проверь мой текст и объясни ошибки:\s*(.*)$/i);
    if (m) return '📝 ' + (cutTitle(m[1], 40) || 'Проверка текста');
    m = s.match(/^Объясни простыми словами:\s*(.*)$/i);
    if (m) return '❓ ' + (cutTitle(m[1], 40) || 'Правило');
    return cutTitle(s) || 'Новый чат';
  };
  L.canonThread = (t) => {
    const msgs = (Array.isArray(t.msgs) ? t.msgs : []).filter((m) => m && m.content).map(L.cleanMsg);
    const first = msgs[0] ? msgs[0].at : '';
    const last = msgs.length ? msgs[msgs.length - 1].at : '';
    return {
      id: String(t.id),
      lang: String(t.lang),
      title: String(t.title || '') || L.autoTitle((msgs.find((m) => m.role === 'user') || msgs[0] || {}).content),
      titleAt: isoStr(t.titleAt),
      created: isoStr(t.created) || first,
      updated: [isoStr(t.updated), last].sort().pop(),
      msgs,
    };
  };
  // Старый формат (один чат на язык) → первый чат своего языка. id постоянный, чтобы ПК и iPhone получили один и тот же чат.
  L.legacyThreads = function (chats, cleared) {
    const out = [];
    L.LEARN.forEach((l) => {
      const cl = isoStr((cleared || {})[l]);
      const src = chats && Array.isArray(chats[l]) ? chats[l] : [];
      const msgs = src.filter((m) => m && m.content && !(cl && m.at && isoStr(m.at) <= cl)).map(L.cleanMsg);
      if (!msgs.length) return;
      msgs.sort((x, y) => x.at.localeCompare(y.at));
      out.push(L.canonThread({ id: 'legacy-' + l, lang: l, title: '', titleAt: '', created: msgs[0].at, updated: msgs[msgs.length - 1].at, msgs }));
    });
    return out;
  };
  // Слияние нескольких списков чатов: сообщения объединяются, название — у более позднего titleAt; удалённые отбрасываются.
  // При равенстве побеждает список, который передан первым (в синхронизации это облако).
  L.mergeThreads = function (lists, deleted) {
    deleted = deleted || {};
    const byId = new Map();
    lists.forEach((list) => (Array.isArray(list) ? list : []).forEach((raw) => {
      if (!raw || !raw.id || !L.LEARN.includes(raw.lang)) return;
      const t = L.canonThread(raw);
      const ex = byId.get(t.id);
      if (!ex) { byId.set(t.id, t); return; }
      const seen = new Set(ex.msgs.map(L.msgKey));
      t.msgs.forEach((m) => { const k = L.msgKey(m); if (!seen.has(k)) { seen.add(k); ex.msgs.push(m); } });
      ex.msgs.sort((x, y) => x.at.localeCompare(y.at));
      if (t.titleAt > ex.titleAt) { ex.title = t.title; ex.titleAt = t.titleAt; }
      if (t.updated > ex.updated) ex.updated = t.updated;
      if (t.created && (!ex.created || t.created < ex.created)) ex.created = t.created;
    }));
    return [...byId.values()]
      .filter((t) => t.msgs.length && !(deleted[t.id] && deleted[t.id] >= t.updated))
      .map((t) => { if (t.msgs.length > L.CHAT_MAX) t.msgs = t.msgs.slice(-L.CHAT_MAX); return t; })
      .sort((x, y) => y.created.localeCompare(x.created) || x.id.localeCompare(y.id));
  };
  // Заменяет список чатов «на месте»: идущий ответ репетитора держит ссылку на объект чата и его массив сообщений
  L.setThreads = function (list) {
    const cur = L.state.threads;
    const old = new Map(cur.map((t) => [t.id, t]));
    const next = list.map((t) => {
      const ex = old.get(t.id);
      if (!ex) return t;
      const msgs = ex.msgs;
      Object.assign(ex, t, { msgs });
      msgs.splice(0, msgs.length, ...t.msgs);
      return ex;
    });
    cur.splice(0, cur.length, ...next);
  };

  /* ---------- Тексты для зубрёжки (собеседования, встречи, термины, события) ----------
     Текст = { id, title, body, cat, date ('ГГГГ-ММ-ДД' — день встречи, можно пусто), pinned, reads, lastRead, created, updated } */
  L.TEXT_CATS = {
    interview: { name: 'Собеседование', many: 'Собеседования', emoji: '💼' },
    meeting: { name: 'Встреча', many: 'Встречи', emoji: '🤝' },
    terms: { name: 'Термины', many: 'Термины', emoji: '📚' },
    event: { name: 'Событие', many: 'События', emoji: '📅' },
    other: { name: 'Другое', many: 'Другое', emoji: '✏️' },
  };
  L.canonText = (x) => ({
    id: String(x.id),
    title: String(x.title || '').trim(),
    body: String(x.body || ''), // текст без оформления: поиск, превью, озвучка
    html: String(x.html || ''), // с оформлением (шрифт, цвет, маркер); пусто — значит только body
    cat: L.TEXT_CATS[x.cat] ? x.cat : 'other',
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) ? String(x.date) : '',
    pinned: !!x.pinned,
    reads: Math.max(0, Number(x.reads) || 0),
    lastRead: isoStr(x.lastRead),
    created: isoStr(x.created),
    updated: isoStr(x.updated) || isoStr(x.created),
  });

  L.state = {
    settings: merge(DEFAULT_SETTINGS, L.load('settings', {})),
    notes: L.load('notes', []),
    texts: L.load('texts', []),
    textsDeleted: L.load('textsDeleted', {}), // id удалённого текста → когда удалён
    threads: L.load('threads', null),
    threadsDeleted: L.load('threadsDeleted', {}), // id удалённого чата → когда удалён
    stats: merge({ days: {} }, L.load('stats', {})),
    history: L.load('history', []),
    deleted: L.load('deleted', {}), // id удалённой записи → когда удалена (чтобы она не «воскресла» при синхронизации)
  };
  L.state.notes = (Array.isArray(L.state.notes) ? L.state.notes : [])
    .filter((n) => n && n.id)
    .map((n) => Object.assign({ note: '', tags: [], src: 'manual', srs: {}, created: new Date().toISOString() }, n, { t: L.cleanT(n.t) }));
  if (!Array.isArray(L.state.history)) L.state.history = [];
  if (!L.state.threadsDeleted || typeof L.state.threadsDeleted !== 'object') L.state.threadsDeleted = {};
  if (!L.state.textsDeleted || typeof L.state.textsDeleted !== 'object') L.state.textsDeleted = {};
  L.state.texts = (Array.isArray(L.state.texts) ? L.state.texts : []).filter((x) => x && x.id).map(L.canonText);
  if (Array.isArray(L.state.threads)) {
    L.state.threads = L.mergeThreads([L.state.threads], L.state.threadsDeleted);
  } else {
    // Первый запуск новой версии: переносим старые чаты (lingua.chats) — сам старый ключ не трогаем, он остаётся копией
    L.state.threads = L.mergeThreads([L.legacyThreads(L.load('chats', {}), L.load('chatCleared', {}))], L.state.threadsDeleted);
    try { localStorage.setItem(PREFIX + 'threads', JSON.stringify(L.state.threads)); } catch (e) { console.warn('Polly: чаты не перенеслись', e); }
  }

  /* ---------- События ---------- */
  const listeners = {};
  L.on = (evt, fn) => { (listeners[evt] = listeners[evt] || []).push(fn); };
  L.emit = (evt, data) => {
    (listeners[evt] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
  };

  L.saveSettings = () => L.store('settings', L.state.settings);
  L.saveNotes = () => { L.store('notes', L.state.notes); L.store('deleted', L.state.deleted); L.emit('notes'); };
  L.saveChats = () => { L.store('threads', L.state.threads); L.store('threadsDeleted', L.state.threadsDeleted); L.emit('chats'); };
  L.saveTexts = () => { L.store('texts', L.state.texts); L.store('textsDeleted', L.state.textsDeleted); L.emit('texts'); };
  L.textById = (id) => L.state.texts.find((x) => x.id === id);
  L.textTitle = (x) => x.title || (String(x.body || '').trim().split('\n')[0] || '').slice(0, 80) || 'Без названия';
  L.addText = function (d) {
    const now = new Date().toISOString();
    const x = L.canonText(Object.assign({ cat: 'other' }, d, { id: L.uid(), created: now, updated: now }));
    L.state.texts.unshift(x);
    L.saveTexts();
    return x;
  };
  L.updateText = function (id, patch) {
    const x = L.textById(id);
    if (!x) return null;
    Object.assign(x, L.canonText(Object.assign({}, x, patch, { updated: new Date().toISOString() })));
    L.saveTexts();
    return x;
  };
  L.deleteText = function (id) {
    const i = L.state.texts.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [x] = L.state.texts.splice(i, 1);
    L.state.textsDeleted[id] = new Date().toISOString();
    L.saveTexts();
    return x;
  };
  L.restoreText = function (x) {
    if (!x || L.textById(x.id)) return;
    delete L.state.textsDeleted[x.id];
    x.updated = new Date().toISOString();
    L.state.texts.unshift(x);
    L.saveTexts();
  };
  L.threadById = (id) => L.state.threads.find((t) => t.id === id);
  L.threadsOf = (lang) => L.state.threads.filter((t) => t.lang === lang).sort((a, b) => b.updated.localeCompare(a.updated) || b.created.localeCompare(a.created));
  L.newThread = function (lang, firstText, title) {
    const now = new Date().toISOString();
    const t = { id: L.uid(), lang, title: title || L.autoTitle(firstText), titleAt: now, created: now, updated: now, msgs: [] };
    L.state.threads.unshift(t);
    return t;
  };
  L.renameThread = function (id, title) {
    const t = L.threadById(id);
    title = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!t || !title || title === t.title) return;
    t.title = title;
    t.titleAt = new Date().toISOString(); // updated не трогаем: переименованный чат остаётся на своём месте в списке
    L.saveChats();
  };
  L.deleteThread = function (id) {
    const i = L.state.threads.findIndex((t) => t.id === id);
    if (i < 0) return;
    L.state.threads.splice(i, 1);
    L.state.threadsDeleted[id] = new Date().toISOString();
    L.saveChats();
  };
  L.saveStats = () => L.store('stats', L.state.stats);
  L.saveHistory = () => L.store('history', L.state.history);
  /* уровни, языки и «новых в день» — общие для всех устройств */
  L.touchPrefs = () => {
    L.state.settings.prefsUpdated = new Date().toISOString();
    L.saveSettings();
    L.emit('prefs');
  };

  /* ---------- Записи блокнота ---------- */
  L.noteById = (id) => L.state.notes.find((n) => n.id === id);
  L.noteLangs = (n) => L.ALL.filter((l) => n.t && n.t[l]);
  L.needLangs = () => ['ru'].concat(L.LEARN.filter((l) => L.state.settings.learn[l]));
  L.addNote = function ({ t, note = '', tags = [], src = 'manual', created } = {}) {
    const now = new Date().toISOString();
    const n = { id: L.uid(), created: created || now, updated: now, t: L.cleanT(t), note: String(note || '').trim(), tags: L.cleanTags(tags), src, srs: {} };
    L.state.notes.unshift(n);
    L.bump('added');
    L.saveNotes();
    return n;
  };
  L.updateNote = function (id, patch) {
    const n = L.noteById(id);
    if (!n) return null;
    if (patch.t) n.t = L.cleanT(Object.assign({}, n.t, patch.t));
    if ('note' in patch) n.note = String(patch.note || '').trim();
    if ('tags' in patch) n.tags = L.cleanTags(patch.tags);
    n.updated = new Date().toISOString();
    L.saveNotes();
    return n;
  };
  L.deleteNote = function (id) {
    const i = L.state.notes.findIndex((n) => n.id === id);
    if (i < 0) return null;
    const [n] = L.state.notes.splice(i, 1);
    L.state.deleted[id] = new Date().toISOString();
    L.saveNotes();
    return n;
  };
  L.restoreNote = (n) => {
    if (!n || L.noteById(n.id)) return;
    delete L.state.deleted[n.id];
    n.updated = new Date().toISOString();
    L.state.notes.unshift(n);
    L.saveNotes();
  };
  L.textIndex = () => {
    const set = new Set();
    for (const n of L.state.notes) for (const l of L.ALL) if (n.t[l]) set.add(L.normText(n.t[l]));
    return set;
  };

  /* ---------- Статистика и серия дней ---------- */
  L.bump = function (field, n = 1) {
    const k = L.today();
    const days = L.state.stats.days;
    const d = days[k] || (days[k] = {});
    d[field] = (d[field] || 0) + n;
    L.saveStats();
    L.emit('stats');
  };
  L.dayActive = (k) => {
    const d = L.state.stats.days[k];
    return !!d && ((d.reviews || 0) + (d.added || 0) + (d.tutor || 0) + (d.translated || 0) + (d.texts || 0)) > 0;
  };
  L.streak = function () {
    let k = L.today(), s = 0;
    if (!L.dayActive(k)) k = L.addDays(k, -1);
    while (L.dayActive(k)) { s++; k = L.addDays(k, -1); }
    return s;
  };

  /* ---------- Определение языка строки (без интернета) ---------- */
  const STOP = {
    de: 'ich du er sie es wir ihr und oder aber nicht kein keine keinen ist sind bin bist war waren habe hast hat haben hatte der die das den dem des ein eine einen einem einer mit von zu zum zur auf für dass wenn auch noch schon sehr wird werden wurde kann können muss müssen soll sollte sich mich dich mir dir uns euch wie was wer wo warum heute immer nie jetzt hier dort gut viel mehr man doch mal gern gerne bitte danke weil denn als im ins am vom beim aus nach bei über unter vor ohne gegen um dann also nur alles nichts etwas zeit jahr tag lange',
    en: "i you he she we they the a an and or but not no is are am was were be been being have has had do does did to of in on at for that this these those with if will would can could should my your his her our their its it's don't i'm what who where when why how there here very just about from up out so than then too also all some any more most",
    pl: 'nie jest się że na z w o do jak co tak mam ale czy dla bardzo jestem jesteś jego jej ten ta te tego tej mój moja moje twój twoja już tylko też może można trzeba był była było są być mamy macie mają ja ty ona ono my wy oni one mi mnie ci cię tu tam gdzie kiedy dlaczego dobrze dziękuję proszę od po przez przy za bez nad pod przed między który która które ich nam wam im',
  };
  const STOPSET = {};
  Object.keys(STOP).forEach((l) => { STOPSET[l] = new Set(STOP[l].split(/\s+/)); });

  L.detectLang = function (text) {
    const s = String(text || '');
    const cyr = (s.match(/\p{Script=Cyrillic}/gu) || []).length;
    const lat = (s.match(/\p{Script=Latin}/gu) || []).length;
    if (cyr > lat || (!cyr && !lat)) return 'ru';
    if (/[ąćęłńóśźż]/i.test(s)) return 'pl';
    if (/[äöüß]/i.test(s)) return 'de';
    const words = s.toLowerCase().match(/[\p{L}']+/gu) || [];
    const score = { en: 0, de: 0, pl: 0 };
    for (const w of words) {
      for (const l of ['en', 'de', 'pl']) if (STOPSET[l].has(w)) score[l]++;
      // типичные буквосочетания — помогают с одиночными словами без диакритики
      if (/(rz|cz|dz|(?<![cs])sz|anie$|enie$|owa$|owy$|ych$)/.test(w)) score.pl += 0.6;
      if (/(sch|tz|ung$|keit$|heit$|lich$|chen$)/.test(w)) score.de += 0.6;
      if (/(^th|^wh|ing$|ght|tion$|ly$)/.test(w)) score.en += 0.6;
    }
    // немецкие существительные с большой буквы посреди предложения
    score.de += (s.match(/(?<=[\p{Ll},;]\s+)\p{Lu}\p{Ll}+/gu) || []).length * 0.5;
    let best = 'en', top = 0;
    for (const l of ['en', 'de', 'pl']) if (score[l] > top) { best = l; top = score[l]; }
    return best;
  };

  /* Быстрая запись: каждая строка — свой язык; «слово — перевод» делится на две */
  L.parseCapture = function (text) {
    const t = {};
    const add = (l, s) => { t[l] = t[l] ? t[l] + '\n' + s : s; };
    const lines = String(text || '').split(/\r?\n/)
      .map((s) => s.replace(/^[\s.•·>*]+(?=\S)/, '').trim())
      .filter(Boolean);
    for (const line of lines) {
      const parts = line.split(/\s+[—–=-]\s+|\t+/).map((p) => p.trim());
      if (parts.length === 2 && parts[0] && parts[1]) {
        const a = L.detectLang(parts[0]), b = L.detectLang(parts[1]);
        if (a !== b) { add(a, parts[0]); add(b, parts[1]); continue; }
      }
      add(L.detectLang(line), line);
    }
    return { t, langs: L.ALL.filter((l) => t[l]) };
  };

  /* ---------- Сравнение ответа в карточках ---------- */
  L.compareAnswer = function (user, correct) {
    const norm = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
    const loose = (w) => norm(w).normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/ß/g, 'ss');
    const C = String(correct).split(/\s+/).filter(Boolean);
    const U = String(user).split(/\s+/).map(norm).filter(Boolean);
    const Cn = C.map(norm);
    const n = C.length, m = U.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = Cn[i] && Cn[i] === U[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const status = new Array(n).fill('miss');
    const used = new Array(m).fill(false);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (Cn[i] && Cn[i] === U[j]) { status[i] = 'ok'; used[j] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
      else j++;
    }
    let near = 0;
    for (let a = 0; a < n; a++) {
      if (!Cn[a]) { status[a] = 'ok'; continue; }
      if (status[a] !== 'miss') continue;
      const la = loose(C[a]);
      const b = U.findIndex((u, k) => !used[k] && la && loose(u) === la);
      if (b >= 0) { status[a] = 'near'; used[b] = true; near++; }
    }
    const total = Cn.filter(Boolean).length || 1;
    const ok = status.filter((s, k) => Cn[k] && s === 'ok').length;
    const extra = used.filter((x) => !x).length;
    const score = Math.max(0, Math.min(100, Math.round((100 * (ok + near * 0.5)) / (total + extra * 0.5))));
    const html = C.map((w, k) => `<span class="w-${status[k]}">${L.esc(w)}</span>`).join(' ');
    return { score, html, near, perfect: ok === total && extra === 0 };
  };

  /* ---------- Маленький безопасный Markdown для ответов ИИ ---------- */
  function inline(s) {
    s = L.esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(>«])\*(?!\s)([^*]+?)\*(?![\w*])/g, '$1<em>$2</em>');
    s = s.replace(/(^|[\s(>«])_(?!\s)([^_]+?)_(?![\w_])/g, '$1<em>$2</em>');
    s = s.replace(/~~(.+?)~~/g, '<del>$1</del>');
    return s;
  }
  const MD_LIST = /^\s*([-*+•]|\d+[.)])\s+/;
  const MD_OL = /^\s*\d+[.)]\s+/;
  const MD_TABLE = /^\s*\|.*\|\s*$/;
  const MD_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  const MD_HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
  const mdStart = (l) => /^```/.test(l) || /^#{1,6}\s/.test(l) || MD_LIST.test(l) || MD_TABLE.test(l) || /^\s*>/.test(l) || MD_HR.test(l);
  L.md = function (src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push(`<pre><code>${L.esc(buf.join('\n'))}</code></pre>`);
        continue;
      }
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) { const lv = Math.min(5, h[1].length + 2); out.push(`<h${lv}>${inline(h[2])}</h${lv}>`); i++; continue; }
      if (MD_HR.test(line)) { out.push('<hr>'); i++; continue; }
      if (MD_TABLE.test(line)) {
        const rows = [];
        while (i < lines.length && MD_TABLE.test(lines[i])) rows.push(lines[i++]);
        const head = rows.length > 1 && MD_SEP.test(rows[1]);
        const cells = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        let t = '<div class="table-wrap"><table>';
        rows.forEach((r, k) => {
          if (MD_SEP.test(r)) return;
          const tag = head && k === 0 ? 'th' : 'td';
          t += '<tr>' + cells(r).map((c) => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>';
        });
        out.push(t + '</table></div>');
        continue;
      }
      if (/^\s*>/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push(`<blockquote>${L.md(buf.join('\n'))}</blockquote>`);
        continue;
      }
      if (MD_LIST.test(line)) {
        const ordered = MD_OL.test(line);
        const start = ordered ? parseInt(line.trim(), 10) || 1 : 1;
        const items = [];
        while (i < lines.length && MD_LIST.test(lines[i]) && MD_OL.test(lines[i]) === ordered) {
          const parts = [lines[i].replace(MD_LIST, '')];
          i++;
          while (i < lines.length && lines[i].trim() && !mdStart(lines[i])) parts.push(lines[i++].trim());
          items.push(parts.map(inline).join('<br>'));
        }
        const lis = items.map((x) => `<li>${x}</li>`).join('');
        out.push(ordered ? `<ol${start > 1 ? ` start="${start}"` : ''}>${lis}</ol>` : `<ul>${lis}</ul>`);
        continue;
      }
      const buf = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !mdStart(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${buf.map(inline).join('<br>')}</p>`);
    }
    return out.join('');
  };
  L.stripMd = (s) => String(s || '').replace(/\*\*|__|`|~~/g, '').replace(/^#{1,6}\s+/gm, '').trim();

  /* ---------- Иконки (свои, без внешних библиотек) ---------- */
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    translate: '<path d="M4 5h9"/><path d="M8.5 3v2"/><path d="M11 5c-.8 3.6-3.2 6.6-6.5 8.2"/><path d="M6.5 8.5c1.2 2 2.8 3.6 4.8 4.6"/><path d="m13 21 4.5-10L22 21"/><path d="M14.6 17.5h5.8"/>',
    notes: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6"/><path d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2"/><path d="M9.5 8h6M9.5 12h6M9.5 16h3.5"/>',
    cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.1A8 8 0 1 1 20 12z"/>',
    settings: '<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>',
    speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
    edit: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14 8 3 3"/>',
    send: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
    sparkles: '<path d="M12 3.5 13.9 8l4.6 1.9-4.6 1.9L12 16.3l-1.9-4.5L5.5 9.9 10.1 8z"/><path d="m18.5 15.5.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    upload: '<path d="M12 15V4"/><path d="m7 8.5 5-5 5 5"/><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
    download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    flame: '<path d="M12 21c-3.9 0-7-2.8-7-6.6 0-2.7 1.6-4.6 3.2-6.2.4 1.6 1.3 2.6 2.4 3 0-3.4 1.6-6.4 4.4-8.2-.4 2.7.7 4.6 2.2 6.3 1.2 1.4 1.8 3 1.8 5 0 3.9-3.1 6.7-7 6.7z"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9"/><path d="m16 7 3 3"/>',
    bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    next: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    text: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    back: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    prev: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    pin: '<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    font: '<path d="m4 20 6-16 6 16"/><path d="M6.3 14h7.4"/><path d="M17 20h4"/><path d="M19 12v8"/>',
    size: '<path d="M4 7V5h10v2"/><path d="M9 5v14"/><path d="M7 19h4"/><path d="M14 13v-1h7v1"/><path d="M17.5 12v7"/><path d="M16 19h3"/>',
    caret: '<path d="m7 10 5 5 5-5"/>',
    marker: '<path d="m15.5 4.5 4 4L11 17H7v-4z"/><path d="m13.5 6.5 4 4"/><path d="M4 21h9"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    eraser: '<path d="m7 21-4-4L14 6l7 7-8 8z"/><path d="M7 21h14"/><path d="m9.5 10.5 7 7"/>',
    quote: '<path d="M10 7H6.5A2.5 2.5 0 0 0 4 9.5V13h5v-3H7"/><path d="M20 7h-3.5A2.5 2.5 0 0 0 14 9.5V13h5v-3h-2"/><path d="M9 13c0 2.5-1.2 4-4 4.5"/><path d="M19 13c0 2.5-1.2 4-4 4.5"/>',
  };
  L.icon = (name, size = 18) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  L.badge = (l) => (L.LANGS[l] ? `<span class="lb lb-${l}" title="${L.LANGS[l].name}">${L.LANGS[l].short}</span>` : '');

  /* ---------- Уведомления ---------- */
  L.toast = function (msg, type = 'info', ms = 3500, action) {
    const root = document.getElementById('toasts');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span>${L.esc(msg)}</span>`;
    if (action) {
      const b = document.createElement('button');
      b.className = 'toast-btn';
      b.textContent = action.label;
      b.onclick = () => { el.remove(); action.onClick(); };
      el.appendChild(b);
    }
    root.appendChild(el);
    while (root.children.length > 4) root.firstElementChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
  };

  /* ---------- Окна ---------- */
  L.modal = function ({ title, body, actions = [], wide = false, onClose } = {}) {
    const root = document.getElementById('modalRoot');
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${L.esc(title)}">
      <header class="modal-head"><h3>${L.esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Закрыть">${L.icon('x')}</button></header>
      <div class="modal-body"></div>
      <footer class="modal-foot"></footer>
    </div>`;
    const bodyEl = wrap.querySelector('.modal-body');
    if (typeof body === 'string') bodyEl.innerHTML = body;
    else if (body) bodyEl.appendChild(body);
    const foot = wrap.querySelector('.modal-foot');
    let closed = false;
    const onKey = (e) => {
      if (e.key === 'Escape' && root.lastElementChild === wrap) { e.stopPropagation(); close(); }
    };
    function close() {
      if (closed) return;
      closed = true;
      wrap.remove();
      document.removeEventListener('keydown', onKey, true);
      if (onClose) onClose();
    }
    actions.forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ' + (a.kind || 'ghost');
      b.innerHTML = a.html || L.esc(a.label);
      b.onclick = async () => {
        const r = a.onClick ? await a.onClick({ close, body: bodyEl, button: b }) : undefined;
        if (r !== false && !a.keepOpen) close();
      };
      foot.appendChild(b);
    });
    if (!actions.length) foot.remove();
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('[data-close]').onclick = close;
    document.addEventListener('keydown', onKey, true);
    root.appendChild(wrap);
    setTimeout(() => {
      const f = bodyEl.querySelector('[autofocus], textarea, input:not([type=checkbox]):not([type=file]), select');
      if (f) f.focus();
    }, 30);
    return { close, el: wrap, body: bodyEl, foot };
  };

  L.confirm = (text, { ok = 'Да', danger = false, title = 'Подтверди' } = {}) =>
    new Promise((resolve) => {
      let done = false;
      L.modal({
        title,
        body: `<p>${L.esc(text)}</p>`,
        actions: [
          { label: 'Отмена', onClick: () => { done = true; resolve(false); } },
          { label: ok, kind: danger ? 'danger' : 'primary', onClick: () => { done = true; resolve(true); } },
        ],
        onClose: () => { if (!done) resolve(false); },
      });
    });

  /* ---------- Буфер обмена, файлы, поля ---------- */
  L.copy = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (x) { /* ничего */ }
      ta.remove();
    }
    L.toast('Скопировано', 'ok', 1500);
  };
  L.download = function (name, text, type = 'application/json') {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  L.autosize = (ta) => {
    const fit = () => {
      ta.style.height = 'auto';
      const max = parseInt(getComputedStyle(ta).maxHeight, 10) || 9999;
      ta.style.height = Math.min(ta.scrollHeight + 2, max) + 'px';
    };
    ta.addEventListener('input', fit);
    requestAnimationFrame(fit);
    return fit;
  };
  L.finePointer = () => window.matchMedia && matchMedia('(pointer: fine)').matches;
})();

/* ===== js/ai.js ===== */
/* Lingua · ИИ: Gemini (бесплатный ключ) и OpenAI (платный API), плюс встроенный переводчик браузера.
   Ключи хранятся только в localStorage этого браузера и отправляются только в Google / OpenAI. */
(function () {
  'use strict';
  const L = window.L;
  const S = () => L.state.settings;
  const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
  const OPENAI = 'https://api.openai.com/v1';

  const ai = (L.ai = {});
  ai.name = (p) => ((p || S().provider) === 'openai' ? 'OpenAI' : 'Gemini');
  // без своего ключа, но с кодом приглашения — ИИ идёт через посредника (общий ключ на сервере)
  ai.viaInvite = () => { const s = S(); return s.provider !== 'openai' && !s.geminiKey && !!s.invite && !!L.PROXY_URL; };
  ai.ready = () => {
    const s = S();
    return s.provider === 'openai' ? !!s.openaiKey : !!s.geminiKey || ai.viaInvite();
  };
  ai.model = (p) => {
    const s = S();
    if ((p || s.provider) !== 'openai' && ai.viaInvite()) return 'gemini-flash-lite-latest';   // общий лимит — самая «щедрая» модель
    return (p || s.provider) === 'openai' ? s.openaiModel || 'gpt-5-mini' : s.geminiModel || 'gemini-flash-lite-latest';
  };

  /* ---------- Понятные ошибки ---------- */
  function friendly(status, msg, provider) {
    const P = ai.name(provider);
    const m = String(msg || '').toLowerCase();
    if (m.includes('location is not supported') || m.includes('user location')) {
      return `${P} не работает для твоего региона с этим ключом. Можно подключить OpenAI (Настройки).`;
    }
    if (provider === 'openai' && (m.includes('insufficient_quota') || m.includes('exceeded your current quota') || m.includes('billing'))) {
      return 'На счёте OpenAI нет денег (или он ещё не пополнен). Пополни: platform.openai.com → Billing.';
    }
    if (status === 429 || m.includes('resource_exhausted') || m.includes('quota') || m.includes('rate limit')) {
      return provider === 'openai'
        ? 'Слишком много запросов подряд к OpenAI. Подожди минуту и попробуй снова.'
        : 'Лимит бесплатных запросов Gemini исчерпан. Подожди минуту; если кончился дневной лимит — он обнулится в 9:00 по Германии.'
          + (/lite/i.test(ai.model('gemini')) ? '' : ' В Настройках можно выбрать модель Flash-Lite — у неё лимит обычно больше.');
    }
    if (m.includes('polly_invite')) return 'Код приглашения не подходит. Попроси у друга новую ссылку или вставь свой ключ Gemini (Настройки).';
    if (m.includes('api key not valid') || m.includes('api_key_invalid')) return 'Ключ Gemini не подходит. Скопируй его заново целиком (Настройки).';
    if (status === 401 || m.includes('invalid api key') || m.includes('incorrect api key')) return `Ключ ${P} не подходит или отозван. Проверь его в Настройках.`;
    if (status === 403) return `${P}: доступ запрещён${msg ? ' — ' + msg : ''}.`;
    if (status === 404 || m.includes('is not found') || m.includes('does not exist')) return `Модель «${ai.model(provider)}» недоступна. Выбери другую в Настройках.`;
    if (status >= 500) return `${P} сейчас перегружен или недоступен (ошибка ${status}). Попробуй через минуту.`;
    return `${P}: ошибка ${status}${msg ? ' — ' + msg : ''}`;
  }
  async function toError(res, provider) {
    let raw = '';
    try { raw = await res.text(); } catch (e) { /* пусто */ }
    let msg = '';
    try {
      const j = JSON.parse(raw);
      const e = Array.isArray(j) ? j[0] && j[0].error : j.error;
      msg = (e && (e.message || e.status || e.code)) || '';
    } catch (e) { msg = raw.slice(0, 300); }
    const err = new Error(friendly(res.status, msg, provider));
    err.status = res.status;
    err.raw = msg || raw;
    err.isApiError = true;
    return err;
  }
  function netError(e, provider) {
    if (e && (e.name === 'AbortError' || e.isApiError)) return e;
    const err = new Error(`Нет связи с ${ai.name(provider)}. Проверь интернет и попробуй ещё раз.`);
    err.cause = e;
    return err;
  }
  function apiErr(text) { const e = new Error(text); e.isApiError = true; return e; }

  /* ---------- Поток ответа (Server-Sent Events) ---------- */
  async function readSSE(res, onEvent) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const handle = (line) => {
      line = line.replace(/\r$/, '');
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      let data;
      try { data = JSON.parse(payload); } catch (e) { return; }
      onEvent(data);
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i)); buf = buf.slice(i + 1); }
    }
    buf += dec.decode();
    if (buf.trim()) handle(buf);
  }

  /* ---------- Список моделей (проверка ключа) ---------- */
  ai.listModels = async function (provider, key) {
    if (provider === 'openai') {
      let res;
      try { res = await fetch(OPENAI + '/models', { headers: { Authorization: 'Bearer ' + key } }); } catch (e) { throw netError(e, provider); }
      if (!res.ok) throw await toError(res, provider);
      const data = await res.json();
      const skip = /audio|realtime|tts|transcribe|image|search|instruct|embedding|moderation|dall|whisper|codex|computer|davinci|babbage|sora|deep-research|-pro\b/i;
      return (data.data || []).map((m) => m.id).filter((id) => /^(gpt-|o\d|chatgpt)/i.test(id) && !skip.test(id)).sort();
    }
    const out = [];
    let token = '';
    for (let page = 0; page < 5; page++) {
      let res;
      const url = `${GEMINI}/models?pageSize=1000${token ? '&pageToken=' + encodeURIComponent(token) : ''}`;
      try { res = await fetch(url, { headers: { 'x-goog-api-key': key } }); } catch (e) { throw netError(e, provider); }
      if (!res.ok) throw await toError(res, provider);
      const data = await res.json();
      for (const m of data.models || []) {
        const id = String(m.name || '').replace(/^models\//, '');
        const methods = m.supportedGenerationMethods || [];
        if (!/^gemini/i.test(id) || !methods.includes('generateContent')) continue;
        if (/embed|tts|image|imagen|veo|live|audio|aqa|robotics|computer|native|thinking|exp/i.test(id)) continue;
        out.push(id);
      }
      token = data.nextPageToken;
      if (!token) break;
    }
    return [...new Set(out)];
  };
  const ver = (id) => { const m = String(id).match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
  const byVersionDesc = (a, b) => ver(b) - ver(a) || a.length - b.length;
  ai.pickDefault = function (provider, ids) {
    if (!ids || !ids.length) return '';
    if (provider === 'openai') {
      const prefs = [/^gpt-5(\.\d+)?-mini$/, /^gpt-4\.1-mini$/, /^gpt-4o-mini$/, /^gpt-5(\.\d+)?-nano$/];
      for (const re of prefs) {
        const c = ids.filter((id) => re.test(id)).sort(byVersionDesc);
        if (c.length) return c[0];
      }
      return ids[0];
    }
    if (ids.includes('gemini-flash-lite-latest')) return 'gemini-flash-lite-latest';
    if (ids.includes('gemini-flash-latest')) return 'gemini-flash-latest';
    const flashes = ids.filter((id) => /flash/i.test(id) && !/preview/i.test(id)).sort(byVersionDesc);
    return flashes.filter((id) => /lite/i.test(id))[0] || flashes[0] || ids[0];
  };

  /* ---------- Один общий вызов ИИ ---------- */
  ai.chat = async function (opts) {
    if (!ai.ready()) {
      const e = new Error('ИИ не подключён. Открой «Настройки» и вставь код приглашения от друга или свой ключ Gemini — это бесплатно.');
      e.needSetup = true;
      throw e;
    }
    const text = S().provider === 'openai' ? await openaiChat(opts) : await geminiChat(opts);
    L.bump('ai');
    return text;
  };

  async function geminiChat({ system, messages, json, schema, stream, onDelta, signal, temperature }) {
    const s = S();
    const contents = [];
    for (const m of messages) {
      const role = m.role === 'assistant' ? 'model' : 'user';
      const last = contents[contents.length - 1];
      if (last && last.role === role) last.parts[0].text += '\n\n' + m.content;
      else contents.push({ role, parts: [{ text: m.content }] });
    }
    const body = { contents, generationConfig: {} };
    if (temperature != null) body.generationConfig.temperature = temperature;
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    if (json) {
      body.generationConfig.responseMimeType = 'application/json';
      if (schema) body.generationConfig.responseSchema = schema;
    }
    const proxy = ai.viaInvite();
    const base = proxy ? L.PROXY_URL.replace(/\/$/, '') + '/v1beta' : GEMINI;
    const url = `${base}/models/${encodeURIComponent(ai.model('gemini'))}:${stream ? 'streamGenerateContent?alt=sse' : 'generateContent'}`;
    const headers = proxy
      ? { 'Content-Type': 'application/json', 'x-polly-invite': s.invite }
      : { 'Content-Type': 'application/json', 'x-goog-api-key': s.geminiKey };
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
    } catch (e) { throw netError(e, 'gemini'); }
    if (!res.ok) throw await toError(res, 'gemini');
    if (!stream) return geminiText(await res.json());
    let full = '';
    try {
      await readSSE(res, (data) => {
        const t = geminiText(data);
        if (t) { full += t; if (onDelta) onDelta(t, full); }
      });
    } catch (e) { throw netError(e, 'gemini'); }
    return full;
  }
  function geminiText(data) {
    if (data && data.error) throw apiErr(friendly(data.error.code || 500, data.error.message, 'gemini'));
    const c = data && data.candidates && data.candidates[0];
    if (!c) {
      const r = data && data.promptFeedback && data.promptFeedback.blockReason;
      if (r) throw apiErr('Gemini не стал отвечать (фильтр безопасности: ' + r + '). Переформулируй запрос.');
      return '';
    }
    const parts = (c.content && c.content.parts) || [];
    return parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
  }

  async function openaiChat({ system, messages, json, stream, onDelta, signal, temperature }) {
    const s = S();
    const model = ai.model('openai');
    const msgs = [];
    if (system) msgs.push({ role: 'system', content: system });
    for (const m of messages) msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
    const body = { model, messages: msgs };
    if (/^(gpt-5|o\d)/i.test(model)) body.reasoning_effort = 'low';
    else if (temperature != null) body.temperature = temperature;
    if (json) body.response_format = { type: 'json_object' };
    if (stream) body.stream = true;
    const send = () => fetch(OPENAI + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.openaiKey },
      body: JSON.stringify(body),
      signal,
    });
    let res;
    try {
      res = await send();
      if (!res.ok && res.status === 400) {
        // Некоторые модели не принимают отдельные параметры — пробуем один раз без них
        const err = await toError(res, 'openai');
        const raw = String(err.raw || '');
        let retry = false;
        if (/reasoning/i.test(raw) && body.reasoning_effort) { delete body.reasoning_effort; retry = true; }
        if (/temperature/i.test(raw) && 'temperature' in body) { delete body.temperature; retry = true; }
        if (/stream|verif/i.test(raw) && body.stream) { delete body.stream; stream = false; retry = true; }
        if (!retry) throw err;
        res = await send();
      }
    } catch (e) { throw netError(e, 'openai'); }
    if (!res.ok) throw await toError(res, 'openai');
    if (!stream) {
      const data = await res.json();
      const t = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
      if (t && onDelta) onDelta(t, t);
      return t;
    }
    let full = '';
    try {
      await readSSE(res, (data) => {
        if (data.error) throw apiErr(friendly(500, data.error.message, 'openai'));
        const d = data.choices && data.choices[0] && data.choices[0].delta;
        const t = d && d.content;
        if (t) { full += t; if (onDelta) onDelta(t, full); }
      });
    } catch (e) { throw netError(e, 'openai'); }
    return full;
  }

  ai.parseJSON = function (text) {
    const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(t); } catch (e) { /* дальше */ }
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { /* дальше */ } }
    throw new Error('ИИ ответил в неожиданном формате. Попробуй ещё раз.');
  };

  /* ---------- Перевод с разбором ---------- */
  const TR_SCHEMA = {
    type: 'OBJECT',
    properties: {
      detected: { type: 'STRING' },
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            lang: { type: 'STRING' },
            text: { type: 'STRING' },
            alt: { type: 'STRING' },
            note: { type: 'STRING' },
            words: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { word: { type: 'STRING' }, base: { type: 'STRING' }, gender: { type: 'STRING' }, ru: { type: 'STRING' } },
                required: ['base', 'ru'],
              },
            },
          },
          required: ['lang', 'text'],
        },
      },
    },
    required: ['detected', 'items'],
  };
  function normGender(g) {
    g = String(g || '').toLowerCase().trim();
    if (!g || /^(none|n\/a|null|-|—)/.test(g)) return '';
    if (/^(pl|plural|мн)/.test(g)) return 'pl';
    if (/^(m|masc|der|męsk|муж)/.test(g)) return 'm';
    if (/^(f|fem|die|żeń|жен)/.test(g)) return 'f';
    if (/^(n|neut|das|nijak|ср)/.test(g)) return 'n';
    return '';
  }
  ai.translate = async function ({ text, from, targets, context, signal }) {
    const s = S();
    const N = (l) => L.LANGS[l].en;
    const system = `You are an expert translator and language teacher for a native Russian speaker who lives in Germany and is learning German (level ${s.levels.de}), English (level ${s.levels.en}) and Polish (level ${s.levels.pl}). Translate naturally and correctly — the way a native speaker would really say it in everyday life. Keep the meaning, tone and line breaks. Answer with JSON only.`;
    let prompt = `Text to translate${from && from !== 'auto' ? ` (written in ${N(from)})` : ' (detect its language)'}:\n"""\n${text}\n"""\n`;
    if (context) {
      const ctx = Object.keys(context).filter((l) => context[l] && L.LANGS[l]).map((l) => `${N(l)}: ${context[l]}`).join('\n');
      if (ctx) prompt += `\nThe same phrase in other languages (for context):\n${ctx}\n`;
    }
    prompt += `\nTranslate into: ${targets.map((l) => `${l} (${N(l)})`).join(', ')}. Skip the language the text is already written in.\n`;
    prompt += 'Return JSON exactly in this shape:\n{"detected":"ru|de|en|pl|other","items":[{"lang":"de","text":"the translation","alt":"another natural way to say it, or empty string","note":"one short sentence IN RUSSIAN about a tricky grammar point or word choice that is useful for a learner, or empty string","words":[{"word":"word or phrase as used in the translation","base":"dictionary form (German nouns with article, e.g. \'die Wohnung\'; Polish nouns in nominative singular)","gender":"m, f, n or pl for German and Polish nouns, otherwise empty","ru":"Russian meaning"}]}]}\n';
    prompt += 'Give 2-5 of the most useful words per item (nouns with their gender first). Keep "note" short and practical.';
    const raw = await ai.chat({ system, messages: [{ role: 'user', content: prompt }], json: true, schema: TR_SCHEMA, temperature: 0.3, signal });
    const data = ai.parseJSON(raw);
    const detected = L.LANGS[data.detected] ? data.detected : from && from !== 'auto' ? from : L.detectLang(text);
    const items = (Array.isArray(data.items) ? data.items : [])
      .filter((it) => it && L.LANGS[it.lang] && it.lang !== detected && typeof it.text === 'string' && it.text.trim())
      .map((it) => ({
        lang: it.lang,
        text: it.text.trim(),
        alt: String(it.alt || '').trim(),
        note: String(it.note || '').trim(),
        words: (Array.isArray(it.words) ? it.words : [])
          .filter((w) => w && (w.base || w.word))
          .slice(0, 6)
          .map((w) => ({ word: String(w.word || w.base), base: String(w.base || w.word), gender: normGender(w.gender), ru: String(w.ru || '') })),
      }));
    const seen = new Set();
    const uniq = items.filter((it) => (seen.has(it.lang) ? false : seen.add(it.lang)));
    uniq.sort((a, b) => targets.indexOf(a.lang) - targets.indexOf(b.lang));
    return { detected, items: uniq };
  };

  /* ---------- Дополнить недостающие языки (пачкой) ---------- */
  const FILL_SCHEMA = {
    type: 'OBJECT',
    properties: {
      results: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { i: { type: 'INTEGER' }, ru: { type: 'STRING' }, de: { type: 'STRING' }, en: { type: 'STRING' }, pl: { type: 'STRING' } },
          required: ['i'],
        },
      },
    },
    required: ['results'],
  };
  ai.fill = async function (entries, signal) {
    const s = S();
    const system = `You are an expert translator for a native Russian speaker learning German (${s.levels.de}), English (${s.levels.en}) and Polish (${s.levels.pl}). Translate naturally, the way native speakers say it. Answer with JSON only.`;
    const list = entries.map((e, i) => ({ i, have: e.have, need: e.need }));
    const prompt = 'Each entry contains the same phrase in one or more languages ("have"). Translate it into every language listed in "need" (ru = Russian, de = German, en = English, pl = Polish). Keep line breaks. If an entry is a word list, translate each item the same way.\n'
      + 'Return JSON: {"results":[{"i":0,"pl":"...","ru":"..."}]} — one object per entry, with only the needed languages.\n\nEntries:\n'
      + JSON.stringify(list, null, 1);
    const raw = await ai.chat({ system, messages: [{ role: 'user', content: prompt }], json: true, schema: FILL_SCHEMA, temperature: 0.3, signal });
    const data = ai.parseJSON(raw);
    const out = entries.map(() => ({}));
    for (const r of Array.isArray(data.results) ? data.results : []) {
      const i = Number(r && r.i);
      if (!out[i]) continue;
      for (const l of entries[i].need) if (typeof r[l] === 'string' && r[l].trim()) out[i][l] = r[l].trim();
    }
    return out;
  };

  /* ---------- Репетитор ---------- */
  ai.tutorSystem = function (lang) {
    const s = S();
    const Lg = L.LANGS[lang];
    const level = s.levels[lang] || 'A2';
    return [
      `Ты — опытный и доброжелательный репетитор ${Lg.gen} языка. Ученик — русскоязычный, живёт в Германии и одновременно учит немецкий, английский и польский. Его уровень ${Lg.gen}: ${level}.`,
      '',
      'Правила:',
      `1. Объясняй по-русски — коротко, простыми словами, без воды. Примеры давай на ${Lg.prep} с переводом на русский.`,
      `2. Если ученик написал что-то на ${Lg.prep}, сначала дай исправленный вариант (жирным), затем коротко перечисли ошибки и почему так. Если ошибок нет — так и скажи.`,
      '3. Задания давай по одному и жди ответа. Правильный ответ заранее не показывай.',
      `4. Держись уровня ${level}: лексика и грамматика не сложнее (можно чуть выше — для роста).`,
      '5. Если видишь влияние другого языка (немецкий ↔ польский ↔ английский), отметь это — это частая ловушка.',
      '6. Пиши в Markdown: **жирный** для главного, короткие списки. Без длинных вступлений.',
      '7. Хвали за правильные ответы коротко и по делу.',
    ].join('\n');
  };

  /* ---------- Встроенный переводчик браузера (Chrome 138+, без интернета и лимитов) ---------- */
  const bt = (L.bt = {});
  const btCache = {};
  let btBroken = false, detBroken = false;
  // В некоторых браузерах эти функции есть, но не отвечают — поэтому везде ограничение по времени
  const withTimeout = (p, ms, label) => new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout:' + label)), ms);
    Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
  bt.present = () => typeof self.Translator !== 'undefined' && typeof self.Translator.create === 'function';
  bt.broken = () => btBroken;
  bt.supported = () => !btBroken && bt.present();
  bt.translate = async function (text, from, to, onProgress) {
    const key = from + '>' + to;
    if (!btCache[key]) {
      btCache[key] = (async () => {
        let avail;
        try {
          avail = await withTimeout(self.Translator.availability({ sourceLanguage: from, targetLanguage: to }), 3000, 'availability');
        } catch (e) {
          if (/^timeout/.test(e.message)) btBroken = true;
          throw e;
        }
        if (avail === 'unavailable' || avail === 'no') throw new Error('pair-unavailable');
        const ready = avail === 'available' || avail === 'readily';
        return withTimeout(self.Translator.create({
          sourceLanguage: from,
          targetLanguage: to,
          monitor(m) { m.addEventListener('downloadprogress', (e) => { if (onProgress) onProgress(e.loaded); }); },
        }), ready ? 15000 : 90000, 'create');
      })();
    }
    try {
      const tr = await btCache[key];
      return await withTimeout(tr.translate(text), 30000, 'translate');
    } catch (e) {
      delete btCache[key];
      throw e;
    }
  };
  bt.detect = async function (text) {
    if (btBroken || detBroken || typeof self.LanguageDetector === 'undefined') return null;
    try {
      bt._det = bt._det || withTimeout(self.LanguageDetector.create(), 2000, 'detector');
      const det = await bt._det;
      const res = await withTimeout(det.detect(text), 1500, 'detect');
      const top = res && res[0];
      return top && L.LANGS[top.detectedLanguage] && top.confidence > 0.6 ? top.detectedLanguage : null;
    } catch (e) {
      bt._det = null;
      detBroken = true;
      return null;
    }
  };
})();

/* ===== js/speech.js ===== */
/* Lingua · озвучка голосами браузера (бесплатно). В Microsoft Edge есть отличные «Natural»-голоса. */
(function () {
  'use strict';
  const L = window.L;
  const has = 'speechSynthesis' in window;
  const sp = (L.speech = { voices: [] });
  let currentBtn = null, gen = 0;
  const warned = {};

  sp.available = () => has;
  sp.init = function () {
    if (!has) return;
    const load = () => {
      sp.voices = speechSynthesis.getVoices() || [];
      L.emit('voices');
    };
    load();
    if (typeof speechSynthesis.addEventListener === 'function') speechSynthesis.addEventListener('voiceschanged', load);
    else speechSynthesis.onvoiceschanged = load;
  };
  sp.tag = (lang) => (lang === 'en' ? L.state.settings.enVariant || 'en-US' : L.LANGS[lang].tts);
  sp.list = (lang) => sp.voices.filter((v) => String(v.lang || '').toLowerCase().replace('_', '-').split('-')[0] === lang);
  sp.pick = function (lang) {
    const list = sp.list(lang);
    if (!list.length) return null;
    const want = L.state.settings.voices[lang];
    const chosen = want && list.find((v) => v.voiceURI === want);
    if (chosen) return chosen;
    const tag = sp.tag(lang).toLowerCase();
    const score = (v) =>
      (String(v.lang).toLowerCase().replace('_', '-') === tag ? 8 : 0) +
      (/natural/i.test(v.name) ? 4 : 0) +
      (/online|neural|premium|enhanced/i.test(v.name) ? 2 : 0) +
      (/google/i.test(v.name) ? 1 : 0);
    return list.slice().sort((a, b) => score(b) - score(a))[0];
  };
  sp.speak = function (text, lang, opts = {}) {
    if (!has) { L.toast('Этот браузер не умеет озвучивать текст.', 'error'); return; }
    const btn = opts.btn || null;
    if (btn && currentBtn === btn && speechSynthesis.speaking) { gen++; speechSynthesis.cancel(); return; }
    speechSynthesis.cancel();
    if (currentBtn) currentBtn.classList.remove('speaking');
    currentBtn = null;
    const my = ++gen;
    const clean = String(text || '').replace(/[*_`#>]/g, '').trim();
    if (!clean || !L.LANGS[lang]) return;
    const u = new SpeechSynthesisUtterance(clean);
    const v = sp.pick(lang);
    if (v) { u.voice = v; u.lang = v.lang; }
    else {
      u.lang = sp.tag(lang);
      if (!warned[lang]) {
        warned[lang] = true;
        L.toast(`В системе нет голоса для языка «${L.LANGS[lang].name}». Лучшие бесплатные голоса — в браузере Microsoft Edge.`, 'info', 6500);
      }
    }
    u.rate = Math.max(0.5, Math.min(1.5, (Number(L.state.settings.rate) || 1) * (opts.slow ? 0.7 : 1)));
    if (btn) { btn.classList.add('speaking'); currentBtn = btn; }
    const end = () => {
      if (btn) btn.classList.remove('speaking');
      if (currentBtn === btn) currentBtn = null;
    };
    // opts.onend — только если дочитали сами, а не остановили и не начали другое (так читаются тексты по абзацам)
    u.onend = () => { end(); if (opts.onend && my === gen) opts.onend(); };
    u.onerror = end;
    speechSynthesis.speak(u);
  };
  sp.stop = () => {
    gen++;
    if (!has) return;
    speechSynthesis.cancel();
    if (currentBtn) currentBtn.classList.remove('speaking');
    currentBtn = null;
  };
})();

/* ===== js/srs.js ===== */
/* Lingua · интервальное повторение.
   Каждая запись даёт карточку на каждый изучаемый язык, где есть текст и есть «подсказка» на другом языке.
   «Помню» поднимает на ступень: 1 → 3 → 7 → 21 → 45 → 90 → 180 → 365 дней. */
(function () {
  'use strict';
  const L = window.L;
  const INTERVALS = [0, 1, 3, 7, 21, 45, 90, 180, 365];
  const MAX = INTERVALS.length - 1;
  const srs = (L.srs = { INTERVALS, MAX });

  srs.promptLang = (n, l) => ['ru', 'en', 'de', 'pl'].find((x) => x !== l && n.t[x]);
  srs.langsOf = (n) => L.LEARN.filter((l) => L.state.settings.learn[l] && n.t[l] && srs.promptLang(n, l));
  srs.card = (n, l) => (n.srs && n.srs[l]) || null;

  srs.counts = function () {
    const today = L.today();
    const tomorrow = L.addDays(today, 1);
    const res = {};
    L.LEARN.forEach((l) => { res[l] = { due: 0, fresh: 0, total: 0, tomorrow: 0 }; });
    for (const n of L.state.notes) {
      for (const l of srs.langsOf(n)) {
        const c = srs.card(n, l);
        res[l].total++;
        if (!c) res[l].fresh++;
        else if (c.due <= today) res[l].due++;
        else if (c.due === tomorrow) res[l].tomorrow++;
      }
    }
    return res;
  };
  srs.newLeft = () => {
    const d = L.state.stats.days[L.today()] || {};
    return Math.max(0, (Number(L.state.settings.newPerDay) || 0) - (d.newSeen || 0));
  };
  srs.dueTotal = function () {
    const c = srs.counts();
    let due = 0, fresh = 0, tomorrow = 0;
    L.LEARN.forEach((l) => {
      if (!L.state.settings.learn[l]) return;
      due += c[l].due;
      fresh += c[l].fresh;
      tomorrow += c[l].tomorrow;
    });
    return { due, fresh, tomorrow, newToday: Math.min(fresh, srs.newLeft()), c };
  };

  function roundRobin(cards) {
    const by = {};
    cards.forEach((c) => (by[c.l] = by[c.l] || []).push(c));
    const groups = Object.values(by);
    const out = [];
    for (let i = 0; groups.some((g) => i < g.length); i++) groups.forEach((g) => { if (i < g.length) out.push(g[i]); });
    return out;
  }

  srs.buildQueue = function (langs) {
    const today = L.today();
    const due = [], fresh = [];
    for (const n of L.state.notes) {
      for (const l of srs.langsOf(n)) {
        if (!langs.includes(l)) continue;
        const c = srs.card(n, l);
        if (!c) fresh.push({ id: n.id, l, created: n.created || '' });
        else if (c.due <= today) due.push({ id: n.id, l, due: c.due, r: Math.random() });
      }
    }
    due.sort((a, b) => a.due.localeCompare(b.due) || a.r - b.r);
    fresh.sort((a, b) => a.created.localeCompare(b.created));
    const newCards = roundRobin(fresh).slice(0, srs.newLeft());
    // новые вставляем между старыми — через каждые три
    const q = [];
    let k = 0;
    due.forEach((d, i) => {
      q.push(d);
      if ((i + 1) % 3 === 0 && k < newCards.length) q.push(newCards[k++]);
    });
    while (k < newCards.length) q.push(newCards[k++]);
    // одна и та же фраза не должна идти подряд (например, DE и PL одной записи)
    for (let i = 1; i < q.length; i++) {
      if (q[i].id !== q[i - 1].id) continue;
      const j = q.findIndex((x, n) => n > i && x.id !== q[i - 1].id);
      if (j > 0) q.splice(i, 0, q.splice(j, 1)[0]);
    }
    return q;
  };

  /* g: 0 — не помню, 1 — трудно, 2 — помню, 3 — легко */
  srs.next = function (prev, g) {
    const today = L.today();
    const c = Object.assign({ lvl: 0, reps: 0, lapses: 0 }, prev || {});
    if (g === 0) {
      if (prev && c.lvl > 0) c.lapses++;
      c.lvl = 0;
      c.due = today;
    } else if (g === 1) {
      c.lvl = Math.max(1, c.lvl);
      c.due = L.addDays(today, Math.max(1, Math.round(INTERVALS[c.lvl] / 2)));
    } else if (g === 2) {
      c.lvl = Math.min(MAX, c.lvl + 1);
      c.due = L.addDays(today, INTERVALS[c.lvl]);
    } else {
      c.lvl = Math.min(MAX, c.lvl + 2);
      c.due = L.addDays(today, INTERVALS[c.lvl]);
    }
    c.reps++;
    c.last = new Date().toISOString();
    return c;
  };
  srs.preview = function (id, l, g) {
    const n = L.noteById(id);
    const prev = n ? srs.card(n, l) : null;
    return g === 0 ? 0 : L.daysUntil(srs.next(prev, g).due);
  };
  srs.grade = function (id, l, g) {
    const n = L.noteById(id);
    if (!n) return null;
    const prev = srs.card(n, l);
    const c = srs.next(prev, g);
    n.srs = n.srs || {};
    n.srs[l] = c;
    n.updated = new Date().toISOString();
    L.saveNotes();
    const k = L.today();
    const day = L.state.stats.days[k] || (L.state.stats.days[k] = {});
    day.reviews = (day.reviews || 0) + 1;
    if (g > 0) day.correct = (day.correct || 0) + 1;
    if (!prev) day.newSeen = (day.newSeen || 0) + 1;
    L.saveStats();
    L.emit('stats');
    return c;
  };
  srs.reset = function (id, l) {
    const n = L.noteById(id);
    if (!n || !n.srs) return;
    if (l) delete n.srs[l];
    else n.srs = {};
    n.updated = new Date().toISOString();
    L.saveNotes();
  };
})();

/* ===== js/sync.js ===== */
/* Lingua · синхронизация ПК ↔ телефон через скрытый (secret) GitHub Gist.
   На каждом устройстве — полная копия данных. Синхронизация = скачать облако → слить с локальным → загрузить итог.
   Слияние: у каждой записи побеждает более свежая версия (поле updated); удаления записей и чатов помнятся 180 дней;
   чаты репетитора объединяются по id и сообщениям; статистика — максимум за день. Токен хранится только в этом браузере. */
(function () {
  'use strict';
  const L = window.L;
  const API = 'https://api.github.com';
  const FILE = 'lingua-sync.json';
  const DESC = 'Lingua — синхронизация записей (не удаляй)';
  const sync = (L.sync = {});
  const st = Object.assign({ token: '', gistId: '', login: '', lastSync: '' }, L.load('sync', {}));
  st.status = st.token ? 'idle' : 'off';
  st.error = '';
  let busy = false, again = false, timer = 0, applying = false, errShown = false;

  const saveSync = () => L.store('sync', { token: st.token, gistId: st.gistId, login: st.login, lastSync: st.lastSync });
  const setStatus = (s) => { st.status = s; L.emit('sync'); };
  sync.enabled = () => !!st.token;
  sync.info = () => ({ login: st.login, lastSync: st.lastSync, status: st.status, error: st.error, gistId: st.gistId });
  sync.label = () => {
    if (!st.token) return '';
    if (st.status === 'busy') return 'Синхронизация…';
    if (st.status === 'error') return 'Ошибка синхронизации';
    if (!st.lastSync) return 'Ещё не синхронизировано';
    const d = new Date(st.lastSync);
    const sameDay = L.dayKey(d) === L.today();
    return 'Синхронизировано ' + (sameDay ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }));
  };

  /* ---------- GitHub API ---------- */
  function ghError(status, msg) {
    if (status === 401) return 'GitHub не принял токен: он неверный, удалён или истёк. Создай новый (Настройки → Синхронизация).';
    if (status === 403 && /rate limit/i.test(msg)) return 'GitHub временно ограничил запросы. Попробуй через несколько минут.';
    if (status === 403 || status === 404) return 'У токена нет доступа к Gist. Создай токен с галочкой «gist».';
    if (status >= 500) return 'GitHub сейчас недоступен. Попробую позже.';
    return `GitHub: ошибка ${status}${msg ? ' — ' + msg : ''}`;
  }
  async function gh(path, opts = {}, token = st.token) {
    const headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token };
    if (opts.body) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(API + path, Object.assign({}, opts, { headers, cache: 'no-store' }));
    } catch (e) {
      throw new Error('Нет связи с GitHub. Проверь интернет.');
    }
    if (!res.ok) {
      let msg = '';
      try { msg = (await res.json()).message || ''; } catch (e) { /* пусто */ }
      const err = new Error(ghError(res.status, msg));
      err.status = res.status;
      throw err;
    }
    return { data: res.status === 204 ? null : await res.json(), res };
  }

  async function findGist(token) {
    for (let page = 1; page <= 10; page++) {
      const { data } = await gh(`/gists?per_page=100&page=${page}`, {}, token);
      const g = (data || []).find((x) => x.files && x.files[FILE]);
      if (g) return g.id;
      if (!data || data.length < 100) break;
    }
    return '';
  }
  async function pull() {
    let data;
    try {
      ({ data } = await gh('/gists/' + st.gistId));
    } catch (e) {
      if (e.status === 404) { st.gistId = ''; return null; } // gist удалили — создадим заново
      throw e;
    }
    const f = data && data.files && data.files[FILE];
    if (!f) return null;
    let content = f.content;
    if (f.truncated && f.raw_url) {
      const r = await fetch(f.raw_url, { cache: 'no-store' });
      content = await r.text();
    }
    try { return JSON.parse(content); } catch (e) { return null; } // испорченный файл перезапишем полной локальной копией
  }

  /* ---------- Слияние ---------- */
  const ts = (n) => String(n.updated || n.created || '');
  const sortObj = (o) => { const out = {}; Object.keys(o || {}).sort().forEach((k) => { out[k] = o[k]; }); return out; };
  function canonNote(n) {
    const srs = {};
    L.LEARN.forEach((l) => {
      const c = n.srs && n.srs[l];
      if (c) srs[l] = { lvl: Number(c.lvl) || 0, reps: Number(c.reps) || 0, lapses: Number(c.lapses) || 0, due: String(c.due || ''), last: String(c.last || '') };
    });
    return {
      id: String(n.id),
      created: String(n.created || ''),
      updated: ts(n),
      t: L.cleanT(n.t),
      note: String(n.note || ''),
      tags: Array.isArray(n.tags) ? n.tags.map(String) : [],
      src: String(n.src || 'manual'),
      srs,
    };
  }
  const canonPrefs = (p) => (p && p.updated ? {
    updated: String(p.updated),
    levels: { de: p.levels && p.levels.de, en: p.levels && p.levels.en, pl: p.levels && p.levels.pl },
    learn: { de: !!(p.learn && p.learn.de), en: !!(p.learn && p.learn.en), pl: !!(p.learn && p.learn.pl) },
    newPerDay: Number(p.newPerDay) || 0,
  } : {});

  // a — локальные данные, b — из облака. При равенстве побеждает облако, чтобы устройства не «перетягивали» данные.
  function merge(a, b) {
    a = a || {};
    b = b && Array.isArray(b.notes) ? b : {};
    const cutoff = new Date(Date.now() - 180 * 864e5).toISOString();
    // отметки удаления с двух устройств: берём более позднюю, старше 180 дней забываем
    const tombs = (x, y) => {
      const out = {};
      [x || {}, y || {}].forEach((src) => {
        Object.keys(src).forEach((id) => { if (!out[id] || String(src[id]) > out[id]) out[id] = String(src[id]); });
      });
      Object.keys(out).forEach((id) => { if (out[id] < cutoff) delete out[id]; });
      return out;
    };
    const deleted = tombs(b.deleted, a.deleted);

    const byId = new Map();
    (b.notes || []).concat(a.notes || []).forEach((n) => {
      if (!n || !n.id) return;
      const ex = byId.get(n.id);
      if (!ex || ts(n) > ts(ex)) byId.set(n.id, n);
    });
    const notes = [...byId.values()]
      .filter((n) => !(deleted[n.id] && deleted[n.id] >= ts(n)))
      .map(canonNote)
      .sort((x, y) => y.created.localeCompare(x.created) || x.id.localeCompare(y.id));

    // Чаты репетитора: несколько на язык. Удалённые помнятся (threadsDeleted), как записи.
    // Старый формат в облаке (chats по языкам — его пишет ещё не обновлённое устройство) превращается в первый чат языка.
    const threadsDeleted = tombs(b.threadsDeleted, a.threadsDeleted);
    const threads = L.mergeThreads([b.threads, L.legacyThreads(b.chats, b.chatCleared), a.threads], threadsDeleted);

    // Тексты для зубрёжки: как записи — побеждает более свежая версия, удалённые не возвращаются
    const textsDeleted = tombs(b.textsDeleted, a.textsDeleted);
    const byText = new Map();
    (Array.isArray(b.texts) ? b.texts : []).concat(Array.isArray(a.texts) ? a.texts : []).forEach((x) => {
      if (!x || !x.id) return;
      const ex = byText.get(x.id);
      // при равенстве не теряем оформление, если вторая копия пришла от старой версии без него
      if (!ex || ts(x) > ts(ex) || (ts(x) === ts(ex) && x.html && !ex.html)) byText.set(x.id, x);
    });
    const texts = [...byText.values()]
      .filter((x) => !(textsDeleted[x.id] && textsDeleted[x.id] >= ts(x)))
      .map(L.canonText)
      .sort((x, y) => y.created.localeCompare(x.created) || x.id.localeCompare(y.id));

    const days = {};
    [(b.stats || {}).days || {}, (a.stats || {}).days || {}].forEach((src) => {
      Object.keys(src).forEach((k) => {
        const d = days[k] || (days[k] = {});
        Object.keys(src[k] || {}).forEach((f) => { d[f] = Math.max(d[f] || 0, Number(src[k][f]) || 0); });
      });
    });
    const sortedDays = {};
    Object.keys(days).sort().forEach((k) => { sortedDays[k] = sortObj(days[k]); });

    const pa = a.prefs || {}, pb = b.prefs || {};
    const prefs = canonPrefs(String(pa.updated || '') > String(pb.updated || '') ? pa : pb);

    return { app: 'lingua', v: 2, notes, deleted: sortObj(deleted), threads, threadsDeleted: sortObj(threadsDeleted), texts, textsDeleted: sortObj(textsDeleted), stats: { days: sortedDays }, prefs };
  }
  sync.merge = merge; // для проверки

  function snapshot() {
    const s = L.state.settings;
    return {
      notes: L.state.notes,
      deleted: L.state.deleted,
      threads: L.state.threads,
      threadsDeleted: L.state.threadsDeleted,
      texts: L.state.texts,
      textsDeleted: L.state.textsDeleted,
      stats: L.state.stats,
      prefs: { updated: s.prefsUpdated, levels: s.levels, learn: s.learn, newPerDay: s.newPerDay },
    };
  }

  function apply(m) {
    applying = true;
    try {
      // массивы меняем «на месте»: открытые разделы (например, идущий ответ репетитора) держат ссылки на них
      L.state.notes.splice(0, L.state.notes.length, ...m.notes);
      L.state.deleted = m.deleted;
      L.setThreads(m.threads);
      L.state.threadsDeleted = m.threadsDeleted;
      L.state.texts.splice(0, L.state.texts.length, ...m.texts);
      L.state.textsDeleted = m.textsDeleted;
      L.state.stats.days = m.stats.days;
      const s = L.state.settings;
      if (m.prefs.updated && m.prefs.updated !== s.prefsUpdated) {
        L.LEARN.forEach((l) => {
          if (L.LEVELS.includes(m.prefs.levels[l])) s.levels[l] = m.prefs.levels[l];
          s.learn[l] = m.prefs.learn[l];
        });
        s.newPerDay = m.prefs.newPerDay;
        s.prefsUpdated = m.prefs.updated;
        L.saveSettings();
      }
      L.saveNotes();
      L.saveChats();
      L.saveTexts();
      L.saveStats();
      L.emit('stats');
    } finally {
      applying = false;
    }
  }

  /* ---------- Синхронизация ---------- */
  sync.now = async function (reason) {
    if (!st.token) return false;
    if (busy) { again = true; return false; }
    busy = true;
    clearTimeout(timer);
    timer = 0;
    setStatus('busy');
    let ok = false;
    try {
      if (!st.gistId) st.gistId = await findGist(st.token);
      const remote = st.gistId ? await pull() : null;
      const merged = merge(snapshot(), remote);
      apply(merged);
      const body = JSON.stringify(merged);
      const remoteBody = remote ? JSON.stringify(merge({}, remote)) : null;
      if (!st.gistId) {
        const { data } = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: body } } }) });
        st.gistId = data.id;
      } else if (body !== remoteBody) {
        await gh('/gists/' + st.gistId, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: body } } }) });
      }
      st.lastSync = new Date().toISOString();
      st.error = '';
      errShown = false;
      saveSync();
      setStatus('ok');
      ok = true;
    } catch (e) {
      console.warn('Lingua sync', e);
      st.error = e.message || String(e);
      setStatus('error');
      if (reason === 'manual' || !errShown) {
        errShown = true;
        L.toast('Синхронизация: ' + st.error, 'error', 8000);
      }
    } finally {
      busy = false;
      if (again) { again = false; schedule(1500); }
    }
    return ok;
  };

  function schedule(ms = 6000) {
    if (!st.token || applying) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; sync.now('auto'); }, ms);
  }

  sync.connect = async function (token) {
    token = String(token || '').trim();
    if (!token) throw new Error('Вставь токен в поле.');
    const { data: user, res } = await gh('/user', {}, token);
    const scopesHeader = res.headers.get('x-oauth-scopes');
    const scopes = scopesHeader == null ? null : scopesHeader.split(',').map((x) => x.trim()).filter(Boolean);
    if (scopes && !scopes.includes('gist')) throw new Error('У токена нет галочки «gist». Создай токен заново по ссылке ниже — галочка «gist» там уже стоит.');
    const gistId = await findGist(token);
    st.token = token;
    st.login = (user && user.login) || '';
    st.gistId = gistId;
    st.lastSync = '';
    saveSync();
    const ok = await sync.now('manual');
    return { ok, login: st.login, found: !!gistId, extra: scopes ? scopes.filter((x) => x !== 'gist') : [] };
  };

  sync.disconnect = function () {
    clearTimeout(timer);
    timer = 0;
    st.token = '';
    st.gistId = '';
    st.login = '';
    st.lastSync = '';
    st.error = '';
    saveSync();
    setStatus('off');
  };

  sync.init = function () {
    L.on('notes', () => schedule());
    L.on('chats', () => schedule());
    L.on('texts', () => schedule());
    L.on('prefs', () => schedule(2000));
    document.addEventListener('visibilitychange', () => {
      if (!st.token) return;
      if (document.visibilityState === 'hidden') {
        if (timer) sync.now('auto'); // есть несохранённые изменения — отправляем сразу
      } else if (!st.lastSync || Date.now() - new Date(st.lastSync).getTime() > 30000) {
        sync.now('auto');
      }
    });
    window.addEventListener('online', () => schedule(1000));
    if (st.token) setTimeout(() => sync.now('start'), 600);
  };
})();

/* ===== js/view-home.js ===== */
/* Lingua · Главная: серия дней, карточки на сегодня, фраза дня, быстрые действия */
(function () {
  'use strict';
  const L = window.L;
  let el;

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'Доброй ночи';
    if (h < 12) return 'Доброе утро';
    if (h < 18) return 'Добрый день';
    return 'Добрый вечер';
  }
  function phraseOfDay() {
    const pool = L.state.notes.filter((n) => L.noteLangs(n).length >= 2);
    if (!pool.length) return null;
    let h = 0;
    for (const ch of L.today()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return pool[h % pool.length];
  }
  function weekDots() {
    const names = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    let html = '';
    for (let i = 6; i >= 0; i--) {
      const k = L.addDays(L.today(), -i);
      const [y, m, d] = k.split('-').map(Number);
      const wd = new Date(y, m - 1, d).getDay();
      html += `<div class="wd ${L.dayActive(k) ? 'on' : ''} ${i === 0 ? 'today' : ''}"><i></i><span>${names[wd]}</span></div>`;
    }
    return html;
  }

  function show() {
    const s = L.state.settings;
    const t = L.srs.dueTotal();
    const streak = L.streak();
    const day = L.state.stats.days[L.today()] || {};
    const p = phraseOfDay();
    const per = { de: 0, en: 0, pl: 0 };
    L.state.notes.forEach((n) => L.LEARN.forEach((l) => { if (n.t[l]) per[l]++; }));
    const dateStr = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const todayCards = t.due + t.newToday;
    const langs = L.LEARN.filter((l) => s.learn[l]);

    // тексты, у которых встреча в ближайшую неделю — напоминание повторить
    const soon = L.state.texts
      .filter((x) => x.date && L.daysUntil(x.date) >= 0 && L.daysUntil(x.date) <= 7)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 2);
    const soonWhen = (x) => { const d = L.daysUntil(x.date); return d === 0 ? 'сегодня!' : L.fmtIn(d); };

    el.innerHTML = `
      <div class="mobile-top">
        <a class="mobile-brand" href="#home" aria-label="Polly"><img src="logo-256.png" alt="" width="30" height="30"><span class="brand-name">Polly</span></a>
        <span class="mobile-streak ${L.dayActive(L.today()) ? 'today' : ''}" title="Дней подряд">${L.icon('flame', 16)}<b>${streak}</b></span>
        <span class="grow"></span>
        <a class="icon-btn mobile-gear" href="#settings" title="Настройки" aria-label="Настройки">${L.icon('settings', 20)}</a>
      </div>
      <header class="page-head"><div><h1>${greeting()}! 👋</h1><p class="sub">${L.esc(dateStr)}${L.sync.enabled() ? ` · ☁ ${L.esc(L.sync.label())}` : ''}</p></div></header>

      ${L.isFileCopy() ? `
      <div class="banner" style="border-color:color-mix(in srgb, var(--warn) 55%, var(--border))">
        <div class="banner-ico" style="color:var(--warn);background:color-mix(in srgb, var(--warn) 14%, transparent)">⚠️</div>
        <div class="grow"><b>Это версия из файла — она не синхронизируется с телефоном.</b>
          <div class="hint">Записей здесь: <b>${L.state.notes.length}</b>. Чтобы перенести их на сайт и в iPhone: 1) нажми «Скачать копию»; 2) открой сайт → Настройки → Данные → «Восстановить из копии» и выбери скачанный файл. Дальше пользуйся только сайтом.</div>
        </div>
        <button type="button" class="btn primary" data-export>${L.icon('download')}Скачать копию</button>
        <a class="btn" href="${L.SITE_URL}#settings" target="_blank" rel="noopener">Открыть сайт</a>
      </div>` : ''}

      ${soon.map((x) => `
      <a class="banner tx-soon cat-${x.cat}" href="#texts?id=${encodeURIComponent(x.id)}">
        <div class="banner-ico">${L.TEXT_CATS[x.cat].emoji}</div>
        <div class="grow"><b>${L.esc(L.textTitle(x))}</b><div class="hint">${L.TEXT_CATS[x.cat].name} ${L.esc(soonWhen(x))} — прогони текст ещё раз${x.reads ? ` (уже ${x.reads}×)` : ''}</div></div>
        <span class="btn primary sm">Повторить</span>
      </a>`).join('')}

      ${L.ai.ready() ? '' : `
      <div class="banner">
        <div class="banner-ico">${L.icon('sparkles', 22)}</div>
        <div class="grow"><b>Подключи бесплатный ИИ — Gemini</b><div class="hint">Нужен для перевода с разбором и для репетитора. Займёт 2 минуты.</div></div>
        <a class="btn primary" href="#settings">Подключить</a>
      </div>`}

      <div class="grid">
        <div class="card">
          <div class="row"><span class="flame-box">${L.icon('flame', 26)}</span>
            <div><div class="big-num">${streak}</div><div class="hint">${L.plural(streak, ['день', 'дня', 'дней'])} подряд</div></div>
          </div>
          <div class="week">${weekDots()}</div>
          <p class="hint" style="margin:0">${streak ? 'Не прерывай серию — хватит 5 минут в день.' : 'Позанимайся сегодня — и начнётся серия.'}</p>
        </div>

        <div class="card">
          <h2>${L.icon('cards')} Карточки на сегодня</h2>
          <div class="due-list">
            ${langs.map((l) => `<div class="due-row">${L.badge(l)}<span class="grow">${L.LANGS[l].name}</span><span class="hint">${t.c[l].fresh ? `${t.c[l].fresh} нов.` : ''}</span><b>${t.c[l].due}</b></div>`).join('') || '<p class="hint">Выбери языки в Настройках.</p>'}
          </div>
          <a class="btn ${todayCards ? 'primary' : ''} full" href="#review">${todayCards ? `Повторить · ${todayCards}` : t.tomorrow ? `На сегодня всё 🎉 Завтра: ${t.tomorrow}` : 'Открыть карточки'}</a>
        </div>

        <div class="card">
          <h2>${L.icon('star')} Фраза дня</h2>
          ${p ? L.noteLangs(p).map((l) => `<div class="line">${L.badge(l)}<span class="txt" lang="${l}">${L.esc(p.t[l])}</span><button class="icon-btn" data-speak-note="${p.id}" data-lang="${l}" title="Озвучить">${L.icon('speaker', 16)}</button></div>`).join('')
            : '<p class="hint">Здесь каждый день будет фраза из твоего блокнота. Добавь первые фразы — через переводчик или быструю запись.</p>'}
        </div>

        <div class="card">
          <h2>${L.icon('notes')} Мой прогресс</h2>
          <div class="stat-grid">
            <div class="stat"><b>${L.state.notes.length}</b><span>записей в блокноте</span></div>
            <div class="stat"><b>${day.reviews || 0}</b><span>карточек сегодня</span></div>
            ${L.LEARN.map((l) => `<div class="stat"><b>${per[l]}</b><span>${L.badge(l)} фраз</span></div>`).join('')}
          </div>
        </div>
      </div>

      <div class="quick-actions">
        <a class="qa" href="#translate"><span class="qa-ico">${L.icon('translate', 20)}</span><span>Перевести<small>RU ⇄ DE · EN · PL</small></span></a>
        <a class="qa" href="#notes" data-capture><span class="qa-ico">${L.icon('edit', 20)}</span><span>Быстрая запись<small>как в Телеге</small></span></a>
        <a class="qa" href="#tutor"><span class="qa-ico">${L.icon('chat', 20)}</span><span>Задание от репетитора<small>${L.badge(s.tutorLang)} уровень ${L.esc(s.levels[s.tutorLang] || '')}</small></span></a>
        <a class="qa" href="#texts"><span class="qa-ico">${L.icon('text', 20)}</span><span>Тексты для зубрёжки<small>${L.state.texts.length ? `${L.state.texts.length} ${L.plural(L.state.texts.length, ['текст', 'текста', 'текстов'])}` : 'собеседования, встречи'}</small></span></a>
      </div>

      <div class="home-quote" data-wisdom="compact"></div>`;
    L.wisdom.refresh();

    const cap = el.querySelector('[data-capture]');
    if (cap) cap.addEventListener('click', () => { L.focusCapture = true; });
    const exp = el.querySelector('[data-export]');
    if (exp) exp.addEventListener('click', () => L.exportBackup());
  }

  L.views.home = {
    mount: (root) => {
      el = root;
      L.on('sync', () => { if (!el.hidden) show(); });
    },
    show,
  };
})();

/* ===== js/view-translate.js ===== */
/* Lingua · Переводчик: одна фраза → сразу все языки, с разбором от ИИ и сохранением в блокнот */
(function () {
  'use strict';
  const L = window.L;
  const GENDER = { m: 'м.р.', f: 'ж.р.', n: 'ср.р.', pl: 'мн.ч.' };
  let el, ta, out, hist, goBtn;
  let current = null;
  let busy = false;

  const gtUrl = (text, from, to) =>
    `https://translate.google.com/?sl=${L.LANGS[from] ? from : 'auto'}&tl=${to || 'en'}&text=${encodeURIComponent(text || '')}&op=translate`;

  function mount(root) {
    el = root;
    const s = L.state.settings;
    el.innerHTML = `
      <header class="page-head"><div><h1>Переводчик</h1><p class="sub">Пиши на любом из 4 языков — получишь сразу все переводы.</p></div></header>
      <div class="card tr-input">
        <div class="row tr-top">
          <span class="label">Язык текста</span>
          <div class="seg" id="trSrc">${['auto'].concat(L.ALL).map((l) => `<button type="button" data-src="${l}" class="${s.trSource === l ? 'on' : ''}">${l === 'auto' ? 'Авто' : L.LANGS[l].short}</button>`).join('')}</div>
        </div>
        <textarea class="textarea" id="trText" rows="3" spellcheck="true" placeholder="Например: «Эта новая квартира очень большая, но её маленькая кухня довольно старая»"></textarea>
        <div class="tr-bar">
          <div class="row" id="trTargets"><span class="label">Перевести на</span>${L.ALL.map((l) => `<button type="button" class="chip lang ${s.trTargets[l] ? 'on' : ''}" data-tgt="${l}" title="${L.LANGS[l].name}">${L.badge(l)}</button>`).join('')}</div>
          <div class="row">
            <button type="button" class="btn ghost" id="trClear">Очистить</button>
            <button type="button" class="btn primary" id="trGo">${L.icon('translate')}Перевести <kbd>Ctrl+Enter</kbd></button>
          </div>
        </div>
      </div>
      <div id="trOut"></div>
      <div class="card" id="trHist" style="margin-top:14px" hidden></div>`;
    ta = L.$('#trText', el);
    out = L.$('#trOut', el);
    hist = L.$('#trHist', el);
    goBtn = L.$('#trGo', el);
    L.autosize(ta);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    });
    goBtn.addEventListener('click', run);
    L.$('#trClear', el).addEventListener('click', () => {
      ta.value = '';
      ta.dispatchEvent(new Event('input'));
      current = null;
      out.innerHTML = '';
      ta.focus();
    });
    L.$('#trSrc', el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-src]');
      if (!b) return;
      s.trSource = b.dataset.src;
      L.saveSettings();
      L.$$('#trSrc button', el).forEach((x) => x.classList.toggle('on', x === b));
    });
    L.$('#trTargets', el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-tgt]');
      if (!b) return;
      const l = b.dataset.tgt;
      s.trTargets[l] = !s.trTargets[l];
      L.saveSettings();
      b.classList.toggle('on', s.trTargets[l]);
    });
    out.addEventListener('click', onOutClick);
    hist.addEventListener('click', onHistClick);
  }

  function show() {
    renderHistory();
    if (L.finePointer()) setTimeout(() => ta.focus(), 60);
  }

  /* ---------- Перевод ---------- */
  async function run() {
    const text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    if (busy) return;
    const s = L.state.settings;
    let from = s.trSource === 'auto' ? L.detectLang(text) : s.trSource;
    if (s.trSource === 'auto' && L.bt.supported()) {
      const d = await L.bt.detect(text);
      if (d) from = d;
    }
    let targets = L.ALL.filter((l) => s.trTargets[l] && l !== from);
    if (!targets.length) targets = L.ALL.filter((l) => l !== from);
    const useBrowser = s.translateEngine !== 'ai' && L.bt.supported();
    const useAI = s.translateEngine !== 'browser' && L.ai.ready();
    if (!useBrowser && !useAI) { renderNoEngine(text, from, targets[0]); return; }

    setBusy(true, targets);
    try {
      let res = null;
      if (useBrowser) {
        try { res = await browserTranslate(text, from, targets); }
        catch (e) {
          console.warn('Lingua: переводчик браузера не справился', e);
          if (!useAI) throw new Error('Встроенный переводчик браузера не справился с этой парой языков. Подключи Gemini в Настройках — он переведёт всё.');
        }
      }
      if (!res) {
        let aiTargets = targets;
        if (s.trSource === 'auto') {
          aiTargets = L.ALL.filter((l) => s.trTargets[l]);
          if (!aiTargets.length) aiTargets = L.ALL.slice();
        }
        res = await aiTranslate(text, s.trSource === 'auto' ? 'auto' : from, aiTargets);
      }
      current = Object.assign({ text }, res);
      render();
      pushHistory();
      L.bump('translated');
    } catch (e) {
      if (e.name !== 'AbortError') renderError(e);
    } finally {
      setBusy(false);
    }
  }

  async function browserTranslate(text, from, targets) {
    if (!L.LANGS[from]) throw new Error('unknown-source');
    const items = [];
    for (const to of targets) {
      const t = await L.bt.translate(text, from, to, (p) => {
        const pr = L.$('#trProgress', out);
        if (pr) pr.textContent = `Браузер скачивает языковую модель… ${Math.round((p || 0) * 100)}%`;
      });
      items.push({ lang: to, text: String(t || '').trim(), alt: '', note: '', words: [] });
    }
    return { detected: from, items, engine: 'browser' };
  }
  async function aiTranslate(text, from, targets) {
    const r = await L.ai.translate({ text, from, targets });
    if (!r.items.length) throw new Error('ИИ не вернул перевод. Попробуй ещё раз.');
    return { detected: r.detected, items: r.items, engine: 'ai' };
  }

  function setBusy(on, targets) {
    busy = on;
    goBtn.disabled = on;
    goBtn.innerHTML = on ? '<span class="spin"></span>Перевожу…' : `${L.icon('translate')}Перевести <kbd>Ctrl+Enter</kbd>`;
    if (on) {
      out.innerHTML = `<div class="tr-meta"><span id="trProgress">Перевожу…</span></div>
        <div class="tr-results">${targets.map((l) => `<div class="card tr-card ${l}"><div class="tr-head">${L.badge(l)}<span>${L.LANGS[l].name}</span></div><div class="skeleton"></div><div class="skeleton short"></div></div>`).join('')}</div>`;
    }
  }

  /* ---------- Отрисовка ---------- */
  function render() {
    if (!current) { out.innerHTML = ''; return; }
    const { detected, items, engine, text } = current;
    const canExplain = engine === 'browser' && L.ai.ready();
    out.innerHTML = `
      <div class="tr-meta">
        <span class="row" style="gap:6px">Текст: ${L.badge(detected) || 'другой язык'}</span>
        <span>· ${engine === 'browser' ? 'переводчик браузера' : 'ИИ ' + L.esc(L.ai.name())}</span>
        <span class="grow"></span>
        ${canExplain ? `<button type="button" class="btn sm" data-act="explain">${L.icon('sparkles', 15)}Разбор от ИИ</button>` : ''}
        <a class="btn sm ghost" target="_blank" rel="noopener" href="${L.esc(gtUrl(text, detected, items[0] && items[0].lang))}">${L.icon('external', 15)}Google</a>
        <button type="button" class="btn sm primary" data-act="save">${L.icon('star', 15)}В блокнот</button>
      </div>
      <div class="tr-results">${items.map(cardHTML).join('')}</div>`;
  }
  function cardHTML(it, i) {
    return `<div class="card tr-card ${it.lang}">
      <div class="tr-head">${L.badge(it.lang)}<span>${L.LANGS[it.lang].name}</span><span class="grow"></span>
        <button type="button" class="icon-btn" data-act="say" data-i="${i}" title="Озвучить">${L.icon('speaker')}</button>
        <button type="button" class="icon-btn txt" data-act="slow" data-i="${i}" title="Медленно">0.7×</button>
        <button type="button" class="icon-btn" data-act="copy" data-i="${i}" title="Копировать">${L.icon('copy')}</button>
      </div>
      <div class="tr-text" lang="${it.lang}">${L.esc(it.text)}</div>
      ${it.alt ? `<div class="tr-alt">Ещё можно: <span lang="${it.lang}">${L.esc(it.alt)}</span></div>` : ''}
      ${it.note ? `<div class="tr-note">💡 ${L.esc(it.note)}</div>` : ''}
      ${it.words && it.words.length ? `<div class="words">${it.words.map((w, j) => `<button type="button" class="word" data-act="word" data-i="${i}" data-j="${j}" title="Добавить слово в блокнот">${w.gender ? `<span class="g g-${w.gender}">${GENDER[w.gender]}</span>` : ''}<span lang="${it.lang}">${L.esc(w.base)}</span><span class="hint">— ${L.esc(w.ru)}</span>${L.icon('plus', 14)}</button>`).join('')}</div>` : ''}
    </div>`;
  }
  function renderError(e) {
    out.innerHTML = `<div class="card notice bad" style="margin-top:14px">
      <b>Не получилось перевести.</b>
      <p>${L.esc(e.message || String(e))}</p>
      <div class="row">
        ${e.needSetup ? '<a class="btn primary" href="#settings">Открыть настройки</a>' : '<button type="button" class="btn" data-act="retry">Ещё раз</button>'}
        <a class="btn ghost" target="_blank" rel="noopener" href="${L.esc(gtUrl(ta.value.trim(), 'auto', 'en'))}">${L.icon('external', 15)}Открыть в Google Переводчике</a>
      </div>
    </div>`;
  }
  function renderNoEngine(text, from, to) {
    out.innerHTML = `<div class="card notice" style="margin-top:14px">
      <b>Нужен переводчик</b>
      <p>В этом браузере нет встроенного переводчика, а ИИ ещё не подключён. Подключи бесплатный Gemini — это 2 минуты.</p>
      <div class="row">
        <a class="btn primary" href="#settings">Подключить Gemini</a>
        <a class="btn" target="_blank" rel="noopener" href="${L.esc(gtUrl(text, from, to))}">${L.icon('external', 15)}Открыть в Google Переводчике</a>
      </div>
    </div>`;
  }

  /* ---------- Действия ---------- */
  function onOutClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'retry') { run(); return; }
    if (!current) return;
    const it = current.items[Number(b.dataset.i)];
    if (act === 'say' && it) L.speech.speak(it.text, it.lang, { btn: b });
    else if (act === 'slow' && it) L.speech.speak(it.text, it.lang, { btn: b, slow: true });
    else if (act === 'copy' && it) L.copy(it.text);
    else if (act === 'save') save(b);
    else if (act === 'explain') explain(b);
    else if (act === 'word' && it) addWord(it, it.words[Number(b.dataset.j)], b);
  }

  async function explain(b) {
    if (busy || !current) return;
    b.disabled = true;
    b.innerHTML = '<span class="spin"></span>Разбираю…';
    try {
      const r = await aiTranslate(current.text, current.detected, current.items.map((i) => i.lang));
      current = Object.assign({ text: current.text }, r);
      render();
      pushHistory();
    } catch (e) {
      L.toast(e.message, 'error', 7000);
      b.disabled = false;
      b.innerHTML = `${L.icon('sparkles', 15)}Разбор от ИИ`;
    }
  }

  function save(b, force) {
    const t = {};
    if (L.LANGS[current.detected]) t[current.detected] = current.text;
    current.items.forEach((it) => { t[it.lang] = it.text; });
    if (!force && L.textIndex().has(L.normText(current.text))) {
      L.toast('Эта фраза уже есть в блокноте.', 'info', 5000, { label: 'Сохранить ещё раз', onClick: () => save(b, true) });
      return;
    }
    const note = current.items.filter((it) => it.note).map((it) => `${L.LANGS[it.lang].short}: ${it.note}`).join('\n');
    L.addNote({ t, note, src: 'translator' });
    b.disabled = true;
    b.innerHTML = `${L.icon('check', 15)}В блокноте`;
    L.toast('Сохранено в блокнот ⭐', 'ok', 3500, { label: 'Открыть', onClick: () => { location.hash = '#notes'; } });
  }

  function addWord(it, w, b) {
    if (!w || b.classList.contains('added')) return;
    const t = { [it.lang]: w.base || w.word };
    if (w.ru) t.ru = w.ru;
    const parts = [];
    if (w.gender) parts.push(`Род: ${GENDER[w.gender]}`);
    if (w.word && w.word !== w.base) parts.push(`в тексте: ${w.word}`);
    L.addNote({ t, note: parts.join(' · '), tags: ['слово'], src: 'translator' });
    b.classList.add('added');
    L.toast(`«${w.base}» — в блокноте`, 'ok', 2000);
  }

  /* ---------- История ---------- */
  function pushHistory() {
    const h = L.state.history;
    const entry = { text: current.text, detected: current.detected, items: current.items, engine: current.engine, at: new Date().toISOString() };
    const i = h.findIndex((x) => x.text === entry.text);
    if (i >= 0) h.splice(i, 1);
    h.unshift(entry);
    if (h.length > 30) h.length = 30;
    L.saveHistory();
    renderHistory();
  }
  function renderHistory() {
    const h = L.state.history;
    hist.hidden = !h.length;
    if (!h.length) return;
    hist.innerHTML = `
      <div class="row between"><h2 style="margin:0">Недавние переводы</h2><button type="button" class="btn sm ghost" data-h="clear">Очистить</button></div>
      <div class="hist-list" style="margin-top:8px">${h.slice(0, 8).map((x, i) => `<button type="button" class="hist-item" data-h="${i}">${L.badge(x.detected)}<span class="ellipsis">${L.esc(x.text)}</span><span class="hint nowrap">→ ${x.items.map((it) => L.LANGS[it.lang].short).join(' · ')}</span></button>`).join('')}</div>`;
  }
  function onHistClick(e) {
    const b = e.target.closest('[data-h]');
    if (!b) return;
    if (b.dataset.h === 'clear') {
      L.state.history = [];
      L.saveHistory();
      renderHistory();
      return;
    }
    const x = L.state.history[Number(b.dataset.h)];
    if (!x) return;
    ta.value = x.text;
    ta.dispatchEvent(new Event('input'));
    current = { text: x.text, detected: x.detected, items: x.items, engine: x.engine };
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  L.views.translate = { mount, show };
})();

/* ===== js/view-notes.js ===== */
/* Lingua · Блокнот: быстрая запись как в Телеге, поиск, метки, «дополнить переводы», импорт из Telegram */
(function () {
  'use strict';
  const L = window.L;
  const SRC = { translator: 'из переводчика', quick: 'быстрая запись', telegram: 'из Телеги', tutor: 'от репетитора' };
  const state = { q: '', f: 'all', tag: '', limit: 60 };
  let el, list, capTa, capPrev, moreBtn, fitCap;

  function mount(root) {
    el = root;
    el.innerHTML = `
      <header class="page-head">
        <div><h1>Блокнот</h1><p class="sub" id="nCount"></p></div>
        <span class="grow"></span>
        <div class="row">
          <button type="button" class="btn" id="nImport">${L.icon('upload')}Импорт из Телеги</button>
          <button type="button" class="btn primary" id="nNew">${L.icon('plus')}Новая запись</button>
        </div>
      </header>
      <div class="card capture-card">
        <div class="capture">
          <textarea class="textarea" id="cap" rows="1" spellcheck="true" placeholder="Быстрая запись, как в Телеге: каждая строка — свой язык. Например:&#10;I tend to put off important tasks.&#10;Ich neige dazu, wichtige Aufgaben aufzuschieben."></textarea>
          <button type="button" class="send-btn" id="capSend" title="Сохранить (Enter)" aria-label="Сохранить">${L.icon('send', 20)}</button>
        </div>
        <div class="cap-foot"><div class="cap-preview" id="capPrev"></div><span class="hint">Enter — сохранить · Shift+Enter — новая строка · язык строки определится сам</span></div>
      </div>
      <div class="toolbar">
        <label class="search">${L.icon('search')}<input class="input" id="nSearch" type="search" placeholder="Поиск по всем языкам и комментариям…" autocomplete="off"></label>
        <div class="filters" id="nFilters"></div>
      </div>
      <div class="bulk" id="nBulk"></div>
      <div class="notes-list" id="nList"></div>
      <div class="center"><button type="button" class="btn" id="nMore" hidden>Показать ещё</button></div>`;

    list = L.$('#nList', el);
    capTa = L.$('#cap', el);
    capPrev = L.$('#capPrev', el);
    moreBtn = L.$('#nMore', el);
    fitCap = L.autosize(capTa);

    capTa.addEventListener('input', previewCapture);
    capTa.addEventListener('keydown', (e) => {
      // на телефоне Enter — новая строка, сохранение — кнопкой
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && L.finePointer()) { e.preventDefault(); saveCapture(); }
    });
    if (!L.finePointer()) {
      capTa.placeholder = 'Быстрая запись: каждая строка — свой язык. Сохранить — кнопкой ↑';
      L.$('.cap-foot .hint', el).textContent = 'Язык каждой строки определится сам';
    }
    L.$('#capSend', el).addEventListener('click', saveCapture);
    L.$('#nNew', el).addEventListener('click', () => L.editNote(null));
    L.$('#nImport', el).addEventListener('click', () => L.importTelegram());
    L.$('#nSearch', el).addEventListener('input', (e) => { state.q = e.target.value; state.limit = 60; render(); });
    L.$('#nFilters', el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      state.f = b.dataset.f;
      state.limit = 60;
      render();
    });
    L.$('#nFilters', el).addEventListener('change', (e) => {
      if (e.target.id === 'nTag') { state.tag = e.target.value; state.limit = 60; render(); }
    });
    moreBtn.addEventListener('click', () => { state.limit += 60; render(); });
    list.addEventListener('click', onListClick);
    L.$('#nBulk', el).addEventListener('click', (e) => { if (e.target.closest('[data-bulk]')) L.fillMissingDialog(filtered()); });

    L.on('notes', () => { if (!el.hidden) render(); });
  }

  function show() {
    render();
    if (L.focusCapture) {
      L.focusCapture = false;
      setTimeout(() => capTa.focus(), 60);
    }
  }

  /* ---------- Быстрая запись ---------- */
  function previewCapture() {
    const p = L.parseCapture(capTa.value);
    capPrev.innerHTML = p.langs.map((l) => `<span class="chip">${L.badge(l)}<span class="ellipsis" style="max-width:220px">${L.esc(p.t[l].split('\n')[0])}</span></span>`).join('');
  }
  function saveCapture() {
    const text = capTa.value.trim();
    if (!text) { capTa.focus(); return; }
    const p = L.parseCapture(text);
    if (!p.langs.length) return;
    const n = L.addNote({ t: p.t, src: 'quick' });
    capTa.value = '';
    fitCap();
    previewCapture();
    const miss = L.needLangs().filter((l) => !n.t[l]);
    const langs = p.langs.map((l) => L.LANGS[l].short).join(' + ');
    if (miss.length && L.ai.ready()) {
      L.toast(`Записано: ${langs}`, 'ok', 6000, { label: `✨ Дополнить ${miss.map((l) => L.LANGS[l].short).join(', ')}`, onClick: () => fillOne(n.id) });
    } else {
      L.toast(`Записано: ${langs}`, 'ok', 2500);
    }
  }

  /* ---------- Список ---------- */
  function filtered() {
    const q = L.normText(state.q);
    const need = L.needLangs();
    return L.state.notes
      .filter((n) => {
        if (state.f === 'missing') { if (!need.some((l) => !n.t[l])) return false; }
        else if (state.f !== 'all' && !n.t[state.f]) return false;
        if (state.tag && !n.tags.includes(state.tag)) return false;
        if (q) {
          const hay = L.normText(L.ALL.map((l) => n.t[l]).join(' ') + ' ' + n.note + ' ' + n.tags.join(' '));
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')));
  }

  function hl(text) {
    const q = state.q.trim();
    const s = String(text || '');
    if (!q) return L.esc(s);
    const low = s.toLowerCase(), ql = q.toLowerCase();
    let out = '', i = 0, k;
    while ((k = low.indexOf(ql, i)) >= 0) {
      out += L.esc(s.slice(i, k)) + '<mark>' + L.esc(s.slice(k, k + q.length)) + '</mark>';
      i = k + q.length;
    }
    return out + L.esc(s.slice(i));
  }

  function noteHTML(n) {
    const langs = L.noteLangs(n);
    const miss = L.needLangs().filter((l) => !n.t[l]);
    const cards = L.srs.langsOf(n).filter((l) => n.srs && n.srs[l]);
    return `<article class="note" data-id="${n.id}">
      <div class="note-lines">
        ${langs.map((l) => `<div class="line">${L.badge(l)}<span class="txt" lang="${l}">${hl(n.t[l])}</span><button type="button" class="icon-btn" data-speak-note="${n.id}" data-lang="${l}" title="Озвучить">${L.icon('speaker', 16)}</button></div>`).join('')}
        ${langs.length ? '' : '<div class="hint">Только комментарий</div>'}
      </div>
      ${n.note ? `<div class="note-comment">${hl(n.note)}</div>` : ''}
      <footer class="note-foot">
        ${n.tags.map((t) => `<button type="button" class="tag" data-tag="${L.esc(t)}">#${L.esc(t)}</button>`).join('')}
        <span>${L.esc(L.fmtDate(n.created))}${SRC[n.src] ? ' · ' + SRC[n.src] : ''}</span>
        ${cards.map((l) => `<span class="lvl-pill" title="Карточка ${L.LANGS[l].short}: ступень ${n.srs[l].lvl} из ${L.srs.MAX}, повтор ${L.fmtIn(L.daysUntil(n.srs[l].due))}">${L.LANGS[l].short} · ${n.srs[l].lvl}</span>`).join('')}
        <span class="grow"></span>
        ${miss.length && langs.length ? `<button type="button" class="btn sm ghost missing" data-act="fill" title="Дополнить переводы через ИИ">${L.icon('sparkles', 15)}нет ${miss.map((l) => L.LANGS[l].short).join(', ')}</button>` : ''}
        <button type="button" class="icon-btn" data-act="edit" title="Изменить">${L.icon('edit', 16)}</button>
        <button type="button" class="icon-btn" data-act="del" title="Удалить">${L.icon('trash', 16)}</button>
      </footer>
    </article>`;
  }

  function render() {
    const all = L.state.notes;
    const items = filtered();
    const tags = [...new Set(all.flatMap((n) => n.tags))].sort();
    if (state.tag && !tags.includes(state.tag)) state.tag = '';
    const need = L.needLangs();
    const missingCount = all.filter((n) => L.noteLangs(n).length && need.some((l) => !n.t[l])).length;
    L.$('#nCount', el).textContent = all.length ? `${all.length} ${L.plural(all.length, ['запись', 'записи', 'записей'])}` : 'Пока пусто';
    const chip = (f, label) => `<button type="button" class="chip ${state.f === f ? 'on' : ''}" data-f="${f}">${label}</button>`;
    L.$('#nFilters', el).innerHTML =
      chip('all', 'Все') + L.LEARN.map((l) => chip(l, L.badge(l))).join('') +
      (missingCount ? chip('missing', `Без перевода · ${missingCount}`) : '') +
      (tags.length ? `<select class="select sm" id="nTag" aria-label="Метка"><option value="">Все метки</option>${tags.map((t) => `<option value="${L.esc(t)}" ${state.tag === t ? 'selected' : ''}>#${L.esc(t)}</option>`).join('')}</select>` : '');
    const toFill = items.filter((n) => L.noteLangs(n).length && need.some((l) => !n.t[l]));
    L.$('#nBulk', el).innerHTML = state.f === 'missing' && toFill.length && L.ai.ready()
      ? `<div class="notice row between"><span>Дополнить переводы для <b>${toFill.length}</b> ${L.plural(toFill.length, ['записи', 'записей', 'записей'])} разом — ИИ сделает это пачками по 8.</span><button type="button" class="btn sm primary" data-bulk>${L.icon('sparkles', 15)}Дополнить все</button></div>`
      : '';

    if (!all.length) {
      list.innerHTML = `<div class="card empty"><div class="big">📒</div><h2>Блокнот пуст</h2><p>Пиши фразы в поле выше — как в «Избранном» Телеги.<br>Или перенеси старые заметки: кнопка «Импорт из Телеги».</p></div>`;
      moreBtn.hidden = true;
      return;
    }
    if (!items.length) {
      list.innerHTML = '<div class="card empty"><div class="big">🔎</div><p>Ничего не нашлось.</p></div>';
      moreBtn.hidden = true;
      return;
    }
    list.innerHTML = items.slice(0, state.limit).map(noteHTML).join('');
    moreBtn.hidden = items.length <= state.limit;
    if (!moreBtn.hidden) moreBtn.textContent = `Показать ещё (${items.length - state.limit})`;
  }

  function onListClick(e) {
    const tagBtn = e.target.closest('[data-tag]');
    if (tagBtn) { state.tag = tagBtn.dataset.tag; render(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const card = b.closest('[data-id]');
    const id = card && card.dataset.id;
    const n = L.noteById(id);
    if (!n) return;
    if (b.dataset.act === 'edit') L.editNote(n);
    else if (b.dataset.act === 'del') {
      const removed = L.deleteNote(id);
      L.toast('Запись удалена', 'info', 6000, { label: 'Вернуть', onClick: () => L.restoreNote(removed) });
    } else if (b.dataset.act === 'fill') fillOne(id, b);
  }

  /* ---------- Дополнить переводы ---------- */
  function needAI() {
    L.toast('Для этого нужен ИИ. Подключи бесплатный Gemini в Настройках.', 'error', 6000, { label: 'Открыть', onClick: () => { location.hash = '#settings'; } });
  }
  const have = (t) => { const o = {}; L.ALL.forEach((l) => { if (t[l]) o[l] = t[l]; }); return o; };

  async function fillOne(id, btn) {
    if (!L.ai.ready()) { needAI(); return; }
    const n = L.noteById(id);
    if (!n) return;
    const need = L.needLangs().filter((l) => !n.t[l]);
    if (!need.length) return;
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span>ИИ переводит…'; }
    try {
      const [r] = await L.ai.fill([{ have: have(n.t), need }]);
      if (!r || !Object.keys(r).length) throw new Error('ИИ не вернул перевод. Попробуй ещё раз.');
      L.updateNote(id, { t: r });
      L.toast(`Добавлено: ${Object.keys(r).map((l) => L.LANGS[l].short).join(', ')} ✨`, 'ok');
    } catch (e) {
      L.toast(e.message, 'error', 8000);
      if (btn && btn.isConnected) render();
    }
  }
  L.fillOne = fillOne;

  L.fillMissingDialog = function (notes) {
    if (!L.ai.ready()) { needAI(); return; }
    const pool = notes.filter((n) => L.noteLangs(n).length);
    const body = document.createElement('div');
    const langs = L.needLangs();
    body.innerHTML = `
      <p>Какие языки дописать в записи, где их нет?</p>
      <div class="row" style="margin-bottom:12px">${langs.map((l) => `<label class="check"><input type="checkbox" data-l="${l}" checked> ${L.badge(l)} ${L.LANGS[l].name}</label>`).join('')}</div>
      <p class="hint" data-est></p>`;
    const est = body.querySelector('[data-est]');
    const chosen = () => L.$$('[data-l]', body).filter((x) => x.checked).map((x) => x.dataset.l);
    const jobs = () => pool.map((n) => ({ id: n.id, have: have(n.t), need: chosen().filter((l) => !n.t[l]) })).filter((j) => j.need.length);
    const upd = () => {
      const j = jobs();
      est.textContent = `Записей: ${j.length}. Запросов к ИИ: ~${Math.ceil(j.length / 8)} (бесплатный лимит Gemini — несколько десятков в день).`;
    };
    body.addEventListener('change', upd);
    upd();
    L.modal({
      title: 'Дополнить переводы ✨',
      body,
      actions: [
        { label: 'Отмена' },
        { label: 'Начать', kind: 'primary', onClick: () => { const j = jobs(); if (!j.length) { L.toast('Нечего дополнять', 'info'); return; } runFill(j); } },
      ],
    });
  };

  async function runFill(jobs) {
    const body = document.createElement('div');
    body.innerHTML = `<p>Готово <b data-done>0</b> из ${jobs.length}</p><div class="progress"><i data-bar style="width:0%"></i></div><p class="hint" data-err></p>`;
    let stop = false;
    const m = L.modal({ title: 'ИИ дописывает переводы…', body, actions: [{ label: 'Остановить', onClick: () => { stop = true; } }], onClose: () => { stop = true; } });
    let done = 0, ok = 0;
    for (let i = 0; i < jobs.length && !stop; i += 8) {
      const batch = jobs.slice(i, i + 8);
      try {
        const res = await L.ai.fill(batch.map((b) => ({ have: b.have, need: b.need })));
        const now = new Date().toISOString();
        res.forEach((r, k) => {
          const n = L.noteById(batch[k].id);
          if (n && r && Object.keys(r).length) { n.t = L.cleanT(Object.assign({}, n.t, r)); n.updated = now; ok++; }
        });
        L.saveNotes();
      } catch (e) {
        body.querySelector('[data-err]').textContent = e.message;
        stop = true;
        L.toast(`Остановлено: ${e.message}`, 'error', 9000);
        break;
      }
      done += batch.length;
      body.querySelector('[data-done]').textContent = done;
      body.querySelector('[data-bar]').style.width = Math.round((100 * done) / jobs.length) + '%';
      if (i + 8 < jobs.length && !stop) await L.sleep(1500);
    }
    m.close();
    if (ok) L.toast(`Дополнено записей: ${ok} ✨`, 'ok', 5000);
  }

  /* ---------- Создание и правка записи ---------- */
  L.editNote = function (n, { title, src = 'manual', draft } = {}) {
    const isNew = !n || !n.id;
    const d = n || draft || { t: {}, note: '', tags: [] };
    const t = d.t || {};
    const body = document.createElement('div');
    const cards = !isNew ? L.srs.langsOf(n).filter((l) => n.srs && n.srs[l]) : [];
    body.innerHTML = `
      ${L.ALL.map((l) => `<label class="field"><span>${L.badge(l)} ${L.LANGS[l].name}</span><textarea class="textarea" rows="2" data-l="${l}" lang="${l}">${L.esc(t[l] || '')}</textarea></label>`).join('')}
      <label class="field"><span>Комментарий — правило, пример, откуда фраза</span><textarea class="textarea" rows="3" data-f="note">${L.esc(d.note || '')}</textarea></label>
      <label class="field"><span>Метки через запятую</span><input class="input" data-f="tags" value="${L.esc((d.tags || []).join(', '))}" placeholder="грамматика, работа, дисциплина"></label>
      ${cards.length ? `<div class="field"><span>Карточки</span>${cards.map((l) => `<div class="row" style="justify-content:space-between">${L.badge(l)}<span class="hint grow">ступень ${n.srs[l].lvl} из ${L.srs.MAX} · повтор ${L.fmtIn(L.daysUntil(n.srs[l].due))}</span><button type="button" class="btn sm ghost" data-reset="${l}">Начать заново</button></div>`).join('')}</div>` : ''}`;
    body.addEventListener('click', (e) => {
      const r = e.target.closest('[data-reset]');
      if (!r) return;
      L.srs.reset(n.id, r.dataset.reset);
      r.closest('.row').remove();
      L.toast('Карточка начнётся заново', 'ok', 2000);
    });
    const collect = () => {
      const tt = {};
      L.$$('[data-l]', body).forEach((x) => { tt[x.dataset.l] = x.value; });
      return { t: tt, note: L.$('[data-f=note]', body).value, tags: L.$('[data-f=tags]', body).value };
    };
    const actions = [];
    if (L.ai.ready()) {
      actions.push({
        html: `${L.icon('sparkles', 15)}Дополнить пустые`,
        keepOpen: true,
        onClick: async ({ button }) => {
          const v = collect();
          const filled = have(v.t);
          const need = L.ALL.filter((l) => !String(v.t[l] || '').trim());
          if (!Object.keys(filled).length) { L.toast('Сначала напиши фразу хотя бы на одном языке', 'info'); return; }
          if (!need.length) { L.toast('Все языки уже заполнены', 'info'); return; }
          button.disabled = true;
          button.innerHTML = '<span class="spin"></span>Перевожу…';
          try {
            const [r] = await L.ai.fill([{ have: filled, need }]);
            Object.keys(r || {}).forEach((l) => { const f = L.$(`[data-l="${l}"]`, body); if (f && !f.value.trim()) f.value = r[l]; });
          } catch (e) { L.toast(e.message, 'error', 8000); }
          button.disabled = false;
          button.innerHTML = `${L.icon('sparkles', 15)}Дополнить пустые`;
        },
      });
    }
    actions.push({ label: 'Отмена' });
    actions.push({
      label: 'Сохранить',
      kind: 'primary',
      onClick: () => {
        const v = collect();
        if (!Object.values(v.t).some((x) => x.trim()) && !v.note.trim()) { L.toast('Запись пустая', 'error'); return false; }
        if (isNew) L.addNote({ t: v.t, note: v.note, tags: v.tags, src });
        else L.updateNote(n.id, v);
        L.toast(isNew ? 'Записано в блокнот ⭐' : 'Сохранено', 'ok', 2000);
        return true;
      },
    });
    L.modal({ title: title || (isNew ? 'Новая запись' : 'Изменить запись'), body, actions });
  };

  /* ---------- Импорт из Telegram (Избранное → JSON) ---------- */
  const tgText = (t) => (typeof t === 'string' ? t : Array.isArray(t) ? t.map((x) => (typeof x === 'string' ? x : (x && x.text) || '')).join('') : '');
  function parseTelegram(json) {
    let msgs = json && json.messages;
    if (!msgs && json && json.chats && Array.isArray(json.chats.list)) {
      const saved = json.chats.list.find((c) => c.type === 'saved_messages') || json.chats.list[0];
      msgs = saved && saved.messages;
    }
    if (!Array.isArray(msgs)) return [];
    const idx = L.textIndex();
    const items = [];
    msgs.forEach((m) => {
      if (!m || m.type !== 'message') return;
      const text = tgText(m.text).trim();
      if (!text) return;
      const p = L.parseCapture(text);
      if (!p.langs.length) return;
      const dup = p.langs.some((l) => idx.has(L.normText(p.t[l])));
      items.push({ date: String(m.date || ''), t: p.t, langs: p.langs, dup, on: !dup });
    });
    items.reverse();
    items.forEach((it, i) => { it.i = i; });
    return items;
  }

  L.importTelegram = function () {
    const body = document.createElement('div');
    body.innerHTML = `
      <ol class="steps">
        <li>Открой <b>Telegram Desktop</b> на компьютере → чат <b>«Избранное»</b>.</li>
        <li>Нажми <b>⋮</b> вверху справа → <b>«Экспорт истории чата»</b>.</li>
        <li>Сними галочки с фото, видео и файлов. Формат — <b>«Машиночитаемый JSON»</b> → «Экспортировать».</li>
        <li>Выбери здесь файл <b>result.json</b> из папки экспорта. Файл никуда не отправляется — читается только этим браузером.</li>
      </ol>
      <label class="btn primary file-btn">${L.icon('upload')}Выбрать result.json<input type="file" accept=".json,application/json" hidden></label>
      <div data-area></div>`;
    const m = L.modal({ title: 'Импорт из Telegram', body, wide: true });
    body.querySelector('input[type=file]').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      let json;
      try { json = JSON.parse(await f.text()); }
      catch (err) { L.toast('Не получилось прочитать файл. Нужен result.json в формате JSON.', 'error', 7000); return; }
      const items = parseTelegram(json);
      if (!items.length) { L.toast('В файле не нашлось текстовых сообщений.', 'error', 6000); return; }
      body.querySelector('.steps').remove();
      body.querySelector('.file-btn').remove();
      preview(items, body.querySelector('[data-area]'), m);
    });
  };

  function preview(items, area, m) {
    let only2 = false, from = '';
    const visible = () => items.filter((it) => (!only2 || it.langs.length >= 2) && (!from || it.date.slice(0, 10) >= from));
    const draw = () => {
      const vis = visible();
      const sel = vis.filter((it) => it.on).length;
      area.innerHTML = `
        <div class="row imp-tools">
          <b>Сообщений: ${items.length}</b><span class="hint">уже в блокноте: ${items.filter((i) => i.dup).length}</span><span class="grow"></span>
          <label class="check"><input type="checkbox" data-x="only2" ${only2 ? 'checked' : ''}> только где 2+ языка</label>
          <label class="check">с даты <input type="date" class="input sm" data-x="from" value="${from}"></label>
          <button type="button" class="btn sm ghost" data-x="all">Отметить все</button>
          <button type="button" class="btn sm ghost" data-x="none">Снять все</button>
        </div>
        <div class="imp-list">${vis.slice(0, 600).map((it) => `
          <label class="imp-item ${it.dup ? 'dup' : ''}"><input type="checkbox" data-i="${it.i}" ${it.on ? 'checked' : ''}>
            <div class="grow">${it.langs.map((l) => `<div class="line sm">${L.badge(l)}<span class="txt">${L.esc(it.t[l])}</span></div>`).join('')}</div>
            <span class="hint nowrap">${L.esc(it.date.slice(0, 10))}${it.dup ? '<br>уже есть' : ''}</span>
          </label>`).join('')}${vis.length > 600 ? `<p class="hint" style="padding:10px 12px">…и ещё ${vis.length - 600} (импортируются тоже, если отмечены)</p>` : ''}</div>
        <div class="row between imp-foot">
          <span class="hint">Сними галочки с личного (пароли, адреса, ссылки) — это блокнот для языков.</span>
          <button type="button" class="btn primary" data-x="go" ${sel ? '' : 'disabled'}>Импортировать ${sel}</button>
        </div>`;
    };
    const updateGo = () => {
      const sel = visible().filter((it) => it.on).length;
      const go = area.querySelector('[data-x="go"]');
      if (go) { go.disabled = !sel; go.textContent = `Импортировать ${sel}`; }
    };
    area.addEventListener('change', (e) => {
      const x = e.target;
      if (x.dataset.i != null) { items[Number(x.dataset.i)].on = x.checked; updateGo(); }
      else if (x.dataset.x === 'only2') { only2 = x.checked; draw(); }
      else if (x.dataset.x === 'from') { from = x.value; draw(); }
    });
    area.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-x]');
      if (!b) return;
      const act = b.dataset.x;
      if (act === 'all') { visible().forEach((it) => { it.on = true; }); draw(); }
      else if (act === 'none') { visible().forEach((it) => { it.on = false; }); draw(); }
      else if (act === 'go') {
        const chosen = visible().filter((it) => it.on);
        const now = new Date().toISOString();
        const notes = chosen.map((it) => {
          const dt = new Date(it.date);
          return { id: L.uid(), created: isNaN(dt) ? now : dt.toISOString(), updated: now, t: L.cleanT(it.t), note: '', tags: ['telegram'], src: 'telegram', srs: {} };
        });
        L.state.notes.push(...notes);
        L.saveNotes();
        m.close();
        const need = L.needLangs();
        const miss = notes.filter((n) => need.some((l) => !n.t[l])).length;
        L.toast(`Импортировано: ${notes.length} ✅`, 'ok', 8000, miss && L.ai.ready()
          ? { label: `✨ Дополнить переводы (${miss})`, onClick: () => { L.notesFilter('missing'); L.fillMissingDialog(notes.map((n) => L.noteById(n.id)).filter(Boolean)); } }
          : undefined);
        if (location.hash !== '#notes') location.hash = '#notes';
      }
    });
    draw();
  }

  L.notesFilter = (f) => { state.f = f; state.limit = 60; if (el && !el.hidden) render(); };

  L.views.notes = { mount, show };
})();

/* ===== js/view-review.js ===== */
/* Lingua · Карточки: вспомни фразу на изучаемом языке, оцени себя — следующий показ через 1/3/7/21… дней */
(function () {
  'use strict';
  const L = window.L;
  const GRADES = ['Не помню', 'Трудно', 'Помню', 'Легко'];
  let el;
  let mode = 'start';
  let queue = [], pos = 0, done = 0, remembered = 0, revealed = false, current = null;
  let sessionLangs = null;
  let requeued = {};

  function mount(root) {
    el = root;
    document.addEventListener('keydown', onKey);
    el.addEventListener('click', onClick);
    el.addEventListener('change', (e) => {
      const x = e.target;
      if (x.dataset.l) {
        const set = new Set(sessionLangs);
        if (x.checked) set.add(x.dataset.l); else set.delete(x.dataset.l);
        sessionLangs = L.LEARN.filter((l) => set.has(l));
        renderStart();
      }
    });
  }
  function show() {
    if (mode === 'session' && pos < queue.length) renderCard();
    else { mode = 'start'; renderStart(); }
  }

  /* ---------- Стартовый экран ---------- */
  function renderStart() {
    const s = L.state.settings;
    const langs = L.LEARN.filter((l) => s.learn[l]);
    if (!sessionLangs) sessionLangs = langs.slice();
    sessionLangs = sessionLangs.filter((l) => langs.includes(l));
    const t = L.srs.dueTotal();
    const n = L.srs.buildQueue(sessionLangs).length;
    const lonely = L.state.notes.filter((x) => L.noteLangs(x).length === 1).length;
    const hasCards = L.LEARN.some((l) => t.c[l].total > 0);

    el.innerHTML = `
      <header class="page-head"><div><h1>Карточки</h1><p class="sub">Интервальное повторение: 1 → 3 → 7 → 21 → 45 дней…</p></div></header>
      <div class="card">
        <h2>Что повторяем</h2>
        <div class="review-langs">
          ${langs.map((l) => `<label class="rl ${sessionLangs.includes(l) ? 'on' : ''}"><input type="checkbox" data-l="${l}" ${sessionLangs.includes(l) ? 'checked' : ''}>${L.badge(l)}<span class="grow">${L.LANGS[l].name}</span><span><b>${t.c[l].due}</b> <span class="hint">к повтору</span></span><span class="hint nowrap">${t.c[l].fresh} нов.</span></label>`).join('') || '<p class="hint">Все языки выключены — включи их в Настройках.</p>'}
        </div>
        <div class="row between">
          <span class="hint">Новых в день: ${s.newPerDay}, сегодня осталось ${L.srs.newLeft()} · <a href="#settings">изменить</a></span>
          <button type="button" class="btn primary lg" data-act="start" ${n ? '' : 'disabled'}>${n ? `Начать · ${n}` : 'Нет карточек'}</button>
        </div>
      </div>
      ${n ? '' : hasCards
        ? `<div class="card empty"><div class="big">🎉</div><h2>На сегодня всё повторено</h2><p>${t.tomorrow ? `Завтра придут ${t.tomorrow} ${L.plural(t.tomorrow, ['карточка', 'карточки', 'карточек'])}.` : 'Добавляй новые фразы — они станут карточками.'}</p></div>`
        : `<div class="card empty"><div class="big">🃏</div><h2>Пока нет карточек</h2><p>Каждая фраза в блокноте, у которой есть перевод, становится карточкой.<br>Добавь фразы через <a href="#translate">переводчик</a> или <a href="#notes">быструю запись</a>.</p></div>`}
      ${lonely ? `<div class="card notice row between"><span>${lonely} ${L.plural(lonely, ['запись', 'записи', 'записей'])} на одном языке не ${lonely === 1 ? 'попадает' : 'попадают'} в карточки — нужен перевод.</span><button type="button" class="btn sm" data-act="lonely">${L.icon('sparkles', 15)}Дополнить</button></div>` : ''}
      <div class="card">
        <h2>Как это работает</h2>
        <ul class="clean">
          <li>Видишь фразу (обычно по-русски) — вспоминаешь её на изучаемом языке. Можно написать ответ — приложение сверит слова.</li>
          <li><b>Не помню</b> — карточка вернётся через пару карточек. <b>Трудно</b> — повтор пораньше.</li>
          <li><b>Помню</b> — следующий раз через 1 → 3 → 7 → 21 → 45 → 90 дней. <b>Легко</b> — через ступеньку.</li>
        </ul>
        <p class="hint" style="margin:0">Клавиши: <kbd>Enter</kbd> или <kbd>Пробел</kbd> — показать ответ, <kbd>1</kbd>–<kbd>4</kbd> — оценка.</p>
      </div>`;
  }

  /* ---------- Сессия ---------- */
  function start() {
    queue = L.srs.buildQueue(sessionLangs);
    pos = 0; done = 0; remembered = 0; requeued = {};
    if (!queue.length) { renderStart(); return; }
    mode = 'session';
    renderCard();
  }

  function lvlDots(lvl) {
    let h = '';
    for (let i = 1; i <= L.srs.MAX; i++) h += `<i class="${i <= lvl ? 'on' : ''}"></i>`;
    return `<span class="levels" title="Ступень ${lvl} из ${L.srs.MAX}">${h}</span>`;
  }

  function renderCard() {
    while (pos < queue.length) {
      const it = queue[pos];
      const n = L.noteById(it.id);
      if (n && n.t[it.l] && L.srs.promptLang(n, it.l)) break;
      queue.splice(pos, 1);
    }
    if (pos >= queue.length) { finish(); return; }
    const item = queue[pos];
    const n = L.noteById(item.id);
    const l = item.l;
    const pl = L.srs.promptLang(n, l);
    const c = L.srs.card(n, l);
    current = { item, n, l, pl };
    revealed = false;
    const left = queue.length - pos;
    el.innerHTML = `
      <div class="flash">
        <div class="row fc-top">
          <button type="button" class="btn sm ghost" data-act="exit">${L.icon('x', 15)}Закончить</button>
          <span class="grow"></span><span class="hint">Осталось: ${left}</span>
        </div>
        <div class="progress"><i style="width:${Math.round((100 * done) / (done + left))}%"></i></div>
        <div class="card fc">
          <div class="fc-meta">${c ? lvlDots(c.lvl) : '<span class="new-pill">новая</span>'}<span class="grow"></span>${L.badge(pl)}<span>→</span>${L.badge(l)}</div>
          <div class="fc-prompt"><span class="grow" lang="${pl}">${L.esc(n.t[pl])}</span><button type="button" class="icon-btn" data-speak-note="${n.id}" data-lang="${pl}" title="Озвучить">${L.icon('speaker')}</button></div>
          <div class="fc-ask">Как это будет на <b>${L.LANGS[l].prep}</b>?</div>
          <textarea class="textarea" id="rvAns" rows="2" lang="${l}" spellcheck="false" placeholder="Напиши ответ (по желанию) и нажми Enter"></textarea>
          <div id="rvReveal" style="margin-top:12px"><button type="button" class="btn primary lg full" data-act="reveal">Показать ответ</button></div>
        </div>
      </div>`;
    const ansEl = L.$('#rvAns', el);
    if (ansEl && L.finePointer()) ansEl.focus();
  }

  function reveal() {
    if (revealed || !current) return;
    revealed = true;
    const { n, l } = current;
    const ansEl = L.$('#rvAns', el);
    const ans = ansEl.value.trim();
    ansEl.readOnly = true;
    ansEl.blur();
    if (!ans) ansEl.hidden = true;
    const cmp = ans ? L.compareAnswer(ans, n.t[l]) : null;
    const box = L.$('#rvReveal', el);
    box.innerHTML = `
      <div class="fc-answer">
        <div class="row">${L.badge(l)}<span class="grow ans-text" lang="${l}">${cmp ? cmp.html : L.esc(n.t[l])}</span>
          <button type="button" class="icon-btn" data-speak-note="${n.id}" data-lang="${l}" id="rvSay" title="Озвучить">${L.icon('speaker')}</button>
          <button type="button" class="icon-btn txt" data-act="slow" title="Медленно">0.7×</button>
        </div>
        ${cmp ? `<div class="verdict ${cmp.score >= 90 ? 'ok' : cmp.score >= 60 ? 'mid' : 'bad'}">${cmp.perfect ? 'Идеально! ✅' : `Совпадение ${cmp.score}%`}${cmp.near ? ' · проверь буквы: ą ę ł ó ż / ä ö ü ß' : ''}</div>` : ''}
        ${n.note ? `<div class="note-comment">${L.esc(n.note)}</div>` : ''}
      </div>
      <div class="grades">${[0, 1, 2, 3].map((g) => `<button type="button" class="grade g${g}" data-g="${g}"><span>${GRADES[g]}</span><small>${g === 0 ? 'ещё раз' : L.fmtIn(L.srs.preview(n.id, l, g))}</small><kbd>${g + 1}</kbd></button>`).join('')}</div>`;
    if (L.state.settings.autoSpeak) L.speech.speak(n.t[l], l, { btn: L.$('#rvSay', el) });
  }

  function grade(g) {
    if (!revealed || !current) return;
    const { item } = current;
    L.srs.grade(item.id, item.l, g);
    done++;
    if (g > 0) remembered++;
    queue.splice(pos, 1);
    if (g === 0) {
      const key = item.id + ':' + item.l;
      requeued[key] = (requeued[key] || 0) + 1;
      if (requeued[key] <= 3) queue.splice(Math.min(queue.length, pos + 3), 0, item);
    }
    L.speech.stop();
    renderCard();
  }

  function finish() {
    mode = 'start';
    current = null;
    const st = L.streak();
    el.innerHTML = `
      <div class="flash"><div class="card done-card">
        <div class="big">🎉</div>
        <h2 style="justify-content:center;font-size:22px">Готово!</h2>
        <p>Ответов: <b>${done}</b>, из них «помню» и лучше — <b>${remembered}</b>.</p>
        <p class="hint">🔥 Серия: ${st} ${L.plural(st, ['день', 'дня', 'дней'])} подряд</p>
        <div class="row"><button type="button" class="btn" data-act="back">К карточкам</button><a class="btn primary" href="#home">На главную</a></div>
      </div></div>`;
  }

  /* ---------- Управление ---------- */
  function onClick(e) {
    const g = e.target.closest('[data-g]');
    if (g) { grade(Number(g.dataset.g)); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'start') start();
    else if (act === 'reveal') reveal();
    else if (act === 'slow' && current) L.speech.speak(current.n.t[current.l], current.l, { btn: b, slow: true });
    else if (act === 'exit' || act === 'back') { mode = 'start'; current = null; L.speech.stop(); renderStart(); }
    else if (act === 'lonely') {
      const notes = L.state.notes.filter((x) => L.noteLangs(x).length === 1);
      location.hash = '#notes';
      L.notesFilter('missing');
      if (L.fillMissingDialog) L.fillMissingDialog(notes);
    }
  }
  function onKey(e) {
    if (el.hidden || mode !== 'session' || !current) return;
    if (document.querySelector('.modal-backdrop')) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const inAnswer = e.target && e.target.id === 'rvAns' && !e.target.readOnly;
    if (!revealed) {
      if ((e.key === 'Enter' && !e.shiftKey && !e.isComposing) || (e.key === ' ' && !inAnswer)) {
        e.preventDefault();
        reveal();
      }
    } else if (/^[1-4]$/.test(e.key)) {
      e.preventDefault();
      grade(Number(e.key) - 1);
    }
  }

  L.views.review = { mount, show };
})();

/* ===== js/view-tutor.js ===== */
/* Polly · Репетитор: несколько чатов на каждый язык (список сбоку, как в ChatGPT), задания, разбор ошибок */
(function () {
  'use strict';
  const L = window.L;
  let el, msgsEl, ta, sendBtn, fitTa;
  let ctrl = null, streaming = false;
  let shown = { id: null, n: -1 }; // какой чат и сколько сообщений сейчас нарисовано
  const lang = () => (L.LEARN.includes(L.state.settings.tutorLang) ? L.state.settings.tutorLang : 'pl');

  /* ---------- Текущий чат ---------- */
  function cur() {
    const l = lang();
    const want = (L.state.settings.tutorThread || {})[l];
    if (want === 'new') return null;
    const t = want && L.threadById(want);
    if (t && t.lang === l) return t;
    return L.threadsOf(l)[0] || null; // по умолчанию — последний чат языка
  }
  function setCur(id) {
    const s = L.state.settings;
    if (!s.tutorThread || typeof s.tutorThread !== 'object') s.tutorThread = {};
    s.tutorThread[lang()] = id || 'new';
    L.saveSettings();
  }
  const busyToast = () => L.toast('Репетитор ещё отвечает — подожди или нажми ■', 'info', 3000);

  function mount(root) {
    el = root;
    el.innerHTML = `
      <header class="page-head tutor-head">
        <div><h1>Репетитор</h1><p class="sub" id="tuSub"></p></div>
        <span class="grow"></span>
        <div class="seg" id="tuLang">${L.LEARN.map((l) => `<button type="button" data-l="${l}">${L.badge(l)}<span class="name">${L.LANGS[l].name}</span></button>`).join('')}</div>
        <select class="select sm" id="tuLevel" aria-label="Уровень">${L.LEVELS.map((v) => `<option value="${v}">${v}</option>`).join('')}</select>
      </header>
      <div class="tutor-wrap">
        <aside class="threads" id="tuSide" aria-label="Чаты">
          <div class="threads-head">
            <b>Чаты</b><span class="hint" id="tuSideLang"></span>
            <span class="grow"></span>
            <button type="button" class="icon-btn threads-close" data-act="close-side" aria-label="Закрыть список чатов">${L.icon('x')}</button>
          </div>
          <button type="button" class="btn primary sm full" data-act="new">${L.icon('plus', 16)}Новый чат</button>
          <div class="threads-list" id="tuList"></div>
        </aside>
        <div class="threads-backdrop" data-act="close-side"></div>
        <div class="card tutor">
          <div class="chat-top">
            <button type="button" class="btn ghost sm side-btn" data-act="open-side" title="Список чатов">${L.icon('menu', 18)}Чаты <b id="tuCount"></b></button>
            <span class="chat-title ellipsis" id="tuTitle"></span>
            <button type="button" class="icon-btn" data-act="rename-cur" id="tuRen" title="Переименовать чат">${L.icon('edit', 16)}</button>
            <button type="button" class="icon-btn" data-act="delete-cur" id="tuDel" title="Удалить чат">${L.icon('trash', 16)}</button>
            <button type="button" class="icon-btn new-btn" data-act="new" title="Новый чат" aria-label="Новый чат">${L.icon('plus', 18)}</button>
          </div>
          <div class="msgs" id="tuMsgs" aria-live="polite"></div>
          <div class="quick" id="tuQuick">
            <button type="button" class="chip" data-q="task">🎯 Дай задание</button>
            <button type="button" class="chip" data-q="notes">📒 По моим записям</button>
            <button type="button" class="chip" data-q="talk">💬 Поговорим</button>
            <button type="button" class="chip" data-q="check">📝 Проверь мой текст</button>
            <button type="button" class="chip" data-q="rule">❓ Объясни правило</button>
          </div>
          <div class="composer">
            <textarea class="textarea" id="tuInput" rows="1" placeholder="Напиши ответ или вопрос…  (Enter — отправить, Shift+Enter — новая строка)"></textarea>
            <button type="button" class="send-btn" id="tuSend" title="Отправить" aria-label="Отправить">${L.icon('send', 20)}</button>
          </div>
        </div>
      </div>`;
    msgsEl = L.$('#tuMsgs', el);
    ta = L.$('#tuInput', el);
    sendBtn = L.$('#tuSend', el);
    fitTa = L.autosize(ta);

    ta.addEventListener('keydown', (e) => {
      // на телефоне Enter — новая строка, отправка — кнопкой (как в Телеге)
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && L.finePointer()) { e.preventDefault(); submit(); }
    });
    if (!L.finePointer()) ta.placeholder = 'Напиши ответ или вопрос…';
    sendBtn.addEventListener('click', () => { if (streaming) { if (ctrl) ctrl.abort(); } else submit(); });
    L.$('#tuLang', el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      if (streaming) { busyToast(); return; }
      L.state.settings.tutorLang = b.dataset.l;
      L.saveSettings();
      show();
    });
    L.$('#tuLevel', el).addEventListener('change', (e) => {
      L.state.settings.levels[lang()] = e.target.value;
      L.touchPrefs();
      head();
    });
    L.$('#tuQuick', el).addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) quick(b.dataset.q); });
    el.addEventListener('click', onAct);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('side-open')) side(false); });
    // не теряем выделение текста при нажатии на кнопки сообщения
    msgsEl.addEventListener('mousedown', (e) => { if (e.target.closest('.msg-actions button')) e.preventDefault(); });
    msgsEl.addEventListener('click', onMsgClick);
    // пришли данные с другого устройства — обновляем список и, если надо, открытый чат
    L.on('sync', () => {
      if (!el || el.hidden || streaming) return;
      renderList();
      const t = cur();
      if ((t ? t.id : null) !== shown.id || (t && t.msgs.length !== shown.n)) renderMsgs();
      else top();
    });
  }

  function head() {
    const l = lang();
    L.$$('#tuLang button', el).forEach((b) => b.classList.toggle('on', b.dataset.l === l));
    L.$('#tuLevel', el).value = L.state.settings.levels[l] || 'A2';
    L.$('#tuSub', el).textContent = `${L.LANGS[l].name} · уровень ${L.state.settings.levels[l] || 'A2'} · ${L.ai.ready() ? 'ИИ: ' + L.ai.name() : 'ИИ не подключён'}`;
    L.$('#tuSideLang', el).textContent = '· ' + L.LANGS[l].name;
  }

  function show() {
    head();
    renderList();
    renderMsgs();
    if (L.finePointer()) setTimeout(() => ta.focus(), 60);
  }

  /* ---------- Список чатов ---------- */
  function group(iso) {
    const k = iso ? L.dayKey(new Date(iso)) : '';
    const today = L.today();
    if (k === today) return 'Сегодня';
    if (k === L.addDays(today, -1)) return 'Вчера';
    if (k && k >= L.addDays(today, -7)) return 'Последние 7 дней';
    return 'Раньше';
  }
  function renderList() {
    const list = L.threadsOf(lang());
    const c = cur();
    let html = '', last = '';
    list.forEach((t) => {
      const g = group(t.updated);
      if (g !== last) { html += `<div class="th-group">${g}</div>`; last = g; }
      html += `<div class="th ${c && c.id === t.id ? 'on' : ''}" data-id="${L.esc(t.id)}">
        <button type="button" class="th-open" data-act="open" title="${L.esc(t.title)}"><span class="ellipsis">${L.esc(t.title)}</span></button>
        <span class="th-acts">
          <button type="button" class="icon-btn" data-act="rename" title="Переименовать" aria-label="Переименовать">${L.icon('edit', 15)}</button>
          <button type="button" class="icon-btn" data-act="delete" title="Удалить" aria-label="Удалить">${L.icon('trash', 15)}</button>
        </span>
      </div>`;
    });
    L.$('#tuList', el).innerHTML = html || `<p class="hint th-empty">Здесь будут твои чаты на ${L.LANGS[lang()].prep}. Нажми кнопку ниже в чате или просто напиши.</p>`;
    L.$('#tuCount', el).textContent = list.length ? String(list.length) : '';
    top();
  }
  function top() {
    const t = cur();
    L.$('#tuTitle', el).textContent = t ? t.title : 'Новый чат';
    L.$('#tuRen', el).hidden = !t;
    L.$('#tuDel', el).hidden = !t;
  }
  function side(open) { el.classList.toggle('side-open', !!open); }

  function onAct(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !el.contains(b) || b.closest('.msgs')) return;
    const act = b.dataset.act;
    if (act === 'open-side') { side(true); return; }
    if (act === 'close-side') { side(false); return; }
    if (streaming) { busyToast(); return; }
    const row = b.closest('.th');
    const id = row ? row.dataset.id : (cur() || {}).id;
    if (act === 'new') {
      setCur('new');
      side(false);
      renderList();
      renderMsgs();
      if (L.finePointer()) ta.focus();
    } else if (act === 'open') {
      setCur(id);
      side(false);
      renderList();
      renderMsgs();
    } else if (act === 'rename' || act === 'rename-cur') {
      if (id) rename(id);
    } else if (act === 'delete' || act === 'delete-cur') {
      if (id) remove(id);
    }
  }

  function rename(id) {
    const t = L.threadById(id);
    if (!t) return;
    const body = document.createElement('div');
    body.innerHTML = `<label class="field"><span>Название чата</span><input class="input" maxlength="80" value="${L.esc(t.title)}"></label>`;
    const input = body.querySelector('input');
    const save = () => { L.renameThread(id, input.value); renderList(); };
    const m = L.modal({
      title: 'Переименовать чат',
      body,
      actions: [{ label: 'Отмена' }, { label: 'Сохранить', kind: 'primary', onClick: save }],
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); m.close(); } });
    input.focus(); // сразу, чтобы набранный текст не ушёл в поле сообщения
    input.select();
  }

  async function remove(id) {
    const t = L.threadById(id);
    if (!t) return;
    const ok = await L.confirm(`Удалить чат «${t.title}»? Сообщения пропадут на всех устройствах. Записи в блокноте останутся.`, { ok: 'Удалить', danger: true, title: 'Удалить чат?' });
    if (!ok || !L.threadById(id)) return;
    const wasCur = cur() === t;
    L.deleteThread(id);
    if (wasCur) { L.state.settings.tutorThread[lang()] = ''; L.saveSettings(); } // откроется последний оставшийся
    renderList();
    renderMsgs();
    L.toast('Чат удалён', 'ok', 2500);
  }

  /* ---------- Сообщения ---------- */
  function intro() {
    const l = lang();
    return `<div class="tutor-intro">
      <div class="big">👋</div>
      <h2>Репетитор ${L.LANGS[l].gen} языка</h2>
      <p>Объясняет по-русски, исправляет ошибки, даёт задания по одному. Каждый разговор — отдельный чат, как в ChatGPT: список чатов ${L.finePointer() ? 'слева' : 'открывается кнопкой «Чаты»'}.</p>
      ${L.ai.ready()
        ? '<p class="hint">Нажми кнопку ниже или просто напиши вопрос — так начнётся новый чат.<br>Чтобы сохранить фразу из ответа — выдели её и нажми ⭐.</p>'
        : '<p><a class="btn primary" href="#settings">Подключить ИИ (Gemini — бесплатно)</a></p>'}
    </div>`;
  }
  function msgHTML(m, i) {
    if (m.role === 'user') return `<div class="msg user" data-i="${i}">${L.esc(m.content)}</div>`;
    return `<div class="msg assistant" data-i="${i}"><div class="md">${L.md(m.content)}</div>
      <div class="msg-actions">
        <button type="button" class="icon-btn" data-act="save" title="В блокнот (выдели часть — сохранится только она)">${L.icon('star', 16)}</button>
        <button type="button" class="icon-btn" data-act="say" title="Озвучить выделенное">${L.icon('speaker', 16)}</button>
        <button type="button" class="icon-btn" data-act="copy" title="Копировать">${L.icon('copy', 16)}</button>
      </div></div>`;
  }
  function renderMsgs() {
    const t = cur();
    const list = t ? t.msgs : [];
    msgsEl.innerHTML = list.length ? list.map(msgHTML).join('') : intro();
    shown = { id: t ? t.id : null, n: list.length };
    top();
    scrollDown(true);
  }
  function scrollDown(force) {
    const near = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 140;
    if (force || near) msgsEl.scrollTop = msgsEl.scrollHeight;
  }
  function setStreaming(on) {
    streaming = on;
    sendBtn.classList.toggle('stop', on);
    sendBtn.innerHTML = L.icon(on ? 'stop' : 'send', 20);
    sendBtn.title = on ? 'Остановить' : 'Отправить';
    sendBtn.setAttribute('aria-label', sendBtn.title);
  }

  /* ---------- Отправка ---------- */
  function submit() {
    const text = ta.value.trim();
    if (!text || streaming) return;
    if (!send(text)) return;
    ta.value = '';
    fitTa();
  }
  function send(text, title) {
    if (!L.ai.ready()) {
      L.toast('Сначала подключи ИИ в Настройках (Gemini — бесплатно).', 'error', 6000, { label: 'Открыть', onClick: () => { location.hash = '#settings'; } });
      return false;
    }
    let t = cur();
    if (!t) { t = L.newThread(lang(), text, title); setCur(t.id); }
    const now = new Date().toISOString();
    t.msgs.push({ role: 'user', content: text, at: now });
    t.updated = now;
    L.saveChats();
    L.bump('tutor');
    renderList();
    renderMsgs();
    generate(t);
    return true;
  }

  async function generate(t) {
    const lg = t.lang;
    const list = t.msgs;
    const holder = document.createElement('div');
    holder.className = 'msg assistant';
    holder.innerHTML = '<div class="md"><span class="typing"><i></i><i></i><i></i></span></div>';
    msgsEl.appendChild(holder);
    scrollDown(true);
    setStreaming(true);
    ctrl = new AbortController();
    let full = '', raf = 0;
    const mdEl = holder.querySelector('.md');
    const done = (content) => {
      const at = new Date().toISOString();
      list.push({ role: 'assistant', content, at });
      t.updated = at;
    };
    try {
      full = await L.ai.chat({
        system: L.ai.tutorSystem(lg),
        messages: list.slice(-24).map((m) => ({ role: m.role, content: m.content })),
        stream: true,
        temperature: 0.7,
        signal: ctrl.signal,
        onDelta: (_, all) => {
          full = all;
          if (!raf) raf = requestAnimationFrame(() => { raf = 0; mdEl.innerHTML = L.md(full); scrollDown(); });
        },
      });
      if (!full.trim()) throw new Error('ИИ прислал пустой ответ. Попробуй ещё раз.');
      done(full);
    } catch (e) {
      if (e.name === 'AbortError') {
        if (full.trim()) done(full + '\n\n_(остановлено)_');
      } else {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        holder.className = 'msg error';
        holder.innerHTML = `<div>${L.esc(e.message || String(e))}</div>
          <div class="row" style="margin-top:8px">
            ${e.needSetup ? '<a class="btn sm primary" href="#settings">Настройки</a>' : '<button type="button" class="btn sm" data-act="retry">Повторить</button>'}
          </div>`;
        setStreaming(false);
        ctrl = null;
        return;
      }
    } finally {
      if (raf) cancelAnimationFrame(raf);
      if (list.length > L.CHAT_MAX) list.splice(0, list.length - L.CHAT_MAX);
      L.saveChats();
    }
    setStreaming(false);
    ctrl = null;
    if (!el.hidden) {
      renderList();
      if (cur() === t) renderMsgs();
    }
  }

  /* ---------- Быстрые кнопки ---------- */
  function pickNotes(lg, k) {
    const today = L.today();
    const pool = L.state.notes.filter((n) => n.t[lg]);
    const score = (n) => {
      const c = n.srs && n.srs[lg];
      return (c && c.lapses ? 3 : 0) + (c && c.due <= today ? 2 : 0) + Math.random() * 2;
    };
    return pool.map((n) => ({ n, s: score(n) })).sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.n);
  }
  function prefill(text) {
    ta.value = text;
    fitTa();
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function quick(kind) {
    if (streaming) { busyToast(); return; }
    const lg = lang();
    const Lg = L.LANGS[lg];
    const level = L.state.settings.levels[lg] || 'A2';
    if (kind === 'task') {
      send(`Дай мне одно задание на перевод с русского на ${Lg.prep} для уровня ${level}: одно предложение и подсказки к трудным словам. Ответ не показывай — жди мой перевод, потом проверь и объясни ошибки. Потом дай следующее задание.`);
    } else if (kind === 'talk') {
      send(`Давай поговорим на ${Lg.prep} на бытовую тему (уровень ${level}). Задавай мне вопросы по одному, а после каждого моего ответа коротко исправляй ошибки (объяснения — по-русски).`);
    } else if (kind === 'notes') {
      const sample = pickNotes(lg, 8);
      if (!sample.length) { L.toast(`В блокноте пока нет фраз на ${Lg.prep}.`, 'info', 4000); return; }
      send(`Вот фразы из моего блокнота:\n${sample.map((n, i) => `${i + 1}. ${n.t[lg]}${n.t.ru ? ' — ' + n.t.ru : ''}`).join('\n')}\n\nСделай по ним упражнения: по одному заданию за раз (перевод с русского, вставь пропущенное слово, составь своё предложение с этим словом). Жди мой ответ и исправляй ошибки.`);
    } else if (kind === 'check') {
      prefill('Проверь мой текст и объясни ошибки:\n');
    } else if (kind === 'rule') {
      prefill('Объясни простыми словами: ');
    }
  }

  /* ---------- Действия с ответами ---------- */
  function selectionIn(node) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return '';
    const r = sel.getRangeAt(0);
    return node.contains(r.commonAncestorContainer) ? sel.toString().trim() : '';
  }
  function onMsgClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const t = cur();
    if (b.dataset.act === 'retry') {
      b.closest('.msg').remove();
      if (t && t.msgs.length && t.msgs[t.msgs.length - 1].role === 'user' && !streaming) generate(t);
      return;
    }
    const msg = b.closest('.msg');
    const m = msg && t && t.msgs[Number(msg.dataset.i)];
    if (!m) return;
    const sel = selectionIn(msg);
    if (b.dataset.act === 'copy') L.copy(sel || L.stripMd(m.content));
    else if (b.dataset.act === 'say') {
      if (!sel) { L.toast('Выдели фразу в ответе, и я её озвучу.', 'info', 3000); return; }
      L.speech.speak(sel, L.detectLang(sel), { btn: b });
    } else if (b.dataset.act === 'save') {
      if (sel) {
        const p = L.parseCapture(L.stripMd(sel));
        L.editNote(null, { title: 'Сохранить в блокнот', src: 'tutor', draft: { t: p.t, note: '', tags: ['репетитор'] } });
      } else {
        L.editNote(null, { title: 'Сохранить разбор в блокнот', src: 'tutor', draft: { t: {}, note: L.stripMd(m.content), tags: ['репетитор', 'грамматика'] } });
      }
    }
  }

  L.views.tutor = { mount, show };
})();

/* ===== js/richtext.js ===== */
/* Polly · оформление текста для «Текстов»: шрифт, размер, жирный/курсив, цвет и маркер.
   Редактор — contenteditable + document.execCommand (работает в Edge, Chrome и Safari на iPhone).
   Храним «чистый» HTML: только p, br, b, i, u, s, span, ul, ol, li и разрешённые стили.
   Цвета и шрифты записываются как переменные (var(--tc-red) и т. п.) — поэтому они хорошо видны и в тёмной, и в светлой теме. */
(function () {
  'use strict';
  const L = window.L;
  const R = (L.rich = {});

  // Цвета текста и маркеры: ключ → цвет, которым красит браузер (потом заменяется на var(--…))
  R.COLORS = { red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899', gray: '#94a3b8' };
  R.COLOR_NAMES = { red: 'Красный', orange: 'Оранжевый', yellow: 'Жёлтый', green: 'Зелёный', blue: 'Синий', purple: 'Фиолетовый', pink: 'Розовый', gray: 'Серый' };
  R.MARKS = { yellow: '#fde047', green: '#86efac', pink: '#f9a8d4', blue: '#93c5fd', orange: '#fdba74', purple: '#c4b5fd' };
  R.FONTS = {
    sans: { name: 'Обычный', family: 'Segoe UI' },
    serif: { name: 'С засечками', family: 'Georgia' },
    mono: { name: 'Печатная машинка', family: 'Consolas' },
    hand: { name: 'Рукописный', family: 'Segoe Print' },
    poster: { name: 'Плакатный', family: 'Impact' },
  };
  R.SIZES = { s: { name: 'Мелкий', n: 2 }, m: { name: 'Обычный', n: 3 }, l: { name: 'Крупный', n: 5 }, xl: { name: 'Огромный', n: 6 } };
  const RESET_COLOR = '#010203'; // «обычный цвет» — особый цвет-метка, превращается в var(--text)
  const RESET_MARK = '#010204'; // «без маркера» — превращается в «нет фона»

  // Шрифты, которые могут прийти из браузера: первое имя семейства → наш ключ
  const FONT_ALIASES = {
    'segoe ui': 'sans', 'system-ui': 'sans', 'arial': 'sans', 'helvetica': 'sans', 'sans-serif': 'sans', inherit: 'sans',
    georgia: 'serif', 'times new roman': 'serif', times: 'serif', serif: 'serif',
    consolas: 'mono', menlo: 'mono', 'courier new': 'mono', courier: 'mono', monospace: 'mono',
    'segoe print': 'hand', 'bradley hand': 'hand', 'comic sans ms': 'hand', cursive: 'hand',
    impact: 'poster', 'arial black': 'poster', 'avenir next condensed': 'poster',
  };
  const SIZE_KEYWORDS = { 'x-small': '0.8em', small: '0.85em', large: '1.2em', 'x-large': '1.4em', 'xx-large': '1.7em', 'xxx-large': '2em', '-webkit-xxx-large': '2em' };
  const SIZE_ATTR = { 1: '0.8em', 2: '0.85em', 4: '1.2em', 5: '1.4em', 6: '1.7em', 7: '2em' };
  const SIZE_OK = ['0.8em', '0.85em', '1.2em', '1.4em', '1.7em', '2em'];

  // Любая запись цвета → «rgb(r, g, b)», как его пишет браузер
  const probe = document.createElement('span');
  const rgb = (c) => { probe.style.color = ''; probe.style.color = c; return probe.style.color; };
  const COLOR_BY_RGB = {}, MARK_BY_RGB = {};
  Object.keys(R.COLORS).forEach((k) => { COLOR_BY_RGB[rgb(R.COLORS[k])] = k; });
  Object.keys(R.MARKS).forEach((k) => { MARK_BY_RGB[rgb(R.MARKS[k])] = k; });
  const RESET_COLOR_RGB = rgb(RESET_COLOR), RESET_MARK_RGB = rgb(RESET_MARK);

  /* ---------- Разрешённые стили ---------- */
  function cleanStyle(s) {
    const out = [];
    const c = s.color;
    if (c) {
      const k = COLOR_BY_RGB[c] || (/^var\(--tc-(\w+)\)$/.exec(c) || [])[1];
      if (k && R.COLORS[k]) out.push(`color: var(--tc-${k})`);
      else if (c === RESET_COLOR_RGB || c === 'var(--text)') out.push('color: var(--text)');
    }
    const bg = s.backgroundColor;
    if (bg) {
      const k = MARK_BY_RGB[bg] || (/^var\(--hl-(\w+)\)$/.exec(bg) || [])[1];
      if (k && R.MARKS[k]) out.push(`background-color: var(--hl-${k})`);
    }
    const ff = s.fontFamily;
    if (ff) {
      const v = (/^var\(--tf-(\w+)\)$/.exec(ff) || [])[1] || FONT_ALIASES[ff.split(',')[0].replace(/["']/g, '').trim().toLowerCase()];
      if (v && v !== 'sans' && R.FONTS[v]) out.push(`font-family: var(--tf-${v})`);
      else if (v === 'sans') out.push('font-family: var(--font)');
    }
    const fs = s.fontSize;
    if (fs) {
      const v = SIZE_KEYWORDS[fs] || (SIZE_OK.includes(fs) ? fs : '');
      if (v) out.push(`font-size: ${v}`);
      else if (fs === 'medium' || fs === '1em') out.push('font-size: 1em');
    }
    const fw = s.fontWeight;
    if (/^(bold|bolder|[6-9]00)$/.test(fw)) out.push('font-weight: 700');
    else if (/^(normal|400)$/.test(fw)) out.push('font-weight: 400');
    if (s.fontStyle === 'italic') out.push('font-style: italic');
    else if (s.fontStyle === 'normal') out.push('font-style: normal');
    const td = `${s.textDecorationLine || ''} ${s.textDecoration || ''}`;
    const deco = ['underline', 'line-through'].filter((p) => td.includes(p));
    if (deco.length) out.push('text-decoration-line: ' + deco.join(' '));
    else if (/\bnone\b/.test(td)) out.push('text-decoration-line: none');
    return out.join('; ');
  }
  // <font color face size> → те же стили
  function fontTagStyle(el) {
    const tmp = document.createElement('span');
    tmp.setAttribute('style', el.getAttribute('style') || '');
    if (el.getAttribute('color')) tmp.style.color = el.getAttribute('color');
    if (el.getAttribute('face')) tmp.style.fontFamily = el.getAttribute('face');
    const sz = SIZE_ATTR[el.getAttribute('size')];
    if (sz) tmp.style.fontSize = sz;
    else if (el.getAttribute('size') === '3') tmp.style.fontSize = '1em';
    return tmp.style;
  }

  // Прямо в редакторе: только меняем атрибуты style, разметку не трогаем — выделение не сбивается
  R.normalize = function (root) {
    root.querySelectorAll('[style], font').forEach((el) => {
      const st = cleanStyle(el.tagName === 'FONT' ? fontTagStyle(el) : el.style);
      ['color', 'face', 'size'].forEach((a) => el.removeAttribute(a));
      if (st) el.setAttribute('style', st);
      else el.removeAttribute('style');
    });
  };

  /* ---------- Чистка HTML перед сохранением и показом ---------- */
  const TAGS = { p: 'p', div: 'p', h1: 'p', h2: 'p', h3: 'p', h4: 'p', h5: 'p', h6: 'p', blockquote: 'p', br: 'br', b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', del: 's', span: 'span', font: 'span', mark: 'span', ul: 'ul', ol: 'ol', li: 'li' };
  const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'head', 'title', 'meta', 'link', 'img', 'video', 'audio', 'canvas', 'input', 'textarea', 'select', 'button', 'form']);
  const BLOCK = new Set(['p', 'ul', 'ol']);
  R.sanitize = function (html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const out = document.createElement('div');
    const walk = (src, dst) => {
      Array.from(src.childNodes).forEach((n) => {
        if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toLowerCase();
        if (DROP.has(tag)) return;
        let name = TAGS[tag];
        if (!name) { walk(n, dst); return; } // неизвестный тег — оставляем только его содержимое
        if (name === 'br') { dst.appendChild(document.createElement('br')); return; }
        if (name === 'p' && dst !== out && dst.tagName !== 'LI') name = 'span'; // абзац внутри строки не нужен
        const el = document.createElement(name);
        const st = cleanStyle(tag === 'font' ? fontTagStyle(n) : n.style);
        if (st) el.setAttribute('style', st);
        walk(n, el);
        if (name === 'span' && !st) { while (el.firstChild) dst.appendChild(el.firstChild); return; }
        if (tag === 'mark' && !st) el.setAttribute('style', 'background-color: var(--hl-yellow)');
        dst.appendChild(el);
      });
    };
    walk(tpl.content, out);
    // всё, что лежит не в абзаце, собираем в абзацы; пустой абзац — пустая строка
    const top = document.createElement('div');
    let run = null;
    Array.from(out.childNodes).forEach((n) => {
      const tag = n.nodeType === 1 ? n.tagName.toLowerCase() : '';
      if (BLOCK.has(tag)) { run = null; top.appendChild(n); return; }
      if (tag === 'li') { const ul = document.createElement('ul'); ul.appendChild(n); top.appendChild(ul); run = null; return; }
      if (tag === 'br' && run) { run = null; return; } // перенос между «голыми» строками
      if (!run) { run = document.createElement('p'); top.appendChild(run); }
      if (tag !== 'br') run.appendChild(n);
    });
    top.querySelectorAll('p').forEach((p) => { if (!p.textContent.trim() && !p.querySelector('br')) p.innerHTML = '<br>'; });
    return top.innerHTML;
  };

  /* ---------- Текст без оформления (для поиска, превью, озвучки, старых версий) ---------- */
  const textOf = (node) => {
    let s = '';
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) s += n.tagName === 'BR' ? '\n' : textOf(n);
    });
    return s;
  };
  R.plain = function (html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const lines = [];
    tpl.content.childNodes.forEach((n) => {
      if (n.nodeType === 3) { if (n.nodeValue.trim()) lines.push(n.nodeValue.trim()); return; }
      if (n.nodeType !== 1) return;
      if (n.tagName === 'UL' || n.tagName === 'OL') n.querySelectorAll('li').forEach((li, i) => lines.push((n.tagName === 'OL' ? i + 1 + '. ' : '• ') + textOf(li).trim()));
      else lines.push(textOf(n).replace(/\n$/, '').replace(/^\n+$/, ''));
    });
    return lines.join('\n').replace(/\s+$/, '');
  };
  R.fromPlain = (s) => String(s || '').replace(/\r/g, '').split('\n').map((l) => (l.trim() ? `<p>${L.esc(l)}</p>` : '<p><br></p>')).join('') || '<p><br></p>';

  // Куски для «Проверь себя» и чтения вслух: абзацы разделяет пустая строка (как раньше)
  R.chunks = function (html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    const groups = [];
    let cur = [];
    tpl.content.childNodes.forEach((n) => {
      const empty = !(n.textContent || '').trim();
      if (empty) { if (cur.length) { groups.push(cur); cur = []; } }
      else cur.push(n);
    });
    if (cur.length) groups.push(cur);
    const list = groups.length === 1 && groups[0].length > 3 ? groups[0].map((n) => [n]) : groups;
    return list.map((g) => ({
      html: g.map((n) => (n.nodeType === 1 ? n.outerHTML : `<p>${L.esc(n.nodeValue)}</p>`)).join(''),
      text: g.map((n) => (n.nodeType === 1 && (n.tagName === 'UL' || n.tagName === 'OL') ? Array.from(n.querySelectorAll('li')).map((li) => li.textContent).join('\n') : n.textContent)).join('\n'),
    }));
  };

  /* ---------- Панель инструментов ---------- */
  const last = Object.assign({ color: 'red', mark: 'yellow' }, L.load('rtLast', {}));
  R.toolbarHTML = () => `
    <div class="rt-bar" role="toolbar" aria-label="Оформление текста">
      <div class="rt-group">
        <button type="button" class="rt-btn rt-split" data-rt="color" title="Цвет текста" aria-label="Цвет текста"><span class="rt-a">A<i id="rtColorBar" style="background:var(--tc-${last.color})"></i></span></button>
        <button type="button" class="rt-btn rt-caret" data-menu="color" title="Выбрать цвет текста" aria-label="Выбрать цвет текста">${L.icon('caret', 13)}</button>
        <button type="button" class="rt-btn rt-split" data-rt="mark" title="Маркер" aria-label="Маркер"><span class="rt-marker">${L.icon('marker', 17)}<i id="rtMarkBar" style="background:var(--hl-${last.mark})"></i></span></button>
        <button type="button" class="rt-btn rt-caret" data-menu="mark" title="Выбрать цвет маркера" aria-label="Выбрать цвет маркера">${L.icon('caret', 13)}</button>
      </div>
      <div class="rt-group">
        <button type="button" class="rt-btn rt-drop" data-menu="font" title="Шрифт">${L.icon('font', 17)}<span class="rt-lbl">Шрифт</span>${L.icon('caret', 13)}</button>
        <button type="button" class="rt-btn rt-drop" data-menu="size" title="Размер">${L.icon('size', 17)}<span class="rt-lbl">Размер</span>${L.icon('caret', 13)}</button>
      </div>
      <div class="rt-group">
        <button type="button" class="rt-btn" data-rt="bold" title="Жирный (Ctrl+B)" aria-label="Жирный"><b>Ж</b></button>
        <button type="button" class="rt-btn" data-rt="italic" title="Курсив (Ctrl+I)" aria-label="Курсив"><i style="font-family:Georgia,serif">К</i></button>
        <button type="button" class="rt-btn" data-rt="underline" title="Подчеркнуть (Ctrl+U)" aria-label="Подчеркнуть"><u>Ч</u></button>
        <button type="button" class="rt-btn" data-rt="strikeThrough" title="Зачеркнуть" aria-label="Зачеркнуть"><s>З</s></button>
      </div>
      <div class="rt-group">
        <button type="button" class="rt-btn" data-rt="insertUnorderedList" title="Список" aria-label="Список">${L.icon('list', 17)}</button>
        <button type="button" class="rt-btn" data-rt="clear" title="Убрать оформление у выделенного" aria-label="Убрать оформление">${L.icon('eraser', 17)}</button>
      </div>
      <div class="rt-group">
        <button type="button" class="rt-btn" data-rt="undo" title="Отменить (Ctrl+Z)" aria-label="Отменить">${L.icon('undo', 17)}</button>
        <button type="button" class="rt-btn" data-rt="redo" title="Вернуть (Ctrl+Y)" aria-label="Вернуть">${L.icon('redo', 17)}</button>
      </div>
    </div>
    <div class="rt-menu card" hidden></div>`;

  function menuHTML(kind) {
    if (kind === 'font') return `<div class="rt-menu-title">Шрифт</div>` + Object.keys(R.FONTS).map((k) => `<button type="button" class="rt-item" data-font="${k}" style="font-family:${k === 'sans' ? 'var(--font)' : `var(--tf-${k})`}">${R.FONTS[k].name}</button>`).join('');
    if (kind === 'size') return `<div class="rt-menu-title">Размер</div>` + Object.keys(R.SIZES).map((k) => `<button type="button" class="rt-item" data-size="${k}" style="font-size:${{ s: '13px', m: '15px', l: '18px', xl: '22px' }[k]}">${R.SIZES[k].name}</button>`).join('');
    if (kind === 'color') return `<div class="rt-menu-title">Цвет текста</div><div class="rt-swatches">` + Object.keys(R.COLORS).map((k) => `<button type="button" class="rt-swatch ${last.color === k ? 'on' : ''}" data-color="${k}" title="${R.COLOR_NAMES[k]}" aria-label="${R.COLOR_NAMES[k]}" style="background:var(--tc-${k})"></button>`).join('') + `</div><button type="button" class="rt-item" data-color="reset">${L.icon('x', 15)}Обычный цвет</button>`;
    if (kind === 'mark') return `<div class="rt-menu-title">Маркер</div><div class="rt-swatches">` + Object.keys(R.MARKS).map((k) => `<button type="button" class="rt-swatch mark ${last.mark === k ? 'on' : ''}" data-mark="${k}" title="Маркер" aria-label="Маркер" style="background:var(--hl-${k})"></button>`).join('') + `</div><button type="button" class="rt-item" data-mark="reset">${L.icon('x', 15)}Без маркера</button>`;
    return '';
  }

  // Подключает панель к полю. onChange вызывается после каждого изменения оформления.
  R.attach = function (wrap, ed, onChange) {
    const bar = wrap.querySelector('.rt-bar');
    const menu = wrap.querySelector('.rt-menu');
    let saved = null;
    const inEd = (node) => node && ed.contains(node.nodeType === 1 ? node : node.parentNode);
    const onSel = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && inEd(sel.anchorNode)) { saved = sel.getRangeAt(0).cloneRange(); state(); }
    };
    document.addEventListener('selectionchange', onSel);
    const restore = () => {
      ed.focus({ preventScroll: true });
      if (saved) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(saved); }
    };
    const exec = (name, value) => {
      restore();
      try { document.execCommand('styleWithCSS', false, true); } catch (e) { /* старый браузер */ }
      document.execCommand(name, false, value);
      R.normalize(ed);
      onSel();
      onChange();
    };
    function state() {
      ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList'].forEach((c) => {
        const b = bar.querySelector(`[data-rt="${c}"]`);
        let on = false;
        try { on = document.queryCommandState(c); } catch (e) { /* нет поддержки */ }
        if (b) b.classList.toggle('on', on);
      });
    }
    const closeMenu = () => { menu.hidden = true; bar.querySelectorAll('[data-menu]').forEach((b) => b.classList.remove('open')); };
    const openMenu = (btn) => {
      const kind = btn.dataset.menu;
      if (!menu.hidden && menu.dataset.kind === kind) { closeMenu(); return; }
      closeMenu();
      menu.innerHTML = menuHTML(kind);
      menu.dataset.kind = kind;
      menu.hidden = false;
      btn.classList.add('open');
      const wb = wrap.getBoundingClientRect(), bb = btn.getBoundingClientRect();
      menu.style.top = bb.bottom - wb.top + 6 + 'px';
      menu.style.left = Math.max(0, Math.min(bb.left - wb.left, wb.width - menu.offsetWidth)) + 'px';
    };
    const remember = (k, v) => { last[k] = v; L.store('rtLast', last); };
    // кнопки панели не забирают фокус у текста — иначе пропадёт выделение
    const keep = (e) => { if (e.target.closest('.rt-bar button, .rt-menu button')) e.preventDefault(); };
    wrap.addEventListener('mousedown', keep);
    wrap.addEventListener('pointerdown', keep);
    wrap.addEventListener('click', (e) => {
      const m = e.target.closest('[data-menu]');
      if (m) { openMenu(m); return; }
      const b = e.target.closest('[data-rt],[data-font],[data-size],[data-color],[data-mark]');
      if (!b || !wrap.contains(b)) return;
      const d = b.dataset;
      if (d.rt === 'color') exec('foreColor', R.COLORS[last.color]);
      else if (d.rt === 'mark') exec('hiliteColor', R.MARKS[last.mark]);
      else if (d.rt === 'clear') { exec('removeFormat'); exec('hiliteColor', RESET_MARK); }
      else if (d.rt) exec(d.rt);
      else if (d.font) exec('fontName', R.FONTS[d.font].family);
      else if (d.size) exec('fontSize', String(R.SIZES[d.size].n));
      else if (d.color === 'reset') exec('foreColor', RESET_COLOR);
      else if (d.color) { remember('color', d.color); L.$('#rtColorBar', wrap).style.background = `var(--tc-${d.color})`; exec('foreColor', R.COLORS[d.color]); }
      else if (d.mark === 'reset') exec('hiliteColor', RESET_MARK);
      else if (d.mark) { remember('mark', d.mark); L.$('#rtMarkBar', wrap).style.background = `var(--hl-${d.mark})`; exec('hiliteColor', R.MARKS[d.mark]); }
      if (!d.menu) closeMenu();
    });
    const outside = (e) => { if (!menu.hidden && !e.target.closest('.rt-menu, [data-menu]')) closeMenu(); };
    const onKey = (e) => { if (e.key === 'Escape') closeMenu(); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', onKey);
    // Вставка — только простым текстом: без чужих шрифтов и мусора со страниц
    ed.addEventListener('paste', (e) => {
      const text = e.clipboardData && e.clipboardData.getData('text/plain');
      if (text == null) return;
      e.preventDefault();
      document.execCommand('insertText', false, text);
    });
    ed.addEventListener('focus', () => {
      try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* нет поддержки */ }
      try { document.execCommand('styleWithCSS', false, true); } catch (e) { /* нет поддержки */ }
    });
    // Ctrl+B / Ctrl+I / Ctrl+U тоже проходят через нашу чистку
    ed.addEventListener('input', () => { if (ed.querySelector('font, b[style], [style*="rgb"]')) R.normalize(ed); });
    return () => {
      document.removeEventListener('selectionchange', onSel);
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', onKey);
    };
  };
})();

/* ===== js/view-texts.js ===== */
/* Polly · Тексты: заготовки для зубрёжки перед собеседованием, встречей, термином или важным событием.
   Список → чтение (крупный шрифт, «Проверь себя» с размытыми абзацами, чтение вслух) → редактор (сохраняется сам). */
(function () {
  'use strict';
  const L = window.L;
  const CATS = Object.keys(L.TEXT_CATS);
  let el;
  let mode = 'list'; // list | read | edit
  let curId = null; // текст, который читаем или правим
  let filter = 'all', query = '';
  let cram = false, cramId = null;
  const revealed = new Set();
  let reading = false, readingAt = -1;
  let saveTimer = 0, dirty = false, detach = null;
  // текст с оформлением: сохранённый HTML или простой текст старых записей
  const htmlOf = (x) => (x.html ? L.rich.sanitize(x.html) : L.rich.fromPlain(x.body));
  const chunksOf = (x) => L.rich.chunks(htmlOf(x));
  let fontSize = Number(L.load('textFont', 18)) || 18;

  const params = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const enc = encodeURIComponent;

  /* ---------- Мелочи ---------- */
  const fmtDay = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };
  function when(date, short) {
    if (!date) return null;
    const d = L.daysUntil(date);
    if (d < 0) return { cls: 'past', txt: 'было ' + fmtDay(date) };
    if (d === 0) return { cls: 'today', txt: 'сегодня!' };
    return { cls: d <= 7 ? 'soon' : '', txt: L.fmtIn(d) + (short ? '' : ' · ' + fmtDay(date)) };
  }
  // short — для карточек в списке (там мало места), полная дата — в режиме чтения
  const whenPill = (date, short) => { const w = when(date, short); return w ? `<span class="tx-when ${w.cls}" title="${fmtDayFull(date)}">${L.icon('calendar', 13)}${L.esc(w.txt)}</span>` : ''; };
  const fmtDayFull = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const words = (s) => (String(s || '').match(/\S+/g) || []).length;
  const minutes = (s) => Math.max(1, Math.round(words(s) / 130)); // ~130 слов в минуту вслух
  function ago(iso) {
    if (!iso) return '';
    const k = L.dayKey(new Date(iso));
    if (k === L.today()) return 'сегодня';
    if (k === L.addDays(L.today(), -1)) return 'вчера';
    return fmtDay(k);
  }
  function paras(body) {
    const b = String(body || '').replace(/\r/g, '').trim();
    if (!b) return [];
    let ps = b.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
    // нет пустых строк, но много строк — учим построчно
    if (ps.length === 1 && ps[0].split('\n').length > 3) ps = ps[0].split('\n').map((s) => s.trim()).filter(Boolean);
    return ps;
  }
  const langOf = (s) => L.detectLang(String(s || '').slice(0, 600));
  const catChip = (c) => `<span class="tx-cat">${L.TEXT_CATS[c].emoji} ${L.TEXT_CATS[c].name}</span>`;

  /* ---------- Вход в раздел ---------- */
  function mount(root) {
    el = root;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    // пришли данные с другого устройства — обновляем список и чтение (редактор не трогаем, чтобы не сбить ввод)
    L.on('sync', () => {
      if (el.hidden || mode === 'edit' || reading) return;
      if (document.activeElement && document.activeElement.id === 'txSearch') renderResults(); // не сбиваем поиск
      else show();
    });
    const flushNow = () => { if (mode === 'edit') flush(); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
    window.addEventListener('pagehide', flushNow);
  }

  function show() {
    flush(); // ушли из редактора — сохраняем
    if (detach) { detach(); detach = null; }
    stopReading();
    const p = params();
    if (p.get('new')) { renderEditor(null, p); return; }
    const x = p.get('id') && L.textById(p.get('id'));
    if (x && p.get('edit')) renderEditor(x, p);
    else if (x) renderReader(x);
    else renderList();
  }

  /* ---------- Список ---------- */
  function renderList() {
    mode = 'list';
    curId = null;
    const all = L.state.texts;
    const count = (c) => all.filter((x) => x.cat === c).length;
    el.innerHTML = `
      <header class="page-head">
        <div><h1>Тексты</h1><p class="sub">Заготовки для зубрёжки: собеседования, встречи, термины, важные события</p></div>
        <span class="grow"></span>
        <a class="btn primary" href="#texts?new=1">${L.icon('plus')}Новый текст</a>
      </header>
      ${all.length ? `
      <div class="toolbar">
        <label class="search">${L.icon('search')}<input class="input" id="txSearch" type="search" placeholder="Найти в текстах…" value="${L.esc(query)}"></label>
        <div class="filters" id="txFilters">
          <button type="button" class="chip ${filter === 'all' ? 'on' : ''}" data-filter="all">Все · ${all.length}</button>
          ${CATS.filter(count).map((c) => `<button type="button" class="chip ${filter === c ? 'on' : ''}" data-filter="${c}">${L.TEXT_CATS[c].emoji} ${L.TEXT_CATS[c].many} · ${count(c)}</button>`).join('')}
        </div>
      </div>
      <div id="txResults"></div>` : emptyHTML()}`;
    if (all.length) renderResults();
  }

  function emptyHTML() {
    const idea = (cat, title, text) => `<a class="tx-idea cat-${cat}" href="#texts?new=1&cat=${cat}&title=${enc(title)}"><span>${L.TEXT_CATS[cat].emoji}</span><b>${L.esc(title)}</b><small>${L.esc(text)}</small></a>`;
    return `<div class="card tx-empty">
      <div class="tx-empty-art">📝</div>
      <h2>Здесь будут твои тексты для зубрёжки</h2>
      <p class="hint">Вставь рассказ о себе для собеседования, план разговора, список терминов или речь — и прогоняй его перед встречей. Тексты синхронизируются с телефоном.</p>
      <div class="tx-ideas">
        ${idea('interview', 'Расскажите о себе', 'Собеседование')}
        ${idea('meeting', 'План разговора', 'Встреча')}
        ${idea('terms', 'Термины', 'Слова и определения')}
        ${idea('event', 'Моя речь', 'Важное событие')}
      </div>
      <a class="btn primary lg" href="#texts?new=1">${L.icon('plus')}Создать текст</a>
    </div>`;
  }

  function cardHTML(x) {
    const ps = paras(x.body);
    return `<a class="tx-card cat-${x.cat}" href="#texts?id=${enc(x.id)}">
      <div class="tx-card-top">${catChip(x.cat)}${x.pinned ? `<span class="tx-pin" title="Закреплён">${L.icon('pin', 14)}</span>` : ''}${whenPill(x.date, true)}</div>
      <h3>${L.esc(L.textTitle(x))}</h3>
      <p class="tx-preview">${L.esc((x.title ? ps : ps.slice(1)).join('\n').slice(0, 420) || 'Пока пусто')}</p>
      <div class="tx-card-foot">${x.body.trim() ? L.badge(langOf(x.body)) : ''}<span>${words(x.body)} ${L.plural(words(x.body), ['слово', 'слова', 'слов'])}</span><span>·</span><span>${ago(x.updated)}</span>${x.reads ? `<span class="tx-reads">${L.icon('check', 13)}${x.reads}×</span>` : ''}</div>
    </a>`;
  }

  function renderResults() {
    const box = L.$('#txResults', el);
    if (!box) return;
    const q = L.normText(query);
    const list = L.state.texts.filter((x) => (filter === 'all' || x.cat === filter) && (!q || L.normText(x.title + ' ' + x.body).includes(q)));
    const today = L.today();
    const byUpd = (a, b) => b.updated.localeCompare(a.updated);
    const soon = list.filter((x) => x.date && x.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const taken = new Set(soon.map((x) => x.id));
    const pinned = list.filter((x) => x.pinned && !taken.has(x.id)).sort(byUpd);
    const rest = list.filter((x) => !x.pinned && !taken.has(x.id)).sort(byUpd);
    const section = (title, icon, items) => (items.length ? `<div class="tx-section-title">${L.icon(icon, 15)}${title}</div><div class="tx-grid">${items.map(cardHTML).join('')}</div>` : '');
    box.innerHTML = list.length
      ? section('Скоро', 'calendar', soon) + section('Закреплённые', 'pin', pinned) + section(soon.length || pinned.length ? 'Остальные' : 'Все тексты', 'text', rest)
      : `<div class="empty"><div class="big">🔍</div><h2>Ничего не нашлось</h2><p>Попробуй другое слово или выбери «Все».</p></div>`;
  }

  /* ---------- Чтение ---------- */
  function renderReader(x) {
    mode = 'read';
    if (curId !== x.id || cramId !== x.id) { revealed.clear(); cram = cram && cramId === x.id; }
    curId = x.id;
    cramId = x.id;
    const ps = chunksOf(x);
    const lg = langOf(x.body);
    const n = words(x.body);
    el.innerHTML = `
      <div class="tx-bar">
        <a class="btn ghost sm" href="#texts">${L.icon('back', 16)}Все тексты</a>
        <span class="grow"></span>
        <button type="button" class="icon-btn ${x.pinned ? 'on' : ''}" data-tx="pin" title="${x.pinned ? 'Открепить' : 'Закрепить сверху'}" aria-label="Закрепить">${L.icon('pin')}</button>
        <button type="button" class="icon-btn" data-tx="delete" title="Удалить" aria-label="Удалить">${L.icon('trash')}</button>
        <a class="btn sm" href="#texts?id=${enc(x.id)}&edit=1">${L.icon('edit', 16)}Изменить</a>
      </div>
      <article class="card tx-paper cat-${x.cat}">
        <div class="tx-card-top">${catChip(x.cat)}${whenPill(x.date)}</div>
        <h1 class="tx-title">${L.esc(L.textTitle(x))}</h1>
        <div class="tx-meta">${x.body.trim() ? L.badge(lg) : ''}<span>${n} ${L.plural(n, ['слово', 'слова', 'слов'])} · ~${minutes(x.body)} мин вслух</span><span>·</span>
          <span>${x.reads ? `повторено <b>${x.reads}</b> ${L.plural(x.reads, ['раз', 'раза', 'раз'])}, последний — ${ago(x.lastRead)}` : 'ещё не повторял'}</span></div>
        <div class="tx-tools">
          <div class="seg"><button type="button" data-tx="font-" title="Мельче" aria-label="Мельче">A−</button><button type="button" data-tx="font+" title="Крупнее" aria-label="Крупнее">A+</button></div>
          <button type="button" class="btn sm ${cram ? 'primary' : ''}" data-tx="cram">${L.icon('eye', 16)}Проверь себя</button>
          <button type="button" class="btn sm" data-tx="read" id="txRead">${L.icon(reading ? 'stop' : 'speaker', 16)}${reading ? 'Стоп' : 'Слушать'}</button>
          <button type="button" class="btn sm" data-tx="copy">${L.icon('copy', 16)}Копировать</button>
        </div>
        ${cram ? `<div class="tx-cram-hint"><span>🙈 Текст спрятан. Вспомни абзац, потом нажми на него и проверь себя. <b id="txOpened">${revealed.size} / ${ps.length}</b></span>
          <span class="grow"></span><button type="button" class="btn ghost sm" data-tx="reveal">Показать всё</button><button type="button" class="btn ghost sm" data-tx="hide">Скрыть всё</button></div>` : ''}
        <div class="tx-body ${cram ? 'cram' : ''}" style="font-size:${fontSize}px" lang="${lg}">
          ${ps.length ? ps.map((p, i) => `<div data-p="${i}" class="tx-chunk ${revealed.has(i) ? 'shown' : ''} ${readingAt === i ? 'reading' : ''}">${p.html}</div>`).join('') : '<p class="hint">Текст пока пустой. Нажми «Изменить», чтобы вставить его.</p>'}
        </div>
        <div class="tx-done">
          <button type="button" class="btn primary" data-tx="done">${L.icon('check', 18)}Я повторил</button>
          <span class="hint">Отмечай каждый прогон — так видно, сколько раз ты его выучил. Засчитывается в серию дней 🔥</span>
        </div>
      </article>`;
  }

  function highlight(i) {
    readingAt = i;
    L.$$('.tx-body [data-p]', el).forEach((p) => p.classList.toggle('reading', Number(p.dataset.p) === i));
    const p = i >= 0 && L.$(`.tx-body [data-p="${i}"]`, el);
    if (p) p.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function setReadBtn() {
    const b = L.$('#txRead', el);
    if (b) b.innerHTML = `${L.icon(reading ? 'stop' : 'speaker', 16)}${reading ? 'Стоп' : 'Слушать'}`;
  }
  function stopReading() {
    if (reading) { reading = false; L.speech.stop(); }
    if (el && mode === 'read') highlight(-1);
    readingAt = -1;
    setReadBtn();
  }
  function readAloud(x) {
    if (reading) { stopReading(); return; }
    if (!L.speech.available()) { L.toast('Этот браузер не умеет читать вслух.', 'error'); return; }
    const ps = chunksOf(x).map((c) => c.text);
    if (!ps.length) return;
    reading = true;
    setReadBtn();
    const id = x.id;
    const step = (i) => {
      if (!reading || mode !== 'read' || curId !== id || el.hidden) { stopReading(); return; }
      if (i >= ps.length) { stopReading(); return; }
      highlight(i);
      L.speech.speak(ps[i], L.detectLang(ps[i]), { onend: () => step(i + 1) });
    };
    step(0);
  }

  /* ---------- Редактор (сохраняется сам) ---------- */
  function renderEditor(x, p) {
    mode = 'edit';
    curId = x ? x.id : null;
    dirty = false;
    const d = x || { title: p.get('title') || '', body: '', cat: L.TEXT_CATS[p.get('cat')] ? p.get('cat') : 'interview', date: '' };
    el.innerHTML = `
      <div class="tx-bar">
        <a class="btn ghost sm" href="${x ? '#texts?id=' + enc(x.id) : '#texts'}">${L.icon('back', 16)}${x ? 'К тексту' : 'Все тексты'}</a>
        <span class="hint tx-saved" id="txSaved">${x ? 'Сохранено ✓' : 'Начни писать — сохранится само'}</span>
        <span class="grow"></span>
        <button type="button" class="btn primary sm" data-tx="finish">${L.icon('check', 16)}Готово</button>
      </div>
      <div class="card tx-paper tx-edit cat-${d.cat}" id="txPaper">
        <input class="tx-title-input" id="txTitle" maxlength="120" placeholder="Название — например, «Собеседование в DHL»" autocomplete="off">
        <div class="tx-edit-row">
          <div class="tx-cats" id="txCats">${CATS.map((c) => `<button type="button" class="chip ${d.cat === c ? 'on' : ''}" data-cat="${c}">${L.TEXT_CATS[c].emoji} ${L.TEXT_CATS[c].name}</button>`).join('')}</div>
          <label class="tx-date" title="День собеседования, встречи или события — появится обратный отсчёт">${L.icon('calendar', 16)}<span>Когда</span><input type="date" class="input sm" id="txDate"></label>
        </div>
        <div class="tx-rich-wrap" id="txRichWrap">
          ${L.rich.toolbarHTML()}
          <div class="tx-rich" id="txBody" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Текст"
            data-placeholder="Вставь или напиши текст для зубрёжки…&#10;&#10;Выдели слова — и раскрась их, подчеркни маркером или поменяй шрифт на панели выше.&#10;Пустая строка между абзацами — так удобно учить по кусочкам в режиме «Проверь себя»."></div>
        </div>
        <div class="tx-edit-foot hint" id="txCount"></div>
      </div>`;
    L.$('#txTitle', el).value = d.title;
    L.$('#txDate', el).value = d.date;
    const ed = L.$('#txBody', el);
    ed.innerHTML = x ? htmlOf(x) : '<p><br></p>';
    detach = L.rich.attach(L.$('#txRichWrap', el), ed, () => { count(); scheduleSave(); });
    count();
    setTimeout(() => {
      if (!x && !d.title) { L.$('#txTitle', el).focus(); return; }
      // курсор — в конец текста
      ed.focus();
      const r = document.createRange();
      r.selectNodeContents(ed);
      r.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }, 40);
  }
  function collect() {
    const t = L.$('#txTitle', el), b = L.$('#txBody', el), dt = L.$('#txDate', el), c = L.$('#txCats .chip.on', el);
    if (!t || !b) return null;
    const html = L.rich.sanitize(b.innerHTML);
    const body = L.rich.plain(html);
    return { title: t.value.trim(), body, html: body.trim() ? html : '', date: dt ? dt.value : '', cat: c ? c.dataset.cat : 'other' };
  }
  function count() {
    const b = L.$('#txBody', el);
    const box = L.$('#txCount', el);
    if (!b || !box) return;
    const text = L.rich.plain(b.innerHTML);
    b.classList.toggle('is-empty', !text.trim() && !b.querySelector('li'));
    const n = words(text);
    box.textContent = n ? `${n} ${L.plural(n, ['слово', 'слова', 'слов'])} · ${text.length} знаков · ~${minutes(text)} мин вслух · абзацев: ${L.rich.chunks(b.innerHTML).length}` : 'Сохраняется само, кнопка «Готово» — чтобы перейти к чтению.';
  }
  function setSaved(txt) { const s = L.$('#txSaved', el); if (s) s.textContent = txt; }
  function scheduleSave() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 500);
    setSaved('Сохраняю…');
  }
  function flush() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (mode !== 'edit') return;
    const d = collect();
    if (!d) return;
    if (!curId) {
      if (!dirty || (!d.title && !d.body.trim())) return; // ничего не написали — не создаём
      const x = L.addText(d);
      curId = x.id;
      L.bump('texts');
      history.replaceState(null, '', '#texts?id=' + enc(x.id) + '&edit=1'); // перезагрузка страницы откроет этот же текст
      const back = L.$('.tx-bar a', el);
      if (back) { back.href = '#texts?id=' + enc(x.id); back.lastChild.textContent = 'К тексту'; }
    } else {
      const x = L.textById(curId);
      if (!x) return;
      if (x.title === d.title && x.body === d.body && x.html === d.html && x.date === d.date && x.cat === d.cat) { setSaved('Сохранено ✓'); return; }
      L.updateText(curId, d);
    }
    setSaved('Сохранено ✓');
  }

  /* ---------- Кнопки ---------- */
  function onInput(e) {
    if (e.target.id === 'txSearch') { query = e.target.value; renderResults(); return; }
    if (mode !== 'edit') return;
    if (e.target.id === 'txBody') count();
    if (['txTitle', 'txBody', 'txDate'].includes(e.target.id)) scheduleSave();
  }

  async function onClick(e) {
    const f = e.target.closest('[data-filter]');
    if (f) {
      filter = f.dataset.filter;
      L.$$('#txFilters .chip', el).forEach((c) => c.classList.toggle('on', c === f));
      renderResults();
      return;
    }
    const cat = e.target.closest('[data-cat]');
    if (cat && mode === 'edit') {
      L.$$('#txCats .chip', el).forEach((c) => c.classList.toggle('on', c === cat));
      const paper = L.$('#txPaper', el);
      if (paper) paper.className = `card tx-paper tx-edit cat-${cat.dataset.cat}`;
      scheduleSave();
      return;
    }
    const para = e.target.closest('.tx-body.cram [data-p]');
    if (para) {
      const i = Number(para.dataset.p);
      if (revealed.has(i)) revealed.delete(i); else revealed.add(i);
      para.classList.toggle('shown', revealed.has(i));
      const o = L.$('#txOpened', el);
      if (o) o.textContent = `${revealed.size} / ${L.$$('.tx-body [data-p]', el).length}`;
      return;
    }
    const b = e.target.closest('[data-tx]');
    if (!b) return;
    const act = b.dataset.tx;
    if (act === 'finish') {
      flush();
      location.hash = curId ? '#texts?id=' + enc(curId) : '#texts';
      return;
    }
    const x = curId && L.textById(curId);
    if (!x) return;
    if (act === 'font-' || act === 'font+') {
      fontSize = Math.max(14, Math.min(28, fontSize + (act === 'font+' ? 2 : -2)));
      L.store('textFont', fontSize);
      const body = L.$('.tx-body', el);
      if (body) body.style.fontSize = fontSize + 'px';
    } else if (act === 'cram') {
      cram = !cram;
      revealed.clear();
      stopReading();
      renderReader(x);
    } else if (act === 'reveal' || act === 'hide') {
      revealed.clear();
      if (act === 'reveal') chunksOf(x).forEach((_, i) => revealed.add(i));
      renderReader(x);
    } else if (act === 'read') {
      readAloud(x);
    } else if (act === 'copy') {
      L.copy(x.body);
    } else if (act === 'pin') {
      L.updateText(x.id, { pinned: !x.pinned });
      L.toast(x.pinned ? 'Закреплён сверху списка 📌' : 'Откреплён', 'ok', 2000);
      renderReader(x);
    } else if (act === 'done') {
      L.updateText(x.id, { reads: x.reads + 1, lastRead: new Date().toISOString() });
      L.bump('texts');
      L.toast(`Отлично! Повторено ${x.reads} ${L.plural(x.reads, ['раз', 'раза', 'раз'])} 💪`, 'ok', 3000);
      if (cram) revealed.clear();
      renderReader(x);
    } else if (act === 'delete') {
      if (!(await L.confirm(`Удалить текст «${L.textTitle(x)}»? Он пропадёт на всех устройствах.`, { ok: 'Удалить', danger: true, title: 'Удалить текст?' }))) return;
      stopReading();
      const gone = L.deleteText(x.id);
      location.hash = '#texts';
      L.toast('Текст удалён', 'ok', 6000, { label: 'Вернуть', onClick: () => { L.restoreText(gone); location.hash = '#texts?id=' + enc(gone.id); } });
    }
  }

  L.views.texts = { mount, show };
})();

/* ===== js/view-settings.js ===== */
/* Lingua · Настройки: ИИ (Gemini / OpenAI), переводчик, языки, озвучка, карточки, тема, данные */
(function () {
  'use strict';
  const L = window.L;
  const SAMPLE = { ru: 'Доброе утро! Как дела?', de: 'Guten Morgen! Wie geht es dir?', en: 'Good morning! How are you?', pl: 'Dzień dobry! Jak się masz?' };
  let el;

  function mount(root) {
    el = root;
    el.addEventListener('click', onClick);
    el.addEventListener('change', onChange);
    el.addEventListener('input', (e) => {
      if (e.target.id === 'sRate') {
        L.state.settings.rate = Number(e.target.value);
        L.$('#sRateVal', el).textContent = Number(e.target.value).toFixed(2) + '×';
        L.saveSettings();
      } else if (e.target.id === 'sBgDim') {
        L.state.settings.bgDim = Number(e.target.value);
        L.$('#sBgDimVal', el).textContent = Math.round(Number(e.target.value) * 100) + '%';
        L.applyBg();
        L.saveSettings();
      }
    });
    L.on('voices', () => { if (!el.hidden) renderVoices(); });
    L.on('sync', () => { if (!el.hidden) renderSync(); });
  }
  function show() { render(); }

  /* ---------- Синхронизация ---------- */
  function deviceName() {
    const ua = navigator.userAgent;
    if (/iPhone|iPad/i.test(ua)) return 'iPhone';
    if (/Android/i.test(ua)) return 'Android';
    if (/Mac/i.test(ua)) return 'Mac';
    return 'PC';
  }
  function syncBlock() {
    const info = L.sync.info();
    const tokenUrl = 'https://github.com/settings/tokens/new?scopes=gist&description=' + encodeURIComponent('Polly ' + deviceName());
    if (!L.sync.enabled()) {
      return `
        <p class="hint" style="margin-top:0">Записи, карточки, чаты и уровни будут одинаковыми на компьютере и телефоне. Хранятся в скрытом Gist в твоём GitHub — бесплатно.</p>
        <ol class="steps">
          <li>Войди в <a href="https://github.com/login" target="_blank" rel="noopener">GitHub</a> на этом устройстве.</li>
          <li>Открой <a href="${L.esc(tokenUrl)}" target="_blank" rel="noopener">создание токена</a> — галочка <b>gist</b> там уже стоит. В «Expiration» выбери <b>No expiration</b>, внизу нажми <b>Generate token</b>.</li>
          <li>Скопируй токен (начинается на <code>ghp_</code>) и вставь сюда:</li>
        </ol>
        <div class="key-row">
          <input class="input" type="password" id="syncToken" placeholder="Вставь токен GitHub" autocomplete="off" spellcheck="false">
          <button type="button" class="btn primary" data-act="syncconnect">Подключить</button>
        </div>
        <div class="key-status" id="st-sync"></div>
        <p class="hint">🔒 Токен умеет работать только с твоими Gist и хранится только в этом браузере. На каждом устройстве создай свой токен — удалить его можно в любой момент на GitHub.</p>`;
    }
    return `
      <div class="row">
        <span class="key-status ok" style="margin:0">${L.icon('check', 16)} Подключено: GitHub @${L.esc(info.login)}</span>
        <span class="hint">· ${L.esc(L.sync.label())}</span>
        <span class="grow"></span>
        <button type="button" class="btn sm" data-act="syncnow">${L.icon('refresh', 15)}Синхронизировать</button>
        <button type="button" class="btn sm danger" data-act="syncoff">Отключить</button>
      </div>
      ${info.status === 'error' ? `<p class="key-status bad">${L.esc(info.error)}</p>` : ''}
      <p class="hint" style="margin-bottom:0">Синхронизация идёт сама: при открытии приложения и через несколько секунд после изменений. Gist скрытый — его не видно в профиле и поиске, но по прямой ссылке открыть технически можно, поэтому не храни в блокноте пароли и личное.</p>`;
  }
  function renderSync() {
    const box = L.$('#syncBody', el);
    if (!box || (document.activeElement && document.activeElement.id === 'syncToken')) return;
    box.innerHTML = syncBlock();
  }
  async function connectSync(btn) {
    const input = L.$('#syncToken', el);
    const stEl = L.$('#st-sync', el);
    const token = input.value.trim().replace(/\s+/g, '');
    if (!token) { L.toast('Вставь токен в поле', 'error'); input.focus(); return; }
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span>Подключаю…';
    stEl.className = 'key-status';
    stEl.textContent = '';
    try {
      const r = await L.sync.connect(token);
      input.value = '';
      if (r.ok) L.toast(r.found ? `Синхронизация подключена ✅ Записи с других устройств загружены.` : 'Синхронизация подключена ✅ Облачная копия создана.', 'ok', 6000);
      if (r.extra && r.extra.length) L.toast(`У токена есть лишние права (${r.extra.join(', ')}). Безопаснее создать новый — только с «gist».`, 'info', 9000);
      render();
      L.updateNav();
    } catch (e) {
      stEl.className = 'key-status bad';
      stEl.textContent = e.message;
      btn.disabled = false;
      btn.textContent = 'Подключить';
    }
  }

  /* ---------- Блоки ИИ ---------- */
  function modelSelect(p, s) {
    const list = s[p + 'Models'] || [];
    const cur = s[p + 'Model'];
    const opts = list.includes(cur) || !cur ? list : [cur].concat(list);
    if (!opts.length) return '';
    const label = (id) => {
      if (p === 'gemini' && /lite/i.test(id)) return `${id} — больше бесплатных запросов`;
      if (p === 'gemini' && /flash/i.test(id)) return `${id} — умнее, запросов меньше`;
      if (p === 'openai' && /mini|nano/i.test(id)) return `${id} — дёшево`;
      return id;
    };
    return `<label class="field" style="margin-top:14px"><span>Модель</span>
      <select class="select" data-model="${p}">${opts.map((id) => `<option value="${L.esc(id)}" ${id === cur ? 'selected' : ''}>${L.esc(label(id))}</option>`).join('')}</select></label>`;
  }
  function keyStatus(p, s) {
    const k = s[p + 'Key'];
    return k
      ? `<div class="row" style="margin-top:10px"><span class="key-status ok">${L.icon('check', 16)} Ключ сохранён (…${L.esc(k.slice(-4))})</span><span class="grow"></span>
          <button type="button" class="btn sm" data-act="test" data-p="${p}">${L.icon('bolt', 15)}Проверить (1 запрос)</button>
          <button type="button" class="btn sm danger" data-act="delkey" data-p="${p}">Удалить ключ</button></div>`
      : '';
  }
  function inviteBlock(s) {
    if (!L.PROXY_URL) return '';
    if (s.invite) {
      return `<div class="notice"><b>✅ ИИ работает по коду приглашения</b> — свой ключ не нужен.
        <button type="button" class="btn sm" data-act="delinvite" style="margin-left:8px">Убрать код</button></div>
        <p class="hint">Если ИИ пишет «лимит исчерпан» — общий лимит на сегодня кончился. Можно вставить свой бесплатный ключ ниже (по желанию).</p>`;
    }
    return `<div class="notice"><b>Есть код приглашения от друга?</b> Вставь его — и ИИ заработает сразу, без своего ключа.
      <div class="key-row" style="margin-top:8px">
        <input class="input" id="invite-code" placeholder="Код приглашения" autocomplete="off" spellcheck="false">
        <button type="button" class="btn primary" data-act="saveinvite">Сохранить</button>
      </div></div>
      <p class="hint">Или подключи свой бесплатный ключ Gemini:</p>`;
  }
  function geminiBlock(s) {
    return `
      ${inviteBlock(s)}
      <ol class="steps">
        <li>Открой <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> и войди своим Google-аккаунтом.</li>
        <li>Нажми <b>«Create API key»</b> (создать ключ). Карта не нужна.</li>
        <li>Скопируй ключ и вставь сюда:</li>
      </ol>
      <div class="key-row">
        <input class="input" type="password" id="key-gemini" placeholder="${s.geminiKey ? 'Вставь новый ключ, чтобы заменить' : 'Вставь ключ Gemini'}" autocomplete="off" spellcheck="false">
        <button type="button" class="btn primary" data-act="savekey" data-p="gemini">Проверить и сохранить</button>
      </div>
      <div class="key-status" id="st-gemini"></div>
      ${keyStatus('gemini', s)}
      ${modelSelect('gemini', s)}
      <p class="hint">Бесплатный лимит — от нескольких десятков запросов в день (зависит от модели). Свой точный лимит видно в AI Studio. Модель «Flash-Lite» даёт больше запросов, «Flash» — умнее.</p>
      <p class="hint">🔒 Ключ хранится только в этом браузере и отправляется только в Google. Никому его не показывай. По условиям Google для жителей ЕС запросы не используются для обучения моделей — но всё равно не пиши в чат пароли и личные данные.</p>`;
  }
  function openaiBlock(s) {
    return `
      <div class="notice warn"><b>Подписка ChatGPT Plus сюда не подключается.</b> У API отдельный счёт: пополнение от $5 (может добавиться НДС), списывается только за запросы. Для этого приложения $5, по моей оценке, хватит на 2–4 месяца.</div>
      <ol class="steps">
        <li>Открой <a href="https://platform.openai.com/settings/organization/billing/overview" target="_blank" rel="noopener">platform.openai.com → Billing</a> и пополни баланс (это делаешь ты сам).</li>
        <li><b>Не включай автопополнение (Auto recharge)</b> — тогда больше внесённой суммы не спишут.</li>
        <li>Открой <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">API keys</a> → «Create new secret key» → скопируй и вставь сюда:</li>
      </ol>
      <div class="key-row">
        <input class="input" type="password" id="key-openai" placeholder="${s.openaiKey ? 'Вставь новый ключ, чтобы заменить' : 'Вставь ключ OpenAI'}" autocomplete="off" spellcheck="false">
        <button type="button" class="btn primary" data-act="savekey" data-p="openai">Проверить и сохранить</button>
      </div>
      <div class="key-status" id="st-openai"></div>
      ${keyStatus('openai', s)}
      ${modelSelect('openai', s)}
      <p class="hint">🔒 Ключ хранится только в этом браузере и отправляется только в OpenAI. Никому его не показывай.</p>`;
  }

  /* ---------- Вся страница ---------- */
  function render() {
    const s = L.state.settings;
    const day = L.state.stats.days[L.today()] || {};
    const bytes = Object.keys(localStorage).filter((k) => k.startsWith(L.PREFIX)).reduce((a, k) => a + (localStorage.getItem(k) || '').length * 2, 0);
    const msgs = L.state.threads.reduce((a, t) => a + t.msgs.length, 0);
    el.innerHTML = `
      <header class="page-head"><div><h1>Настройки</h1><p class="sub">Данные хранятся в этом браузере${L.sync.enabled() ? ' и в облачной копии в твоём GitHub' : ''}.</p></div></header>

      <section class="card">
        <h2>${L.icon('sparkles')} ИИ-помощник</h2>
        <div class="seg" id="sProv">
          <button type="button" data-prov="gemini" class="${s.provider === 'gemini' ? 'on' : ''}">Gemini · бесплатно</button>
          <button type="button" data-prov="openai" class="${s.provider === 'openai' ? 'on' : ''}">OpenAI · платно</button>
        </div>
        <div class="prov-body">${s.provider === 'openai' ? openaiBlock(s) : geminiBlock(s)}</div>
        <p class="hint" style="margin-bottom:0">Запросов к ИИ сегодня: <b>${day.ai || 0}</b> · сейчас работает: <b>${L.ai.ready() ? L.esc(L.ai.name() + ' · ' + L.ai.model()) : 'не подключён'}</b></p>
      </section>

      <section class="card">
        <h2>${L.icon('refresh')} Синхронизация ПК ↔ телефон</h2>
        <div id="syncBody">${syncBlock()}</div>
      </section>

      <section class="card">
        <h2>${L.icon('translate')} Переводчик</h2>
        <label class="field"><span>Чем переводить</span>
          <select class="select" id="sEngine">
            <option value="auto" ${s.translateEngine === 'auto' ? 'selected' : ''}>Авто: переводчик браузера (бесплатно, без лимитов), если его нет — ИИ</option>
            <option value="ai" ${s.translateEngine === 'ai' ? 'selected' : ''}>Всегда ИИ — с разбором грамматики и родом слов (тратит запросы)</option>
            <option value="browser" ${s.translateEngine === 'browser' ? 'selected' : ''}>Только переводчик браузера</option>
          </select></label>
        <p class="hint" style="margin:0">Встроенный переводчик в этом браузере: <b>${L.bt.broken() ? 'есть, но не отвечает' : L.bt.present() ? 'есть ✅' : 'нет'}</b>${L.bt.supported() ? '' : ' — он работает в Google Chrome для компьютера (версия 138+). Без него переводит ИИ.'}</p>
      </section>

      <section class="card">
        <h2>${L.icon('cards')} Мои языки</h2>
        ${L.LEARN.map((l) => `<div class="set-row">${L.badge(l)}<span class="grow">${L.LANGS[l].name}</span>
          <label class="check">уровень <select class="select sm" data-level="${l}">${L.LEVELS.map((v) => `<option ${s.levels[l] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="check"><input type="checkbox" class="switch" data-learn="${l}" ${s.learn[l] ? 'checked' : ''}> в карточках</label></div>`).join('')}
        <div class="set-row"><span class="grow">Новых карточек в день</span><input class="input sm" type="number" id="sNew" min="0" max="200" value="${Number(s.newPerDay) || 0}" style="width:90px"></div>
        <p class="hint" style="margin:8px 0 0">Уровень подсказывает репетитору и переводчику, насколько сложно объяснять.</p>
      </section>

      <section class="card">
        <h2>${L.icon('speaker')} Озвучка</h2>
        <div id="sVoices"></div>
        <div class="set-row"><span class="grow">Английский акцент</span>
          <select class="select sm" id="sEnVar"><option value="en-US" ${s.enVariant === 'en-US' ? 'selected' : ''}>американский</option><option value="en-GB" ${s.enVariant === 'en-GB' ? 'selected' : ''}>британский</option></select></div>
        <div class="set-row"><span class="grow">Скорость речи <b id="sRateVal">${Number(s.rate).toFixed(2)}×</b></span><input type="range" id="sRate" min="0.6" max="1.3" step="0.05" value="${s.rate}" style="max-width:240px"></div>
        <div class="set-row"><span class="grow">Озвучивать ответ в карточках автоматически</span><input type="checkbox" class="switch" id="sAuto" ${s.autoSpeak ? 'checked' : ''}></div>
      </section>

      <section class="card">
        <h2>${L.icon('settings')} Оформление</h2>
        <div class="seg" id="sTheme">
          <button type="button" data-th="dark" class="${s.theme === 'dark' ? 'on' : ''}">Тёмная</button>
          <button type="button" data-th="light" class="${s.theme === 'light' ? 'on' : ''}">Светлая</button>
          <button type="button" data-th="auto" class="${s.theme === 'auto' ? 'on' : ''}">Как в системе</button>
        </div>
        <div class="bg-head"><b>Фон</b><span class="hint">нажми, чтобы поставить</span></div>
        <div class="bg-grid" id="sBg">
          ${L.BGS.map((b) => `<button type="button" class="bg-tile ${s.bg === b.id ? 'on' : ''} ${b.make ? '' : 'none'}" data-bg="${b.id}" title="${L.esc(b.name)}"
            style="${b.make ? L.esc('background-image:' + L.bgUrl(b.id)) : ''}"><span>${L.esc(b.name)}</span>${s.bg === b.id ? `<i>${L.icon('check', 14)}</i>` : ''}</button>`).join('')}
        </div>
        <div class="set-row" id="sBgDimRow" ${s.bg === 'none' ? 'hidden' : ''}><span class="grow">Затемнение фона <b id="sBgDimVal">${Math.round((Number(s.bgDim) || 0) * 100)}%</b><br><span class="hint">Больше — текст читается легче</span></span>
          <input type="range" id="sBgDim" min="0" max="0.8" step="0.05" value="${Number(s.bgDim) || 0}" style="max-width:240px"></div>
      </section>

      <section class="card">
        <h2>${L.icon('download')} Данные</h2>
        <p class="hint">Записей: <b>${L.state.notes.length}</b> · текстов: <b>${L.state.texts.length}</b> · чатов: <b>${L.state.threads.length}</b> · сообщений в чатах: <b>${msgs}</b> · занято ≈ <b>${Math.ceil(bytes / 1024)} КБ</b> из ~5 000 КБ.<br>
          Данные живут в этом браузере. Если очистить «данные сайтов» в браузере — записи пропадут, поэтому раз в неделю скачивай копию.</p>
        <div class="row">
          <button type="button" class="btn" data-act="export">${L.icon('download')}Скачать резервную копию</button>
          <label class="btn file-btn">${L.icon('upload')}Восстановить из копии<input type="file" id="sImport" accept=".json,application/json" hidden></label>
          <button type="button" class="btn" data-act="telegram">${L.icon('upload')}Импорт из Telegram</button>
        </div>
        <div class="danger-zone row between">
          <span class="hint">Удалить всё: записи, карточки, чаты, ключи и настройки.</span>
          <button type="button" class="btn danger" data-act="wipe">${L.icon('trash')}Удалить все данные</button>
        </div>
      </section>`;
    renderVoices();
  }

  function renderVoices() {
    const box = L.$('#sVoices', el);
    if (!box) return;
    if (!L.speech.available()) { box.innerHTML = '<p class="hint">Этот браузер не умеет озвучивать текст.</p>'; return; }
    box.innerHTML = L.ALL.map((l) => {
      const list = L.speech.list(l);
      const auto = L.speech.pick(l);
      const cur = L.state.settings.voices[l];
      return `<div class="set-row">${L.badge(l)}
        ${list.length
          ? `<select class="select" data-voice="${l}"><option value="">Авто${auto ? ' — ' + L.esc(auto.name) : ''}</option>${list.map((v) => `<option value="${L.esc(v.voiceURI)}" ${v.voiceURI === cur ? 'selected' : ''}>${L.esc(v.name)}</option>`).join('')}</select>`
          : `<span class="hint grow">Голосов для этого языка нет${L.speech.voices.length ? ' — попробуй браузер Microsoft Edge' : ' (загружаются…)'}.</span>`}
        <button type="button" class="icon-btn" data-act="voicetest" data-l="${l}" title="Послушать">${L.icon('speaker')}</button></div>`;
    }).join('');
  }

  /* ---------- Ключи ---------- */
  async function saveKey(p, btn) {
    const s = L.state.settings;
    const input = L.$('#key-' + p, el);
    const st = L.$('#st-' + p, el);
    const key = input.value.trim().replace(/\s+/g, '');
    if (!key) { L.toast('Вставь ключ в поле', 'error'); input.focus(); return; }
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span>Проверяю…';
    st.className = 'key-status';
    st.textContent = '';
    try {
      const models = await L.ai.listModels(p, key);
      if (!models.length) throw new Error('Ключ принят, но подходящих моделей не нашлось. Попробуй позже.');
      s[p + 'Key'] = key;
      s[p + 'Models'] = models;
      if (!s[p + 'Model'] || !models.includes(s[p + 'Model'])) s[p + 'Model'] = L.ai.pickDefault(p, models);
      s.provider = p;
      L.saveSettings();
      L.toast(`Ключ работает ✅ ИИ подключён: ${L.ai.name(p)}`, 'ok', 4000);
      render();
      L.updateNav();
    } catch (e) {
      st.className = 'key-status bad';
      st.textContent = e.message;
      btn.disabled = false;
      btn.textContent = 'Проверить и сохранить';
    }
  }
  async function testAI(btn) {
    btn.disabled = true;
    const old = btn.innerHTML;
    btn.innerHTML = '<span class="spin"></span>Жду ответ…';
    try {
      const t = await L.ai.chat({ messages: [{ role: 'user', content: 'Ответь одной короткой фразой по-польски с переводом на русский: «Привет, я готов учиться!»' }], temperature: 0.5 });
      L.toast(`ИИ ответил: ${L.stripMd(t).slice(0, 160)}`, 'ok', 8000);
    } catch (e) {
      L.toast(e.message, 'error', 9000);
    }
    btn.disabled = false;
    btn.innerHTML = old;
  }

  /* ---------- Резервная копия ---------- */
  function exportData() {
    const settings = Object.assign({}, L.state.settings, { geminiKey: '', openaiKey: '' });
    // app: 'lingua' — внутреннее имя формата, его не меняем, чтобы старые и новые копии читались одинаково
    const data = { app: 'lingua', version: 2, exported: new Date().toISOString(), notes: L.state.notes, texts: L.state.texts, textsDeleted: L.state.textsDeleted, threads: L.state.threads, threadsDeleted: L.state.threadsDeleted, stats: L.state.stats, history: L.state.history, settings };
    L.download(`mercy-backup-${L.today()}.json`, JSON.stringify(data, null, 1));
    L.toast('Копия скачана (ключи в неё не попадают)', 'ok', 4000);
  }
  L.exportBackup = exportData;
  async function importData(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { L.toast('Не получилось прочитать файл копии.', 'error'); return; }
    if (!data || data.app !== 'lingua' || !Array.isArray(data.notes)) { L.toast('Это не резервная копия Polly (Lingua).', 'error', 5000); return; }
    const byId = new Map(L.state.notes.map((n) => [n.id, n]));
    let added = 0, updated = 0;
    for (const raw of data.notes) {
      if (!raw || !raw.id) continue;
      const n = Object.assign({ note: '', tags: [], src: 'manual', srs: {}, created: new Date().toISOString() }, raw, { t: L.cleanT(raw.t) });
      const ex = byId.get(n.id);
      if (!ex) { byId.set(n.id, n); added++; }
      else if (String(n.updated || '') > String(ex.updated || '')) { byId.set(n.id, n); updated++; }
    }
    const cnt = data.notes.length;
    if (!(await L.confirm(`В копии ${cnt} ${L.plural(cnt, ['запись', 'записи', 'записей'])}. Будет добавлено новых: ${added}, обновлено: ${updated}. Текущие записи останутся.`, { ok: 'Восстановить' }))) return;
    L.state.notes = Array.from(byId.values());
    const days = (data.stats && data.stats.days) || {};
    Object.keys(days).forEach((k) => {
      const cur = L.state.stats.days[k] || (L.state.stats.days[k] = {});
      Object.keys(days[k] || {}).forEach((f) => { cur[f] = Math.max(cur[f] || 0, Number(days[k][f]) || 0); });
    });
    // чаты: новый формат (threads) и старый (chats по языкам) — объединяем с текущими, ничего не теряя
    L.setThreads(L.mergeThreads([L.state.threads, data.threads, L.legacyThreads(data.chats, data.chatCleared)], L.state.threadsDeleted));
    // тексты для зубрёжки: добавляем новые, обновляем, если в копии свежее
    (Array.isArray(data.texts) ? data.texts : []).forEach((raw) => {
      if (!raw || !raw.id || L.state.textsDeleted[raw.id]) return;
      const x = L.canonText(raw);
      const ex = L.textById(x.id);
      if (!ex) L.state.texts.push(x);
      else if (x.updated > ex.updated) Object.assign(ex, x);
    });
    L.saveTexts();
    L.saveNotes();
    L.saveStats();
    L.saveChats();
    L.toast(`Восстановлено ✅ Новых записей: ${added}`, 'ok', 5000);
    render();
  }
  async function wipe() {
    const cloud = L.sync.enabled() ? ' Копия в GitHub останется: если снова подключишь синхронизацию, записи вернутся.' : '';
    if (!(await L.confirm(`Удалить все данные Polly в этом браузере? Пропадут ${L.state.notes.length} записей, карточки, чаты и ключи.${cloud}`, { ok: 'Удалить', danger: true }))) return;
    if (!(await L.confirm('Точно? Отменить будет нельзя. Если есть сомнения — сначала скачай резервную копию.', { ok: 'Да, удалить всё', danger: true, title: 'Последнее предупреждение' }))) return;
    Object.keys(localStorage).filter((k) => k.startsWith(L.PREFIX)).forEach((k) => localStorage.removeItem(k));
    location.hash = '#home';
    location.reload();
  }

  /* ---------- События ---------- */
  function onClick(e) {
    const prov = e.target.closest('[data-prov]');
    if (prov) { L.state.settings.provider = prov.dataset.prov; L.saveSettings(); render(); L.updateNav(); return; }
    const bg = e.target.closest('[data-bg]');
    if (bg) {
      L.state.settings.bg = bg.dataset.bg;
      L.saveSettings();
      L.applyBg();
      L.$$('#sBg .bg-tile', el).forEach((t) => {
        const on = t === bg;
        t.classList.toggle('on', on);
        const i = t.querySelector('i');
        if (on && !i) t.insertAdjacentHTML('beforeend', `<i>${L.icon('check', 14)}</i>`);
        if (!on && i) i.remove();
      });
      L.$('#sBgDimRow', el).hidden = bg.dataset.bg === 'none';
      return;
    }
    const th = e.target.closest('[data-th]');
    if (th) {
      L.state.settings.theme = th.dataset.th;
      L.saveSettings();
      L.applyTheme();
      L.$$('#sTheme button', el).forEach((b) => b.classList.toggle('on', b === th));
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const s = L.state.settings;
    if (act === 'savekey') saveKey(b.dataset.p, b);
    else if (act === 'saveinvite') {
      const v = (L.$('#invite-code', el).value || '').trim();
      if (!v) { L.toast('Вставь код приглашения.', 'error', 3000); return; }
      s.invite = v; L.saveSettings(); render(); L.updateNav();
      L.toast('Код сохранён — ИИ работает без своего ключа ✅', 'ok', 3500);
    } else if (act === 'delinvite') { s.invite = ''; L.saveSettings(); render(); L.updateNav(); }
    else if (act === 'syncconnect') connectSync(b);
    else if (act === 'syncnow') {
      b.disabled = true;
      L.sync.now('manual').then((ok) => { if (ok) L.toast('Синхронизировано ✅', 'ok', 2500); renderSync(); });
    } else if (act === 'syncoff') {
      L.confirm('Отключить синхронизацию на этом устройстве? Записи останутся и здесь, и в облаке GitHub.', { ok: 'Отключить', danger: true }).then((ok) => {
        if (!ok) return;
        L.sync.disconnect();
        render();
        L.updateNav();
      });
    } else if (act === 'test') testAI(b);
    else if (act === 'delkey') {
      L.confirm(`Удалить ключ ${L.ai.name(b.dataset.p)} из этого браузера?`, { ok: 'Удалить', danger: true }).then((ok) => {
        if (!ok) return;
        s[b.dataset.p + 'Key'] = '';
        L.saveSettings();
        render();
        L.updateNav();
      });
    } else if (act === 'voicetest') L.speech.speak(SAMPLE[b.dataset.l], b.dataset.l, { btn: b });
    else if (act === 'export') exportData();
    else if (act === 'telegram') L.importTelegram();
    else if (act === 'wipe') wipe();
  }
  function onChange(e) {
    const x = e.target;
    const s = L.state.settings;
    if (x.dataset.model) { s[x.dataset.model + 'Model'] = x.value; L.saveSettings(); L.toast('Модель выбрана: ' + x.value, 'ok', 2000); return; }
    if (x.dataset.level) { s.levels[x.dataset.level] = x.value; L.touchPrefs(); return; }
    if (x.dataset.learn) { s.learn[x.dataset.learn] = x.checked; L.touchPrefs(); L.updateNav(); return; }
    if (x.dataset.voice) { s.voices[x.dataset.voice] = x.value; L.saveSettings(); return; }
    if (x.id === 'sEngine') { s.translateEngine = x.value; L.saveSettings(); return; }
    if (x.id === 'sNew') { s.newPerDay = Math.max(0, Math.min(200, Math.round(Number(x.value) || 0))); x.value = s.newPerDay; L.touchPrefs(); L.updateNav(); return; }
    if (x.id === 'sEnVar') { s.enVariant = x.value; L.saveSettings(); renderVoices(); return; }
    if (x.id === 'sAuto') { s.autoSpeak = x.checked; L.saveSettings(); return; }
    if (x.id === 'sImport' && x.files && x.files[0]) { importData(x.files[0]); x.value = ''; }
  }

  L.views.settings = { mount, show };
})();

/* ===== js/wisdom.js ===== */
/* Polly · Мудрость дня: цитата на английском + перевод на русский.
   Только настоящие цитаты с точным источником. Английский текст — дословно из перевода, указанного в tr
   (сверено 01.12.2026 по Wikiquote, Wikisource, MIT Classics). Перевод на русский — наш, с английского.
   Многоточие в начале или конце значит, что цитата взята из середины фразы. */
(function () {
  'use strict';
  const L = window.L;

  const MA = ['Marcus Aurelius', 'Марк Аврелий'];
  const SE = ['Seneca', 'Сенека'];
  const EP = ['Epictetus', 'Эпиктет'];
  const LONG = 'George Long';
  const GUM = 'Richard M. Gummere';

  // [англ. текст, перевод, [автор, автор по-русски], источник, переводчик на английский]
  const Q = [
    ['No longer talk at all about the kind of man that a good man ought to be, but be such.', 'Хватит рассуждать о том, каким должен быть хороший человек, — будь им.', MA, 'Meditations 10.16', LONG],
    ['While we are postponing, life speeds by.', 'Пока мы откладываем, жизнь проносится мимо.', SE, 'Letters to Lucilius 1.3', GUM],
    ['First say to yourself what you would be; and then do what you have to do.', 'Сначала скажи себе, кем ты хочешь быть, а затем делай то, что должен.', EP, 'Discourses 3.23', ''],
    ['…we become just by doing just acts, temperate by doing temperate acts, brave by doing brave acts.', '…мы становимся справедливыми, совершая справедливые поступки, сдержанными — сдержанные, храбрыми — храбрые.', ['Aristotle', 'Аристотель'], 'Nicomachean Ethics II.1', 'W. D. Ross'],
    ['We suffer more often in imagination than in reality.', 'Мы чаще страдаем в воображении, чем на самом деле.', SE, 'Letters to Lucilius 13.4', GUM],
    ['A journey of a thousand li starts with a single step.', 'Путь в тысячу ли начинается с одного шага.', ['Laozi', 'Лао-цзы'], 'Tao Te Ching, ch. 64', ''],
    ['In the morning when thou risest unwillingly, let this thought be present — I am rising to the work of a human being.', 'Утром, когда встаёшь неохотно, держи в голове мысль: я встаю, чтобы делать работу человека.', MA, 'Meditations 5.1', LONG],
    ['Every habit and faculty is confirmed and strengthened by the corresponding actions, that of walking by walking, that of running by running.', 'Всякая привычка и способность укрепляется соответствующими действиями: умение ходить — ходьбой, умение бегать — бегом.', EP, 'Discourses 2.18', ''],
    ['Well done is better than well said.', 'Хорошо сделанное лучше хорошо сказанного.', ['Benjamin Franklin', 'Бенджамин Франклин'], "Poor Richard's Almanack, 1737", ''],
    ['When a man does not know what harbour he is making for, no wind is the right wind.', 'Когда человек не знает, к какой гавани держит путь, ни один ветер не будет попутным.', SE, 'Letters to Lucilius 71.3', GUM],
    ['Such as are thy habitual thoughts, such also will be the character of thy mind; for the soul is dyed by the thoughts.', 'Каковы твои привычные мысли, таким будет и твой ум: душа окрашивается мыслями.', MA, 'Meditations 5.16', LONG],
    ['He who has begun has half done. Dare to be wise; begin!', 'Начал — значит, полдела сделано. Решись быть мудрым — начни!', ['Horace', 'Гораций'], 'Epistles I.2.40–41', ''],
    ['For it is impossible for anyone to begin to learn that which he thinks he already knows.', 'Невозможно начать учиться тому, что, как тебе кажется, ты уже знаешь.', EP, 'Discourses 2.17', ''],
    ['It is not the man who has too little, but the man who craves more, that is poor.', 'Беден не тот, у кого мало, а тот, кто хочет больше.', SE, 'Letters to Lucilius 2.6', GUM],
    ['…that which is an obstacle on the road helps us on this road.', '…то, что мешает на пути, помогает нам идти по этому пути.', MA, 'Meditations 5.20', LONG],
    ['What does not kill me, makes me stronger.', 'Что меня не убивает, делает меня сильнее.', ['Friedrich Nietzsche', 'Фридрих Ницше'], 'Twilight of the Idols, Maxims and Arrows 8', ''],
    ['No thing great is created suddenly, any more than a bunch of grapes or a fig.', 'Ничто великое не создаётся сразу — как и виноградная гроздь или смоква.', EP, 'Discourses 1.15', ''],
    ['Associate with those who will make a better man of you.', 'Держись тех, кто сделает тебя лучше.', SE, 'Letters to Lucilius 7.8', GUM],
    ['To have faults and not to reform them, — this, indeed, should be pronounced having faults.', 'Иметь недостатки и не исправлять их — вот что по-настоящему значит иметь недостатки.', ['Confucius', 'Конфуций'], 'Analects 15.29', 'James Legge'],
    ['Look within. Within is the fountain of good, and it will ever bubble up, if thou wilt ever dig.', 'Смотри внутрь. Внутри — источник добра, и он будет бить всегда, если ты всегда будешь копать.', MA, 'Meditations 7.59', LONG],
    ['Drops of water hollow out a stone.', 'Капля камень точит.', ['Ovid', 'Овидий'], 'Epistulae ex Ponto IV.10.5', 'A. L. Wheeler'],
    ['…begin at once to live, and count each separate day as a separate life.', '…начни жить прямо сейчас и считай каждый день отдельной жизнью.', SE, 'Letters to Lucilius 101.10', GUM],
    ['If you would be a good reader, read; if a writer, write.', 'Хочешь хорошо читать — читай; хочешь писать — пиши.', EP, 'Discourses 2.18', ''],
    ['The credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood…', 'Честь принадлежит тому, кто действительно стоит на арене, чьё лицо покрыто пылью, потом и кровью…', ['Theodore Roosevelt', 'Теодор Рузвельт'], 'Speech “Citizenship in a Republic”, Paris, 1910', ''],
    ['If thou art pained by any external thing, it is not this thing that disturbs thee, but thy own judgement about it.', 'Если тебя мучает что-то внешнее, то тревожит тебя не сама вещь, а твоё суждение о ней.', MA, 'Meditations 8.47', LONG],
    ['Wisdom comes haphazard to no man.', 'Мудрость ни к кому не приходит случайно.', SE, 'Letters to Lucilius 76.6', GUM],
    ['Men are disturbed, not by things, but by the principles and notions which they form concerning things.', 'Людей тревожат не сами вещи, а их представления и мнения о вещах.', EP, 'Enchiridion 5', 'Elizabeth Carter'],
    ["Lose no Time. Be always employ'd in something useful.", 'Не теряй времени. Всегда будь занят чем-то полезным.', ['Benjamin Franklin', 'Бенджамин Франклин'], 'Autobiography, the virtue of Industry', ''],
    ['If it is not right, do not do it: if it is not true, do not say it.', 'Если это неправильно — не делай. Если это неправда — не говори.', MA, 'Meditations 12.17', LONG],
    ['It is not that we have a short space of time, but that we waste much of it.', 'Дело не в том, что у нас мало времени, а в том, что мы много его теряем.', SE, 'On the Shortness of Life 1', 'John W. Basore'],
    ['For one swallow does not make a summer, nor does one day…', 'Одна ласточка не делает лета, как и один день…', ['Aristotle', 'Аристотель'], 'Nicomachean Ethics I.7', 'W. D. Ross'],
    ['The best way of avenging thyself is not to become like the wrong doer.', 'Лучший способ отомстить — не становиться похожим на обидчика.', MA, 'Meditations 6.6', LONG],
    ['…the life which is unexamined is not worth living…', '…жизнь без исследования себя не стоит того, чтобы жить…', ['Socrates', 'Сократ'], 'Plato, Apology 38a', 'Benjamin Jowett'],
    ['Some things are in our control and others not.', 'Одно в нашей власти, другое — нет.', EP, 'Enchiridion 1', ''],
    ['It is with life as it is with a play, — it matters not how long the action is spun out, but how good the acting is.', 'С жизнью как с пьесой: важно не то, как долго тянется действие, а то, как хорошо играют.', SE, 'Letters to Lucilius 77.20', GUM],
    ['…very little indeed is necessary for living a happy life.', '…для счастливой жизни нужно совсем немного.', MA, 'Meditations 7.67', LONG],
    ['The great thing, then, in all education, is to make our nervous system our ally instead of our enemy.', 'Главное во всяком воспитании — сделать нервную систему своим союзником, а не врагом.', ['William James', 'Уильям Джеймс'], 'The Principles of Psychology, ch. 4 “Habit”, 1890', ''],
    ['…men learn while they teach.', '…люди учатся, когда учат других.', SE, 'Letters to Lucilius 7.8', GUM],
    ['When you know a thing, to hold that you know it; and when you do not know a thing, to allow that you do not know it; — this is knowledge.', 'Знаешь — считай, что знаешь; не знаешь — признай, что не знаешь. Это и есть знание.', ['Confucius', 'Конфуций'], 'Analects 2.17', 'James Legge'],
    ['The universe is transformation: life is opinion.', 'Мир — это изменение, жизнь — это мнение.', MA, 'Meditations 4.3', LONG],
    ['The point is, not how long you live, but how nobly you live.', 'Важно не то, как долго ты живёшь, а то, как достойно.', SE, 'Letters to Lucilius 101.15', GUM],
    ["Seize the present, trust tomorrow e'en as little as you may.", 'Лови нынешний день и как можно меньше верь завтрашнему.', ['Horace', 'Гораций'], 'Odes I.11', 'John Conington'],
    ['You will find rest from vain fancies if you perform every act in life as though it were your last.', 'Ты избавишься от пустых мыслей, если будешь делать каждое дело так, будто оно последнее в жизни.', MA, 'Meditations 2.5', ''],
    ['How many things are superfluous we fail to realize until they begin to be wanting…', 'Сколько у нас лишнего, мы понимаем, только когда этого начинает не хватать…', SE, 'Letters to Lucilius 123.6', GUM],
    ['…every man loves himself more than all the rest of men, but yet sets less value on his own opinion of himself than on the opinion of others.', '…каждый любит себя больше всех остальных, но своё мнение о себе ценит меньше, чем мнение других.', MA, 'Meditations 12.4', LONG],
    ['Everywhere means nowhere.', 'Кто везде — тот нигде.', SE, 'Letters to Lucilius 2.2', GUM],
    ['…hold every hour in your grasp.', '…держи в руках каждый час.', SE, 'Letters to Lucilius 1.2', GUM],
  ];
  L.QUOTES = Q.map(([en, ru, by, src, tr]) => ({ en, ru, by: by[0], byRu: by[1], src, tr }));

  /* ---------- Какая цитата сегодня: меняется раз в день, «Следующая» листает дальше ---------- */
  const dayNum = () => { const [y, m, d] = L.today().split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  function idx() {
    const st = L.load('quote', {}) || {};
    const off = st.day === L.today() ? Number(st.off) || 0 : 0;
    return ((dayNum() * 7 + off) % L.QUOTES.length + L.QUOTES.length) % L.QUOTES.length; // ×7 — чтобы соседние дни не шли подряд по списку
  }
  function step(n) {
    const st = L.load('quote', {}) || {};
    const off = (st.day === L.today() ? Number(st.off) || 0 : 0) + n;
    L.store('quote', { day: L.today(), off });
    refresh();
  }

  function html(compact) {
    const i = idx();
    const q = L.QUOTES[i];
    return `<div class="card wisdom-card ${compact ? 'compact' : ''}">
      <div class="wisdom-top"><span class="wisdom-label">${L.icon('quote', 16)}Мудрость дня</span><span class="hint">${i + 1} / ${L.QUOTES.length}</span></div>
      <blockquote class="wisdom-en" lang="en">${L.esc(q.en)}</blockquote>
      <p class="wisdom-ru">${L.esc(q.ru)}</p>
      <div class="wisdom-by"><b>${L.esc(q.by)}</b> <span class="hint">· ${L.esc(q.byRu)}</span>
        <div class="wisdom-src">${L.esc(q.src)}${q.tr ? ` · пер. на англ.: ${L.esc(q.tr)}` : ''}</div></div>
      <div class="wisdom-acts">
        <button type="button" class="icon-btn" data-wq="say" title="Послушать по-английски" aria-label="Послушать по-английски">${L.icon('speaker', 17)}</button>
        <button type="button" class="icon-btn" data-wq="save" title="Сохранить в блокнот" aria-label="Сохранить в блокнот">${L.icon('star', 17)}</button>
        <span class="grow"></span>
        <span class="wisdom-nav">
          <button type="button" class="btn sm" data-wq="prev" title="Предыдущая цитата">${L.icon('prev', 15)}Предыдущая</button>
          <button type="button" class="btn sm" data-wq="next" title="Следующая цитата">Следующая${L.icon('next', 15)}</button>
        </span>
      </div>
    </div>`;
  }
  // Перерисовывает все места с цитатой: колонку справа и блок на главной
  function refresh() {
    L.$$('[data-wisdom]').forEach((box) => { box.innerHTML = html(box.dataset.wisdom === 'compact'); });
  }

  function onClick(e) {
    const b = e.target.closest('[data-wq]');
    if (!b) return;
    const q = L.QUOTES[idx()];
    const clean = (s) => s.replace(/^…\s*/, '').replace(/\s*…$/, '');
    if (b.dataset.wq === 'next') step(1);
    else if (b.dataset.wq === 'prev') step(-1);
    else if (b.dataset.wq === 'say') L.speech.speak(clean(q.en), 'en', { btn: b });
    else if (b.dataset.wq === 'save') {
      L.editNote(null, {
        title: 'Сохранить цитату в блокнот',
        src: 'quote',
        draft: { t: { en: clean(q.en), ru: clean(q.ru) }, note: `${q.by} — ${q.src}`, tags: ['цитата'] },
      });
    }
  }

  L.wisdom = {
    refresh,
    init() {
      document.addEventListener('click', onClick);
      refresh();
      // в полночь (или когда вернулись к открытому приложению на следующий день) — новая цитата
      let day = L.today();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && day !== L.today()) { day = L.today(); refresh(); } });
    },
  };
})();

/* ===== js/backgrounds.js ===== */
/* Polly · фоны приложения (Настройки → Оформление → Фон).
   Все фоны нарисованы кодом (SVG) — свои, в стиле примеров пользователя: город, неоновая волна, абстрактные линии,
   полигоны, эквалайзер, фиолетовый свет, сеть, «матрица», плексус, плюс минималистичные. Без чужих картинок и без интернета. */
(function () {
  'use strict';
  const L = window.L;
  const W = 1600, H = 1000;

  // Повторяемый «случай»: один и тот же фон рисуется одинаково
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const f = (n) => Math.round(n * 10) / 10;
  const svg = (defs, body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}${body}</svg>`;
  // «Свечение» без фильтров: одна линия несколько раз — от широкой и прозрачной к тонкой и яркой
  const glow = (d, stroke, k = 1) => [[16, 0.05], [8, 0.1], [3.5, 0.3], [1.3, 0.95]].map(([w, o]) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w * k}" stroke-opacity="${o}" stroke-linecap="round"/>`).join('');
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (c1, c2, t) => {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
  };

  /* ---------- Фоны в стиле примеров ---------- */
  function city() {
    const r = rng(7);
    let b = '';
    let x = -20;
    while (x < 1250) {
      const w = 34 + r() * 70, h = (x > 380 && x < 980 ? 200 : 90) + r() * (x > 380 && x < 980 ? 330 : 190);
      b += `<rect x="${f(x)}" y="${f(H - h)}" width="${f(w)}" height="${f(h)}"/>`;
      if (r() < 0.3) b += `<rect x="${f(x + w / 2 - 2)}" y="${f(H - h - 40 - r() * 50)}" width="4" height="${f(90)}"/>`;
      if (r() < 0.35) b += `<rect x="${f(x + 6)}" y="${f(H - h - 18)}" width="${f(w - 12)}" height="20"/>`;
      x += w + (r() < 0.25 ? 10 + r() * 30 : 2);
    }
    let lights = '';
    for (let i = 0; i < 160; i++) lights += `<rect x="${f(r() * 1200)}" y="${f(H - 40 - r() * 380)}" width="3" height="4" fill="#9ad8ff" opacity="${f(r() * 0.35)}"/>`;
    return svg(
      `<radialGradient id="g" cx="0.12" cy="0.05" r="1.15"><stop offset="0" stop-color="#5fd0ff"/><stop offset="0.35" stop-color="#1f8fd0"/><stop offset="0.75" stop-color="#0b4a7c"/><stop offset="1" stop-color="#05213d"/></radialGradient>
       <linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fdcff" stop-opacity="0"/><stop offset="1" stop-color="#7fdcff" stop-opacity="0.18"/></linearGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/><rect y="520" width="${W}" height="480" fill="url(#h)"/><g fill="#030a14">${b}</g>${lights}`,
    );
  }

  function neonWave() {
    const r = rng(11);
    let lines = '';
    for (let i = 0; i < 14; i++) {
      const o = i * 11;
      lines += glow(`M -80 ${900 - o} C 360 ${640 - o * 1.3}, 900 ${560 - o}, 1700 ${420 + o * 0.5}`, 'url(#rb)', i === 6 ? 2 : i % 3 === 0 ? 1.1 : 0.7);
    }
    let sparks = '';
    for (let i = 0; i < 70; i++) {
      const x = 850 + r() * 750, y = 250 + r() * 420, s = 1 + r() * 4;
      sparks += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}" fill="${r() < 0.5 ? '#ff9a3c' : '#ff4fa3'}" opacity="${f(0.3 + r() * 0.7)}"/>`;
    }
    return svg(
      `<radialGradient id="g" cx="0.5" cy="1" r="0.9"><stop offset="0" stop-color="#0e2a5c"/><stop offset="1" stop-color="#03040b"/></radialGradient>
       <linearGradient id="rb" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0"><stop offset="0" stop-color="#22e07a"/><stop offset="0.35" stop-color="#22c8ff"/><stop offset="0.6" stop-color="#5b5bff"/><stop offset="0.8" stop-color="#ff3fa8"/><stop offset="1" stop-color="#ffa23a"/></linearGradient>
       <radialGradient id="p" cx="0.5" cy="0.5" r="0.5"><stop offset="0.93" stop-color="#050816"/><stop offset="1" stop-color="#1b3a7a"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/>${lines}<circle cx="820" cy="1560" r="900" fill="url(#p)"/>${sparks}`,
    );
  }

  function abstractBlue() {
    const cols = ['#ff5fd1', '#b06bff', '#4fc3ff', '#ffd36b', '#7a7dff', '#ff8fb0'];
    let lines = '';
    cols.forEach((c, i) => {
      const o = i * 26;
      lines += glow(`M 420 ${1060 - o * 0.4} C 900 ${930 - o}, 1250 ${640 - o * 1.2}, 1700 ${-40 + o * 1.5}`, c, i === 1 ? 1.2 : 0.75);
    });
    lines += glow('M 380 1040 C 900 1000, 1300 900, 1700 760', '#4fc3ff', 0.6);
    return svg(
      `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1f6e"/><stop offset="0.55" stop-color="#0a1550"/><stop offset="1" stop-color="#050a2a"/></linearGradient>
       <radialGradient id="l" cx="0.8" cy="0.45" r="0.5"><stop offset="0" stop-color="#5b3bff" stop-opacity="0.35"/><stop offset="1" stop-color="#5b3bff" stop-opacity="0"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="${H}" fill="url(#l)"/>${lines}`,
    );
  }

  function lowPoly() {
    const r = rng(23), cols = 12, rows = 8, cw = W / (cols - 1), ch = H / (rows - 1);
    const pts = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const edgeX = i === 0 || i === cols - 1, edgeY = j === 0 || j === rows - 1;
      pts.push([i * cw + (edgeX ? 0 : (r() - 0.5) * cw * 0.8), j * ch + (edgeY ? 0 : (r() - 0.5) * ch * 0.8)]);
    }
    const P = (i, j) => pts[j * cols + i];
    let tri = '';
    const fill = (a, b, c) => {
      const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
      const t = Math.min(1, Math.max(0, (cx / W) * 0.7 + (cy / H) * 0.3));
      const base = mix('#3b9be0', '#7a5fd6', t);
      const light = mix(base, r() < 0.5 ? '#ffffff' : '#0a1640', 0.08 + r() * 0.16);
      tri += `<polygon points="${f(a[0])},${f(a[1])} ${f(b[0])},${f(b[1])} ${f(c[0])},${f(c[1])}" fill="${light}" stroke="${light}" stroke-width="0.8"/>`;
    };
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      fill(P(i, j), P(i + 1, j), P(i, j + 1));
      fill(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1));
    }
    return svg('', tri, '#4a7fd8');
  }

  function equalizer() {
    const r = rng(5);
    let bars = '';
    const n = 70, bw = 9, gap = 6, total = n * (bw + gap), x0 = (W - total) / 2, base = 720;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const env = Math.exp(-Math.pow((t - 0.55) * 3.2, 2));
      const h = 30 + env * 380 * (0.55 + r() * 0.6);
      const x = x0 + i * (bw + gap);
      bars += `<rect x="${f(x)}" y="${f(base - h)}" width="${bw}" height="${f(h)}" fill="url(#bar)"/>`;
      bars += `<rect x="${f(x)}" y="${base + 4}" width="${bw}" height="${f(h * 0.45)}" fill="url(#ref)"/>`;
      if (r() < 0.5) bars += `<rect x="${f(x)}" y="${f(base - h - 10 - r() * 20)}" width="${bw}" height="3" fill="#cfd3dc" opacity="0.5"/>`;
    }
    let grid = '';
    for (let x = 0; x <= W; x += 40) grid += `<path d="M${x} 0V${H}" stroke="#ffffff" stroke-opacity="0.025"/>`;
    return svg(
      `<radialGradient id="g" cx="0.5" cy="0.6" r="0.75"><stop offset="0" stop-color="#2a2d33"/><stop offset="1" stop-color="#060708"/></radialGradient>
       <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ecf2"/><stop offset="1" stop-color="#5b606b"/></linearGradient>
       <linearGradient id="ref" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a8f9a" stop-opacity="0.35"/><stop offset="1" stop-color="#8a8f9a" stop-opacity="0"/></linearGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/>${grid}${bars}`,
    );
  }

  function purpleLight() {
    let lines = '';
    for (let i = 0; i < 16; i++) {
      const o = i * 14, t = i / 15;
      lines += glow(`M -80 ${380 + o * 1.6} C 320 ${120 + o}, 620 ${720 - o * 0.6}, 1000 ${480 - o * 0.4} S 1500 ${220 + o * 0.5}, 1700 ${260 + o * 0.9}`, mix('#ff6bd5', '#6ab8ff', t), i % 5 === 0 ? 0.9 : 0.45);
    }
    return svg(
      `<radialGradient id="g" cx="0.35" cy="0.4" r="0.9"><stop offset="0" stop-color="#6a1fb3"/><stop offset="0.6" stop-color="#3a0b72"/><stop offset="1" stop-color="#14052b"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/>${lines}`,
    );
  }

  function plexus({ seed, bg, line1, line2, dots, orbs, band }) {
    const r = rng(seed);
    const pts = [];
    for (let i = 0; i < 120; i++) {
      const x = r() * W;
      const y = band ? 520 + Math.sin(x / 260) * 150 + (r() - 0.5) * 380 : r() * H;
      pts.push([x, y]);
    }
    let lines = '';
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 150) lines += `<path d="M${f(pts[i][0])} ${f(pts[i][1])}L${f(pts[j][0])} ${f(pts[j][1])}" stroke="${r() < 0.5 ? line1 : line2}" stroke-opacity="${f(0.75 - d / 220)}" stroke-width="1"/>`;
    }
    let p = pts.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.2 + r() * 2)}" fill="${dots}"/>`).join('');
    if (orbs) for (let i = 0; i < 14; i++) p += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(3 + r() * 16)}" fill="${r() < 0.6 ? '#ff4f9a' : '#7b5cff'}" opacity="${f(0.4 + r() * 0.5)}"/>`;
    return svg(`<radialGradient id="g" cx="0.6" cy="0.45" r="0.9"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/>${lines}${p}`);
  }

  function matrix() {
    const r = rng(42);
    let cols = '';
    for (let x = 10; x < W; x += 20) {
      for (let s = 0; s < 2; s++) {
        if (r() < 0.3) continue;
        const len = 8 + Math.floor(r() * 24), y0 = -100 + r() * H;
        for (let k = 0; k < len; k++) {
          const y = y0 + k * 17;
          if (y < 0 || y > H) continue;
          const head = k === len - 1;
          cols += `<rect x="${x}" y="${f(y)}" width="${head ? 5 : 4}" height="${head ? 11 : 7}" rx="1" fill="${head ? '#d4ffe0' : '#2ee66b'}" opacity="${f(head ? 1 : 0.12 + (k / len) * 0.7)}"/>`;
        }
      }
    }
    return svg(`<radialGradient id="g" cx="0.5" cy="0.4" r="0.9"><stop offset="0" stop-color="#06140b"/><stop offset="1" stop-color="#010302"/></radialGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#g)"/>${cols}`);
  }

  /* ---------- Минималистичные (от меня) ---------- */
  const aurora = () => svg(
    ['#7b5cff', '#18c7b3', '#3b6dff', '#c04bff'].map((c, i) => `<radialGradient id="a${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join(''),
    `<ellipse cx="380" cy="260" rx="620" ry="380" fill="url(#a0)"/><ellipse cx="1250" cy="380" rx="560" ry="360" fill="url(#a1)"/><ellipse cx="900" cy="900" rx="700" ry="380" fill="url(#a2)"/><ellipse cx="1500" cy="950" rx="420" ry="300" fill="url(#a3)"/>`,
    '#0a0b16',
  );
  const dots = () => svg(
    `<pattern id="d" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#ffffff" fill-opacity="0.2"/></pattern>
     <radialGradient id="v" cx="0.5" cy="0.4" r="0.85"><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.7"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#d)"/><rect width="${W}" height="${H}" fill="url(#v)"/>`,
    '#11131c',
  );
  const sunset = () => svg(
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140c2e"/><stop offset="0.55" stop-color="#5a2373"/><stop offset="0.85" stop-color="#d9506b"/><stop offset="1" stop-color="#ff9a5a"/></linearGradient>
     <radialGradient id="s"><stop offset="0" stop-color="#ffd19a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd19a" stop-opacity="0"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#g)"/><circle cx="1100" cy="860" r="260" fill="url(#s)"/><path d="M0 900H${W}" stroke="#fff" stroke-opacity="0.12"/>`,
  );
  function topo() {
    let l = '';
    for (let i = 0; i < 34; i++) {
      const y = -100 + i * 36;
      l += `<path d="M -50 ${y} C 300 ${y - 80 + (i % 5) * 20}, 600 ${y + 120}, 900 ${y + 20} S 1400 ${y - 140}, 1700 ${y + 40}" fill="none" stroke="#8b7cf6" stroke-opacity="${f(0.14 + (i % 4) * 0.06)}" stroke-width="1.4"/>`;
    }
    return svg('', l, '#0d0f1a');
  }
  function stars() {
    const r = rng(99);
    let s = '';
    for (let i = 0; i < 420; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(r() < 0.93 ? 0.6 + r() * 0.9 : 1.6 + r() * 1.2)}" fill="#fff" opacity="${f(0.2 + r() * 0.8)}"/>`;
    return svg(`<linearGradient id="m" x1="0" y1="1" x2="1" y2="0"><stop offset="0.3" stop-color="#6a5cff" stop-opacity="0"/><stop offset="0.5" stop-color="#6a5cff" stop-opacity="0.16"/><stop offset="0.7" stop-color="#6a5cff" stop-opacity="0"/></linearGradient>`,
      `<rect width="${W}" height="${H}" fill="url(#m)"/>${s}`, '#04050c');
  }
  const graphite = () => svg(
    `<pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V14" stroke="#fff" stroke-opacity="0.035" stroke-width="2"/></pattern>
     <radialGradient id="v" cx="0.5" cy="0.35" r="0.9"><stop offset="0" stop-color="#2b2e36"/><stop offset="1" stop-color="#0b0c0f"/></radialGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#v)"/><rect width="${W}" height="${H}" fill="url(#p)"/>`,
  );
  const midnight = () => svg(`<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1660"/><stop offset="0.55" stop-color="#120a2c"/><stop offset="1" stop-color="#05040b"/></linearGradient>`,
    `<rect width="${W}" height="${H}" fill="url(#g)"/>`);

  L.BGS = [
    { id: 'none', name: 'Без фона' },
    { id: 'city', name: 'Ночной город', make: city },
    { id: 'neon', name: 'Неоновая волна', make: neonWave },
    { id: 'abstract', name: 'Синие линии', make: abstractBlue },
    { id: 'poly', name: 'Полигоны', make: lowPoly },
    { id: 'eq', name: 'Эквалайзер', make: equalizer },
    { id: 'purple', name: 'Фиолетовый свет', make: purpleLight },
    { id: 'net', name: 'Сеть', make: () => plexus({ seed: 3, bg: ['#11163a', '#04050f'], line1: '#5b7cff', line2: '#a35bff', dots: '#9fb4ff', orbs: true, band: true }) },
    { id: 'matrix', name: 'Матрица', make: matrix },
    { id: 'plexus', name: 'Плексус', make: () => plexus({ seed: 8, bg: ['#26223a', '#0f0d18'], line1: '#e8e6f5', line2: '#a9a3c9', dots: '#ffffff', orbs: false, band: false }) },
    { id: 'aurora', name: 'Сияние', make: aurora, mini: true },
    { id: 'midnight', name: 'Полночь', make: midnight, mini: true },
    { id: 'dots', name: 'Точки', make: dots, mini: true },
    { id: 'topo', name: 'Линии', make: topo, mini: true },
    { id: 'stars', name: 'Звёзды', make: stars, mini: true },
    { id: 'sunset', name: 'Закат', make: sunset, mini: true },
    { id: 'graphite', name: 'Графит', make: graphite, mini: true },
  ];

  const cache = {};
  L.bgUrl = (id) => {
    const b = L.BGS.find((x) => x.id === id);
    if (!b || !b.make) return '';
    if (!cache[id]) cache[id] = 'url("data:image/svg+xml,' + encodeURIComponent(b.make()) + '")';
    return cache[id];
  };

  // Ставит выбранный фон. Затемнение — чтобы текст на карточках хорошо читался.
  L.applyBg = function () {
    const s = L.state.settings;
    const url = L.bgUrl(s.bg);
    const root = document.documentElement;
    root.classList.toggle('has-bg', !!url);
    root.style.setProperty('--app-bg', url || 'none');
    root.style.setProperty('--bg-dim', String(Math.max(0, Math.min(0.85, Number(s.bgDim) || 0))));
  };
})();

/* ===== js/music.js ===== */
/* Polly · музыка для учёбы: встроенные видео YouTube.
   ◀ ▶ — сменить трек, «🔀 Перемешать» — другое случайное место в ТЕКУЩЕМ треке.
   Файлы музыки на сайт не копируются (авторские права) — играет сам YouTube.
   Плеер живёт поверх всех разделов, музыка не прерывается при переходах. */
(function () {
  'use strict';
  const L = window.L;
  const TRACKS = [
    { id: '_rVFi0u8lIo', len: 3600, title: '«What Is Left of Me?» — Until I Fade' },
    { id: 'mQoJXb816E4', len: 8881, title: '«maybe winter feels less lonely when the snow keeps falling…» — yoru' },
  ];
  let wrap, frame, label, open = false;
  let cur = Math.floor(Math.random() * TRACKS.length);   // первый трек — случайный

  const randomStart = (t) => Math.floor(Math.random() * Math.max(1, t.len - 300));
  function play() {
    const t = TRACKS[cur];
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${t.id}?autoplay=1&start=${randomStart(t)}&loop=1&playlist=${t.id}&playsinline=1&rel=0" title="Музыка для учёбы" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    wrap.classList.add('playing');
    showTitle();
  }
  function showTitle() { label.textContent = `Трек ${cur + 1} из ${TRACKS.length}: ${TRACKS[cur].title}`; }
  function step(d) { cur = (cur + d + TRACKS.length) % TRACKS.length; play(); }
  function stop() { frame.innerHTML = ''; wrap.classList.remove('playing'); }
  function toggle() { open = !open; wrap.classList.toggle('open', open); }

  function init() {
    wrap = document.createElement('div');
    wrap.className = 'music';
    wrap.innerHTML = `
      <div class="music-panel" role="dialog" aria-label="Музыка для учёбы">
        <div class="music-head"><b>🎧 Музыка для учёбы</b><span class="grow"></span>
          <button type="button" class="icon-btn" data-m="close" title="Свернуть" aria-label="Свернуть">✕</button></div>
        <div class="music-frame"></div>
        <div class="music-actions">
          <button type="button" class="btn sm" data-m="prev" title="Предыдущий трек" aria-label="Предыдущий трек">◀</button>
          <button type="button" class="btn sm primary" data-m="play">▶ Включить</button>
          <button type="button" class="btn sm" data-m="next" title="Следующий трек" aria-label="Следующий трек">▶</button>
          <button type="button" class="btn sm" data-m="shuffle" title="Другое место в этом же треке">🔀 Перемешать</button>
          <button type="button" class="btn sm" data-m="stop" title="Стоп" aria-label="Стоп">■</button>
        </div>
        <p class="hint music-now"></p>
      </div>
      <button type="button" class="music-fab" data-m="toggle" title="Музыка для учёбы" aria-label="Музыка для учёбы">🎧</button>`;
    document.body.appendChild(wrap);
    frame = wrap.querySelector('.music-frame');
    label = wrap.querySelector('.music-now');
    showTitle();
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'toggle' || m === 'close') toggle();
      else if (m === 'play' || m === 'shuffle') play();   // перемешать = новое место в текущем треке
      else if (m === 'prev') step(-1);
      else if (m === 'next') step(1);
      else if (m === 'stop') stop();
    });
  }

  L.music = { init };
})();

/* ===== js/main.js ===== */
/* Polly (бывшая Lingua) · запуск: навигация по разделам, тема, значки в меню */
(function () {
  'use strict';
  const L = window.L;
  const NAMES = ['home', 'translate', 'notes', 'review', 'tutor', 'texts', 'settings'];
  const mounted = {};

  L.applyTheme = function () {
    let t = L.state.settings.theme || 'dark';
    if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'light' ? '#f4f5f9' : '#0e1016';
  };

  L.updateNav = function () {
    const t = L.srs.dueTotal();
    const n = t.due + t.newToday;
    const b = document.getElementById('navDue');
    b.hidden = !n;
    b.textContent = n > 99 ? '99+' : String(n);
    // серия дней — наверху, под Polly
    const st = L.streak();
    const todayOn = L.dayActive(L.today());
    document.getElementById('navStreak').innerHTML =
      `<span class="streak-ico">${L.icon('flame', 20)}</span><span class="streak-txt"><b>${st}</b> ${L.plural(st, ['день', 'дня', 'дней'])} подряд` +
      `<small>${todayOn ? 'сегодня засчитано ✓' : 'позанимайся сегодня'}</small></span>`;
    document.getElementById('navStreak').classList.toggle('today', todayOn);
    // ИИ и синхронизация — внизу, над «Настройками»
    document.getElementById('navFoot').innerHTML =
      `<div class="hint">${L.ai.ready() ? 'ИИ: ' + L.esc(L.ai.name()) : 'ИИ не подключён'}</div>` +
      (L.sync.enabled() ? `<div class="hint">☁ ${L.esc(L.sync.label())}</div>` : '');
  };

  function route() {
    const name = location.hash.replace(/^#/, '').split('?')[0] || 'home';
    const v = NAMES.includes(name) ? name : 'home';
    NAMES.forEach((n) => { const sec = document.getElementById('view-' + n); if (sec) sec.hidden = n !== v; });
    L.$$('.nav-link').forEach((a) => {
      const on = a.dataset.view === v;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const view = L.views[v];
    const sec = document.getElementById('view-' + v);
    L.speech.stop();
    if (view) {
      if (!mounted[v]) { if (view.mount) view.mount(sec); mounted[v] = true; }
      if (view.show) view.show();
    }
    window.scrollTo(0, 0);
    L.updateNav();
  }

  function init() {
    L.$$('[data-icon]').forEach((s) => { s.innerHTML = L.icon(s.dataset.icon, 20); });
    L.applyTheme();
    L.applyBg();
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (L.state.settings.theme === 'auto') L.applyTheme(); });
    L.speech.init();
    L.on('notes', L.updateNav);
    L.on('stats', L.updateNav);
    L.on('sync', L.updateNav);
    L.sync.init();
    L.wisdom.init();
    L.music.init();

    // Ссылка-приглашение вида …/?invite=КОД: код сохраняется, и ИИ работает без своего ключа
    const inv = new URLSearchParams(location.search).get('invite');
    if (inv) {
      L.state.settings.invite = inv.trim();
      L.saveSettings();
      history.replaceState(null, '', location.pathname + location.hash);
      setTimeout(() => L.toast('Добро пожаловать в Polly! ИИ уже подключён — свой ключ не нужен ✅', 'ok', 5000), 600);
    }

    // Кнопки «озвучить» у записей в любом разделе
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-speak-note]');
      if (!b) return;
      const n = L.noteById(b.dataset.speakNote);
      const l = b.dataset.lang;
      if (n && n.t[l]) L.speech.speak(n.t[l], l, { btn: b });
    });

    // Когда приложение открыто как сайт (не из файла) — можно установить его как программу и работать без интернета
    if (/^https?:$/.test(location.protocol)) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = 'manifest.webmanifest';
      document.head.appendChild(link);
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    }

    window.addEventListener('hashchange', route);
    route();

    // Версия из файла (не сайт) один раз сама скачивает копию записей — чтобы перенести их на сайт
    if (L.isFileCopy() && L.state.notes.length && !L.load('transferExported', false)) {
      setTimeout(() => {
        L.exportBackup();
        L.store('transferExported', true);
      }, 800);
    }
  }

  init();
})();
