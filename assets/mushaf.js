/* موسوعة طالب القرآن — قارئ المصحف
   إعداد أ. أنس حسام عكيلة */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const LINE_EM = 41236 / 2500;          // عرض السطر الكامل بوحدة em في خطوط الصفحات
const QP = 'https://api.quranpedia.net/v1';
const AUDIO = 'https://cdn.islamic.network/quran/audio';
const store = {
  get(k, d) { try { const v = localStorage.getItem('mawsua.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mawsua.' + k, JSON.stringify(v)); } catch (e) {} }
};

let META, PAGE = 1, PAGEDATA = null, SEL = null, PLAYING = null;
const fontsLoaded = new Set();
const surahCache = {};

/* ---------- البيانات ---------- */
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const surahText = (s) => surahCache[s] || (surahCache[s] = getJSON(`data/surah/${String(s).padStart(3, '0')}.json`));
const gid = (s, a) => META.start[s - 1] + a;
const pageOf = (s, a) => META.ap[gid(s, a) - 1];
const surahName = (s) => META.chapters[s - 1].n;
const juzOfPage = (p) => { let j = 1; for (const [n, , , pg] of META.juz) if (pg <= p) j = n; return j; };

async function loadFont(f) {
  if (fontsLoaded.has(f)) return;
  const face = new FontFace('QCF' + f, `url(fonts/QCF4_Hafs_${f}_W.ttf)`);
  await face.load(); document.fonts.add(face); fontsLoaded.add(f);
}

/* ---------- عرض الصفحة ---------- */
function fontSize() {
  const page = $('page');
  const w = page.clientWidth - 24;
  const h = window.innerHeight - (window.innerWidth > 900 ? 210 : 150);
  return Math.max(14, Math.min(w / (LINE_EM + 0.3), h / 27.5));
}

async function showPage(p, keepSel) {
  p = Math.min(604, Math.max(1, p | 0));
  PAGE = p; store.set('last', p);
  history.replaceState(null, '', '#p=' + p);
  const data = await getJSON(`data/pages/${String(p).padStart(3, '0')}.json`);
  if (PAGE !== p) return;
  const need = new Set([data.f]);
  data.l.forEach((L) => { if (L.bf) need.add(L.bf.replace('QCF4_Hafs_', '')); });
  await Promise.all([...need].map((f) => loadFont(f).catch(() => {})));
  PAGEDATA = data;
  drawPage();
  const first = firstAyah();
  $('hdrSurah').textContent = 'سورة ' + surahName(first[0]);
  $('hdrInfo').textContent = `الجزء ${AR(juzOfPage(p))} · الصفحة ${AR(p)}`;
  $('pgJuz').textContent = 'الجزء ' + AR(juzOfPage(p));
  $('pgSurah').textContent = surahName(first[0]);
  $('pgNum').textContent = AR(p);
  $('btnMark').setAttribute('aria-pressed', store.get('mark', 0) === p ? 'true' : 'false');
  $('btnMark').textContent = store.get('mark', 0) === p ? 'العلامة هنا' : 'علامة';
  if (!keepSel && SEL && pageOf(SEL[0], SEL[1]) !== p) { /* تبقى اللوحة مفتوحة على آيتها */ }
  fillRange();
  [p + 1, p - 1].forEach((n) => { if (n >= 1 && n <= 604) fetch(`data/pages/${String(n).padStart(3, '0')}.json`); });
}

function firstAyah() {
  for (const L of PAGEDATA.l) if (L.w) for (const t of L.w) if (t[3] !== 2) return [t[1], t[2]];
  return [1, 1];
}

function drawPage() {
  const box = $('lines');
  const fs = fontSize();
  box.style.fontSize = fs + 'px';
  box.style.width = Math.round(fs * (LINE_EM + 0.3)) + 'px';
  box.style.margin = '0 auto';
  box.style.fontFamily = `'QCF${PAGEDATA.f}', serif`;
  const lh = fs * 1.78;
  box.innerHTML = '';
  for (const L of PAGEDATA.l) {
    const d = document.createElement('div');
    d.style.height = lh + 'px';
    if (L.h) {
      d.className = 'ln h';
      const sp = document.createElement('span');
      sp.textContent = L.h; sp.style.fontFamily = "'QCF Header'"; sp.style.fontSize = '1em';
      sp.setAttribute('aria-label', 'سورة ' + surahName(L.s));
      d.appendChild(sp);
    } else if (L.b) {
      d.className = 'ln b'; d.textContent = L.b; d.setAttribute('aria-label', 'بسم الله الرحمن الرحيم');
      d.style.fontFamily = `'QCF${L.bf.replace('QCF4_Hafs_', '')}', serif`;
    } else {
      d.className = 'ln' + (L.c ? ' c' : '');
      for (const [ch, s, a, k] of L.w) {
        const sp = document.createElement('span');
        sp.className = 'w' + (k === 1 ? ' e' : '');
        sp.textContent = ch;
        if (k !== 2) { sp.dataset.s = s; sp.dataset.a = a; }
        d.appendChild(sp);
      }
    }
    box.appendChild(d);
  }
  paintHighlights();
}

