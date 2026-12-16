/* مصحف الحافظ — الشاشة الواحدة
   إعداد أ. أنس حسام عكيلة */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (t) => { const d = document.createElement('div'); d.innerHTML = t; return d.textContent; };
const LINE_EM = 41236 / 2500;
const QP = 'https://api.quranpedia.net/v1';
const AUDIO = 'https://cdn.islamic.network/quran/audio';
const EVERY = 'https://everyayah.com/data';
/* القرّاء (رواية حفص): [مجلد everyayah، معرّف islamic.network أو فارغ، الاسم] */
const RECITERS = [
  ['Alafasy_128kbps', 'ar.alafasy', 'مشاري العفاسي'],
  ['Husary_128kbps', 'ar.husary', 'محمود خليل الحصري (مرتّل)'],
  ['Husary_128kbps_Mujawwad', 'ar.husarymujawwad', 'محمود خليل الحصري (مجوّد)'],
  ['Husary_Muallim_128kbps', '', 'محمود خليل الحصري (المصحف المعلّم)'],
  ['Minshawy_Murattal_128kbps', '', 'محمد صديق المنشاوي (مرتّل)'],
  ['Minshawy_Mujawwad_192kbps', '', 'محمد صديق المنشاوي (مجوّد)'],
  ['Abdul_Basit_Murattal_192kbps', '', 'عبد الباسط عبد الصمد (مرتّل)'],
  ['Abdul_Basit_Mujawwad_128kbps', '', 'عبد الباسط عبد الصمد (مجوّد)'],
  ['Mohammad_al_Tablaway_128kbps', '', 'محمد محمود الطبلاوي'],
  ['Mustafa_Ismail_48kbps', '', 'مصطفى إسماعيل'],
  ['Ayman_Sowaid_64kbps', 'ar.aymanswoaid', 'أيمن سويد'],
  ['Abdurrahmaan_As-Sudais_192kbps', 'ar.abdurrahmaansudais', 'عبد الرحمن السديس'],
  ['Saood_ash-Shuraym_128kbps', 'ar.saoodshuraym', 'سعود الشريم'],
  ['MaherAlMuaiqly128kbps', 'ar.mahermuaiqly', 'ماهر المعيقلي'],
  ['Yasser_Ad-Dussary_128kbps', '', 'ياسر الدوسري'],
  ['Ghamadi_40kbps', '', 'سعد الغامدي'],
  ['Abu_Bakr_Ash-Shaatree_128kbps', 'ar.shaatree', 'أبو بكر الشاطري'],
  ['Hudhaify_128kbps', 'ar.hudhaify', 'علي بن عبد الرحمن الحذيفي'],
  ['Muhammad_Ayyoub_128kbps', 'ar.muhammadayyoub', 'محمد أيوب'],
  ['Muhammad_Jibreel_128kbps', 'ar.muhammadjibreel', 'محمد جبريل'],
  ['Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', 'ar.ahmedajamy', 'أحمد بن علي العجمي'],
  ['Abdullah_Basfar_192kbps', 'ar.abdullahbasfar', 'عبد الله بصفر'],
  ['Hani_Rifai_192kbps', 'ar.hanirifai', 'هاني الرفاعي'],
  ['Ibrahim_Akhdar_64kbps', 'ar.ibrahimakhbar', 'إبراهيم الأخضر'],
  ['Nasser_Alqatami_128kbps', '', 'ناصر القطامي'],
  ['Salah_Al_Budair_128kbps', '', 'صلاح البدير'],
  ['Khaalid_Abdullaah_al-Qahtaanee_192kbps', '', 'خالد القحطاني'],
  ['Fares_Abbad_64kbps', '', 'فارس عباد'],
];
const store = {
  get(k, d) { try { const v = localStorage.getItem('mawsua.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mawsua.' + k, JSON.stringify(v)); } catch (e) {} }
};
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const pad = (n) => String(n).padStart(3, '0');

let META, PAGE = 1, PAGEDATA = null, SEL = null, SEL_AUTO = false, PLAYING = null, TOOL = store.get('tool', 'tafsir');
const surahCache = {}, fontsLoaded = new Map();
const surahText = (s) => surahCache[s] || (surahCache[s] = getJSON(`data/surah/${pad(s)}.json`));
const gid = (s, a) => META.start[s - 1] + a;
const pageOf = (s, a) => META.ap[gid(s, a) - 1];
const sName = (s) => META.chapters[s - 1].n;
const fontOfPage = (p) => META.pf ? META.pf[p - 1] : null;
const juzOfPage = (p) => { let j = 1; for (const [n, , , pg] of META.juz) if (pg <= p) j = n; return j; };
const ayahFromGid = (g) => { let s = 1; while (s < 114 && META.start[s] < g) s++; return [s, g - META.start[s - 1]]; };

function loadFont(f) {
  if (!fontsLoaded.has(f)) {
    const face = new FontFace('QCF' + f, `url(fonts/QCF4_Hafs_${f}_W.woff2) format('woff2')`);
    fontsLoaded.set(f, face.load().then((ff) => { document.fonts.add(ff); }));
  }
  return fontsLoaded.get(f);
}

