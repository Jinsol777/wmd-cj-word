// 우리 낭독: 누구나 자기 낭독을 녹음하거나 파일로 올리고, 다른 사람 낭독을 듣는다.
// <script src="rec.js?v=1" data-site="quiz|hs"></script>
(() => {
const API = 'https://script.google.com/macros/s/AKfycbyB5TaHCFrMpejZYOmGQyZDSpFQfXieLmADp1aodWHw32YP2s6yFQcGN6ojVbi2Y6V4/exec';
const SITE = (document.currentScript && document.currentScript.dataset.site) || 'hs';
const MAX = 25e6;
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const st = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const clock = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const day = t => { const d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };

const css = document.createElement('style');
css.textContent = `
.rc{margin:18px 0;padding:14px 15px;border:1px solid var(--line,#e6e1d6);border-radius:14px;background:var(--soft,var(--card,#f7f0eb));color:inherit;font-size:16px;line-height:1.5}
.rc [hidden]{display:none!important}
.rc h3{margin:0 0 8px;font-size:17px}
.rc .rc-none{color:var(--mute,var(--muted,#888));font-size:15px;margin:2px 0 8px}
.rc-item{display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--line,#e6e1d6);flex-wrap:wrap}
.rc-item:first-child{border-top:0}
.rc-item .rc-who{flex:1;min-width:120px}
.rc-item small{display:block;color:var(--mute,var(--muted,#888));font-size:13.5px}
.rc button{font:inherit;font-size:15px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:inherit;border-radius:10px;padding:8px 13px;cursor:pointer}
.rc button:disabled{opacity:.5;cursor:default}
.rc .rc-pl{width:42px;height:42px;border-radius:50%;padding:0;border:0;background:var(--sun,var(--sky,#8a4f28));color:#fff;font-size:16px;flex:none}
.rc .rc-main{background:var(--sun,var(--sky,#8a4f28));border-color:transparent;color:#fff}
.rc .rc-red{background:#d93a3a;border-color:transparent;color:#fff}
.rc audio{width:100%;margin-top:6px}
.rc-form{margin-top:10px;display:grid;gap:10px}
.rc-form input[type=text]{font:inherit;font-size:16px;padding:10px 12px;border:1px solid var(--line,#ddd);border-radius:10px;background:var(--bg,#fff);color:inherit;width:100%}
.rc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rc-time{font-variant-numeric:tabular-nums;color:#d93a3a;font-weight:700}
.rc-msg{margin:0;font-size:14.5px;color:var(--mute,var(--muted,#888));min-height:1.2em}
.rc-msg.bad{color:#d93a3a}
`;
document.head.appendChild(css);

const box = document.createElement('section');
box.className = 'rc';
box.innerHTML = `<h3>🎤 우리 낭독</h3><div class="rc-list"></div>
<button type="button" class="rc-open rc-main">＋ 내 낭독 올리기</button>
<div class="rc-form" hidden>
  <input type="text" class="rc-name" maxlength="20" placeholder="이름 (예: 홍길동)" autocomplete="name">
  <div class="rc-row"><button type="button" class="rc-rec rc-red">● 녹음 시작</button><span class="rc-time"></span></div>
  <div class="rc-row"><button type="button" class="rc-pick">📁 녹음 파일 고르기</button><input type="file" class="rc-file" accept="audio/*,.m4a,.mp3,.aac,.wav,.amr,.3gp" hidden></div>
  <audio class="rc-prev" controls hidden></audio>
  <div class="rc-row"><button type="button" class="rc-up rc-main" disabled>올리기</button><button type="button" class="rc-x">닫기</button></div>
  <p class="rc-msg" aria-live="polite"></p>
</div>`;
const q = s => box.querySelector(s);
q('.rc-name').value = st.get('rc-name', '');

let curId = null, list = [], loadTurn = 0;
let take = null; // {blob, type, sec}
let rec = null, recStart = 0, recTimer = 0, recChunks = [];
const au = new Audio();
let playing = null, urls = {};

function getId() {
  if (SITE === 'quiz') {
    const m = location.hash.match(/^#d-(.+)$/);
    return m && document.getElementById('art') ? decodeURIComponent(m[1]) : null;
  }
  try {
    const v = document.getElementById('view');
    // eslint-disable-next-line no-undef
    return v && v.style.display === 'block' && typeof cur !== 'undefined' && cur ? String(cur.n) : null;
  } catch { return null; }
}

function place() {
  const id = getId();
  if (!id) { if (box.isConnected) box.remove(); stopRec(); return; }
  if (SITE === 'quiz') {
    const art = document.getElementById('art');
    const hs = art.querySelectorAll('.hear');
    const after = hs.length ? hs[hs.length - 1] : art.querySelector('h1');
    if (after) { if (after.nextElementSibling !== box) after.after(box); }
    else if (box.parentNode !== art) art.appendChild(box);
  } else {
    const v = document.getElementById('view'), nav = v.querySelector('.nav');
    if (nav) { if (nav.previousElementSibling !== box) nav.before(box); }
    else if (box.parentNode !== v) v.appendChild(box);
  }
  if (id !== curId) { curId = id; resetForm(); load(); }
}

async function call(params, body) {
  const r = body
    ? await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body)})
    : await fetch(API + '?' + new URLSearchParams(params));
  const j = await r.json();
  if (!j.ok) throw new Error(j.msg || '잠시 뒤 다시 해 주세요');
  return j;
}