function paintHighlights() {
  const box = $('lines');
  box.querySelectorAll('.hl').forEach((e) => e.remove());
  const mark = (key, cls) => {
    if (!key) return;
    const base = box.getBoundingClientRect();
    box.querySelectorAll('.ln').forEach((ln) => {
      const sp = ln.querySelectorAll(`.w[data-s="${key[0]}"][data-a="${key[1]}"]`);
      if (!sp.length) return;
      let l = Infinity, r = -Infinity;
      sp.forEach((e) => { const b = e.getBoundingClientRect(); l = Math.min(l, b.left); r = Math.max(r, b.right); });
      const lb = ln.getBoundingClientRect();
      const h = document.createElement('div');
      h.className = 'hl ' + cls;
      h.style.left = (l - base.left - 3) + 'px'; h.style.width = (r - l + 6) + 'px';
      h.style.top = (lb.top - base.top + 2) + 'px'; h.style.height = (lb.height - 4) + 'px';
      box.appendChild(h);
    });
  };
  mark(SEL, 'sel');
  if (PLAYING && (!SEL || PLAYING[0] !== SEL[0] || PLAYING[1] !== SEL[1])) mark(PLAYING, 'play');
}

$('lines').addEventListener('click', (e) => {
  const w = e.target.closest('.w[data-s]');
  if (!w) return;
  selectAyah(+w.dataset.s, +w.dataset.a);
});

/* ---------- لوحة الآية ---------- */
const WAQF = {
  'ۘ': ['مـ', 'الوقف لازم'],
  'ۙ': ['لا', 'الوقف ممنوع'],
  'ۚ': ['ج', 'الوقف جائز جوازاً مستوي الطرفين'],
  'ۖ': ['صلى', 'الوقف جائز مع كون الوصل أولى'],
  'ۗ': ['قلى', 'الوقف جائز مع كون الوقف أولى'],
  'ۛ': ['∴ ∴', 'تعانق الوقف: إذا وُقف على أحد الموضعين لا يصح الوقف على الآخر'],
  'ۜ': ['س', 'السكت: سكتة لطيفة من غير تنفس (رواية حفص)']
};

async function selectAyah(s, a) {
  SEL = [s, a];
  paintHighlights();
  $('panel').hidden = false;
  $('hint').hidden = true;
  $('pTitle').textContent = `${surahName(s)} · الآية ${AR(a)}`;
  history.replaceState(null, '', `#${s}:${a}`);
  fillRange();
  const text = (await surahText(s))[a - 1];
  // الوقف
  const items = [];
  text.split(' ').forEach((w) => {
    for (const ch of w) if (WAQF[ch]) items.push(`<p class="waqf-item"><span class="q">${esc(w)}</span> — علامة (${WAQF[ch][0]}): ${WAQF[ch][1]}.</p>`);
  });
  $('wText').innerHTML = items.length ? items.join('') : 'لا توجد علامة وقف داخل هذه الآية.';
  loadTafsir(s, a);
  $('report').href = `mailto:?subject=${encodeURIComponent('ملاحظة على موسوعة طالب القرآن — ' + surahName(s) + ' ' + a)}`;
}