/* ================= المصحف ================= */
function fontSize() {
  const w = $('page').clientWidth - 22;
  if (isMobile() && !landscape()) { const n = (PAGEDATA && PAGEDATA.l.length) || 15; return Math.max(12, Math.min(w / (LINE_EM + 0.3), linesSpace() / (n * 1.62))); }
  if (isMobile()) return Math.max(13, Math.min(w / (LINE_EM + 0.3), 34));  // الجوال بالعرض
  const h = window.innerHeight - 215;
  return Math.max(13, Math.min(w / (LINE_EM + 0.3), h / 27.5));
}
/* الجوال: المساحة المتاحة للأسطر داخل الصفحة، لتملأ الصفحة الشاشة بلا فراغ */
function linesSpace() {
  const pg = $('page'), cs = getComputedStyle(pg);
  return pg.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - document.querySelector('.page-top').offsetHeight - $('pgNum').offsetHeight - 14;
}
function landscape() { return window.innerWidth > window.innerHeight; }
function fitScreen() { document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px'); }
fitScreen();
async function showPage(p) {
  p = Math.min(604, Math.max(1, p | 0));
  PAGE = p; store.set('last', p);
  if (!SEL || pageOf(SEL[0], SEL[1]) !== p) history.replaceState(null, '', '#p=' + p);
  const t = setTimeout(() => { $('loading').hidden = false; }, 150);
  try {
    const data = await getJSON(`data/pages/${pad(p)}.json`);
    const need = new Set([data.f]);
    data.l.forEach((L) => { if (L.bf) need.add(L.bf.replace('QCF4_Hafs_', '')); });
    await Promise.all([...need].map((f) => loadFont(f).catch(() => {})));
    if (PAGE !== p) return;
    PAGEDATA = data;
    drawPage();
  } finally { clearTimeout(t); $('loading').hidden = true; }
  const first = firstAyah();
  $('pgJuz').textContent = 'الجزء ' + AR(juzOfPage(p));
  $('pgSurah').textContent = sName(first[0]);
  $('pgNum').textContent = AR(p);
  $('selPage').value = p; $('selJuz').value = juzOfPage(p);
  if (!SEL) $('selSurah').value = first[0];
  // تحميل مسبق للصفحات المجاورة وخطوطها
  [p + 1, p - 1, p + 2].forEach((n) => {
    if (n < 1 || n > 604) return;
    fetch(`data/pages/${pad(n)}.json`);
    const f = fontOfPage(n); if (f) setTimeout(() => loadFont(f).catch(() => {}), 400);
  });
}
function firstAyah() { for (const L of PAGEDATA.l) if (L.w) for (const t of L.w) if (t[3] !== 2) return [t[1], t[2]]; return [1, 1]; }
function drawPage() {
  const box = $('lines'), fs = fontSize();
  box.style.fontSize = fs + 'px';
  box.style.width = Math.round(fs * (LINE_EM + 0.3)) + 'px';
  box.style.margin = '0 auto';
  box.style.fontFamily = `'QCF${PAGEDATA.f}', serif`;
  const lh = isMobile() && !landscape() ? Math.min(fs * 2.1, Math.max(fs * 1.5, linesSpace() / PAGEDATA.l.length)) : fs * 1.78;
  box.innerHTML = '';
  for (const L of PAGEDATA.l) {
    const d = document.createElement('div');
    d.style.height = lh + 'px';
    if (L.h) {
      d.className = 'ln h';
      const sp = document.createElement('span');
      sp.textContent = L.h; sp.style.fontFamily = "'QCF Header'";
      sp.setAttribute('aria-label', 'سورة ' + sName(L.s));
      d.appendChild(sp);
    } else if (L.b) {
      d.className = 'ln b'; d.textContent = L.b; d.setAttribute('aria-label', 'بسم الله الرحمن الرحيم');
      d.style.fontFamily = `'QCF${L.bf.replace('QCF4_Hafs_', '')}', serif`;
    } else {
      d.className = 'ln' + (L.c ? ' c' : '');
      for (const [ch, s, a, k] of L.w) {
        const sp = document.createElement('span');
        sp.className = 'w'; sp.textContent = ch;
        if (k !== 2) { sp.dataset.s = s; sp.dataset.a = a; }
        if (k === 1) sp.classList.add('end');
        d.appendChild(sp);
      }
    }
    box.appendChild(d);
  }
  paint();
}
function paint() {
  const box = $('lines');
  box.querySelectorAll('.hl').forEach((e) => e.remove());
  const base = box.getBoundingClientRect();
  const mark = (key, cls) => {
    if (!key) return;
    box.querySelectorAll('.ln').forEach((ln) => {
      const sp = ln.querySelectorAll(`.w[data-s="${key[0]}"][data-a="${key[1]}"]`);
      if (!sp.length) return;
      let l = Infinity, r = -Infinity;
      sp.forEach((e) => { const b = e.getBoundingClientRect(); l = Math.min(l, b.left); r = Math.max(r, b.right); });
      const lb = ln.getBoundingClientRect(), h = document.createElement('div');
      h.className = 'hl ' + cls;
      h.style.left = (l - base.left - 3) + 'px'; h.style.width = (r - l + 6) + 'px';
      h.style.top = (lb.top - base.top + 2) + 'px'; h.style.height = (lb.height - 4) + 'px';
      box.appendChild(h);
    });
  };
  if (!SEL_AUTO) mark(SEL, 'sel');
  if (PLAYING && (SEL_AUTO || !(SEL && PLAYING[0] === SEL[0] && PLAYING[1] === SEL[1]))) mark(PLAYING, 'play');
  syncAyahPick();
  if (typeof tasmeeMask === 'function') tasmeeMask();
}
$('lines').addEventListener('click', (e) => {
  const w = e.target.closest('.w[data-s]'); if (!w) return;
  const s = +w.dataset.s, a = +w.dataset.a;
  selectAyah(s, a, true);
  // الجوال: الضغط على الآية يبدأ التلاوة منها (والأدوات من زر ☰ في الأسفل)
  if (isMobile() && !(TS && TS.live) && TOOL !== 'tasmee') startQueue(s, a, META.chapters[s - 1].v, 1, 1);
});
function selectAyah(s, a, noScroll) {
  SEL = [s, a]; SEL_AUTO = false;
  history.replaceState(null, '', `#${s}:${a}`);
  $('selSurah').value = s;
  paint(); renderTool();
  if (!noScroll && isMobile()) openDrawer(true, true);
}

/* ================= الأدوات ================= */
const ICON = {
  tafsir: '<path d="M4 5h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v13h-6a2 2 0 0 0-2 1 2 2 0 0 0-2-1H4z"/><path d="M12 6v13"/>',
  meanings: '<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/>',
  e3rab: '<path d="M5 19V9M12 19V5M19 19v-7"/><path d="M3 19h18"/>',
  asbab: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/>',
  similar: '<rect x="3" y="5" width="11" height="8" rx="2"/><rect x="10" y="11" width="11" height="8" rx="2"/>',
  topics: '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="19" cy="17" r="2"/>',
  waqf: '<circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><path d="M3 6h18M3 18h18"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  test: '<path d="M9 11l2 2 4-4"/><rect x="4" y="4" width="16" height="16" rx="3"/>',
  library: '<path d="M5 4h4v16H5zM10 4h4v16h-4z"/><path d="M15.5 5l3.5-1 2.5 15-3.5 1z"/>',
  theme: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  tasmee: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  offline: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',
  install: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/>',
  feedback: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-3.8M8.2 13l7.6 3.8"/>'
};
const TOOLS = [
  // القراءة والحفظ
  { key: 'tafsir', label: 'التفسير', svc: true, books: true, field: 'كتاب التفسير', prefer: /الجلالين|الميسر|المختصر|ابن كثير/ },
  { key: 'meanings', label: 'معاني الكلمات', svc: true, field: 'كتاب الغريب', prefer: /غريب|السراج|المفردات/ },
  { key: 'repeat', label: 'التكرار' },
  { key: 'tasmee', label: 'سمّع لي', ayah: true },
  { key: 'test', label: 'اختبار الحفظ' },
  { key: 'similar', label: 'المتشابهات', svc: true, field: 'المصدر', prefer: /./ },
  { key: 'search', label: 'البحث' },
  // إعدادات متقدمة
  { key: 'e3rab', label: 'الإعراب', adv: true, svc: true, books: true, field: 'كتاب الإعراب', prefer: /التبيان|الدر المصون|مشكل/ },
  { key: 'asbab', label: 'أسباب النزول', adv: true, svc: true, field: 'الكتاب', prefer: /الواحدي|أسباب النزول/ },
  { key: 'topics', label: 'الموضوعات', adv: true, svc: true, field: 'المصدر', prefer: /./ },
  { key: 'waqf', label: 'الوقف والابتداء', adv: true, ayah: true },
  { key: 'library', label: 'المكتبة', adv: true },
  { key: 'share', label: 'نسخ ومشاركة', adv: true, ayah: true },
  { key: 'theme', label: 'الوضع الليلي', adv: true, action: true },
  { key: 'offline', label: 'التنزيل دون إنترنت', adv: true },
  { key: 'install', label: 'ثبّت التطبيق', adv: true },
  { key: 'feedback', label: 'أرسل رأيك', adv: true }
];
const PRINTED = [
  { match: /التبيان في إعراب القرآن/, url: 'https://archive.org/details/tfiqtfiq', label: 'النسخة المطبوعة المصوّرة: تحقيق علي محمد البجاوي، ط. عيسى البابي الحلبي' }
];
const toolBtn = (t) => `<button class="tool" role="tab" type="button" data-k="${t.key}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[t.key]}</svg><span>${t.label}</span></button>`;
function buildTools() {
  $('toolgrid').innerHTML = TOOLS.filter((t) => !t.adv).map(toolBtn).join('') +
    `<button class="advtoggle" type="button" id="advBtn" aria-expanded="false"><span>إعدادات متقدمة</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>` +
    `<div class="advgrid" id="advgrid" hidden>${TOOLS.filter((t) => t.adv).map(toolBtn).join('')}</div>`;
  if (TOOLS.find((t) => t.key === TOOL && t.adv)) { $('advgrid').hidden = false; $('advBtn').setAttribute('aria-expanded', true); }
  themeLabel();
  $('toolgrid').addEventListener('click', (e) => {
    if (e.target.closest('#advBtn')) { const on = $('advgrid').hidden; $('advgrid').hidden = !on; $('advBtn').setAttribute('aria-expanded', on); return; }
    const b = e.target.closest('.tool'); if (!b) return;
    if (b.dataset.k === 'theme') { setTheme(!document.body.classList.contains('night')); return; }
    TOOL = b.dataset.k; store.set('tool', TOOL); renderTool();
    if (isMobile()) document.querySelector('.toolpane').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
/* ---- الوضع الليلي والنهاري ---- */
function themeLabel() {
  const b = document.querySelector('.tool[data-k=theme]'); if (!b) return;
  const night = document.body.classList.contains('night');
  b.querySelector('span').textContent = night ? 'الوضع النهاري' : 'الوضع الليلي';
  b.querySelector('svg').innerHTML = night ? ICON.sun : ICON.theme;
}
function setTheme(night) {
  document.body.classList.toggle('night', night); store.set('night', night); themeLabel();
  document.querySelector('meta[name=theme-color]').content = night ? '#1B140D' : '#C8913A';
}
function renderTool() {
  if (TS && TOOL !== 'tasmee') { if (typeof tsBar === 'function') tsBar(null); TS.live = false; try { TS.rec && TS.rec.stop(); } catch (e) {} TS.mask = false; TS = null; AFTER_QUEUE = null; }
  document.querySelectorAll('.tool[data-k]').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === TOOL));
  const t = TOOLS.find((x) => x.key === TOOL) || TOOLS[0];
  $('paneTitle').textContent = t.label;
  $('paneAyah').textContent = SEL ? `${sName(SEL[0])} · الآية ${AR(SEL[1])}` : '';
  const body = $('paneBody');
  if ((t.svc || t.ayah) && !SEL) {
    if (!PAGEDATA) { body.innerHTML = '<p class="empty">جارٍ التحميل…</p>'; return; }
    SEL = firstAyah(); SEL_AUTO = true; $('paneAyah').textContent = `${sName(SEL[0])} · الآية ${AR(SEL[1])}`;  // أول آية في الصفحة، دون تظليل
  }
  if (t.books) return renderBooks(t);
  if (t.svc) return renderService(t);
  ({ waqf: renderWaqf, repeat: renderRepeat, search: renderSearch, test: renderTest, library: renderLibrary, share: renderShare, install: renderInstall, feedback: renderFeedback, offline: renderOffline, tasmee: renderTasmee })[t.key]();
}

/* ---- خدمات الآية: من بيانات الموقع أولاً ---- */
const svcCache = {};
async function localSvc(key, s) {
  const k = key + s;
  if (!(k in svcCache)) svcCache[k] = getJSON(`data/svc/${key}/${pad(s)}.json`).catch(() => null);
  return svcCache[k];
}
async function remoteSvc(t, s, a) {
  // احتياط: الواجهة المباشرة للموسوعة القرآنية
  const list = t.key === 'tafsir' ? await getJSON(`${QP}/surah/tafsirs/${s}`) : null;
  const books = Array.isArray(list) ? list : (list && list.data) || [];
  if (!books.length) throw new Error('none');
  const pick = books.find((b) => t.prefer.test(b.name)) || books[0];
  const r = await getJSON(`${QP}/ayah/${s}/${a}/book/${pick.id}`);
  return (r.content || []).filter((c) => c && c.text).map((c) => ({ b: (r.book || {}).name, au: r.book && r.book.author && (r.book.author.ar_name || r.book.author.full_name), t: plain(c.text), p: c.part, pg: c.page }));
}
async function renderService(t) {
  const [s, a] = SEL, body = $('paneBody');
  body.innerHTML = '<p class="empty">جارٍ التحميل…</p>';
  let entries = null;
  const local = await localSvc(t.key, s);
  if (local) entries = local[a] || [];
  else { try { entries = await remoteSvc(t, s, a); } catch (e) { entries = null; } }
  if (!SEL || SEL[0] !== s || SEL[1] !== a || TOOL !== t.key) return;
  if (entries === null) { body.innerHTML = '<p class="empty">هذه الأداة تُجهَّز الآن، وستعمل قريباً بإذن الله.</p>'; return; }
  if (!entries.length) { body.innerHTML = `<p class="empty">${t.key === 'asbab' ? 'لم يرد لهذه الآية سبب نزول صحيح في كتاب «صحيح أسباب النزول».' : 'لا يوجد كلام على هذه الآية في الكتب المتاحة.'}</p>`; return; }
  const names = [...new Set(entries.map((e) => e.b || ''))];
  const saved = store.get('book_' + t.key, null);
  let cur = names.includes(saved) ? saved : (names.find((n) => t.prefer.test(n)) || names[0]);
  const draw = () => {
    const list = entries.filter((e) => (e.b || '') === cur);
    const e0 = list[0] || {};
    const bits = [esc(cur)];
    if (e0.au) bits.push(esc(e0.au));
    if (e0.m) bits.push('تحقيق: ' + esc(e0.m));
    if (e0.ed) bits.push(esc(e0.ed));
    if (e0.p || e0.pg) bits.push(`${e0.p ? 'ج ' + AR(e0.p) : ''}${e0.p && e0.pg ? '، ' : ''}${e0.pg ? 'ص ' + AR(e0.pg) : ''}`);
    const pr = PRINTED.find((x) => x.match.test(cur));
    $('svcText').innerHTML = list.map((e) => esc(e.t) + (e.r && e.r.length ? '<div class="refs">' + e.r.map(([rs, ra]) => `<button type="button" class="ref" data-s="${rs}" data-a="${ra}">${esc(sName(rs))} ${AR(ra)}</button>`).join('') + '</div>' : '')).join('<hr class="sep">');
    $('svcText').querySelectorAll('.ref').forEach((b) => { b.onclick = async () => { const rs = +b.dataset.s, ra = +b.dataset.a; await showPage(pageOf(rs, ra)); selectAyah(rs, ra, true); }; });
    $('svcSrc').innerHTML = 'المصدر: ' + bits.filter(Boolean).join(' — ') + (pr ? `<br>للمراجعة: <a href="${pr.url}" target="_blank" rel="noopener">${pr.label}</a>` : '');
  };
  body.innerHTML = (names.length > 1 ? `<label class="field">${t.field}<select id="svcBook">${names.map((n) => `<option>${esc(n)}</option>`).join('')}</select></label>` : '') +
    '<div class="box" id="svcText"></div><div class="src" id="svcSrc"></div>';
  if (names.length > 1) { $('svcBook').value = cur; $('svcBook').addEventListener('change', (e) => { cur = e.target.value; store.set('book_' + t.key, cur); draw(); }); }
  draw();
}

/* ---- كتب كاملة محفوظة في الموقع (التفسير والإعراب): ملف لكل كتاب ولكل سورة ---- */
const bookCache = {};
const booksOf = (key) => (bookCache[key] ||= getJSON(`data/svc/${key}/books.json`).catch(() => null));
const bookSurah = (key, id, s) => (bookCache[`${key}/${id}/${s}`] ||= getJSON(`data/svc/${key}/${id}/${pad(s)}.json`).catch(() => null));
const fmtBook = (t) => esc(t).replace(/\[\[([\s\S]*?)\]\]/g, '<small class="fn">[$1]</small>');
async function renderBooks(t) {
  const [s, a] = SEL, body = $('paneBody');
  const books = await booksOf(t.key);
  if (!books) return renderService(t);
  const saved = store.get('bk_' + t.key, books[0].id);
  body.innerHTML = (books.length > 1 ? `<label class="field">${t.field}<select id="svcBook">${books.map((b) => `<option value="${b.id}">${esc(b.b)}</option>`).join('')}</select></label>` : '') +
    '<div class="box" id="svcText"></div><div class="src" id="svcSrc"></div>';
  const sel = $('svcBook');
  if (sel) { sel.value = books.some((b) => b.id === saved) ? saved : books[0].id; sel.onchange = () => { store.set('bk_' + t.key, sel.value); draw(); }; }
  async function draw() {
    const bk = books.find((b) => b.id === (sel ? sel.value : books[0].id));
    $('svcText').textContent = 'جارٍ التحميل…'; $('svcSrc').textContent = '';
    const data = await bookSurah(t.key, bk.id, s);
    if (!SEL || SEL[0] !== s || SEL[1] !== a || TOOL !== t.key || (sel && sel.value !== bk.id)) return;
    let v = data && data[a], from = a, to = a;
    if (typeof v === 'number') { from = v; v = data[v]; }
    if (Array.isArray(v)) { to = v[1]; v = v[0]; }
    const head = to > from ? `<p class="grp">الكلام على الآيات ${AR(from)}–${AR(to)} مجتمعة:</p>` : '';
    $('svcText').innerHTML = v ? head + fmtBook(v) : (data ? 'لم يتكلم المؤلف في هذا الكتاب على هذه الآية بكلام مستقل؛ اختر كتاباً آخر من القائمة.' : 'تعذّر تحميل الكتاب الآن. تأكد من الاتصال ثم أعد المحاولة.');
    $('svcSrc').innerHTML = 'المصدر: ' + esc(bk.b) + ' — ' + esc(bk.au);
    $('svcText').scrollTop = 0;
  }
  draw();
}

/* ---- سمّع لي: يقرأ الطالب من حفظه، ويتوقف الموقع عند الخطأ ---- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
// توحيد الرسم العثماني والإملائي للمقارنة: تحذف الحركات والألفات والهمزات
const tnorm = (w) => w.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '').replace(/([لكي])وة\b/g, '$1اة').replace(/([لكي])واه\b/g, '$1اه')
  .replace(/[أإآٱا]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '').replace(/[^ء-ي]/g, '');
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j2 = 1; j2 <= b.length; j2++) d[0][j2] = j2;
  for (let i = 1; i <= a.length; i++) for (let j2 = 1; j2 <= b.length; j2++) d[i][j2] = Math.min(d[i - 1][j2] + 1, d[i][j2 - 1] + 1, d[i - 1][j2 - 1] + (a[i - 1] === b[j2 - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const same = (h, e) => h === e || (e.length >= 3 && lev(h, e) <= (e.length >= 7 ? 2 : 1));
let TS = null;  // حالة التسميع
const surahOpts = (v) => META.chapters.map((c, i) => `<option value="${i + 1}"${i + 1 === v ? ' selected' : ''}>${AR(i + 1)}. ${esc(c.n)}</option>`).join('');
const ayahOpts = (s, v) => Array.from({ length: META.chapters[s - 1].v }, (_, i) => `<option value="${i + 1}"${i + 1 === v ? ' selected' : ''}>${AR(i + 1)}</option>`).join('');
function renderTasmee() {
  const body = $('paneBody');
  if (!SR) { body.innerHTML = '<p class="empty">متصفحك لا يدعم التعرف على الصوت. استعمل كروم على الأندرويد أو الحاسوب، أو سفاري على الآيفون.</p>'; return; }
  const [s, a] = SEL;
  // النهاية الافتراضية: آخر آية من السورة نفسها في هذه الصفحة
  let ea = a; while (ea < META.chapters[s - 1].v && pageOf(s, ea + 1) === pageOf(s, a)) ea++;
  const o = store.get('tsOpt', { hide: true, voice: true });
  body.innerHTML = `<p class="hint">حدّد المقطع الذي تسمّعه، ثم اقرأ من حفظك بصوت واضح.</p>
    <div class="range"><b>من</b><select id="tsS1">${surahOpts(s)}</select><select id="tsA1">${ayahOpts(s, a)}</select></div>
    <div class="range"><b>إلى</b><select id="tsS2">${surahOpts(s)}</select><select id="tsA2">${ayahOpts(s, ea)}</select></div>
    <label class="chk"><input type="checkbox" id="tsHide"${o.hide ? ' checked' : ''}> أخفِ كلمات المقطع في المصحف، وتظهر كلما قرأتها</label>
    <label class="chk"><input type="checkbox" id="tsVoice"${o.voice ? ' checked' : ''}> عند الخطأ: أسمعني الآية بصوت القارئ ثم أكمل</label>
    <div class="acts"><button class="btn primary" id="tsGo" type="button">ابدأ التسميع</button><button class="btn" id="tsStop" type="button" hidden>إنهاء</button></div>
    <div class="box ts" id="tsOut" hidden></div><div class="acts" id="tsActs" hidden></div>
    <p class="src">يكشف التسميع الكلمة الخطأ والساقطة، ولا يحكم على الحركات وأحكام التجويد. يحتاج إلى الإنترنت وإذن الميكروفون.</p>`;
  const link = (sid, aid) => { $(sid).onchange = () => { const v = +$(sid).value; $(aid).innerHTML = ayahOpts(v, 1); if (sid === 'tsS1' && +$('tsS2').value < v) { $('tsS2').value = v; $('tsA2').innerHTML = ayahOpts(v, META.chapters[v - 1].v); } }; };
  link('tsS1', 'tsA1'); link('tsS2', 'tsA2');
  $('tsS2').onchange = () => { const v = +$('tsS2').value; $('tsA2').innerHTML = ayahOpts(v, META.chapters[v - 1].v); };
  const opt = () => { const x = { hide: $('tsHide').checked, voice: $('tsVoice').checked }; store.set('tsOpt', x); return x; };
  $('tsGo').onclick = () => {
    let s1 = +$('tsS1').value, a1 = +$('tsA1').value, s2 = +$('tsS2').value, a2 = +$('tsA2').value;
    if (gid(s2, a2) < gid(s1, a1)) [s1, a1, s2, a2] = [s2, a2, s1, a1];
    startTasmee(s1, a1, s2, a2, opt());
  };
  $('tsStop').onclick = () => endTasmee('أنهيت التسميع.', false, false, true);
}
async function startTasmee(s1, a1, s2, a2, o) {
  if (queue.length) stop();
  const exp = [];  // [موحّدة، بالرسم، الآية، السورة، اختيارية]
  const basm = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'.split(' ');
  for (let s = s1; s <= s2; s++) {
    const ayat = await surahText(s);
    if (s !== s1 && s !== 1 && s !== 9) for (const w of basm) exp.push([tnorm(w), w, 0, s, true]);
    for (let k = s === s1 ? a1 : 1; k <= (s === s2 ? a2 : ayat.length); k++)
      for (const w of ayat[k - 1].split(/\s+/)) { const n = tnorm(w); if (n) exp.push([n, w, k, s, false]); }
  }
  // عدد كلمات كل آية في خط المصحف، لإظهارها بالترتيب
  const spans = {}, words = {};
  for (const x of exp) if (!x[4]) words[x[3] + ':' + x[2]] = (words[x[3] + ':' + x[2]] || 0) + 1;
  for (let pg = pageOf(s1, a1); pg <= pageOf(s2, a2); pg++) {
    const d = await getJSON(`data/pages/${pad(pg)}.json`);
    for (const L of d.l) for (const w of (L.w || [])) if (w[3] === 0) { const key = w[1] + ':' + w[2]; if (key in words) { (spans[key] ||= []).push(pg); } }
  }
  TS = { g1: gid(s1, a1), g2: gid(s2, a2), exp, ptr: 0, done: [], doneBy: {}, words, spans, rec: null, live: false, hide: o.hide, voice: o.voice, err: null };
  const pg = pageOf(s1, a1); if (pg !== PAGE) await showPage(pg);
  SEL = [s1, a1]; SEL_AUTO = false; paint();
  listen();
}
function tsBar(html, btns) {  // شريط التسميع فوق شريط التلاوة في الجوال
  let b = $('tsBar'); if (!b) { b = document.createElement('div'); b.id = 'tsBar'; b.className = 'tsbar'; document.body.appendChild(b); }
  if (html === null) { b.hidden = true; return; }
  b.hidden = false; b.innerHTML = `<div class="m">${html}</div><div class="b">${(btns || []).map(([id, t]) => `<button class="btn${id === 'x' ? '' : ' primary'}" data-id="${id}" type="button">${t}</button>`).join('')}</div>`;
  b.querySelectorAll('button').forEach((x) => { x.onclick = () => { const id = x.dataset.id; if (id === 'on') $('tsOn') && $('tsOn').click(); if (id === 'hear') $('tsHear') && $('tsHear').click(); if (id === 'x') { $('tsStop') && $('tsStop').click(); tsBar(null); } }; });
}
function listen() {
  TS.live = true; TS.err = null;
  if (isMobile()) { openDrawer(false); tsBar('🎙 أستمع إليك… اقرأ من حفظك', [['x', 'إنهاء']]); }
  const rec = new SR(); TS.rec = rec; TS.base = TS.ptr;
  // نتائج مؤقتة: تظهر الكلمات أثناء القراءة دون انتظار التوقف (ضروري في الآيفون)
  rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
  rec.onresult = (ev) => {
    if (!TS || !TS.live || TS.rec !== rec) return;
    const parts = Array.from(ev.results, (r) => r[0].transcript), last = ev.results[ev.results.length - 1];
    // بعض المتصفحات تكرر النص السابق في كل نتيجة، فنجرّب: الكل متصلاً، والأخيرة وحدها، والأطول
    const cands = [...new Set([parts.join(' '), parts[parts.length - 1], parts.reduce((x, y) => (y.length > x.length ? y : x), '')])];
    let best = null;
    for (const t of cands) { const r = check(t, TS.base); if (!best || r.ok > best.ok || (r.ok === best.ok && !r.err && best.err)) best = r; }
    if (best.p > TS.ptr) { for (let q = TS.ptr; q < best.p; q++) markDone(q); TS.ptr = best.p; follow(); }
    if (TS.ptr >= TS.exp.length) { endTasmee('أحسنت! أتممت المقطع دون خطأ 🌟', true); return; }
    // الخطأ لا يُعلن إلا إذا ثبت: نتيجة نهائية، أو سُمعت بعده كلمتان على الأقل
    if (best.err && best.err.at >= TS.ptr && (last.isFinal || best.after >= 2)) { error(best.err); return; }
    drawTs();
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') endTasmee('لم يُسمح باستعمال الميكروفون. اسمح به من إعدادات المتصفح ثم أعد المحاولة.'); else if (e.error === 'network') endTasmee('التسميع يحتاج إلى الإنترنت.'); };
  rec.onend = () => { if (TS && TS.live && TS.rec === rec) { TS.base = TS.ptr; try { rec.start(); } catch (e) { setTimeout(() => { try { rec.start(); } catch (x) {} }, 300); } } };
  try { rec.start(); } catch (e) {}
  $('tsGo').hidden = true; $('tsStop').hidden = false; $('tsOut').hidden = false; $('tsActs').hidden = true;
  drawTs('🎙 أستمع إليك الآن…');
}
function check(text, start) {  // يحسب المطابقة دون تغيير الحالة
  let heard = text.split(/\s+/).map(tnorm).filter(Boolean); let p = start, ok = 0;
  // الاستعاذة والبسملة في أول التسميع لا تُحسب (إلا بسملة الفاتحة فهي آية)
  for (const pre of ['اعوذ بله من لشيطن لرجيم', 'بسم لله لرحمن لرحيم'].map((x) => x.split(' ').map(tnorm)))
    if (start === 0 && TS.exp[p] && TS.exp[p][0] !== pre[0] && pre.every((w, k) => heard[k] && same(heard[k], w))) heard = heard.slice(pre.length);
  for (let i = 0; i < heard.length; i++) {
    const h = heard[i];
    if (TS.exp[p] && TS.exp[p][4] && !same(h, TS.exp[p][0])) while (TS.exp[p] && TS.exp[p][4]) p++;  // بسملة أول السورة اختيارية
    const e = TS.exp[p]; if (!e) break;
    if (same(h, e[0])) { p++; ok++; continue; }
    if (TS.exp[p + 1] && same(h, e[0] + TS.exp[p + 1][0])) { p += 2; ok += 2; continue; }  // «يأيها» = «يا أيها»
    if (heard[i + 1] && same(h + heard[i + 1], e[0])) { p++; ok++; i++; continue; }
    const k = [1, 2, 3].find((d) => TS.exp[p + d] && same(h, TS.exp[p + d][0]));
    return { ok, p, after: heard.length - i - 1, err: k ? { kind: 'skip', from: p, to: p + k - 1, at: p } : { kind: 'wrong', at: p, said: text.split(/\s+/).filter((x) => tnorm(x))[i] || '' } };
  }
  return { ok, p, err: null };
}
function markDone(q) { const x = TS.exp[q]; TS.done.push(x); if (!x[4]) { const key = x[3] + ':' + x[2]; TS.doneBy[key] = (TS.doneBy[key] || 0) + 1; } }
function follow() {  // الآية الحالية مظللة والصفحة تتبع القراءة
  const cur = TS.exp[TS.ptr] || TS.exp[TS.exp.length - 1], a = cur[2] || 1, s = cur[3], pg = pageOf(s, a);
  (pg !== PAGE ? showPage(pg) : Promise.resolve()).then(() => { SEL = [s, a]; SEL_AUTO = false; paint(); $('paneAyah').textContent = `${sName(s)} · الآية ${AR(a)}`; });
}
function error(e) {
  TS.err = { s: TS.exp[e.at][3], a: TS.exp[e.at][2] || 1, at: e.at };
  const want = e.kind === 'skip' ? TS.exp.slice(e.from, e.to + 1).map((x) => x[1]).join(' ') : TS.exp[e.at][1];
  endTasmee(e.kind === 'skip' ? `أسقطت: <span class="q">${esc(want)}</span>` : `الصواب: <span class="q">${esc(want)}</span>${e.said ? ` — سمعتُ: «${esc(e.said)}»` : ''}`, false, true);
}
/* إخفاء كلمات المقطع في المصحف وإظهارها كلما قُرئت (يُستدعى من الرسم) */
function tasmeeMask() {
  const box = $('lines'); box.querySelectorAll('.w.hid,.w.bad').forEach((w) => w.classList.remove('hid', 'bad'));
  if (!TS || !TS.hide || !TS.mask) return;
  const seen = {};
  box.querySelectorAll('.w[data-s]:not(.end)').forEach((w) => {
    const s = +w.dataset.s, a = +w.dataset.a, g = gid(s, a); if (g < TS.g1 || g > TS.g2) return;
    const key = s + ':' + a, list = TS.spans[key] || [], m = list.length, n = TS.words[key] || m;
    const idx = list.filter((pg) => pg < PAGE).length + (seen[key] = (seen[key] || 0) + 1) - 1;
    const d = TS.doneBy[key] || 0, shown = d >= n ? m : Math.floor(d * m / n);
    if (idx >= shown) w.classList.add('hid');
    if (TS.err && TS.err.s === s && TS.err.a === a && idx === shown) { w.classList.remove('hid'); w.classList.add('bad'); }
  });
}
function drawTs(note) {
  const tail = TS.done.filter((x) => !x[4]).slice(-30).map((x) => esc(x[1])).join(' ');
  $('tsOut').innerHTML = `<div class="q ok-words">${tail}</div>${note ? `<div class="src">${note}</div>` : ''}`;
  TS.mask = true; tasmeeMask();
}
function endTasmee(msg, good, isErr, finish) {
  if (!TS) return;
  TS.live = false; try { TS.rec && TS.rec.stop(); } catch (e) {}
  if (finish || good) TS.mask = good ? true : false;
  if (good) TS.doneBy = Object.fromEntries(Object.keys(TS.words).map((k) => [k, TS.words[k]]));
  paint();
  if (!$('tsOut')) return;
  drawTs(); if (finish) { TS.mask = false; tasmeeMask(); }
  if (msg) $('tsOut').insertAdjacentHTML('beforeend', `<div class="tsmsg ${good ? 'good' : isErr ? 'bad' : ''}">${msg}</div>`);
  if (isMobile()) { if (isErr) tsBar(msg + (TS.voice ? '<br><small>🔊 استمع للقارئ ثم أكمل…</small>' : ''), [['on', 'أكمل'], ['hear', 'اسمع الآية'], ['x', 'إنهاء']]); else if (good) tsBar(msg, [['x', 'إغلاق']]); else tsBar(null); }
  $('tsGo').hidden = false; $('tsGo').textContent = 'ابدأ من جديد'; $('tsStop').hidden = !isErr;
  if (!isErr) return;
  $('tsActs').hidden = false;
  $('tsActs').innerHTML = '<button class="btn primary" id="tsOn" type="button">أكمل من الكلمة الصحيحة</button><button class="btn" id="tsHear" type="button">اسمع الآية</button>';
  const resume = () => listen();  // يكمل الطالب بقراءة الكلمة الصحيحة نفسها
  const hear = (then) => { const { s, a } = TS.err; AFTER_QUEUE = then || null; startQueue(s, a, a, 1, 1); };
  $('tsOn').onclick = resume;
  $('tsHear').onclick = () => hear(null);
  if (TS.voice) { $('tsOut').insertAdjacentHTML('beforeend', '<div class="src">🔊 استمع إلى الآية بصوت القارئ، ثم أكمل القراءة من الكلمة الصحيحة…</div>'); hear(() => { if (TS && !TS.live && TS.err) resume(); }); }
}

/* ---- التنزيل للعمل دون إنترنت ---- */
const DL_RECITERS = [  // قارئان بحجم صغير وصوت واضح للحفظ (٦٤ ك.ب/ث)
  { key: 'Husary_128kbps', folder: 'Husary_64kbps', isl: 'ar.husary', name: 'محمود خليل الحصري (مرتّل)' },
  { key: 'Alafasy_128kbps', folder: 'Alafasy_64kbps', isl: 'ar.alafasy', name: 'مشاري العفاسي' }
];
const MB_PER_PAGE = 0.75;  // تقدير لصوت ٦٤ ك.ب/ث (نحو دقيقة ونصف للصفحة)
let OFF = null, DL_BUSY = false;
const mb = (b) => AR(Math.round(b / 1e6));
async function cacheMany(cacheName, urls, onStep, opts) {
  const c = await caches.open(cacheName); let i = 0, bytes = 0, fail = 0;
  const work = async () => {
    while (i < urls.length && DL_BUSY) {
      const u = urls[i++];
      try {
        if (await c.match(u)) { onStep(++done, bytes); continue; }
        const r = await fetch(u, opts);
        if (!r.ok) throw 0;
        const b = await r.clone().arrayBuffer(); bytes += b.byteLength; await c.put(u, r);
      } catch (e) { fail++; }
      onStep(++done, bytes);
    }
  };
  let done = 0;
  await Promise.all(Array.from({ length: 6 }, work));
  return { fail, bytes };
}
function ayahRange(kind, n) {  // آيات الجزء أو المصحف كاملاً: [[سورة، آية]…]
  let g1 = 1, g2 = 6236;
  if (kind === 'juz') { const j = META.juz[n - 1]; g1 = gid(j[1], j[2]); g2 = n < 30 ? gid(META.juz[n][1], META.juz[n][2]) - 1 : 6236; }
  const out = []; for (let g = g1; g <= g2; g++) out.push(ayahFromGid(g)); return out;
}
async function renderOffline() {
  const body = $('paneBody');
  if (!('caches' in window)) { body.innerHTML = '<p class="empty">متصفحك لا يدعم الحفظ في الجهاز.</p>'; return; }
  if (!OFF) OFF = await getJSON('data/offline.json').catch(() => null);
  if (!OFF) { body.innerHTML = '<p class="empty">تعذّر التحميل الآن.</p>'; return; }
  const got = store.get('offTiers', []), au = store.get('offAudio', {});
  let est = ''; try { const e = await navigator.storage.estimate(); est = `المستعمل الآن في جهازك لهذا الموقع: ${mb(e.usage)} ميغابايت.`; } catch (e) {}
  let sum = 0;
  body.innerHTML = `<h3 class="sub">النصوص والتفاسير</h3>
    <p class="hint">اختر ما تريد حفظه في جهازك ليعمل دون إنترنت. كل اختيار يشمل ما قبله.</p>
    ${OFF.tiers.map((t, k) => { sum += t.bytes; return `<label class="opt"><input type="radio" name="tier" value="${k}"${k === 0 ? ' checked' : ''}><span>${t.label}</span><b>${mb(sum)} م.ب${got.includes(t.id) ? ' ✓' : ''}</b></label>`; }).join('')}
    <div class="acts"><button class="btn primary" id="dlText" type="button">نزّل النصوص</button></div>
    <h3 class="sub">التلاوة</h3>
    <p class="hint">نزّل الجزء الذي تحفظه فقط، أو المصحف كاملاً. الأحجام تقريبية.</p>
    <div class="grid2">
      <label>القارئ<select id="dlRec">${DL_RECITERS.map((r, k) => `<option value="${k}">${esc(r.name)}</option>`).join('')}</select></label>
      <label>المقدار<select id="dlScope"><option value="all">المصحف كاملاً (نحو ${AR(Math.round(604 * MB_PER_PAGE))} م.ب)</option>${META.juz.map((j, k) => `<option value="${k + 1}">الجزء ${AR(k + 1)} (نحو ${AR(Math.round(((k < 29 ? META.juz[k + 1][3] : 605) - j[3]) * MB_PER_PAGE))} م.ب)</option>`).join('')}</select></label>
    </div>
    <p class="hint" id="dlHave"></p>
    <div class="acts"><button class="btn primary" id="dlAudio" type="button">نزّل التلاوة</button><button class="btn" id="dlDel" type="button">احذف تلاوات هذا القارئ</button></div>
    <div class="prog" id="dlProg" hidden><div class="bar"><i id="dlBar"></i></div><span id="dlMsg"></span> <button class="btn" id="dlStop" type="button">إيقاف</button></div>
    <p class="src">${est}</p>`;
  const have = () => { const r = DL_RECITERS[$('dlRec').value], a = au[r.folder]; $('dlHave').textContent = a ? (a.all ? 'منزّل عندك: المصحف كاملاً ✓' : `منزّل عندك: ${a.juz.length ? 'الجزء ' + a.juz.sort((x, y) => x - y).map(AR).join('، ') : 'لا شيء'}`) : 'لم تنزّل شيئاً لهذا القارئ بعد.'; };
  $('dlRec').onchange = have; have();
  const prog = (done, total, bytes) => { $('dlProg').hidden = false; $('dlBar').style.width = (100 * done / total) + '%'; $('dlMsg').textContent = `${AR(done)} من ${AR(total)} · ${mb(bytes)} م.ب`; };
  $('dlStop').onclick = () => { DL_BUSY = false; };
  const lock = (on) => { DL_BUSY = on; ['dlText', 'dlAudio', 'dlDel'].forEach((id) => { $(id).disabled = on; }); };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  $('dlText').onclick = async () => {
    const k = +document.querySelector('input[name=tier]:checked').value, tiers = OFF.tiers.slice(0, k + 1);
    const urls = tiers.flatMap((t) => t.files).map((f) => new URL(f, location.href).href);
    lock(true);
    const r = await cacheMany('mushaf-data', urls, (d, b) => prog(d, urls.length, b));
    const ok = DL_BUSY && !r.fail; lock(false);
    if (ok) { store.set('offTiers', [...new Set([...got, ...tiers.map((t) => t.id)])]); }
    $('dlMsg').textContent = ok ? 'تمّ التنزيل. صار يعمل دون إنترنت ✓' : (r.fail ? `توقف التنزيل: تعذّر ${AR(r.fail)} ملفاً. أعد المحاولة لاحقاً ليكمل من حيث وقف.` : 'أُوقف التنزيل. أعد الضغط ليكمل من حيث وقف.');
  };
  $('dlAudio').onclick = async () => {
    const r = DL_RECITERS[$('dlRec').value], scope = $('dlScope').value;
    const ays = scope === 'all' ? ayahRange('all') : ayahRange('juz', +scope);
    const ev = ([s, a]) => `${EVERY}/${r.folder}/${pad3(s)}${pad3(a)}.mp3`, isl = ([s, a]) => `${AUDIO}/64/${r.isl}/${gid(s, a)}.mp3`;
    lock(true); $('dlProg').hidden = false; $('dlMsg').textContent = 'جارٍ الاتصال بخادم التلاوة…';
    // نحتاج خادماً يسمح بالحفظ في الجهاز
    let host = null;
    for (const [h, f] of [['every', ev], ['isl', isl]]) { try { const t = await fetch(f(ays[0]), { mode: 'cors' }); if (t.ok) { host = h; break; } } catch (e) {} }
    if (!host) { lock(false); $('dlMsg').textContent = 'تعذّر الوصول إلى خادم التلاوة بطريقة تسمح بالحفظ. تأكد من الإنترنت وأعد المحاولة.'; return; }
    const urls = ays.map(host === 'every' ? ev : isl);
    const res = await cacheMany('mushaf-audio', urls, (d, b) => prog(d, urls.length, b), { mode: 'cors' });
    const ok = DL_BUSY && !res.fail; lock(false);
    const a = au[r.folder] || { juz: [], all: false, host }; a.host = host;
    if (ok) { if (scope === 'all') a.all = true; else if (!a.juz.includes(+scope)) a.juz.push(+scope); au[r.folder] = a; store.set('offAudio', au); }
    $('dlMsg').textContent = ok ? `تمّ تنزيل التلاوة (${mb(res.bytes)} م.ب). اختر «${r.name}» من قائمة القرّاء لتسمعها دون إنترنت ✓` : (res.fail ? `توقف التنزيل: تعذّر ${AR(res.fail)} ملفاً. أعد المحاولة ليكمل من حيث وقف.` : 'أُوقف التنزيل. أعد الضغط ليكمل من حيث وقف.');
    have();
  };
  $('dlDel').onclick = async () => {
    const r = DL_RECITERS[$('dlRec').value], c = await caches.open('mushaf-audio');
    for (const k of await c.keys()) if (k.url.includes('/' + r.folder + '/') || k.url.includes('/' + r.isl + '/')) await c.delete(k);
    delete au[r.folder]; store.set('offAudio', au); have(); $('dlProg').hidden = true;
  };
}

/* ---- ثبّت التطبيق ---- */
let INSTALL = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); INSTALL = e; if (TOOL === 'install') renderInstall(); });
window.addEventListener('appinstalled', () => { INSTALL = null; if (TOOL === 'install') renderInstall(); });
function renderInstall() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document), android = /Android/.test(ua);
  const done = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const sec = (id, title, open, steps) => `<details class="howto"${open ? ' open' : ''}><summary>${title}</summary><ol>${steps.map((x) => `<li>${x}</li>`).join('')}</ol></details>`;
  $('paneBody').innerHTML = (done ? '<p class="okmsg">التطبيق مثبّت على جهازك، وأنت تستعمله الآن.</p>' : '') +
    (INSTALL && !done ? '<div class="acts"><button class="btn primary" id="instNow" type="button">ثبّت الآن</button></div>' : '') +
    '<p style="margin:0 0 10px;color:var(--muted)">بعد التثبيت تظهر أيقونة «مصحف الحافظ» على جهازك، ويُفتح كتطبيق مستقل بملء الشاشة.</p>' +
    sec('a', 'الجوال الأندرويد (متصفح كروم)', android, ['افتح الموقع في متصفح <b>كروم</b>.', 'اضغط زر القائمة <b>⋮</b> أعلى الشاشة.', 'اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.', 'اضغط <b>«تثبيت»</b>، فتظهر الأيقونة مع تطبيقاتك.']) +
    sec('i', 'الآيفون والآيباد (متصفح سفاري)', ios, ['افتح الموقع في متصفح <b>سفاري</b> (لا يعمل التثبيت من غيره على الآيفون).', 'اضغط زر <b>المشاركة</b> (مربع يخرج منه سهم) أسفل الشاشة.', 'انزل في القائمة واختر <b>«إضافة إلى الشاشة الرئيسية»</b>.', 'اضغط <b>«إضافة»</b> أعلى الشاشة.']) +
    sec('d', 'الحاسوب (كروم أو إيدج)', !ios && !android, ['افتح الموقع في <b>كروم</b> أو <b>إيدج</b>.', 'اضغط أيقونة <b>التثبيت</b> الصغيرة في آخر شريط العنوان (شاشة عليها سهم).', 'أو من القائمة <b>⋮</b> اختر <b>«تثبيت مصحف الحافظ»</b>.', 'يظهر التطبيق على سطح المكتب وفي قائمة البرامج.']) +
    sec('n', 'ملاحظات', false, ['التثبيت مجاني، ولا يحتاج إلى متجر ولا إلى حساب.', 'صفحات المصحف التي فتحتها تُحفظ في جهازك، فتفتح بعد ذلك أسرع.', 'التلاوة تحتاج إلى الإنترنت.', 'لإزالة التطبيق: اضغط على أيقونته مطوّلاً ثم اختر «إزالة».']);
  const b = $('instNow'); if (b) b.onclick = async () => { INSTALL.prompt(); await INSTALL.userChoice; INSTALL = null; renderInstall(); };
}

