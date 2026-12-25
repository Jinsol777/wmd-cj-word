// 우리 낭독 v2: 누구나 자기 낭독을 녹음하거나 파일로 올리고, 다른 사람 낭독을 듣는다.
// <script src="rec.js?v=2" data-site="quiz|hs"></script>
// hs(성령말씀): 위쪽 "우리 낭독" 버튼 + 아래 창, 따라읽기 하면서 녹음, 목록에 낭독 인원 표시
// quiz(말씀퀴즈): 말씀 듣기 아래 칸
(() => {
const API = 'https://script.google.com/macros/s/AKfycbyB5TaHCFrMpejZYOmGQyZDSpFQfXieLmADp1aodWHw32YP2s6yFQcGN6ojVbi2Y6V4/exec';
const SITE = (document.currentScript && document.currentScript.dataset.site) || 'hs';
const HS = SITE === 'hs';
const MAX = 25e6;
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const $ = id => document.getElementById(id);
const st = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clock = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const day = t => { const d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
const COLORS = ['#f4a261', '#2a9d8f', '#8e7dbe', '#e76f51', '#4fb3ea', '#e9a03b', '#6a994e', '#d1495b'];
const color = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const face = (n, cls = 'rc-av') => `<span class="${cls}" style="background:${color(n)}">${esc(String(n).trim().charAt(0) || '?')}</span>`;
const android = /Android/i.test(navigator.userAgent);

// ---------- 모양 ----------
const css = document.createElement('style');
css.textContent = `
.rc-ui [hidden],.rc-ui[hidden]{display:none!important}
.rc-ui{font-family:inherit;line-height:1.5;color:var(--ink,#222)}
.rc-ui button{font:inherit;font-size:15px;border:1px solid var(--line,#ddd);background:var(--card,var(--bg,#fff));color:inherit;border-radius:10px;padding:8px 13px;cursor:pointer;touch-action:manipulation}
.rc-ui button:disabled{opacity:.5;cursor:default}
.rc-ui .rc-main{background:var(--sun,var(--sky,#4fb3ea));border-color:transparent;color:#fff}
.rc-ui .rc-red{background:#e85d75;border-color:transparent;color:#fff}
.rc-av{width:32px;height:32px;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-weight:700;font-size:14px;flex:none}
.rc-av.rc-sm{width:20px;height:20px;font-size:10px;border:2px solid var(--card,#fff);margin-right:-6px}
.rc-faces{display:inline-flex;align-items:center;margin-right:10px;vertical-align:middle}
.rc-item{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line,#eee);flex-wrap:wrap}
.rc-item:first-child{border-top:0}
.rc-item .rc-who{flex:1;min-width:110px}
.rc-item small{display:block;color:var(--mute,var(--muted,#888));font-size:13.5px}
.rc-ui .rc-pl{width:40px;height:40px;border-radius:50%;padding:0;border:0;background:var(--sun,var(--sky,#4fb3ea));color:#fff;font-size:15px;flex:none}
.rc-item audio{width:100%;height:40px}
.rc-none{color:var(--mute,var(--muted,#888));font-size:15px;margin:4px 0 8px}
.rc-ui input[type=text]{font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--line,#ddd);border-radius:10px;background:var(--bg,#fff);color:inherit;width:100%}
.rc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rc-msg{margin:0;font-size:14.5px;color:var(--mute,var(--muted,#888));min-height:1.2em}
.rc-msg.bad{color:#d93a3a}
.rc-wave{display:inline-flex;gap:3px;align-items:center;height:22px}
.rc-wave i{display:block;width:4px;height:4px;border-radius:2px;background:#e85d75;transition:height .1s}
.rc-dot{width:11px;height:11px;border-radius:50%;background:#e85d75;display:inline-block;animation:rcp 1.2s infinite}
.rc-dot.off{animation:none;background:#aaa}
@keyframes rcp{50%{opacity:.25}}
.rc-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:80;background:#222;color:#fff;padding:10px 16px;border-radius:12px;font-size:15px;max-width:90vw;box-shadow:0 4px 18px rgba(0,0,0,.2)}
/* 말씀퀴즈 칸 */
.rc-box{margin:18px 0;padding:14px 15px;border:1px solid var(--line,#e6e1d6);border-radius:14px;background:var(--soft,var(--card,#f7f0eb));font-size:16px}
.rc-box h3{margin:0 0 8px;font-size:17px}
.rc-form{margin-top:10px;display:grid;gap:10px}
.rc-form audio{width:100%}
.rc-time{font-variant-numeric:tabular-nums;color:#d93a3a;font-weight:700}
/* 성령말씀: 위쪽 버튼 줄 */
.rc-pills{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}
.rc-pills button{display:inline-flex;align-items:center;gap:6px;border-radius:22px;padding:8px 14px}
.rc-pills .rc-n{font-weight:700;color:var(--sky,#4fb3ea)}
.rc-ui .rc-go{color:#e85d75;border-color:rgba(232,93,117,.45)}
/* 성령말씀: 아래 창 */
.rc-wrap{position:fixed;inset:0;z-index:60}
.rc-dim{position:absolute;inset:0;background:rgba(0,0,0,.35)}
.rc-sheet{position:absolute;left:0;right:0;bottom:0;max-width:760px;margin:0 auto;max-height:82vh;overflow:auto;background:var(--card,#fff);border-radius:20px 20px 0 0;padding:10px 18px calc(18px + env(safe-area-inset-bottom));animation:rcup .22s ease-out}
@keyframes rcup{from{transform:translateY(40px);opacity:.4}}
.rc-grab{width:40px;height:5px;border-radius:3px;background:var(--line,#ddd);margin:0 auto 10px}
.rc-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.rc-head b{font-size:18px}
.rc-ui .rc-close{border:0;background:none;font-size:20px;padding:4px 8px}
.rc-act{display:flex;align-items:center;gap:14px;margin:14px 0 6px;padding:12px;border-radius:16px;background:var(--bg,#f7f5f0);cursor:pointer}
.rc-ui .rc-bigmic{width:60px;height:60px;border-radius:50%;border:0;background:#e85d75;color:#fff;font-size:26px;padding:0;flex:none;box-shadow:0 0 0 6px rgba(232,93,117,.15)}
.rc-act b{display:block;font-size:16.5px}
.rc-act small{color:var(--muted,#888);font-size:13.5px}
.rc-ui .rc-pick{width:100%;margin-top:6px;background:none}
/* 성령말씀: 녹음 막대 */
.rc-dock{position:fixed;left:0;right:0;bottom:0;z-index:55;max-width:760px;margin:0 auto;background:var(--card,#fff);border-top:1px solid var(--line,#ddd);border-radius:18px 18px 0 0;box-shadow:0 -4px 18px rgba(0,0,0,.12);padding:12px 16px calc(12px + env(safe-area-inset-bottom))}
.rc-rec{display:flex;align-items:center;gap:10px;font-weight:700;color:#e85d75;margin-bottom:10px;font-variant-numeric:tabular-nums}
.rc-rec .rc-t{white-space:nowrap}
.rc-rec .rc-follow{margin-left:auto;font-size:12.5px;font-weight:400;padding:5px 9px;border-radius:16px;white-space:nowrap}
.rc-dock .rc-row button{flex:1 1 auto;white-space:nowrap}
.rc-done{display:grid;gap:9px}
.rc-done b{font-size:17px}
.rc-done audio{width:100%;height:40px}
/* 성령말씀: 목록 배지 */
.rc-badge{margin-left:auto;display:inline-flex;align-items:center;font-size:13px;color:#e85d75;background:rgba(232,93,117,.1);border-radius:12px;padding:2px 8px 2px 4px;white-space:nowrap}
.rc-badge .rc-faces{margin-right:9px}
#grid button[data-n]{position:relative}
.rc-gbadge{position:absolute;top:4px;right:4px;font-size:11.5px;line-height:1;color:#fff;background:#e85d75;border-radius:10px;padding:3px 6px;font-weight:700}
`;
document.head.appendChild(css);

let toastT = 0;
function toast(t, ms = 2800) {
  let el = document.querySelector('.rc-toast');
  if (!el) { el = document.createElement('div'); el.className = 'rc-toast'; document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.remove(), ms);
}

// ---------- 서버 ----------
async function call(params, body) {
  const r = body
    ? await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body)})
    : await fetch(API + '?' + new URLSearchParams(params));
  const j = await r.json();
  if (!j.ok) throw new Error(j.msg || '잠시 뒤 다시 해 주세요');
  return j;
}
function b64(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
}
async function send(id, name, take) {
  if (take.blob.size > MAX) throw new Error('파일이 너무 커요. 25MB까지 올릴 수 있어요.');
  const j = await call(null, {site: SITE, id, name, type: take.type, sec: take.sec, data: await b64(take.blob)});
  const mine = st.get('rc-mine', {}); mine[j.file] = j.key; st.set('rc-mine', mine);
  return j;
}
function fileType(f) {
  if (f.type) return f.type;
  const e = (f.name.split('.').pop() || '').toLowerCase();
  return {m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav', amr: 'audio/amr', '3gp': 'audio/3gpp', ogg: 'audio/ogg', webm: 'audio/webm'}[e] || 'audio/mp4';
}

// ---------- 녹음기 (잠깐 멈춤·이어서·처음부터) ----------
const R = {st: 'idle', mr: null, stream: null, chunks: [], acc: 0, t0: 0, type: '', ac: null, an: null, buf: null};
function pickType() {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) if (MediaRecorder.isTypeSupported(t)) return t;
  return '';
}
R.start = async () => {
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('이 브라우저는 바로 녹음이 안 돼요. 휴대폰 녹음 앱으로 녹음한 뒤 파일로 올려 주세요.');
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}); }
  catch (e) { throw new Error('마이크를 쓸 수 없어요. 마이크 허용을 눌러 주세요. (카카오톡 안에서는 안 될 수 있어요. 크롬이나 사파리로 열어 주세요.)'); }
  const type = pickType();
  let mr;
  try { mr = new MediaRecorder(s, Object.assign(type ? {mimeType: type} : {}, {audioBitsPerSecond: 48000})); }
  catch (e) { mr = new MediaRecorder(s, type ? {mimeType: type} : undefined); }
  Object.assign(R, {stream: s, mr, chunks: [], acc: 0, t0: Date.now(), st: 'rec', type});
  mr.ondataavailable = e => { if (e.data && e.data.size) R.chunks.push(e.data); };
  mr.start(1000);
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    R.ac = new AC(); R.an = R.ac.createAnalyser(); R.an.fftSize = 512;
    R.ac.createMediaStreamSource(s).connect(R.an); R.buf = new Uint8Array(R.an.fftSize);
  } catch (e) { R.an = null; }
};
R.sec = () => (R.acc + (R.st === 'rec' ? Date.now() - R.t0 : 0)) / 1000;
R.canPause = () => !!(R.mr && R.mr.pause);
R.pause = () => { if (R.st !== 'rec' || !R.canPause()) return; R.mr.pause(); R.acc += Date.now() - R.t0; R.st = 'paused'; };
R.resume = () => { if (R.st !== 'paused') return; R.mr.resume(); R.t0 = Date.now(); R.st = 'rec'; };
R.level = () => {
  if (!R.an || R.st !== 'rec') return 0;
  R.an.getByteTimeDomainData(R.buf); let m = 0;
  for (const v of R.buf) { const d = Math.abs(v - 128); if (d > m) m = d; }
  return Math.min(1, m / 50);
};
R.stop = drop => new Promise(ok => {
  if (R.st === 'idle') { ok(null); return; }
  const sec = R.sec(), mr = R.mr; R.st = 'idle';
  const end = () => {
    R.stream.getTracks().forEach(t => t.stop());
    try { R.ac && R.ac.close(); } catch (e) {}
    R.ac = R.an = null;
    if (drop) { ok(null); return; }
    const t = (mr.mimeType || R.type || 'audio/webm').split(';')[0];
    ok({blob: new Blob(R.chunks, {type: t}), type: t, sec});
  };
  mr.onstop = end;
  try { mr.stop(); } catch (e) { end(); }
});