function esc(t) { return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function plain(t) { const d = document.createElement('div'); d.innerHTML = t; return d.textContent; }

const booksCache = {};
async function loadTafsir(s, a) {
  const sel = $('tBook');
  $('tText').textContent = 'جارٍ تحميل التفسير…'; $('tSrc').textContent = '';
  try {
    const books = await (booksCache[s] || (booksCache[s] = getJSON(`${QP}/surah/tafsirs/${s}`)));
    if (!SEL || SEL[0] !== s || SEL[1] !== a) return;
    const list = Array.isArray(books) ? books : (books.data || []);
    const saved = store.get('book', null);
    const pick = list.find((b) => b.id === saved) || list.find((b) => /الجلالين/.test(b.name)) || list.find((b) => /الميسر/.test(b.name)) || list[0];
    sel.innerHTML = list.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
    if (!pick) throw new Error('no books');
    sel.value = pick.id;
    await showTafsir(s, a, pick.id);
  } catch (e) {
    $('tText').innerHTML = 'تعذّر تحميل التفسير الآن. تحقق من الاتصال، أو اقرأ التفسير على <a href="https://quranpedia.net" target="_blank" rel="noopener">الموسوعة القرآنية</a>.';
  }
}
async function showTafsir(s, a, id) {
  $('tText').textContent = 'جارٍ تحميل التفسير…';
  const r = await getJSON(`${QP}/ayah/${s}/${a}/book/${id}`);
  if (!SEL || SEL[0] !== s || SEL[1] !== a) return;
  const book = r.book || {};
  const parts = (r.content || []).filter((c) => c && c.text);
  $('tText').textContent = parts.length ? parts.map((c) => plain(c.text)).join('\n\n') : 'لا يوجد نص لهذه الآية في هذا الكتاب.';
  const author = typeof book.author === 'object' && book.author ? book.author.name : book.author;
  const loc = parts[0] && (parts[0].part || parts[0].page) ? ` · ${parts[0].part ? 'ج ' + AR(parts[0].part) : ''}${parts[0].page ? ' ص ' + AR(parts[0].page) : ''}` : '';
  $('tSrc').innerHTML = `المصدر: ${esc(book.name || '')}${author ? ' — ' + esc(author) : ''}${loc} · عبر <a href="https://quranpedia.net" target="_blank" rel="noopener">الموسوعة القرآنية</a>`;
}
$('tBook').addEventListener('change', (e) => {
  store.set('book', +e.target.value);
  if (SEL) showTafsir(SEL[0], SEL[1], +e.target.value).catch(() => { $('tText').textContent = 'تعذّر تحميل التفسير الآن.'; });
});

document.querySelectorAll('.tabs [role=tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs [role=tab]').forEach((x) => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
}));
$('pClose').addEventListener('click', () => { $('panel').hidden = true; SEL = null; paintHighlights(); });

$('aCopy').addEventListener('click', async () => {
  if (!SEL) return;
  const t = (await surahText(SEL[0]))[SEL[1] - 1];
  const out = `${t} ﴿${surahName(SEL[0])}: ${AR(SEL[1])}﴾`;
  try { await navigator.clipboard.writeText(out); flash('aCopy', 'نُسخت'); } catch (e) { prompt('انسخ النص:', out); }
});
$('aShare').addEventListener('click', async () => {
  if (!SEL) return;
  const url = location.href.split('#')[0] + `#${SEL[0]}:${SEL[1]}`;
  const title = `${surahName(SEL[0])} — الآية ${AR(SEL[1])}`;
  if (navigator.share) { try { await navigator.share({ title, url }); } catch (e) {} }
  else { try { await navigator.clipboard.writeText(url); flash('aShare', 'نُسخ الرابط'); } catch (e) { prompt('الرابط:', url); } }
});
function flash(id, txt) { const b = $(id), o = b.textContent; b.textContent = txt; setTimeout(() => { b.textContent = o; }, 1400); }

/* ---------- الاستماع والتكرار ---------- */
const audio = $('audio');
let queue = [], qi = 0, rep = 0, round = 0;