/* ---- أرسل رأيك ---- */
const WA = '970597198376';
function renderFeedback() {
  $('paneBody').innerHTML = `<p style="margin:0 0 10px;color:var(--muted)">رأيك يهمنا: ملاحظة، خطأ وجدته، أو فكرة لتحسين «مصحف الحافظ». تُرسل الرسالة عبر واتساب إلى معدّ الموقع.</p>
    <label class="field">نوع الرسالة<select id="fbType"><option>اقتراح</option><option>ملاحظة على خطأ</option><option>شكر ودعاء</option><option>أخرى</option></select></label>
    <label class="field">رسالتك<textarea id="fbText" rows="5" class="search" style="min-height:120px;padding:10px 12px;resize:vertical"></textarea></label>
    <div class="acts"><button class="btn primary" id="fbSend" type="button">أرسل عبر واتساب</button></div>`;
  $('fbSend').onclick = () => {
    const txt = $('fbText').value.trim(); if (!txt) { $('fbText').focus(); return; }
    const where = SEL ? `\n(عند: ${sName(SEL[0])} ${SEL[1]})` : '';
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(`مصحف الحافظ — ${$('fbType').value}:\n${txt}${where}`)}`, '_blank', 'noopener');
  };
}

/* ---- الوقف ---- */
const WAQF = {
  'ۘ': ['مـ', 'الوقف لازم'], 'ۙ': ['لا', 'الوقف ممنوع'], 'ۚ': ['ج', 'الوقف جائز جوازاً مستوي الطرفين'],
  'ۖ': ['صلى', 'الوقف جائز مع كون الوصل أولى'], 'ۗ': ['قلى', 'الوقف جائز مع كون الوقف أولى'],
  'ۛ': ['∴ ∴', 'تعانق الوقف: إذا وُقف على أحد الموضعين لا يصح الوقف على الآخر'],
  'ۜ': ['س', 'السكت: سكتة لطيفة من غير تنفس (رواية حفص)']
};
async function renderWaqf() {
  const [s, a] = SEL, text = (await surahText(s))[a - 1], items = [];
  text.split(' ').forEach((w) => { for (const ch of w) if (WAQF[ch]) items.push(`<p style="margin:0 0 8px"><span class="q">${esc(w)}</span> — علامة (${WAQF[ch][0]}): ${WAQF[ch][1]}.</p>`); });
  $('paneBody').innerHTML = `<div class="box">${items.length ? items.join('') : 'لا توجد علامة وقف داخل هذه الآية.'}</div><div class="src">المصدر: دلالات علامات الوقف في مصحف المدينة النبوية (مجمع الملك فهد)</div>`;
}

/* ---- نسخ ومشاركة ---- */
async function renderShare() {
  const [s, a] = SEL, t = (await surahText(s))[a - 1];
  $('paneBody').innerHTML = `<div class="box q" style="font-size:22px">${esc(t)} ${AR(a)}</div>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="cpy" type="button">انسخ الآية</button><button class="btn" id="shr" type="button">شارك رابط الآية</button></div>`;
  const flash = (b, x) => { const o = b.textContent; b.textContent = x; setTimeout(() => { b.textContent = o; }, 1400); };
  $('cpy').onclick = async (e) => { const out = `${t} ﴿${sName(s)}: ${AR(a)}﴾`; try { await navigator.clipboard.writeText(out); flash(e.target, 'نُسخت'); } catch (er) { prompt('انسخ النص:', out); } };
  $('shr').onclick = async (e) => {
    const url = location.href.split('#')[0] + `#${s}:${a}`;
    if (navigator.share) { try { await navigator.share({ title: `${sName(s)} — الآية ${AR(a)}`, url }); } catch (er) {} }
    else { try { await navigator.clipboard.writeText(url); flash(e.target, 'نُسخ الرابط'); } catch (er) { prompt('الرابط:', url); } }
  };
}