// ---------- 함께 쓰는 목록·듣기 ----------
let curId = null, list = [], loadTurn = 0, counts = null;
const au = new Audio();
let playing = null; const urls = {};
let listEl = null; // 지금 목록을 그릴 곳

function getId() {
  if (!HS) {
    const m = location.hash.match(/^#d-(.+)$/);
    return m && $('art') ? decodeURIComponent(m[1]) : null;
  }
  try {
    const v = $('view');
    // eslint-disable-next-line no-undef
    return v && v.style.display === 'block' && typeof cur !== 'undefined' && cur ? String(cur.n) : null;
  } catch { return null; }
}

async function load() {
  const me = ++loadTurn, id = curId;
  list = []; drawList('<p class="rc-none">불러오는 중이에요.</p>');
  try {
    const j = await call({site: SITE, id});
    if (me !== loadTurn) return;
    list = j.list; drawList();
  } catch (e) {
    if (me !== loadTurn) return;
    drawList('<p class="rc-none">목록을 불러오지 못했어요. <button type="button" class="rc-retry">다시</button></p>');
  }
}

function drawList(msgHtml) {
  const mine = st.get('rc-mine', {});
  if (listEl) {
    listEl.innerHTML = msgHtml || (list.length ? list.map(a => `<div class="rc-item" data-f="${esc(a.file)}">
      ${face(a.name)}<span class="rc-who"><b>${esc(a.name)}</b><small>${day(a.t)}${a.sec ? ' · ' + clock(a.sec) : ''}</small></span>
      ${mine[a.file] ? '<button type="button" class="rc-del">지우기</button>' : ''}
      <button type="button" class="rc-pl" aria-label="듣기">${playing === a.file && !au.paused ? '❚❚' : '▶'}</button></div>`).join('')
      : `<p class="rc-none">아직 올라온 낭독이 없어요. 첫 낭독을 올려 주세요.</p>`);
    if (playing) {
      const row = listEl.querySelector(`.rc-item[data-f="${CSS.escape(playing)}"]`);
      if (row) { au.controls = true; row.appendChild(au); }
    }
  }
  if (HS) drawPills();
}

async function play(file) {
  if (playing === file && au.src && au.src !== SILENT && !au.dataset.wait) { if (au.paused) au.play().catch(() => {}); else au.pause(); return; }
  playing = file; au.dataset.wait = '1';
  au.src = SILENT; au.play().catch(() => {}); // 아이폰: 누른 순간 한 번 재생해 둔다
  drawList();
  const sm = () => listEl && listEl.querySelector(`.rc-item[data-f="${CSS.escape(file)}"] small`);
  if (sm()) sm().textContent = '불러오는 중이에요.';
  try {
    if (!urls[file]) {
      const j = await call({site: SITE, id: curId, file});
      const bin = atob(j.data), b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      urls[file] = URL.createObjectURL(new Blob([b], {type: j.type}));
    }
    if (playing !== file) return;
    delete au.dataset.wait;
    au.src = urls[file]; au.play().catch(() => {});
  } catch (e) {
    playing = null; delete au.dataset.wait;
    toast('녹음을 불러오지 못했어요. ' + e.message);
  }
  drawList();
}
au.onplay = au.onpause = au.onended = () => { if (!au.dataset.wait) drawList(); };
function stopPlay() { au.pause(); playing = null; if (au.isConnected) au.remove(); }

async function remove(file) {
  if (!confirm('내 낭독을 지울까요? 지우면 되돌릴 수 없어요.')) return;
  const mine = st.get('rc-mine', {});
  try {
    await call(null, {act: 'del', site: SITE, id: curId, file, key: mine[file]});
    delete mine[file]; st.set('rc-mine', mine);
    if (playing === file) stopPlay();
    list = list.filter(a => a.file !== file); drawList();
    toast('지웠어요.');
    loadCounts();
  } catch (e) { toast('지우지 못했어요. ' + e.message); }
}

function listClick(e) {
  const b = e.target.closest('button'); if (!b) return false;
  const row = b.closest('.rc-item');
  if (b.classList.contains('rc-pl')) play(row.dataset.f);
  else if (b.classList.contains('rc-del')) remove(row.dataset.f);
  else if (b.classList.contains('rc-retry')) load();
  else return false;
  return true;
}
function guard(el) {
  ['keydown', 'keyup', 'input'].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
}

let tick = 0;
const later = () => { if (!tick) tick = setTimeout(() => { tick = 0; place(); }, 30); };
function watch() {
  new MutationObserver(later).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden']});
  addEventListener('hashchange', later);
  later();
}

// =====================================================================
// 말씀퀴즈: 말씀 듣기 아래 칸
// =====================================================================
if (!HS) {
  const box = document.createElement('section');
  box.className = 'rc-ui rc-box';
  box.innerHTML = `<h3>🎤 우리 낭독</h3><div class="rc-list"></div>
  <button type="button" class="rc-open rc-main">＋ 내 낭독 올리기</button>
  <div class="rc-form" hidden>
    <input type="text" class="rc-name" maxlength="20" placeholder="이름 (예: 홍길동)" autocomplete="name">
    <div class="rc-row rc-recrow"></div>
    <div class="rc-row"><button type="button" class="rc-pick">📁 녹음 파일 고르기</button><input type="file" class="rc-file" accept="audio/*,.m4a,.mp3,.aac,.wav,.amr,.3gp" hidden></div>
    <audio class="rc-prev" controls hidden></audio>
    <div class="rc-row"><button type="button" class="rc-up rc-main" disabled>올리기</button><button type="button" class="rc-x">닫기</button></div>
    <p class="rc-msg" aria-live="polite"></p>
  </div>`;
  const q = s => box.querySelector(s);
  listEl = q('.rc-list');
  q('.rc-name').value = st.get('rc-name', '');
  let take = null, timer = 0;
  const msg = (t, bad) => { const m = q('.rc-msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); };
  function setTake(t) {
    take = t;
    const p = q('.rc-prev');
    if (p.src && p.src.startsWith('blob:')) URL.revokeObjectURL(p.src);
    if (t) { p.src = URL.createObjectURL(t.blob); p.hidden = false; } else { p.removeAttribute('src'); p.hidden = true; }
    q('.rc-up').disabled = !t;
  }
  function drawRec() {
    const r = q('.rc-recrow');
    if (R.st === 'idle') r.innerHTML = `<button type="button" class="rc-rec rc-red">● ${take ? '다시 녹음' : '녹음 시작'}</button>`;
    else r.innerHTML = `<span class="rc-time">${R.st === 'rec' ? '● 녹음 중' : '⏸ 멈춤'} ${clock(R.sec())}</span>
      ${R.canPause() ? `<button type="button" class="rc-pause">${R.st === 'rec' ? '⏸ 잠깐 멈춤' : '● 이어서'}</button>` : ''}
      <button type="button" class="rc-fin rc-red">■ 녹음 끝</button><button type="button" class="rc-again">↺ 처음부터</button>`;
  }
  async function begin() {
    setTake(null);
    try { await R.start(); } catch (e) { msg(e.message, true); return; }
    msg('녹음하고 있어요. 틀리면 잠깐 멈추거나 처음부터 다시 할 수 있어요.');
    clearInterval(timer); timer = setInterval(() => { const t = q('.rc-time'); if (t) t.textContent = (R.st === 'rec' ? '● 녹음 중 ' : '⏸ 멈춤 ') + clock(R.sec()); }, 500);
    drawRec();
  }
  async function finish() {
    clearInterval(timer);
    const t = await R.stop();
    drawRec();
    if (!t) return;
    if (t.sec < 2) { msg('녹음이 너무 짧아요.', true); drawRec(); return; }
    setTake(t); drawRec(); msg('들어보고 괜찮으면 올리기를 눌러 주세요.');
  }
  async function reset() { clearInterval(timer); await R.stop(true); setTake(null); msg(''); drawRec(); q('.rc-form').hidden = true; q('.rc-open').hidden = false; }
  drawRec();
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (listClick(e)) return;
    const c = b.classList;
    if (c.contains('rc-open')) { q('.rc-form').hidden = false; b.hidden = true; }
    else if (c.contains('rc-x')) { if (R.st === 'idle' || confirm('녹음을 그만할까요?')) reset(); }
    else if (c.contains('rc-rec')) begin();
    else if (c.contains('rc-pause')) { if (R.st === 'rec') R.pause(); else R.resume(); drawRec(); }
    else if (c.contains('rc-fin')) finish();
    else if (c.contains('rc-again')) { if (confirm('지금까지 녹음한 걸 지우고 처음부터 다시 할까요?')) { clearInterval(timer); await R.stop(true); begin(); } }
    else if (c.contains('rc-pick')) q('.rc-file').click();
    else if (c.contains('rc-up')) {
      const name = q('.rc-name').value.trim();
      if (!name) { msg('이름을 적어 주세요.', true); q('.rc-name').focus(); return; }
      if (!take) return;
      st.set('rc-name', name);
      const id = curId; b.disabled = true; msg('올리는 중이에요. 잠시 기다려 주세요.');
      try {
        const j = await send(id, name, take);
        if (id === curId) { list.push({file: j.file, name, sec: Math.round(take.sec), t: j.t}); drawList(); }
        setTake(null); q('.rc-form').hidden = true; q('.rc-open').hidden = false; msg(''); drawRec();
        toast('올렸어요. 감사합니다!');
      } catch (err) { b.disabled = false; msg('올리지 못했어요. ' + err.message, true); }
    }
  });
  q('.rc-file').addEventListener('change', e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > MAX) { msg('파일이 너무 커요. 25MB까지 올릴 수 있어요.', true); return; }
    const t = {blob: f, type: fileType(f), sec: 0};
    setTake(t); drawRec();
    q('.rc-prev').onloadedmetadata = () => { const d = q('.rc-prev').duration; if (take === t && isFinite(d)) t.sec = d; };
    msg(`${f.name} 를 골랐어요. 올리기를 눌러 주세요.`);
  });
  guard(box);

  window.__rcPlace = () => {
    const id = getId();
    if (!id) { if (box.isConnected) box.remove(); if (R.st !== 'idle') reset(); return; }
    const art = $('art'), hs = art.querySelectorAll('.hear');
    const after = hs.length ? hs[hs.length - 1] : art.querySelector('h1');
    if (after) { if (after.nextElementSibling !== box) after.after(box); }
    else if (box.parentNode !== art) art.appendChild(box);
    if (id !== curId) { curId = id; if (R.st !== 'idle' || take) reset(); stopPlay(); load(); }
  };
}