async function load() {
  const me = ++loadTurn, id = curId;
  q('.rc-list').innerHTML = '<p class="rc-none">불러오는 중이에요.</p>';
  try {
    const j = await call({site: SITE, id});
    if (me !== loadTurn) return;
    list = j.list; draw();
  } catch (e) {
    if (me !== loadTurn) return;
    q('.rc-list').innerHTML = '<p class="rc-none">목록을 불러오지 못했어요. <button type="button" class="rc-retry">다시</button></p>';
  }
}

function draw() {
  const mine = st.get('rc-mine', {});
  q('.rc-list').innerHTML = list.length ? list.map(a => `<div class="rc-item" data-f="${esc(a.file)}">
    <button type="button" class="rc-pl" aria-label="듣기">${playing === a.file && !au.paused ? '❚❚' : '▶'}</button>
    <span class="rc-who"><b>${esc(a.name)}</b><small>${day(a.t)}${a.sec ? ' · ' + clock(a.sec) : ''}</small></span>
    ${mine[a.file] ? '<button type="button" class="rc-del">지우기</button>' : ''}</div>`).join('')
    : '<p class="rc-none">아직 올라온 낭독이 없어요. 첫 낭독을 올려 주세요.</p>';
  if (playing) {
    const row = q(`.rc-item[data-f="${CSS.escape(playing)}"]`);
    if (row) { au.controls = true; row.appendChild(au); }
  }
}

async function play(file) {
  if (playing === file && au.src && au.src !== SILENT && !au.dataset.wait) { if (au.paused) au.play().catch(() => {}); else au.pause(); return; }
  playing = file; au.dataset.wait = '1';
  au.src = SILENT; au.play().catch(() => {}); // 아이폰: 누른 순간 한 번 재생해 둔다
  draw();
  const row = () => q(`.rc-item[data-f="${CSS.escape(file)}"] small`);
  const old = row() && row().textContent;
  if (row()) row().textContent = '불러오는 중이에요.';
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
    alert('녹음을 불러오지 못했어요. ' + e.message);
  }
  draw();
  if (row() && old) row().textContent = old;
}
au.onplay = au.onpause = au.onended = () => { if (!au.dataset.wait) draw(); };

function msg(t, bad) { const m = q('.rc-msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }
function setTake(t) {
  take = t;
  const p = q('.rc-prev');
  if (p.src && p.src.startsWith('blob:')) URL.revokeObjectURL(p.src);
  if (t) { p.src = URL.createObjectURL(t.blob); p.hidden = false; } else { p.removeAttribute('src'); p.hidden = true; }
  q('.rc-up').disabled = !t;
}
function resetForm() { stopRec(); setTake(null); msg(''); q('.rc-form').hidden = true; q('.rc-open').hidden = false; }

function pickType() {
  if (!window.MediaRecorder) return '';
  for (const t of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) return t;
  return '';
}
async function startRec() {
  if (!navigator.mediaDevices || !window.MediaRecorder) { msg('이 브라우저는 바로 녹음이 안 돼요. 휴대폰 녹음 앱으로 녹음한 뒤 파일을 골라 주세요.', true); return; }
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}); }
  catch (e) { msg('마이크를 쓸 수 없어요. 마이크 허용을 눌러 주세요. (카카오톡 안에서는 안 될 수 있어요. 크롬이나 사파리로 열어 주세요.)', true); return; }
  const type = pickType();
  rec = new MediaRecorder(s, type ? {mimeType: type} : undefined);
  recChunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
  rec.onstop = () => {
    s.getTracks().forEach(t => t.stop());
    const sec = (Date.now() - recStart) / 1000, t = (rec.mimeType || type || 'audio/webm').split(';')[0];
    rec = null; clearInterval(recTimer);
    q('.rc-rec').textContent = '● 다시 녹음'; q('.rc-time').textContent = clock(sec);
    if (sec < 2) { msg('녹음이 너무 짧아요.', true); return; }
    setTake({blob: new Blob(recChunks, {type: t}), type: t, sec});
    msg('들어보고 괜찮으면 올리기를 눌러 주세요.');
  };
  setTake(null);
  rec.start(1000); recStart = Date.now();
  q('.rc-rec').textContent = '■ 녹음 끝내기';
  q('.rc-time').textContent = '0:00';
  recTimer = setInterval(() => { q('.rc-time').textContent = '녹음 중 ' + clock((Date.now() - recStart) / 1000); }, 500);
  msg('녹음하고 있어요. 다 읽으면 녹음 끝내기를 눌러 주세요.');
}
function stopRec() { if (rec && rec.state !== 'inactive') rec.stop(); }