/* ---- التكرار ---- */
function renderRepeat() {
  const s = SEL ? SEL[0] : firstAyah()[0], n = META.chapters[s - 1].v, a0 = SEL ? SEL[1] : firstAyah()[1];
  const opts = (v) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === v ? ' selected' : ''}>${AR(i + 1)}</option>`).join('');
  const rp = store.get('rep', { e: '3', a: '1' });
  $('paneBody').innerHTML = `<p style="margin:0 0 10px;color:var(--muted)">سورة ${esc(sName(s))}: اختر المقطع وعدد مرات التكرار.</p>
    <div class="grid2">
      <label>من الآية<select id="rFrom">${opts(a0)}</select></label>
      <label>إلى الآية<select id="rTo">${opts(Math.min(n, a0 + 4))}</select></label>
      <label>كرّر كل آية<select id="rEach"><option value="1">مرة</option><option value="3">٣ مرات</option><option value="5">٥ مرات</option><option value="10">١٠ مرات</option></select></label>
      <label>كرّر المقطع كاملاً<select id="rAll"><option value="1">مرة</option><option value="2">مرتين</option><option value="3">٣ مرات</option><option value="0">بلا توقف</option></select></label>
    </div>
    <div class="acts" style="margin-top:14px"><button class="btn primary" id="rGo" type="button">ابدأ التكرار</button></div>`;
  $('rEach').value = rp.e; $('rAll').value = rp.a;
  $('rGo').onclick = () => {
    store.set('rep', { e: $('rEach').value, a: $('rAll').value });
    let f = +$('rFrom').value, t = +$('rTo').value; if (t < f) [f, t] = [t, f];
    startQueue(s, f, t, +$('rEach').value, +$('rAll').value);
  };
}

/* ---- البحث ---- */
let SEARCH = null;
const norm = (s) => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
function renderSearch(initial) {
  $('paneBody').innerHTML = `<label class="sr" for="q">كلمة البحث</label><input id="q" class="search" type="search" placeholder="اكتب كلمة دون تشكيل، أو: البقرة ٢٥٥"><div id="qInfo" class="src"></div><ol class="results" id="results"></ol>`;
  let tm; $('q').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(runSearch, 250); });
  $('results').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-s]'); if (!b) return;
    const s = +b.dataset.s, a = +b.dataset.a; await showPage(pageOf(s, a)); TOOL = 'tafsir'; selectAyah(s, a, true);
  });
  if (typeof initial === 'string') { $('q').value = initial; runSearch(); } else $('q').focus();
}
async function runSearch() {
  const raw = $('q').value.trim(), res = $('results');
  if (raw.length < 2) { res.innerHTML = ''; $('qInfo').textContent = ''; return; }
  const q = norm(raw);
  let m = q.match(/^(\d{1,3})\s*[:\s]\s*(\d{1,3})$/);
  if (!m) { const m2 = q.match(/^(?:سوره\s+)?(.+?)\s+(\d{1,3})$/); if (m2) { const i = META.chapters.findIndex((c) => norm(c.n) === m2[1]); if (i >= 0) m = [0, i + 1, m2[2]]; } }
  if (m && +m[1] >= 1 && +m[1] <= 114 && +m[2] >= 1 && +m[2] <= META.chapters[m[1] - 1].v) {
    res.innerHTML = `<li><button type="button" data-s="${+m[1]}" data-a="${+m[2]}"><span>انتقل إلى ${esc(sName(+m[1]))} · الآية ${AR(+m[2])}</span></button></li>`; $('qInfo').textContent = ''; return;
  }
  SEARCH = SEARCH || await getJSON('data/search.json');
  const words = q.split(/\s+/).filter(Boolean);
  const hits = SEARCH.filter(([, , t]) => words.every((w) => t.includes(w)));
  $('qInfo').textContent = hits.length ? `${AR(hits.length)} نتيجة` + (hits.length > 60 ? ' (تظهر أول ٦٠)' : '') : 'لا نتائج.';
  const shown = hits.slice(0, 60), texts = {};
  await Promise.all([...new Set(shown.map((h) => h[0]))].map(async (s) => { texts[s] = await surahText(s); }));
  res.innerHTML = shown.map(([s, a]) => `<li><button type="button" data-s="${s}" data-a="${a}"><span class="at">${esc(texts[s][a - 1])}</span><span class="rf">${esc(sName(s))} ${AR(a)}</span></button></li>`).join('');
}

/* ---- اختبار الحفظ ---- */
function renderTest() {
  const s0 = SEL ? SEL[0] : firstAyah()[0];
  $('paneBody').innerHTML = `<div class="grid2">
      <label>السورة<select id="tS">${META.chapters.map((c, i) => `<option value="${i + 1}"${i + 1 === s0 ? ' selected' : ''}>${AR(i + 1)}. ${esc(c.n)}</option>`).join('')}</select></label>
      <label>نوع الاختبار<select id="tM"><option value="complete">أكمل الآية</option><option value="next">ما الآية التالية؟</option><option value="prev">ما الآية السابقة؟</option><option value="mix">متنوع</option></select></label>
      <label>من الآية<select id="tF"></select></label><label>إلى الآية<select id="tT"></select></label>
    </div>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="tGo" type="button">ابدأ (١٠ أسئلة)</button><span class="src" id="tLast"></span></div><div id="tArea"></div>`;
  const fill = () => {
    const n = META.chapters[$('tS').value - 1].v, o = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${AR(i + 1)}</option>`).join('');
    $('tF').innerHTML = o; $('tT').innerHTML = o; $('tT').value = n;
    const r = store.get('test.' + $('tS').value, null); $('tLast').textContent = r ? `آخر نتيجة: ${AR(r.ok)} من ${AR(r.n)}` : '';
  };
  $('tS').onchange = fill; fill();
  $('tGo').onclick = async () => {
    const S = +$('tS').value, M = $('tM').value; let f = +$('tF').value, t = +$('tT').value; if (t < f) [f, t] = [t, f];
    const T = await surahText(S), pool = [];
    for (let a = f; a <= t; a++) for (const k of (M === 'mix' ? ['complete', 'next', 'prev'] : [M])) {
      if ((k === 'next' && a >= t) || (k === 'prev' && a <= f) || (k === 'complete' && T[a - 1].split(' ').length < 3)) continue;
      pool.push([k, a]);
    }
    if (!pool.length) { $('tArea').innerHTML = '<p class="empty">المقطع قصير جداً لهذا النوع؛ وسّعه.</p>'; return; }
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const Q = pool.slice(0, 10); let i = 0, ok = 0; const miss = [];
    const show = () => {
      const [k, a] = Q[i], w = T[a - 1].split(' ');
      let ask, q, ans;
      if (k === 'complete') { ask = `أكمل الآية ${AR(a)}:`; q = w.slice(0, Math.max(2, Math.min(4, Math.floor(w.length / 3)))).join(' ') + ' …'; ans = T[a - 1] + ' ' + AR(a); }
      else if (k === 'next') { ask = 'اقرأ الآية التالية:'; q = T[a - 1] + ' ' + AR(a); ans = T[a] + ' ' + AR(a + 1); }
      else { ask = 'اقرأ الآية السابقة:'; q = T[a - 1] + ' ' + AR(a); ans = T[a - 2] + ' ' + AR(a - 1); }
      $('tArea').innerHTML = `<p class="src">السؤال ${AR(i + 1)} من ${AR(Q.length)} · ${ask}</p><div class="quiz-q">${esc(q)}</div>
        <div class="quiz-q quiz-a" id="tAns" hidden>${esc(ans)}</div>
        <div class="acts" id="tR"><button class="btn honey" id="tShow" type="button">أظهر الجواب</button></div>
        <div class="acts" id="tJ" hidden><button class="btn ok" id="tOk" type="button">قرأتها صحيحة</button><button class="btn no" id="tNo" type="button">أخطأت أو نسيت</button></div>`;
      $('tShow').onclick = () => { $('tAns').hidden = false; $('tR').hidden = true; $('tJ').hidden = false; };
      const next = (good) => { if (good) ok++; else miss.push(k === 'next' ? a + 1 : k === 'prev' ? a - 1 : a); i++; if (i < Q.length) show(); else done(); };
      $('tOk').onclick = () => next(true); $('tNo').onclick = () => next(false);
    };
    const done = () => {
      store.set('test.' + S, { ok, n: Q.length });
      const u = [...new Set(miss)].sort((x, y) => x - y);
      $('tArea').innerHTML = `<h3 style="margin:12px 0 6px;color:var(--brown2)">النتيجة: ${AR(ok)} من ${AR(Q.length)}</h3>` +
        (u.length ? '<p class="src">راجع هذه الآيات:</p><ol class="results">' + u.map((a) => `<li><button type="button" data-s="${S}" data-a="${a}"><span>سورة ${esc(sName(S))} · الآية ${AR(a)}</span></button></li>`).join('') + '</ol>' : '<p>ما شاء الله، أحسنت! لا أخطاء.</p>');
      $('tArea').querySelectorAll('button[data-s]').forEach((b) => { b.onclick = async () => { await showPage(pageOf(S, +b.dataset.a)); selectAyah(S, +b.dataset.a, true); }; });
    };
    show();
  };
}