// =====================================================================
// 성령말씀: 위쪽 버튼 + 아래 창 + 따라읽기 녹음 + 목록 배지
// =====================================================================
let drawPills = () => {};
let loadCounts = async () => {};
if (HS) {
  // 위쪽 버튼 줄
  const pills = document.createElement('div');
  pills.className = 'rc-ui rc-pills';
  pills.innerHTML = `<button type="button" class="rc-openlist"><span class="rc-faces"></span>🎧 우리 낭독 <span class="rc-n"></span></button><button type="button" class="rc-go">🎙 녹음하며 읽기</button>`;
  drawPills = () => {
    const names = list.length ? list.map(a => a.name) : (counts && counts[curId]) || [];
    pills.querySelector('.rc-n').textContent = names.length ? names.length + '명' : '';
    pills.querySelector('.rc-faces').innerHTML = names.slice(0, 3).map(n => face(n, 'rc-av rc-sm')).join('');
    pills.querySelector('.rc-faces').hidden = !names.length;
    const n2 = wrap.querySelector('.rc-n2'); if (n2) n2.textContent = names.length ? names.length + '명' : '';
  };

  // 아래 창
  const wrap = document.createElement('div');
  wrap.className = 'rc-ui rc-wrap'; wrap.hidden = true;
  wrap.innerHTML = `<div class="rc-dim"></div><div class="rc-sheet" role="dialog" aria-label="우리 낭독">
    <div class="rc-grab"></div>
    <div class="rc-head"><b>우리 낭독 <span class="rc-n2"></span></b><button type="button" class="rc-close" aria-label="닫기">✕</button></div>
    <div class="rc-list"></div>
    <div class="rc-act"><button type="button" class="rc-bigmic" aria-label="녹음하며 읽기">🎙</button><div><b>나도 녹음하며 읽기</b><small>${android ? '읽는 목소리가 그대로 녹음돼요' : '소리 내어 읽으면 색이 따라오고, 목소리가 녹음돼요'}</small></div></div>
    <button type="button" class="rc-pick">📁 녹음해 둔 파일로 올리기</button><input type="file" class="rc-file" accept="audio/*,.m4a,.mp3,.aac,.wav,.amr,.3gp" hidden>
  </div>`;
  listEl = wrap.querySelector('.rc-list');
  const openSheet = () => { wrap.hidden = false; drawList(); };
  const closeSheet = () => { wrap.hidden = true; };

  // 녹음 막대
  const dock = document.createElement('div');
  dock.className = 'rc-ui rc-dock'; dock.hidden = true;
  let recId = null, take = null, follow = false, sending = false, timer = 0, prevUrl = '';
  const pad = () => { document.body.style.paddingBottom = dock.hidden ? '' : (dock.offsetHeight + 10) + 'px'; };

  // eslint-disable-next-line no-undef
  const isListening = () => { try { return typeof listening !== 'undefined' && listening; } catch { return false; } };
  function followOn() {
    // eslint-disable-next-line no-undef
    try { if (!isListening() && typeof startMic === 'function') startMic(); follow = true; } catch (e) { follow = false; }
  }
  function followOff() {
    // eslint-disable-next-line no-undef
    try { if (isListening() && typeof stopMic === 'function') stopMic(); } catch (e) {}
  }

  function drawDock() {
    if (R.st !== 'idle') {
      const p = R.st === 'paused';
      dock.innerHTML = `<div class="rc-rec"><span class="rc-dot ${p ? 'off' : ''}"></span><span class="rc-t">${p ? '잠깐 멈춤' : '녹음 중'} ${clock(R.sec())}</span>
        <span class="rc-wave">${'<i></i>'.repeat(10)}</span>
        <button type="button" class="rc-follow">${follow && isListening() ? '✨ 색 따라오기 켜짐' : '✨ 색 따라오기 꺼짐'}</button></div>
        <div class="rc-row">${R.canPause() ? `<button type="button" class="rc-pause">${p ? '● 이어서' : '⏸ 잠깐 멈춤'}</button>` : ''}
        <button type="button" class="rc-again">↺ 처음부터</button><button type="button" class="rc-fin rc-main">✓ 다 읽었어요</button></div>`;
    } else if (take) {
      dock.innerHTML = `<div class="rc-done"><b>${take.file ? '파일을 골랐어요' : '다 읽었어요! 수고하셨어요 🎉'}</b>
        <small style="color:var(--muted,#888)">${esc(recId)}번 말씀${take.sec ? ' · ' + clock(take.sec) : ''} · 먼저 들어보세요</small>
        <audio controls src="${prevUrl}"></audio>
        <input type="text" class="rc-name" maxlength="20" placeholder="이름 (예: 홍길동)" autocomplete="name" value="${esc(st.get('rc-name', ''))}">
        <div class="rc-row"><button type="button" class="rc-send rc-main" ${sending ? 'disabled' : ''}>${sending ? '올리는 중…' : '올리기'}</button>
        ${take.file ? '' : '<button type="button" class="rc-redo">다시 녹음</button>'}<button type="button" class="rc-drop">버리기</button></div>
        <p class="rc-msg" aria-live="polite"></p></div>`;
      const a = dock.querySelector('audio');
      a.onloadedmetadata = () => { if (take && !take.sec && isFinite(a.duration)) take.sec = a.duration; };
    }
    dock.hidden = R.st === 'idle' && !take;
    pad();
  }
  function dmsg(t, bad) { const m = dock.querySelector('.rc-msg'); if (m) { m.textContent = t || ''; m.classList.toggle('bad', !!bad); } }
  function setTake(t) {
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    take = t; prevUrl = t ? URL.createObjectURL(t.blob) : '';
  }

  function startTick() {
    clearInterval(timer);
    timer = setInterval(() => {
      const t = dock.querySelector('.rc-t');
      if (t) t.textContent = (R.st === 'paused' ? '잠깐 멈춤 ' : '녹음 중 ') + clock(R.sec());
      const lv = R.level();
      dock.querySelectorAll('.rc-wave i').forEach(i => { i.style.height = (4 + Math.round(lv * 18 * (0.4 + Math.random() * 0.6))) + 'px'; });
      const f = dock.querySelector('.rc-follow');
      if (f) f.textContent = follow && isListening() ? '✨ 색 따라오기 켜짐' : '✨ 색 따라오기 꺼짐';
      // 따라읽기로 끝까지 읽으면 자동으로 마무리
      try {
        // eslint-disable-next-line no-undef
        if (R.st === 'rec' && follow && String(curId) === String(recId) && words.length && pos >= words.length) finish();
      } catch (e) {}
    }, 120);
  }

  async function begin() {
    closeSheet(); stopPlay();
    if (R.st !== 'idle') return;
    try { await R.start(); } catch (e) { toast(e.message, 5000); return; }
    recId = curId; setTake(null);
    // eslint-disable-next-line no-undef
    try { setPos(0); scrollTo({top: 0, behavior: 'smooth'}); } catch (e) {}
    follow = false;
    if (!android) followOn();
    drawDock(); startTick();
    toast(follow ? '처음부터 소리 내어 읽어 주세요. 다 읽으면 저절로 끝나요.' : '처음부터 소리 내어 읽어 주세요. 다 읽으면 "다 읽었어요"를 눌러 주세요.', 4000);
  }
  async function finish() {
    clearInterval(timer);
    followOff(); follow = false;
    const t = await R.stop();
    if (!t) { drawDock(); return; }
    if (t.sec < 2) { toast('녹음이 너무 짧아요. 다시 해 주세요.'); drawDock(); return; }
    setTake(t); drawDock();
  }
  async function drop() { clearInterval(timer); followOff(); follow = false; await R.stop(true); setTake(null); drawDock(); }

  dock.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    const c = b.classList;
    if (c.contains('rc-pause')) {
      if (R.st === 'rec') { R.pause(); if (follow) followOff(); }
      else { R.resume(); if (follow) followOn(); }
      drawDock();
    } else if (c.contains('rc-fin')) finish();
    else if (c.contains('rc-again')) {
      if (!confirm('지금까지 녹음한 걸 지우고 처음부터 다시 할까요?')) return;
      await drop(); begin();
    } else if (c.contains('rc-cancel')) { if (confirm('녹음을 그만두고 지울까요?')) drop(); }
    else if (c.contains('rc-follow')) {
      if (follow && isListening()) { followOff(); follow = false; } else followOn();
      drawDock();
    } else if (c.contains('rc-redo')) { setTake(null); begin(); }
    else if (c.contains('rc-drop')) { if (confirm('이 녹음을 버릴까요?')) { setTake(null); drawDock(); } }
    else if (c.contains('rc-send')) {
      const name = dock.querySelector('.rc-name').value.trim();
      if (!name) { dmsg('이름을 적어 주세요.', true); dock.querySelector('.rc-name').focus(); return; }
      st.set('rc-name', name);
      sending = true; drawDock(); dmsg('올리는 중이에요. 창을 닫지 말고 잠시 기다려 주세요.');
      try {
        const j = await send(recId, name, take);
        if (String(recId) === String(curId)) list.push({file: j.file, name, sec: Math.round(take.sec), t: j.t});
        sending = false; setTake(null); drawDock();
        toast('올렸어요. 감사합니다! 🎉');
        if (String(recId) === String(curId)) openSheet();
        loadCounts();
      } catch (err) {
        sending = false; drawDock(); dmsg('올리지 못했어요. ' + err.message, true);
      }
    }
  });
  dock.addEventListener('input', e => { if (e.target.classList.contains('rc-name')) st.set('rc-name', e.target.value.trim()); });

  pills.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (b.classList.contains('rc-openlist')) openSheet();
    else if (b.classList.contains('rc-go')) { if (R.st !== 'idle' || take) toast('아래 녹음 막대에서 이어서 해 주세요.'); else begin(); }
  });
  wrap.addEventListener('click', e => {
    if (e.target.classList.contains('rc-dim')) { closeSheet(); return; }
    if (e.target.closest('.rc-act')) { if (R.st !== 'idle' || take) { closeSheet(); toast('아래 녹음 막대에서 이어서 해 주세요.'); } else begin(); return; }
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    if (listClick(e)) return;
    if (b.classList.contains('rc-close')) closeSheet();
    else if (b.classList.contains('rc-pick')) wrap.querySelector('.rc-file').click();
  });
  wrap.querySelector('.rc-file').addEventListener('change', e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > MAX) { toast('파일이 너무 커요. 25MB까지 올릴 수 있어요.'); return; }
    if (R.st !== 'idle') { toast('녹음을 먼저 끝내 주세요.'); return; }
    recId = curId; setTake({blob: f, type: fileType(f), sec: 0, file: true});
    closeSheet(); drawDock();
  });
  [pills, wrap, dock].forEach(guard);
  document.body.append(wrap, dock);

  // 목록 배지: 말씀마다 몇 명이 낭독했는지
  loadCounts = async () => {
    try { counts = (await call({site: SITE, counts: 1})).counts; badges(true); drawPills(); } catch (e) {}
  };
  function badges(force) {
    if (!counts) return;
    const grid = $('grid');
    if (grid && grid.offsetParent !== null) {
      for (const it of grid.querySelectorAll('button[data-n]')) {
        const names = counts[it.dataset.n] || [], key = names.join('|');
        let b = it.querySelector('.rc-gbadge');
        if (b && !force && b.dataset.k === key) continue;
        if (!names.length) { if (b) b.remove(); continue; }
        if (!b) { b = document.createElement('span'); b.className = 'rc-gbadge'; it.appendChild(b); }
        b.dataset.k = key; b.textContent = '🎤' + names.length;
      }
    }
    const box = $('items');
    if (!box || box.offsetParent === null) return;
    for (const it of box.querySelectorAll('.item[data-n]')) {
      const names = counts[it.dataset.n] || [], key = names.join('|');
      let b = it.querySelector('.rc-badge');
      if (b && !force && b.dataset.k === key) continue;
      if (!names.length) { if (b) b.remove(); continue; }
      const top = it.querySelector('.top') || it;
      if (!b) { b = document.createElement('span'); b.className = 'rc-ui rc-badge'; top.appendChild(b); }
      b.dataset.k = key;
      b.innerHTML = `<span class="rc-faces">${names.slice(0, 3).map(n => face(n, 'rc-av rc-sm')).join('')}</span>🎤 ${names.length}명`;
    }
  }

  window.__rcPlace = () => {
    const id = getId();
    if (!id) { if (pills.isConnected) pills.remove(); if (!wrap.hidden) closeSheet(); }
    else {
      const s = $('status');
      if (s) { if (pills.nextElementSibling !== s) s.before(pills); }
      else if (!pills.isConnected) $('view').prepend(pills);
      if (id !== curId) { curId = id; stopPlay(); load(); }
    }
    badges(false);
  };
  loadCounts();
}

function place() { if (window.__rcPlace) window.__rcPlace(); }
watch();
})();
