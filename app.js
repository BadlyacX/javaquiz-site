(() => {
  'use strict';
  const Q = window.QUESTIONS, TOPICS = window.TOPIC_ORDER;
  const byId = new Map(Q.map(q => [q.id, q]));
  const KEY = 'javaquiz.v1';
  const CLEAR_STREAK = 2; // 錯題連續答對幾次後移出錯題本

  /* ---------- storage ---------- */
  function fresh() { return { stats: {}, settings: { skipDup: true, random: true }, history: [] }; }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.stats) { s.settings = Object.assign({ skipDup: true, random: true }, s.settings); s.history = s.history || []; return s; }
    } catch (e) { }
    return fresh();
  }
  let store = load();
  // 請瀏覽器把這個網站的資料標為持久儲存，降低被自動清掉的機會
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
  const BACKUP_DAYS = 7;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } }
  const stat = id => store.stats[id] || { att: 0, cor: 0, streak: 0, wrong: false };
  function record(id, ok) {
    if (!store.since) store.since = Date.now();
    const s = Object.assign({}, stat(id));
    s.att++;
    if (ok) { s.cor++; s.streak++; if (s.wrong && s.streak >= CLEAR_STREAK) s.wrong = false; }
    else { s.streak = 0; s.wrong = true; }
    s.last = Date.now();
    store.stats[id] = s; save();
  }
  const active = q => !(store.settings.skipDup && q.dupOf);
  const wrongList = () => Q.filter(q => stat(q.id).wrong);

  /* ---------- helpers ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'for') el.htmlFor = v;
      else if (k in el && !k.includes('-')) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
    return el;
  }
  const $main = document.getElementById('main');
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400); }
  const norm = s => String(s || '').replace(/\s+/g, '');
  const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';
  const fmtTime = s => { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const fmtDate = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const LETTERS = 'ABCDE';

  /* ---------- grading ---------- */
  function grade(q, sel, text) {
    if (sel == null) return false;
    if (q.options[q.answer].kind === 'other') return sel === q.answer && norm(text) === norm(q.expected);
    return sel === q.answer;
  }

  /* ---------- syntax highlight ---------- */
  const KW = new Set('abstract boolean break byte case catch char class continue default do double else extends final finally float for if implements import instanceof int long new private protected public return short static super switch this throw throws try void while true false null'.split(' '));
  const TOK = /(\/\/.*$)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(\b\d+(?:\.\d+)?[fFdDlL]?\b)|([A-Za-z_$][\w$]*)|(\s+|.)/g;
  function hl(line) {
    const f = document.createDocumentFragment();
    line.replace(TOK, (m, c, s, ch, n, id) => {
      let cls = null;
      if (c) cls = 'c'; else if (s || ch) cls = 's'; else if (n) cls = 'n';
      else if (id) cls = KW.has(id) ? 'k' : (/^[A-Z]/.test(id) ? 't' : null);
      if (cls) f.append(h('span', { class: 'tk-' + cls }, m)); else f.append(m);
      return m;
    });
    return f;
  }
  function codeBlock(code) {
    const box = h('div', { class: 'code', role: 'group', 'aria-label': '程式碼', tabindex: 0 });
    code.split('\n').forEach((l, i) => box.append(h('div', { class: 'ln' }, h('span', { class: 'no', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'tx' }, hl(l)))));
    return box;
  }
  function inlineMd(text) {
    return text.split('`').map((p, i) => i % 2 ? h('code', null, p) : p);
  }
  function paragraphs(text) { return text.split(/\n{2,}/).map(p => h('p', null, inlineMd(p))); }

  function consoleView(q) {
    const t = q.hint || '', box = h('div', { class: 'console' });
    if (t.startsWith('javac：')) {
      box.append(h('div', { class: 'cmd' }, '$ javac Main.java'), h('div', { class: 'err' }, 'error: ' + t.slice(6)));
    } else if (t.startsWith('實際執行輸出：')) {
      box.append(h('div', { class: 'cmd' }, '$ java Main'), h('div', { class: 'out' }, t.slice(7)));
    } else if (t) {
      box.append(h('div', { class: 'cmd' }, '$ java Main'), h('div', { class: 'err' }, t));
    }
    const meta = q.check === 'javac' ? '這個結果是用 Java 21 實際編譯執行得到的。' : q.check === '已審' ? '這題的答案是人工計算，並已審查過。' : '這題的答案是人工計算的，請對照老師的標準答案。';
    box.append(h('div', { class: 'meta' + (q.check === 'javac' || q.check === '已審' ? '' : ' warn') }, meta));
    return box;
  }

  /* ---------- question card ---------- */
  function card(q, o) {
    const state = { sel: o.sel ?? null, text: o.text || '' };
    let locked = !!o.locked;
    const opts = [], otherRows = [];
    const optList = h('ul', { class: 'opts', role: 'radiogroup', 'aria-label': '選項' });
    q.options.forEach((op, i) => {
      const btn = h('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': 'false', onclick: () => pick(i) },
        h('span', { class: 'key', 'aria-hidden': 'true' }, LETTERS[i]), h('span', { class: 'ot' }, op.text));
      opts.push(btn);
      const li = h('li', null, btn);
      if (op.kind === 'other') {
        const input = h('input', {
          type: 'text', class: 'other-in', placeholder: '輸入這段程式的輸出結果', autocomplete: 'off', spellcheck: false, 'aria-label': '程式輸出',
          oninput: e => { state.text = e.target.value; o.onChange && o.onChange(state); }
        });
        input.value = state.text;
        const row = h('div', { class: 'other-row' }, input, h('div', { class: 'other-hint' }, '空白會被忽略，大小寫要一致。'));
        row.input = input; otherRows[i] = row; li.append(row);
      }
      optList.append(li);
    });
    const consoleWrap = h('div', { class: 'console-wrap' }, h('div', null, consoleView(q)));
    const verdict = h('div', { class: 'verdict', role: 'status' });
    const expl = h('section', { class: 'expl' }, h('h3', null, '解析'),
      q.explanation ? paragraphs(q.explanation) : h('p', { class: 'empty' }, '這題還沒有解析。'));
    const el = h('article', { class: 'card' },
      h('header', { class: 'card-head' }, h('span', { class: 'qno' }, `第 ${q.id} 題`), h('span', { class: 'chip' }, q.topic),
        q.dupOf ? h('span', { class: 'chip muted' }, `與第 ${q.dupOf} 題相同`) : null),
      q.segs.map(s => s.t === 'text' ? h('p', { class: 'stem' }, s.v) : codeBlock(s.v)),
      consoleWrap, optList, verdict, expl);

    function paint() {
      opts.forEach((b, i) => {
        b.setAttribute('aria-checked', String(state.sel === i));
        b.disabled = locked;
        if (otherRows[i]) { otherRows[i].classList.toggle('show', state.sel === i || (locked && q.answer === i)); otherRows[i].input.disabled = locked; }
      });
    }
    function pick(i) {
      if (locked) return;
      state.sel = i; paint();
      if (q.options[i].kind === 'other') otherRows[i].input.focus();
      o.onChange && o.onChange(state);
    }
    function reveal() {
      locked = true;
      const ok = grade(q, state.sel, state.text);
      opts.forEach((b, i) => { b.classList.toggle('ok', i === q.answer); b.classList.toggle('bad', i === state.sel && i !== q.answer); });
      const ans = q.options[q.answer];
      if (ans.kind === 'other') {
        otherRows[q.answer].classList.add('show');
        if (!ok) otherRows[q.answer].append(h('div', { class: 'other-hint' }, '正確輸出：', h('code', null, q.expected)));
      }
      let msg;
      if (state.sel == null) msg = ['bad', '沒有作答。'];
      else if (ok) msg = ['ok', '答對了。'];
      else if (ans.kind === 'other') msg = ['bad', state.sel === q.answer ? '輸出不正確。' : `答錯了，這題要選 ${LETTERS[q.answer]}，並輸入正確輸出。`];
      else msg = ['bad', `答錯了，正解是 ${LETTERS[q.answer]}。`];
      verdict.className = 'verdict show ' + msg[0]; verdict.textContent = msg[1];
      expl.classList.add('show');
      requestAnimationFrame(() => consoleWrap.classList.add('open'));
      paint();
      return ok;
    }
    paint();
    if (o.reveal) reveal();
    return { el, state, pick, reveal, count: opts.length, hasSel: () => state.sel != null };
  }

  /* ---------- sessions ---------- */
  let session = null, timer = null;
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function pushHistory(label, total, correct) {
    store.history.unshift({ t: Date.now(), label, total, correct });
    store.history = store.history.slice(0, 12); save();
  }
  function startPractice(kind, topic) {
    let pool = Q.filter(active);
    let label = '全部題目';
    if (kind === 'topic') { pool = pool.filter(q => q.topic === topic); label = topic; }
    else if (kind === 'new') { pool = pool.filter(q => !stat(q.id).att); label = '還沒做過的題目'; }
    else if (kind === 'wrong') { pool = wrongList(); label = '錯題本'; }
    if (!pool.length) { toast(kind === 'wrong' ? '錯題本是空的。' : '這個範圍沒有題目。'); return; }
    if (store.settings.random) shuffle(pool); else pool.sort((a, b) => a.id - b.id);
    startQueue(pool.map(q => q.id), kind, topic, label);
  }
  function startQueue(ids, kind, topic, label) {
    session = { mode: 'practice', kind, topic, label, queue: ids.slice(), i: 0, correct: 0, done: 0, wrong: [], revealed: false };
    go('#/practice');
  }
  function startExam(n, topic, limited) {
    let pool = Q.filter(active); if (topic !== 'all') pool = pool.filter(q => q.topic === topic);
    if (!pool.length) { toast('這個範圍沒有題目。'); return; }
    shuffle(pool); pool = pool.slice(0, Math.min(n, pool.length));
    session = {
      mode: 'exam', queue: pool.map(q => q.id), i: 0, answers: {}, startedAt: Date.now(), limitSec: limited ? Math.ceil(pool.length * 1.2) * 60 : null, finished: false,
      label: '模擬考' + (topic === 'all' ? '' : '（' + topic + '）')
    };
    go('#/exam');
  }

  /* ---------- views ---------- */
  function mount(node, cls) {
    stopTimer(); $main.replaceChildren(h('div', { class: 'wrap ' + (cls || '') }, node));
    window.scrollTo(0, 0); $main.focus({ preventScroll: true });
    const n = wrongList().length; document.getElementById('wrongCount').textContent = n;
  }

  function topicStats(list) {
    let done = 0, att = 0, cor = 0;
    list.forEach(q => { const s = stat(q.id); if (s.att) done++; att += s.att; cor += s.cor; });
    return { done, att, cor };
  }

  function viewHome() {
    const all = Q.filter(active);
    const row = (name, sub, list, onGo, strong) => {
      const st = topicStats(list);
      return h('li', { class: 'row' },
        h('div', null, h('div', { class: 'row-name' }, name), h('div', { class: 'row-sub' }, sub(list, st))),
        h('button', { type: 'button', class: 'btn' + (strong ? ' primary' : ''), onclick: onGo, 'aria-label': '練習 ' + name }, '練習'),
        h('div', { class: 'bar-track', role: 'img', 'aria-label': `已做 ${st.done} / ${list.length} 題` }, h('div', { class: 'bar-fill', style: `width:${list.length ? 100 * st.done / list.length : 0}%` })));
    };
    const sub = (list, st) => `${list.length} 題，已做 ${st.done} 題，正確率 ${pct(st.cor, st.att)}`;
    const quick = [
      row('全部題目', sub, all, () => startPractice('all'), true),
      row('還沒做過的題目', (l) => `${l.length} 題`, all.filter(q => !stat(q.id).att), () => startPractice('new')),
      row('錯題本', (l) => l.length ? `${l.length} 題，連續答對 ${CLEAR_STREAK} 次會移出` : '目前沒有錯題', wrongList(), () => startPractice('wrong'))
    ];
    const topics = TOPICS.map(t => row(t, sub, all.filter(q => q.topic === t), () => startPractice('topic', t)));

    const nSel = h('select', { id: 'exN' }, [10, 20, 30, 50].map(n => h('option', { value: n, selected: n === 20 }, n + ' 題')));
    const tSel = h('select', { id: 'exT' }, h('option', { value: 'all' }, '全部主題'), TOPICS.map(t => h('option', { value: t }, t)));
    const lim = h('input', { type: 'checkbox', id: 'exL', checked: true });
    const skip = h('input', { type: 'checkbox', id: 'skipDup', checked: store.settings.skipDup, onchange: e => { store.settings.skipDup = e.target.checked; save(); viewHome(); } });
    const rnd = h('input', { type: 'checkbox', id: 'rnd', checked: store.settings.random, onchange: e => { store.settings.random = e.target.checked; save(); } });
    const file = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: importData });

    const hasData = Object.keys(store.stats).length > 0;
    const base = store.lastExport || store.since || 0;
    const stale = hasData && base && (Date.now() - base) > BACKUP_DAYS * 86400000;
    const days = base ? Math.floor((Date.now() - base) / 86400000) : 0;
    const backupBanner = stale ? h('div', { class: 'note backup', role: 'alert' },
      h('div', null, store.lastExport ? `已經 ${days} 天沒有匯出紀錄了。` : `你已經練習了 ${days} 天，但還沒有匯出過紀錄。`, '清除瀏覽器資料或換裝置時，紀錄會消失，建議現在匯出備份一份。'),
      h('button', { type: 'button', class: 'btn small primary', onclick: exportData }, '立即匯出')) : null;
    const lastExportText = store.lastExport ? `上次匯出：${fmtDate(store.lastExport)}。` : '還沒有匯出過。';
    mount(h('div', null,
      backupBanner,
      h('div', { class: 'hero' }, h('h1', null, 'Java 物件導向程式設計 期末練習'),
        h('p', null, `老師公布的題庫共 ${Q.length} 題，已依主題分類。選一個範圍開始練習，答錯的題目會自動進錯題本。`)),
      h('div', { class: 'grid' },
        h('div', null,
          h('section', { class: 'panel' }, h('h2', null, '快速開始'), h('ul', { class: 'rows' }, quick)),
          h('section', { class: 'panel' }, h('h2', null, '依主題練習'), h('ul', { class: 'rows' }, topics))),
        h('div', null,
          h('section', { class: 'panel' }, h('h2', null, '模擬考'),
            h('div', { class: 'field' }, h('label', { for: 'exN' }, '題數'), nSel),
            h('div', { class: 'field' }, h('label', { for: 'exT' }, '範圍'), tSel),
            h('label', { class: 'check' }, lim, '限時（每題約 1.2 分鐘）'),
            h('button', { type: 'button', class: 'btn primary', onclick: () => startExam(+nSel.value, tSel.value, lim.checked) }, '開始模擬考')),
          h('section', { class: 'panel' }, h('h2', null, '設定'),
            h('label', { class: 'check' }, skip, '略過內容完全相同的重複題'),
            h('label', { class: 'check' }, rnd, '練習時隨機排序'),
            h('div', { class: 'tools' },
              h('button', { type: 'button', class: 'btn small', onclick: exportData }, '匯出紀錄'),
              h('button', { type: 'button', class: 'btn small', onclick: () => file.click() }, '匯入紀錄'),
              h('button', { type: 'button', class: 'btn small ghost', onclick: resetData }, '清除紀錄'), file),
            h('p', { class: 'muted', style: 'font-size:.85rem;margin-top:.7rem' }, `紀錄只存在這個瀏覽器裡。換裝置或清除瀏覽器資料前，記得先匯出。${lastExportText}`)),
          h('section', { class: 'panel' }, h('h2', null, '最近成績'),
            store.history.length ? h('ul', { class: 'hist' }, store.history.slice(0, 6).map(x => h('li', null, h('span', null, x.label), h('span', { class: 'muted' }, `${x.correct} / ${x.total}　${fmtDate(x.t)}`)))) : h('p', { class: 'muted' }, '還沒有紀錄。做完一輪練習或模擬考後會出現在這裡。'))
        )),
      h('p', { class: 'note' }, '答案說明：程式輸出類的題目，答案是用 Java 21 實際編譯執行得到的。「有幾個無效敘述」這類無法直接執行的題目是人工計算，並已審查過。')
    ));
  }

  function exportData() {
    store.lastExport = Date.now(); save();
    const blob = new Blob([JSON.stringify(store, null, 1)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'java-quiz-progress.json' }); document.body.append(a); a.click(); a.remove();
    toast('已匯出。');
    if (location.hash === '' || location.hash === '#/') viewHome();
  }
  function importData(e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const s = JSON.parse(t);
      if (!s || typeof s.stats !== 'object') throw new Error('bad');
      store = Object.assign(fresh(), s); save(); toast('已匯入。'); viewHome();
    }).catch(() => toast('檔案格式不正確，無法匯入。'));
  }
  function resetData() {
    if (!confirm('確定要清除所有作答紀錄和錯題本嗎？這個動作無法復原。')) return;
    store = fresh(); save(); toast('已清除。'); viewHome();
  }

  function viewPractice() {
    const s = session;
    if (!s || s.mode !== 'practice') return go('#/');
    if (s.i >= s.queue.length) return viewPracticeEnd();
    const q = byId.get(s.queue[s.i]);
    const c = card(q, { onChange: () => { submit.disabled = !c.hasSel(); } });
    const submit = h('button', { type: 'button', class: 'btn primary', disabled: true, onclick: doSubmit }, '送出答案');
    const next = h('button', { type: 'button', class: 'btn primary', onclick: doNext }, s.i + 1 >= s.queue.length ? '看結果' : '下一題');
    const skipBtn = h('button', { type: 'button', class: 'btn ghost', onclick: () => { if (s.queue.length - s.i > 1) { s.queue.push(s.queue.splice(s.i, 1)[0]); } else { toast('這是最後一題了。'); return; } viewPractice(); } }, '先跳過');
    const actions = h('div', { class: 'actions' }, submit, skipBtn);
    s.revealed = false;
    function doSubmit() {
      if (s.revealed || !c.hasSel()) return;
      s.revealed = true;
      const ok = c.reveal(); record(q.id, ok); s.done++; if (ok) s.correct++; else s.wrong.push(q.id);
      actions.replaceChildren(next); next.focus();
      document.getElementById('wrongCount').textContent = wrongList().length;
      progText.textContent = `答對 ${s.correct} / 已作答 ${s.done}`;
    }
    function doNext() { s.i++; viewPractice(); }
    const progText = h('span', null, `答對 ${s.correct} / 已作答 ${s.done}`);
    mount(h('div', null,
      h('div', { class: 'toolbar' },
        h('button', { type: 'button', class: 'btn small ghost', onclick: () => { if (s.done) pushHistory(s.label, s.done, s.correct); go('#/'); } }, '結束練習'),
        h('div', { class: 'grow' }, h('div', { class: 'prog-text' }, h('span', null, `${s.label}：第 ${s.i + 1} / ${s.queue.length} 題`), progText),
          h('div', { class: 'prog', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': s.queue.length, 'aria-valuenow': s.i }, h('i', { style: `width:${100 * s.i / s.queue.length}%` })))),
      c.el, actions), 'narrow');
    s.key = e => {
      if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); s.revealed ? doNext() : doSubmit(); }
      else if (!s.revealed && /^[1-9]$/.test(e.key) && +e.key <= c.count) { c.pick(+e.key - 1); }
    };
  }

  function viewPracticeEnd() {
    const s = session;
    if (!s.logged) { s.logged = true; pushHistory(s.label, s.done, s.correct); }
    mount(h('div', { class: 'panel' },
      h('h1', { class: 'score' }, `${s.label}完成`),
      h('p', { style: 'margin:.6rem 0' }, `共作答 ${s.done} 題，答對 ${s.correct} 題，正確率 ${pct(s.correct, s.done)}。`),
      s.wrong.length ? h('p', { class: 'muted' }, '這輪答錯的題號：' + s.wrong.join('、')) : h('p', { class: 'muted' }, '這輪全部答對。'),
      h('div', { class: 'actions' },
        s.wrong.length ? h('button', { type: 'button', class: 'btn primary', onclick: () => startQueue(shuffle(s.wrong.slice()), 'redo', null, '重做答錯的題目') }, `重做答錯的 ${s.wrong.length} 題`) : null,
        h('button', { type: 'button', class: 'btn', onclick: () => s.kind === 'redo' ? go('#/') : startPractice(s.kind, s.topic) }, s.kind === 'redo' ? '回首頁' : '再練一輪'),
        s.kind === 'redo' ? null : h('button', { type: 'button', class: 'btn ghost', onclick: () => go('#/') }, '回首頁'))), 'narrow');
    s.key = null; s.ended = true;
  }

  function viewExam() {
    const s = session;
    if (!s || s.mode !== 'exam') return go('#/');
    if (s.finished) return viewExamResult();
    const q = byId.get(s.queue[s.i]);
    const a = s.answers[s.i] || {};
    const c = card(q, { sel: a.sel, text: a.text, onChange: st => { s.answers[s.i] = { sel: st.sel, text: st.text }; tiles[s.i].classList.toggle('done', st.sel != null); } });
    const tiles = s.queue.map((id, i) => h('button', { type: 'button', class: 'tile' + (s.answers[i] && s.answers[i].sel != null ? ' done' : '') + (i === s.i ? ' cur' : ''), 'aria-label': `第 ${i + 1} 題`, onclick: () => { s.i = i; viewExam(); } }, String(i + 1)));
    const timerEl = h('span', { class: 'timer' }, s.limitSec ? fmtTime(s.limitSec - Math.floor((Date.now() - s.startedAt) / 1000)) : '不限時');
    const answered = () => Object.values(s.answers).filter(x => x.sel != null).length;
    mount(h('div', null,
      h('div', { class: 'toolbar' },
        h('div', { class: 'grow' }, h('div', { class: 'prog-text' }, h('span', null, `${s.label}：第 ${s.i + 1} / ${s.queue.length} 題`), timerEl),
          h('div', { class: 'prog' }, h('i', { style: `width:${100 * answered() / s.queue.length}%` }))),
        h('button', { type: 'button', class: 'btn primary small', onclick: () => finish(false) }, '交卷')),
      h('div', { class: 'exam-layout' },
        h('div', null, c.el,
          h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'btn', disabled: s.i === 0, onclick: () => { s.i--; viewExam(); } }, '上一題'),
            h('button', { type: 'button', class: 'btn', disabled: s.i === s.queue.length - 1, onclick: () => { s.i++; viewExam(); } }, '下一題'))),
        h('aside', { class: 'panel', 'aria-label': '題號' }, h('h2', null, '題號'), h('div', { class: 'tiles' }, tiles)))));
    if (s.limitSec) {
      const tick = () => {
        const left = s.limitSec - Math.floor((Date.now() - s.startedAt) / 1000);
        timerEl.textContent = fmtTime(left); timerEl.classList.toggle('low', left <= 60);
        if (left <= 0) { stopTimer(); finish(true); }
      };
      tick(); timer = setInterval(tick, 1000);
    }
    function finish(auto) {
      const un = s.queue.length - answered();
      if (!auto && un && !confirm(`還有 ${un} 題沒作答，確定要交卷嗎？`)) return;
      stopTimer(); s.finished = true; s.usedSec = Math.floor((Date.now() - s.startedAt) / 1000);
      let correct = 0;
      s.results = s.queue.map((id, i) => {
        const qq = byId.get(id), ans = s.answers[i] || {};
        const answeredIt = ans.sel != null, ok = answeredIt && grade(qq, ans.sel, ans.text);
        if (answeredIt) record(id, ok);
        if (ok) correct++;
        return { id, ans, ok, answeredIt };
      });
      s.correct = correct; pushHistory(s.label, s.queue.length, correct);
      if (auto) toast('時間到，已自動交卷。');
      viewExamResult();
    }
    s.key = e => {
      if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key) && +e.key <= c.count) c.pick(+e.key - 1);
      else if (e.key === 'ArrowRight' && s.i < s.queue.length - 1) { s.i++; viewExam(); }
      else if (e.key === 'ArrowLeft' && s.i > 0) { s.i--; viewExam(); }
    };
  }

  function viewExamResult() {
    const s = session, n = s.queue.length;
    const list = h('ul', { class: 'review' }, s.results.map((r, idx) => {
      const q = byId.get(r.id);
      const det = h('details', null,
        h('summary', null, h('span', { class: 'st ' + (r.ok ? 'ok' : r.answeredIt ? 'bad' : 'skip') }, r.ok ? '答對' : r.answeredIt ? '答錯' : '未作答'),
          h('span', null, `第 ${q.id} 題`), h('span', { class: 'chip' }, q.topic)));
      let mounted = false;
      det.addEventListener('toggle', () => { if (det.open && !mounted) { mounted = true; det.append(h('div', { class: 'inner' }, card(q, { sel: r.ans.sel, text: r.ans.text, reveal: true, locked: true }).el)); } });
      return h('li', null, det);
    }));
    mount(h('div', null,
      h('div', { class: 'panel' }, h('h1', { class: 'score' }, `${s.correct} / ${n}　${pct(s.correct, n)}`),
        h('p', { class: 'muted', style: 'margin-top:.4rem' }, `用時 ${fmtTime(s.usedSec)}。答錯的題目已加入錯題本。`),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: () => go('#/') }, '回首頁'),
          h('button', { type: 'button', class: 'btn', onclick: () => startPractice('wrong') }, '練習錯題本'))),
      h('h2', { style: 'margin:1.4rem 0 .2rem;font-size:1.1rem' }, '逐題檢討'), list), 'narrow');
    s.key = null;
  }

  /* ---------- routing ---------- */
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function render() {
    const r = location.hash || '#/';
    document.removeEventListener('keydown', render._k);
    if (r.startsWith('#/practice')) viewPractice();
    else if (r.startsWith('#/exam')) viewExam();
    else viewHome();
    render._k = e => session && session.key && session.key(e);
    document.addEventListener('keydown', render._k);
  }
  window.addEventListener('hashchange', render);
  document.getElementById('wrongBtn').addEventListener('click', () => startPractice('wrong'));
  render();
})();