/* ---- المكتبة ---- */
function renderLibrary() {
  const B = [
    ['bughya', 'بغية الطلاب في ضبط وشرح متن تحفة الأطفال', 'شرح تعليمي لتحفة الأطفال برواية حفص من طريق الشاطبية.', 'https://anasakeela.github.io/qiraat/bughyat-al-tullab.pdf'],
    ['qawl', 'القول الأيسر في أصول قراءة الإمام أبي جعفر', 'بروايتي ابن وردان وابن جماز من طريق الدرة المضية.', ''],
    ['tuhfat', 'تحفة المحفّظين فيما لا يسع معلم القرآن جهله', 'مرجع جامع مختصر لمعلّم القرآن: تحفيظ وتجويد وتربية وإدارة.', '']
  ];
  $('paneBody').innerHTML = '<p class="src" style="margin:0 0 4px">مؤلفات أ. أنس حسام عكيلة</p>' + B.map(([i, t, d, u]) => `<div class="book"><img src="img/cover-${i}.jpg" alt="غلاف ${esc(t)}" loading="lazy"><div><h3>${esc(t)}</h3><p>${esc(d)}</p>${u ? `<a class="btn primary" href="${u}" target="_blank" rel="noopener">اقرأ الكتاب</a>` : '<span class="soon">قريباً</span>'}</div></div>`).join('') +
    '<p class="src" style="margin-top:12px">المتون العلمية (تحفة الأطفال، الجزرية، الشاطبية، الدرة) تُضاف بضبط معتمد قريباً.</p>';
}