function fileType(f) {
  if (f.type) return f.type;
  const e = (f.name.split('.').pop() || '').toLowerCase();
  return {m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac', wav: 'audio/wav', amr: 'audio/amr', '3gp': 'audio/3gpp', ogg: 'audio/ogg', webm: 'audio/webm'}[e] || 'audio/mp4';
}
function pickFile(f) {
  if (!f) return;
  if (f.size > MAX) { msg('파일이 너무 커요. 25MB까지 올릴 수 있어요.', true); return; }
  stopRec();
  const t = {blob: f, type: fileType(f), sec: 0};
  setTake(t);
  const p = q('.rc-prev');
  p.onloadedmetadata = () => { if (take === t && isFinite(p.duration)) t.sec = p.duration; };
  msg(`${f.name} 를 골랐어요. 올리기를 눌러 주세요.`);
}

function b64(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
}
async function upload() {
  const name = q('.rc-name').value.trim();
  if (!name) { msg('이름을 적어 주세요.', true); q('.rc-name').focus(); return; }
  if (!take) return;
  if (take.blob.size > MAX) { msg('파일이 너무 커요. 25MB까지 올릴 수 있어요.', true); return; }
  st.set('rc-name', name);
  const id = curId, btn = q('.rc-up');
  btn.disabled = true; msg('올리는 중이에요. 창을 닫지 말고 잠시 기다려 주세요.');
  try {
    const j = await call(null, {site: SITE, id, name, type: take.type, sec: take.sec, data: await b64(take.blob)});
    const mine = st.get('rc-mine', {}); mine[j.file] = j.key; st.set('rc-mine', mine);
    if (id === curId) { list.push({file: j.file, name, sec: Math.round(take.sec), t: j.t}); setTake(null); draw(); q('.rc-form').hidden = true; q('.rc-open').hidden = false; msg(''); alert('올렸어요. 감사합니다!'); }
  } catch (e) {
    btn.disabled = false; msg('올리지 못했어요. ' + e.message, true);
  }
}
async function remove(file) {
  if (!confirm('내 낭독을 지울까요?')) return;
  const mine = st.get('rc-mine', {});
  try {
    await call(null, {act: 'del', site: SITE, id: curId, file, key: mine[file]});
    delete mine[file]; st.set('rc-mine', mine);
    if (playing === file) { au.pause(); playing = null; au.remove(); }
    list = list.filter(a => a.file !== file); draw();
  } catch (e) { alert('지우지 못했어요. ' + e.message); }
}

box.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  e.stopPropagation();
  const row = b.closest('.rc-item');
  if (b.classList.contains('rc-pl')) play(row.dataset.f);
  else if (b.classList.contains('rc-del')) remove(row.dataset.f);
  else if (b.classList.contains('rc-retry')) load();
  else if (b.classList.contains('rc-open')) { q('.rc-form').hidden = false; b.hidden = true; if (!q('.rc-name').value) q('.rc-name').focus(); }
  else if (b.classList.contains('rc-x')) resetForm();
  else if (b.classList.contains('rc-rec')) { if (rec) stopRec(); else startRec(); }
  else if (b.classList.contains('rc-pick')) q('.rc-file').click();
  else if (b.classList.contains('rc-up')) upload();
});
q('.rc-file').addEventListener('change', e => { pickFile(e.target.files[0]); e.target.value = ''; });
['keydown', 'keyup', 'input'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));

let tick = 0;
const later = () => { if (!tick) tick = setTimeout(() => { tick = 0; place(); }, 30); };
new MutationObserver(later).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden']});
addEventListener('hashchange', later);
later();
})();