function rangeSurah() { return SEL ? SEL[0] : firstAyah()[0]; }
function fillRange() {
  if (!META || !PAGEDATA) return;
  const s = rangeSurah(), n = META.chapters[s - 1].v;
  const from = $('from'), to = $('to');
  if (from.dataset.s != s) {
    const opts = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${AR(i + 1)}</option>`).join('');
    from.innerHTML = opts; to.innerHTML = opts; from.dataset.s = s;
    to.value = n;
  }
  if (SEL && !isPlaying()) { from.value = SEL[1]; if (+to.value < SEL[1]) to.value = SEL[1]; }
}
const isPlaying = () => !audio.paused && !audio.ended;

function startPlay(opts = {}) {
  const s = rangeSurah();
  let f = +$('from').value, t = +$('to').value;
  if (opts.from) { f = opts.from; t = opts.to; $('from').value = f; $('to').value = t; }
  if (t < f) [f, t] = [t, f];
  queue = []; for (let a = f; a <= t; a++) queue.push([s, a]);
  qi = 0; rep = 0; round = 0;
  playCurrent();
}
function srcFor(s, a, rate) { return `${AUDIO}/${rate}/${$('reciter').value}/${gid(s, a)}.mp3`; }
function playCurrent() {
  const [s, a] = queue[qi];
  PLAYING = [s, a];
  audio.dataset.rate = '128';
  audio.src = srcFor(s, a, 128);
  audio.play().catch(() => {});
  const p = pageOf(s, a);
  if (p !== PAGE) showPage(p, true); else paintHighlights();
  status();
}
audio.addEventListener('error', () => {
  if (!queue.length) return;
  const rates = ['128', '64', '192', '48', '32'];
  const next = rates[rates.indexOf(audio.dataset.rate) + 1];
  if (next) { audio.dataset.rate = next; const [s, a] = queue[qi]; audio.src = srcFor(s, a, next); audio.play().catch(() => {}); }
  else { $('aStatus').textContent = 'تعذّر تشغيل التلاوة.'; }
});
audio.addEventListener('ended', () => {
  const each = +$('repEach').value, all = +$('repAll').value;
  rep++;
  if (rep < each) { audio.currentTime = 0; audio.play(); status(); return; }
  rep = 0; qi++;
  if (qi >= queue.length) {
    round++;
    if (all === 0 || round < all) qi = 0;
    else { queue = []; PLAYING = null; paintHighlights(); setIcon(); $('aStatus').textContent = ''; return; }
  }
  playCurrent();
});
audio.addEventListener('play', setIcon); audio.addEventListener('pause', setIcon);
function setIcon() { const p = isPlaying(); $('icoPlay').hidden = p; $('icoPause').hidden = !p; $('play').setAttribute('aria-label', p ? 'إيقاف مؤقت' : 'تشغيل'); }
function status() {
  if (!PLAYING) return;
  const each = +$('repEach').value;
  $('aStatus').textContent = `${surahName(PLAYING[0])} ${AR(PLAYING[1])}` + (each > 1 ? ` · التكرار ${AR(rep + 1)} من ${AR(each)}` : '');
}
$('play').addEventListener('click', () => {
  if (isPlaying()) audio.pause();
  else if (queue.length && audio.src) audio.play();
  else startPlay();
});
$('aPlay').addEventListener('click', () => { if (SEL) { $('repEach').value = '1'; $('repAll').value = '1'; startPlay({ from: SEL[1], to: SEL[1] }); } });
$('aRepeat').addEventListener('click', () => { if (SEL) { $('repEach').value = '1'; $('repAll').value = '0'; startPlay({ from: SEL[1], to: SEL[1] }); } });
['from', 'to', 'repEach', 'repAll'].forEach((id) => $(id).addEventListener('change', () => store.set('rep', { e: $('repEach').value, a: $('repAll').value })));
$('reciter').addEventListener('change', () => { store.set('reciter', $('reciter').value); if (queue.length) playCurrent(); });

async function loadReciters() {
  const saved = store.get('reciter', 'ar.alafasy');
  try {
    const r = await getJSON('https://api.alquran.cloud/v1/edition/format/audio');
    const list = (r.data || []).filter((e) => e.language === 'ar' && e.type === 'versebyverse');
    if (list.length) $('reciter').innerHTML = list.map((e) => `<option value="${esc(e.identifier)}">${esc(e.name)}</option>`).join('');
  } catch (e) {}
  if ([...$('reciter').options].some((o) => o.value === saved)) $('reciter').value = saved;
  const rp = store.get('rep', null); if (rp) { $('repEach').value = rp.e; $('repAll').value = rp.a; }
}

/* ---------- الفهرس والعلامة ---------- */
function openDlg(id) { const d = $(id); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
$('btnIndex').addEventListener('click', () => {
  const mk = store.get('mark', 0);
  if (mk) $('goPage').placeholder = 'العلامة ' + AR(mk);
  openDlg('dIndex');
});
$('goBtn').addEventListener('click', () => {
  const p = +$('goPage').value; if (p) showPage(p); else showPage(+$('goJuz').value);
  $('dIndex').close();
});
$('goJuz').addEventListener('change', () => { $('goPage').value = ''; });
$('btnMark').addEventListener('click', () => {
  const on = store.get('mark', 0) === PAGE; store.set('mark', on ? 0 : PAGE); showPage(PAGE, true);
});
function buildIndex() {
  $('surahList').innerHTML = META.chapters.map((c, i) => `<li><button type="button" data-p="${c.p}"><span><span class="nm">${AR(i + 1)}. ${esc(c.n)}</span> <span class="mt">· ${c.m ? 'مكية' : 'مدنية'} · ${AR(c.v)} آية</span></span><span class="mt">ص ${AR(c.p)}</span></button></li>`).join('');
  $('goJuz').innerHTML = META.juz.map(([n, , , p]) => `<option value="${p}">الجزء ${AR(n)}</option>`).join('');
  $('surahList').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) { showPage(+b.dataset.p); $('dIndex').close(); } });
}

/* ---------- البحث ---------- */
let SEARCH = null;
const norm = (s) => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
$('btnSearch').addEventListener('click', () => { openDlg('dSearch'); $('q').focus(); });
let qTimer;
$('q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(runSearch, 250); });
async function runSearch() {
  const raw = $('q').value.trim(); const res = $('results');
  if (raw.length < 2) { res.innerHTML = ''; $('qInfo').textContent = ''; return; }
  const q = norm(raw);
  // انتقال مباشر: «2:255» أو «البقرة 255»
  let m = q.match(/^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/);
  if (!m) { const m2 = q.match(/^(?:سوره\s+)?(.+?)\s+(\d{1,3})$/); if (m2) { const i = META.chapters.findIndex((c) => norm(c.n) === m2[1].replace(/^ال/, 'ال')); if (i >= 0) m = [0, i + 1, m2[2]]; } }
  if (m && +m[1] >= 1 && +m[1] <= 114 && +m[2] >= 1 && +m[2] <= META.chapters[m[1] - 1].v) {
    const s = +m[1], a = +m[2];
    res.innerHTML = `<li><button type="button" data-s="${s}" data-a="${a}"><span class="nm">انتقل إلى ${esc(surahName(s))} · الآية ${AR(a)}</span></button></li>`;
    $('qInfo').textContent = ''; return;
  }
  SEARCH = SEARCH || await getJSON('data/search.json');
  const words = q.split(/\s+/).filter(Boolean);
  const hits = SEARCH.filter(([, , t]) => words.every((w) => t.includes(w)));
  $('qInfo').textContent = hits.length ? `${AR(hits.length)} نتيجة` + (hits.length > 60 ? ' (تظهر أول ٦٠)' : '') : 'لا نتائج.';
  const shown = hits.slice(0, 60);
  const texts = {}; await Promise.all([...new Set(shown.map((h) => h[0]))].map(async (s) => { texts[s] = await surahText(s); }));
  res.innerHTML = shown.map(([s, a]) => `<li><button type="button" data-s="${s}" data-a="${a}"><span class="at">${esc(texts[s][a - 1])}</span><span class="rf">${esc(surahName(s))} ${AR(a)}</span></button></li>`).join('');
}
$('results').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-s]'); if (!b) return;
  const s = +b.dataset.s, a = +b.dataset.a;
  $('dSearch').close(); await showPage(pageOf(s, a)); selectAyah(s, a);
});

/* ---------- التنقل ---------- */
$('next').addEventListener('click', () => showPage(PAGE + 1));
$('prev').addEventListener('click', () => showPage(PAGE - 1));
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input,select,textarea,dialog')) return;
  if (e.key === 'ArrowLeft') showPage(PAGE + 1);
  if (e.key === 'ArrowRight') showPage(PAGE - 1);
});
let tx = null;
$('page').addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
$('page').addEventListener('touchend', (e) => {
  if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
  if (Math.abs(dx) > 60) showPage(PAGE + (dx > 0 ? 1 : -1));
});
let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => PAGEDATA && drawPage(), 150); });

/* ---------- البداية ---------- */
(async () => {
  META = await getJSON('data/meta.json');
  buildIndex();
  loadReciters();
  const h = decodeURIComponent(location.hash.slice(1));
  const qs = new URLSearchParams(location.search);
  let m;
  if ((m = h.match(/^(\d{1,3}):(\d{1,3})$/)) && +m[1] >= 1 && +m[1] <= 114) {
    const s = +m[1], a = Math.min(+m[2], META.chapters[s - 1].v);
    await showPage(pageOf(s, a)); selectAyah(s, a);
  } else if ((m = h.match(/^p=(\d+)$/))) await showPage(+m[1]);
  else if (qs.get('page')) await showPage(+qs.get('page'));
  else await showPage(store.get('last', 1));
  if (qs.get('q')) { openDlg('dSearch'); $('q').value = qs.get('q'); runSearch(); }
})();
})();