/* ================= التلاوة ================= */
const audio = $('audio');
let queue = [], qi = 0, rep = 0, round = 0, EACH = 1, ALL = 1;
const isPlaying = () => !audio.paused && !audio.ended;
function startQueue(s, f, t, each, all) {
  queue = []; for (let a = f; a <= t; a++) queue.push([s, a]);
  qi = 0; rep = 0; round = 0; EACH = each; ALL = all; playCurrent();
}
/* لكل آية عدة روابط من خادمين؛ إن تعذّر أحدها أو تأخّر انتقلنا إلى التالي */
const pad3 = (n) => String(n).padStart(3, '0');
let GOOD = store.get('audioHost', 'every');  // الخادم الذي نجح آخر مرة يُجرَّب أولاً
function sourcesFor(s, a) {
  const r = RECITERS.find((x) => x[0] === $('reciter').value) || RECITERS[0];
  const ev = [`${EVERY}/${r[0]}/${pad3(s)}${pad3(a)}.mp3`], isl = [];
  if (r[1]) for (const rate of ['128', '64']) isl.push(`${AUDIO}/${rate}/${r[1]}/${gid(s, a)}.mp3`);
  const list = GOOD === 'isl' ? [...isl, ...ev] : [...ev, ...isl];
  const d = DL_RECITERS.find((x) => x.key === r[0]), have = d && store.get('offAudio', {})[d.folder];
  if (have) list.unshift(have.host === 'isl' ? `${AUDIO}/64/${d.isl}/${gid(s, a)}.mp3` : `${EVERY}/${d.folder}/${pad3(s)}${pad3(a)}.mp3`);
  return list;
}
let SRCS = [], si = 0, stallT = 0;
function trySrc() {
  clearTimeout(stallT);
  if (si >= SRCS.length) { WANT = false; setIcon(); $('aStatus').textContent = 'تعذّر تشغيل التلاوة. تأكد من اتصال الإنترنت ثم اضغط التشغيل مجدداً.'; return; }
  $('aStatus').textContent = 'جارٍ تحميل التلاوة…';
  audio.src = SRCS[si]; audio.play().catch((e) => { if (e && e.name === 'NotAllowedError') { WANT = false; setIcon(); } if (e && e.name === 'NotAllowedError') $('aStatus').textContent = 'اضغط زر التشغيل لبدء التلاوة.'; });
  stallT = setTimeout(() => { if (audio.readyState < 2) { si++; trySrc(); } }, 6000);
}
/* تحميل الآية التالية مسبقاً حتى يكون الانتقال إليها فورياً */
const pre = new Audio(); pre.preload = 'auto'; pre.muted = true;
function preloadNext() {
  if (!queue.length) return;
  const nx = queue[qi + 1] || (ALL !== 1 ? queue[0] : null); if (!nx) return;
  const u = sourcesFor(nx[0], nx[1])[0]; if (pre.src !== u) { pre.src = u; pre.load(); }
}
audio.addEventListener('playing', () => {
  clearTimeout(stallT); status();
  const h = /everyayah/.test(audio.src) ? 'every' : 'isl'; if (h !== GOOD) { GOOD = h; store.set('audioHost', h); }
  preloadNext();
});
function playCurrent() {
  WANT = true; setIcon();
  const [s, a] = queue[qi];
  PLAYING = [s, a];
  SRCS = sourcesFor(s, a); si = 0; trySrc();
  // الآية التي وصلتها التلاوة تصبح الآية المختارة، وتظهر تفاصيلها تحت
  const follow = () => {
    if (!PLAYING || PLAYING[0] !== s || PLAYING[1] !== a) return;
    SEL = [s, a]; SEL_AUTO = false; $('selSurah').value = s; history.replaceState(null, '', `#${s}:${a}`); paint();
    const t = TOOLS.find((x) => x.key === TOOL);
    if (t && (t.svc || t.ayah) && t.key !== 'tasmee') renderTool(); else if (t && t.key !== 'tasmee') $('paneAyah').textContent = '';
  };
  const p = pageOf(s, a);
  if (p !== PAGE) showPage(p).then(follow); else follow();
}
function status() {
  if (!PLAYING) { $('aStatus').textContent = ''; return; }
  $('aStatus').textContent = `${sName(PLAYING[0])} ${AR(PLAYING[1])}` + (EACH > 1 ? ` · ${AR(rep + 1)}/${AR(EACH)}` : '');
}
audio.addEventListener('error', () => {
  if (!queue.length || !audio.getAttribute('src')) return;
  si++; trySrc();
});
audio.addEventListener('ended', () => {
  rep++;
  if (rep < EACH) { audio.currentTime = 0; audio.play().catch(() => {}); status(); return; }
  rep = 0; qi++;
  if (qi >= queue.length) {
    round++;
    if (ALL === 0 || round < ALL) qi = 0;
    else { stop(); return; }
  }
  playCurrent();
});
const SILENT = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAACcQCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAnGMHkkIAAAAAAAAAAAAAAAAAAAA//sQZAAP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAETEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sQZB4P8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
let WANT = false;  // هل يريد الطالب أن تعمل التلاوة الآن
function setIcon() {
  const p = WANT || isPlaying();
  $('icoPlay').style.display = p ? 'none' : ''; $('icoPause').style.display = p ? '' : 'none'; $('icoPause').removeAttribute('hidden');
  $('pPlay').classList.toggle('playing', p); $('pPlay').setAttribute('aria-label', p ? 'إيقاف مؤقت' : 'تشغيل');
}
['play', 'playing', 'pause', 'ended', 'emptied', 'timeupdate', 'waiting'].forEach((ev) => audio.addEventListener(ev, setIcon));
let AFTER_QUEUE = null;
function stop() { const after = AFTER_QUEUE; AFTER_QUEUE = null; WANT = false; clearTimeout(stallT); audio.pause(); audio.removeAttribute('src'); queue = []; PLAYING = null; paint(); setIcon(); status(); if (after && !queue.length) setTimeout(after, 300); }
$('pPlay').addEventListener('click', () => {
  if (WANT || isPlaying()) { WANT = false; audio.pause(); setIcon(); return; }
  if (queue.length && audio.getAttribute('src')) { WANT = true; setIcon(); audio.play().catch(() => {}); return; }
  const [s, a] = SEL || firstAyah();
  startQueue(s, a, META.chapters[s - 1].v, 1, 1);  // تلاوة متصلة حتى آخر السورة
});
$('pStop').addEventListener('click', stop);
const step = (d) => {
  if (queue.length) { qi = Math.min(queue.length - 1, Math.max(0, qi + d)); rep = 0; playCurrent(); return; }
  const [s, a] = SEL || firstAyah(); let g = gid(s, a) + d; g = Math.min(6236, Math.max(1, g));
  const [s2, a2] = ayahFromGid(g); startQueue(s2, a2, META.chapters[s2 - 1].v, 1, 1);
};
$('pPrev').addEventListener('click', () => step(-1));
$('pNext').addEventListener('click', () => step(1));
$('reciter').addEventListener('change', () => { store.set('reciter', $('reciter').value); if (queue.length) playCurrent(); });
function loadReciters() {
  let saved = store.get('reciter', 'Alafasy_128kbps');
  const old = RECITERS.find((x) => x[1] && x[1] === saved); if (old) saved = old[0];  // اختيار محفوظ بالصيغة القديمة
  $('reciter').innerHTML = RECITERS.map((r) => `<option value="${esc(r[0])}">${esc(r[2])}</option>`).join('');
  if (RECITERS.some((r) => r[0] === saved)) $('reciter').value = saved;
}

