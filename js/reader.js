'use strict';

// 僅支援本書用到的 Markdown。原始 HTML 一律視為文字。
function escapeText(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function renderBody(markdown) {
  return markdown.trim().replace(/\r/g, '').split(/\n[ \t]*\n+/).slice(1).map(block => {
    let tag = 'p';
    if (block.startsWith('## ')) {
      tag = 'h4';
      block = block.slice(3);
    } else if (block.startsWith('>')) {
      tag = 'blockquote';
      block = block.replace(/^> ?/gm, '');
    }
    const text = escapeText(block).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                                  .replace(/\n/g, '<br>');
    return '<'+tag+'>'+text+'</'+tag+'>';
  }).join('\n');
}

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const nav = document.querySelector('nav'), page = document.querySelector('article');
  const body = document.body, embedded = el('book');
  const offline = embedded && JSON.parse(embedded.textContent);
  const prefs = (() => {
    try { return JSON.parse(localStorage.getItem('mituBook1')) || {}; } catch { return {}; }
  })();
  let catalog, entries, current, ticket = 0;
  history.scrollRestoration = 'manual';
  function save() {
    try { localStorage.setItem('mituBook1', JSON.stringify(prefs)); } catch {}
  }
  function theme() {
    body.classList.toggle('dark', !!prefs.dark);
    el('night').textContent = prefs.dark ? '日讀' : '夜讀';
  }
  function progress() {
    if (!current) return;
    const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    prefs.ratio = Math.min(1, Math.max(0, scrollY / distance));
    prefs.id = current.id;
    const pct = Math.round(100 * prefs.ratio) + '%';
    el('status').textContent = current.label + '　·　' + pct;
    el('line').style.width = pct;
    save();
  }
  function move(ratio) {
    scrollTo(0, ratio * Math.max(0, document.documentElement.scrollHeight - innerHeight));
    progress();
  }
  function resize(n) {
    prefs.size = Math.min(32, Math.max(16, parseFloat(getComputedStyle(page).fontSize) + n));
    body.style.setProperty('--size', prefs.size + 'px');
    move(prefs.ratio || 0);
  }
  function hide() { body.classList.remove('open'); }
  function link(entry, text) { return '<a href="#'+entry.id+'">'+text+'</a>'; }
  function title(entry) { return entry.title.map(escapeText).join('<br>'); }
  function menu(entry) {
    const badge = entry.extra ? '' : '<small>'+entry.label+'</small>';
    return link(entry, badge+'<span>'+title(entry)+'</span>');
  }
  function error() {
    page.innerHTML = '<section>載入失敗，請檢查連線。<button>重新載入</button></section>';
    page.querySelector('button').onclick = () => location.reload();
    el('status').textContent = '迷途拾遺';
  }
  async function get(path) {
    const res = await fetch(path, {cache:'no-cache'});
    if (!res.ok) throw new Error(path);
    return res.text();
  }
  async function show(id, ratio = 0) {
    hide();
    const request = ++ticket;
    const entry = entries.find(e => e.id === id) || entries[0];
    current = null;
    el('status').textContent = '載入中…';
    try {
      const md = offline ? offline.texts[entry.id] : await get(entry.file+'?v='+entry.version);
      if (request !== ticket) return;
      if (!md.startsWith('# ')) throw new Error(entry.file);
      const i = entries.indexOf(entry), prev = entries[i-1], next = entries[i+1];
      const end = !entry.extra && next.extra;
      const left = !prev || entry.extra ? link(entries[0],'回到首回') : link(prev,'‹　上一回');
      const right = next ? link(next,(next.extra ? title(next) : '下一回')+'　›') : link(prev,'‹　'+title(prev));
      page.innerHTML = '<header><div>'+entry.label+'</div><h2>'+title(entry)+'</h2><b>❀</b></header>'+
        renderBody(md)+(end ? '<section>'+catalog.next+'<span>未完待續</span></section>' : '')+
        '<footer>'+left+link(entry,'回頁首 ↑')+right+'</footer>';
      for (const a of nav.querySelectorAll('a')) {
        if (a.hash === '#'+entry.id) a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
      current = entry;
      move(ratio);
    } catch {
      if (request === ticket) error();
    }
  }
  async function start() {
    theme();
    if (prefs.size) body.style.setProperty('--size', prefs.size+'px');
    catalog = offline ? offline.catalog : JSON.parse(await get('chapters.json'));
    entries = catalog.items;
    nav.innerHTML = '<h3>章回目錄<span>連載中</span></h3>'+
      entries.filter(e=>!e.extra).map(menu).join('')+
      '<div class="later">'+catalog.next+'　 ·　未完待續</div><h3>卷外 · 早期試作</h3>'+
      entries.filter(e=>e.extra).map(menu).join('');
    const id = location.hash.slice(1) || prefs.id;
    await show(id, id === prefs.id ? prefs.ratio || 0 : 0);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== a.hash) {
      try { history.pushState(null,'',a.hash); } catch { location.hash = a.hash; }
    }
    show(a.hash.slice(1));
  });
  window.onpopstate = () => { if (entries) show(location.hash.slice(1)); };
  window.onscroll = window.onresize = progress;
  el('menu').onclick = () => body.classList.add('open');
  el('close').onclick = el('shade').onclick = hide;
  window.onkeydown = e => { if (e.key === 'Escape') hide(); };
  el('less').onclick = () => resize(-2);
  el('more').onclick = () => resize(2);
  el('night').onclick = () => { prefs.dark = !prefs.dark; theme(); save(); };
  start().catch(error);
}