/* ================= أعلى الشاشة والتنقل ================= */
function buildPickers() {
  $('selSurah').innerHTML = META.chapters.map((c, i) => `<option value="${i + 1}">${AR(i + 1)}. ${esc(c.n)}</option>`).join('');
  $('selJuz').innerHTML = META.juz.map(([n]) => `<option value="${n}">${AR(n)}</option>`).join('');
  $('selPage').innerHTML = Array.from({ length: 604 }, (_, i) => `<option value="${i + 1}">${AR(i + 1)}</option>`).join('');
  $('selSurah').onchange = () => { if (isMobile()) openDrawer(false); const s = +$('selSurah').value; if (queue.length) stop(); SEL = null; showPage(META.chapters[s - 1].p).then(() => selectAyah(s, 1, true)); };
  $('selJuz').onchange = () => flip(META.juz[$('selJuz').value - 1][3]);
  $('selPage').onchange = () => flip(+$('selPage').value);
  $('selAyah').onchange = async () => {
    const s = +$('selSurah').value, a = +$('selAyah').value; if (isMobile()) openDrawer(false);
    await showPage(pageOf(s, a)); selectAyah(s, a, true);
    if (queue.length) startQueue(s, a, META.chapters[s - 1].v, 1, 1);  // إن كانت التلاوة تعمل تنتقل إلى الآية المختارة
  };
}
/* خانة الآية: آيات السورة الظاهرة، والآية الحالية مختارة */
let AYAH_S = 0;
function syncAyahPick() {
  if (!META || !PAGEDATA) return;
  const [s, a] = PLAYING || SEL || firstAyah();
  if (AYAH_S !== s) { AYAH_S = s; $('selAyah').innerHTML = Array.from({ length: META.chapters[s - 1].v }, (_, i) => `<option value="${i + 1}">${AR(i + 1)}</option>`).join(''); }
  $('selSurah').value = s; $('selAyah').value = a;
}
/* تقليب الصفحة باليد أو بالأزرار: تبدأ التلاوة من أول آية في الصفحة الجديدة */
async function flip(p) {
  p = Math.min(604, Math.max(1, p | 0)); if (p === PAGE) return;
  const was = isPlaying(), had = queue.length > 0;
  if (had) { WANT = false; clearTimeout(stallT); audio.pause(); audio.removeAttribute('src'); queue = []; PLAYING = null; setIcon(); status(); }
  if (isMobile()) openDrawer(false);
  if (was) { audio.src = SILENT; audio.play().catch(() => {}); }  // يحفظ إذن التشغيل في الآيفون
  SEL = null; await showPage(p); renderTool();
  if (was) { const [s, a] = firstAyah(); startQueue(s, a, META.chapters[s - 1].v, 1, 1); }
}
$('next').addEventListener('click', () => flip(PAGE + 1));
$('prev').addEventListener('click', () => flip(PAGE - 1));
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input,select,textarea')) return;
  if (e.key === 'ArrowLeft') flip(PAGE + 1);
  if (e.key === 'ArrowRight') flip(PAGE - 1);
  if (e.key === ' ') { e.preventDefault(); $('pPlay').click(); }
});
let tx = null;
$('page').addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
$('page').addEventListener('touchend', (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 60) flip(PAGE + (dx > 0 ? 1 : -1)); });
let rz; window.addEventListener('resize', () => { fitScreen(); clearTimeout(rz); rz = setTimeout(() => PAGEDATA && drawPage(), 150); });
window.addEventListener('orientationchange', () => setTimeout(() => { fitScreen(); PAGEDATA && drawPage(); }, 300));

/* ================= الجوال: الدرج الجانبي ================= */
const MQ = window.matchMedia('(max-width: 960px)');
function isMobile() { return MQ.matches; }
function openDrawer(on, pane) {
  document.body.classList.toggle('drawer', on); $('backdrop').hidden = !on; $('menuBtn').setAttribute('aria-expanded', on);
  if (on && pane) setTimeout(() => document.querySelector('.toolpane').scrollIntoView({ block: 'start' }), 230);
}
function placeForScreen() {
  // على الجوال: اختيار السورة والجزء والصفحة والتذييل داخل الدرج؛ وعلى الحاسوب في أماكنها
  const pk = document.querySelector('.pickers'), ft = document.querySelector('.appfoot'), tools = $('tools');
  if (isMobile()) { tools.insertBefore(pk, $('toolgrid')); tools.appendChild(ft); }
  else { document.querySelector('.appbar').insertBefore(pk, document.querySelector('.player')); document.body.insertBefore(ft, $('backdrop')); openDrawer(false); }
  if (PAGEDATA) drawPage();
}
$('menuBtn').onclick = () => openDrawer(!document.body.classList.contains('drawer'));
$('drawerClose').onclick = () => openDrawer(false);
$('backdrop').onclick = () => openDrawer(false);
MQ.addEventListener('change', placeForScreen);
placeForScreen();

/* ================= البداية ================= */
(async () => {
  META = await getJSON('data/meta.json');
  if (store.get('night', false)) setTheme(true);
  if (TOOL === 'theme') TOOL = 'tafsir';
  buildPickers(); buildTools(); loadReciters();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const h = decodeURIComponent(location.hash.slice(1)), qs = new URLSearchParams(location.search);
  let m;
  if ((m = h.match(/^(\d{1,3}):(\d{1,3})$/)) && +m[1] >= 1 && +m[1] <= 114) {
    const s = +m[1], a = Math.min(+m[2], META.chapters[s - 1].v);
    await showPage(pageOf(s, a)); selectAyah(s, a, true);
  } else {
    await showPage((m = h.match(/^p=(\d+)$/)) ? +m[1] : (+qs.get('page') || store.get('last', 1)));
    renderTool();
  }
  if (qs.get('q')) { TOOL = 'search'; renderTool(); renderSearch(qs.get('q')); }
})();
})();
