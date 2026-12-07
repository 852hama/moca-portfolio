/* MOCA TERAI PORTFOLIO — 表示用スクリプト（ライブラリ不使用） */
(function () {
  'use strict';
  var D = document, W = window, body = D.body, root = D.documentElement;
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#00CED1', '#00FFFF', '#0095D9', '#00A497'];
  function $(s, c) { return (c || D).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function color(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : COLORS[0]; }
  function slug(s) { return String(s || '').replace(/[^A-Za-z0-9_-]/g, ''); }

  /* ---------- データ ---------- */
  var DATA = W.PORTFOLIO_DATA || { categories: [], works: [] };
  try {
    if (/[?&]preview=1/.test(location.search)) {
      var draft = localStorage.getItem('mt_portfolio_draft');
      if (draft) { DATA = JSON.parse(draft); $('#previewBar').hidden = false; }
    }
  } catch (e) { /* 下書きが読めない場合は公開データを表示 */ }
  var CATS = (DATA.categories || []).filter(function (c) { return c && c.id; });
  var WORKS = (DATA.works || []).filter(function (w) { return w && w.title; });
  WORKS.forEach(function (w, i) { w._n = i; w.images = (w.images || []).filter(function (m) { return m && m.src; }); });
  var LIVE = CATS.filter(function (c) { return WORKS.some(function (w) { return w.category === c.id; }); });

  /* ---------- 作品の描画 ---------- */
  function workHTML(w) {
    var shots = w.images.map(function (m, i) {
      var ratio = (m.w && m.h) ? ' style="aspect-ratio:' + Number(m.w) + '/' + Number(m.h) + '"' : '';
      var size = (m.w && m.h) ? ' width="' + Number(m.w) + '" height="' + Number(m.h) + '"' : '';
      return '<figure class="shot" style="--i:' + i + '"><figcaption>' + esc(m.caption) + '</figcaption>' +
        '<button type="button" data-w="' + w._n + '" data-i="' + i + '" aria-label="画像を拡大：' + esc(m.caption || w.title) + '">' +
        '<img src="' + esc(m.thumb || m.src) + '" alt="' + esc(m.caption || w.title) + '"' + size + ratio + ' loading="lazy" decoding="async" draggable="false"></button></figure>';
    }).join('');
    return '<article class="work rv" id="' + esc(slug(w.id) || 'work' + w._n) + '">' +
      '<div class="work__bar"><span class="work__dots"><i></i><i></i><i></i></span>' +
      '<span class="work__file">work_' + pad(w._n + 1) + (w.genre ? ' / ' + esc(w.genre) : '') + '</span>' +
      (w.client ? '<span class="work__client"><b>client</b>' + esc(w.client) + '</span>' : '') + '</div>' +
      '<div class="work__body"><div class="work__txt">' +
      '<h4 class="work__ttl"><i aria-hidden="true">◆</i><span>' + esc(w.title) + '</span></h4>' +
      (w.description ? '<p class="work__desc">' + esc(w.description) + '</p>' : '') +
      '<p class="work__tags">' + (w.genre ? '<span>' + esc(w.genre) + '</span>' : '') + (w.images.length ? '<span>IMG × ' + pad(w.images.length) + '</span>' : '') + '</p></div>' +
      (shots ? '<div class="work__media"><p class="work__hint" aria-hidden="true">drag</p><div class="strip" tabindex="0" aria-label="' + esc(w.title) + ' の画像一覧（横スクロール）">' + shots + '</div></div>' : '') +
      '</div></article>';
  }
  function renderWorks() {
    var html = LIVE.map(function (c, ci) {
      var list = WORKS.filter(function (w) { return w.category === c.id; });
      var genres = (c.genres || []).slice();
      list.forEach(function (w) { if (genres.indexOf(w.genre || '') < 0) genres.push(w.genre || ''); });
      var blocks = genres.map(function (g) {
        var ws = list.filter(function (w) { return (w.genre || '') === g; });
        if (!ws.length) return '';
        return '<div class="genre">' + (g ? '<h3 class="genre__ttl rv"><span>' + esc(g) + '</span></h3>' : '') + ws.map(workHTML).join('') + '</div>';
      }).join('');
      return '<section class="cat" id="cat-' + esc(slug(c.id)) + '" data-nav="' + esc(c.label) + '" style="--acc:' + color(c.color) + '">' +
        '<header class="cat__hd"><span class="cat__ghost" aria-hidden="true">' + pad(ci + 1) + '</span>' +
        '<p class="cat__no rv">(' + pad(ci + 1) + ' / ' + pad(LIVE.length) + ')</p>' +
        '<h2 class="cat__ttl rv"><span class="sc" data-split>-' + esc(titleCase(c.label)) + '-</span></h2>' +
        (c.tools ? '<p class="cat__tools rv">作業ツール：' + esc(c.tools) + '</p>' : '') + '</header>' + blocks + '</section>';
    }).join('');
    $('#worksRoot').innerHTML = html;
  }
  function titleCase(s) { return String(s || '').toLowerCase().replace(/(^|[\s-])([a-z0-9])/g, function (m, a, b) { return a + b.toUpperCase(); }); }

  /* ---------- ナビ ---------- */
  function renderNav() {
    var items = [['#home', 'HOME'], ['#profile', 'PROFILE']].concat(LIVE.map(function (c) { return ['#cat-' + slug(c.id), c.label]; }));
    $('#nav').innerHTML = items.map(function (it) { return '<a href="' + it[0] + '">' + esc(it[1]) + '</a>'; }).join('');
    $('#menuList').innerHTML = items.map(function (it, i) { return '<li><a href="' + it[0] + '" style="--i:' + i + '">' + esc(titleCase(it[1])) + '</a></li>'; }).join('');
    // HOMEのメニューは、作品のあるカテゴリーだけ表示
    $$('.hero__menu a').forEach(function (a) { var h = a.getAttribute('href'); if (/^#cat-/.test(h) && !$(h)) a.parentNode.hidden = true; });
    var burger = $('#burger'), menu = $('#menu');
    function setMenu(open) {
      menu.classList.toggle('is-open', open); menu.setAttribute('aria-hidden', String(!open));
      burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      body.classList.toggle('is-lock', open);
    }
    burger.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    W.addEventListener('resize', function () { if (W.innerWidth > 1180) setMenu(false); });
  }

  /* ---------- WORKS CATEGORY（自動で切り替わるセレクター） ---------- */
  function initCats() {
    var sec = $('#works');
    if (!LIVE.length) { sec.hidden = true; return; }
    var list = $('#catsList'), stage = $('#catsStage'), win = $('#catsWin'), playBtn = $('#catsPlay'), time = $('#catsTime');
    var cur = -1, playing = !RM, visible = false, t0 = performance.now(), last = 0;
    list.innerHTML = LIVE.map(function (c, i) { return '<li><button type="button" data-i="' + i + '">' + (i + 1) + ': ' + esc(c.label) + '</button></li>'; }).join('');
    stage.innerHTML = '<div class="cats__disc"><img alt="" decoding="async"></div><p class="cats__big"></p>';
    var disc = $('.cats__disc', stage), img = $('img', disc), big = $('.cats__big', stage);
    function show(i) {
      if (i === cur) return; cur = i; var c = LIVE[i];
      var ws = WORKS.filter(function (w) { return w.category === c.id; });
      var cover = null; ws.some(function (w) { if (w.images[0]) { cover = w.images[0]; return true; } });
      sec.style.setProperty('--acc', color(c.color));
      $$('button', list).forEach(function (b, k) { b.classList.toggle('is-on', k === i); });
      if (cover) img.src = cover.thumb || cover.src;
      big.textContent = c.label;
      disc.classList.remove('glitch'); void disc.offsetWidth; disc.classList.add('glitch');
      var genres = (c.genres || []).filter(function (g) { return ws.some(function (w) { return w.genre === g; }); });
      win.innerHTML = '<div class="win__bar"><span class="win__name">category_' + pad(i + 1) + '</span><span class="win__x"></span></div>' +
        '<div class="win__body"><h3 class="sc">' + esc(titleCase(c.label)) + '</h3>' +
        (c.tools ? '<p class="t">作業ツール：' + esc(c.tools) + '</p>' : '') +
        '<ul class="chips">' + genres.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>' +
        '<div class="row"><a class="btn" href="#cat-' + esc(slug(c.id)) + '"><span>作品を見る（' + ws.length + '）</span><b>→</b></a><p class="barcode" aria-hidden="true">' + pad(i + 1) + pad(ws.length) + '</p></div></div>';
      last = performance.now();
    }
    list.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { show(+b.dataset.i); setPlay(false); } });
    function setPlay(p) { playing = p; playBtn.innerHTML = p ? 'PAUSE <b>❙❙</b>' : 'PLAY <b>▶</b>'; last = performance.now(); }
    playBtn.addEventListener('click', function () { setPlay(!playing); });
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) last = performance.now(); }, { threshold: .2 }).observe(sec);
    (function tick(now) {
      if (visible && !D.hidden) {
        var t = now - t0, cs = Math.floor(t / 10) % 100, s = Math.floor(t / 1000) % 60, m = Math.floor(t / 60000) % 60, h = Math.floor(t / 3600000);
        time.textContent = pad(h) + '.' + pad(m) + '.' + pad(s) + '.' + pad(cs);
        if (playing && now - last > 4200) show((cur + 1) % LIVE.length);
      }
      requestAnimationFrame(tick);
    })(t0);
    show(0);
  }

  /* ---------- 1文字アニメ用に分割 ---------- */
  function split() {
    $$('[data-split]').forEach(function (el) {
      var t = el.textContent; el.setAttribute('aria-label', t);
      el.innerHTML = t.split('').map(function (ch, i) { return '<span class="ch" aria-hidden="true" style="--i:' + i + '">' + (ch === ' ' ? '&nbsp;' : esc(ch)) + '</span>'; }).join('');
    });
  }

  /* ---------- 手描き風の波線フレーム（ゆらゆら動く） ---------- */
  function initWavy() {
    var items = $$('[data-wavy]').map(function (el) {
      el.innerHTML = '<svg aria-hidden="true"><path/></svg>';
      return { el: el, path: $('path', el), on: false };
    });
    function draw(it) {
      var w = it.el.clientWidth, h = it.el.clientHeight; if (w < 20 || h < 20) return;
      var step = 30, amp = 3.4, pts = [], x, y;
      function p(px, py) { pts.push([px + (Math.random() - .5) * 2 * amp, py + (Math.random() - .5) * 2 * amp]); }
      for (x = 0; x < w; x += step) p(x, 0);
      for (y = 0; y < h; y += step) p(w, y);
      for (x = w; x > 0; x -= step) p(x, h);
      for (y = h; y > 0; y -= step) p(0, y);
      var n = pts.length, d = '', i, a, b, mx, my;
      for (i = 0; i <= n; i++) {
        a = pts[i % n]; b = pts[(i + 1) % n]; mx = (a[0] + b[0]) / 2; my = (a[1] + b[1]) / 2;
        d += (i === 0 ? 'M' + mx.toFixed(1) + ' ' + my.toFixed(1) : 'Q' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + my.toFixed(1));
      }
      it.path.setAttribute('d', d + 'Z');
    }
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { items.forEach(function (it) { if (it.el === e.target) { it.on = e.isIntersecting; if (it.on) draw(it); } }); }); });
    items.forEach(function (it) { io.observe(it.el); draw(it); });
    if (!RM) setInterval(function () { if (!D.hidden) items.forEach(function (it) { if (it.on) draw(it); }); }, 190);
    W.addEventListener('resize', function () { items.forEach(draw); });
  }

  /* ---------- HERO：ゆがむグリッド ---------- */
  function initGrid() {
    var cv = $('#grid'), hero = $('#home'); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d'), w = 0, h = 0, dpr = 1, on = true, mx = -9999, my = -9999;
    function size() { dpr = Math.min(W.devicePixelRatio || 1, 2); w = hero.clientWidth; h = hero.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function pt(x, y, t) {
      var dx = Math.sin(y * .011 + t * .9) * 13 + Math.sin((x + y) * .006 + t * .6) * 9;
      var dy = Math.cos(x * .012 + t * .8) * 13 + Math.sin((x - y) * .007 + t * .5) * 9;
      var ddx = x - mx, ddy = y - my, dist = Math.sqrt(ddx * ddx + ddy * ddy), f = Math.max(0, 1 - dist / 240);
      return [x + dx + ddx * f * .38, y + dy + ddy * f * .38];
    }
    function draw(now) {
      var t = now / 1000, g = w < 700 ? 40 : 54, x, y, p;
      ctx.clearRect(0, 0, w, h); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.beginPath();
      for (x = -g; x <= w + g; x += g) { for (y = -g; y <= h + g; y += g / 2) { p = pt(x, y, t); if (y === -g) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); } }
      for (y = -g; y <= h + g; y += g) { for (x = -g; x <= w + g; x += g / 2) { p = pt(x, y, t); if (x === -g) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); } }
      ctx.stroke();
    }
    size(); draw(0);
    W.addEventListener('resize', function () { size(); draw(performance.now()); });
    if (RM) return;
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    hero.addEventListener('pointerleave', function () { mx = my = -9999; });
    new IntersectionObserver(function (en) { on = en[0].isIntersecting; }).observe(hero);
    (function loop(now) { if (on && !D.hidden) draw(now); requestAnimationFrame(loop); })(0);
  }

  /* ---------- HERO：アクセントカラーの切り替え ---------- */
  function initHeroColor() {
    var hero = $('#home'), wipe = $('.hero__panel i'), i = 0, on = true; if (RM || !wipe) return;
    new IntersectionObserver(function (en) { on = en[0].isIntersecting; }, { threshold: .3 }).observe(hero);
    setInterval(function () {
      if (!on || D.hidden || body.classList.contains('is-loading')) return;
      i = (i + 1) % COLORS.length; var c = COLORS[i];
      wipe.style.background = c; wipe.classList.add('go');
      setTimeout(function () { hero.style.setProperty('--acc', c); wipe.classList.remove('go'); syncAccent(); }, 920);
    }, 3800);
  }

  /* ---------- スクロール連動 ---------- */
  var sections = [], activeSec = null;
  function syncAccent() { if (activeSec) root.style.setProperty('--acc', getComputedStyle(activeSec).getPropertyValue('--acc').trim() || COLORS[0]); }
  function initScroll() {
    sections = $$('main > section, #worksRoot > section');
    var pager = $('#pager'), bar = $('#progress'), paras = $$('[data-para]'), ticking = false, px = 0;
    pager.innerHTML = sections.map(function (s, i) { return '<li><button type="button" data-i="' + i + '" data-t="' + esc(s.dataset.nav || '') + '" tabindex="-1"></button></li>'; }).join('');
    pager.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) sections[+b.dataset.i].scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); });
    var dots = $$('button', pager), links = $$('#nav a');
    function update() {
      ticking = false;
      var vh = W.innerHeight, y = W.scrollY, max = root.scrollHeight - vh, mid = vh * .42, found = sections[0];
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
      sections.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) found = s; });
      if (found !== activeSec) {
        activeSec = found; syncAccent();
        dots.forEach(function (d, i) { d.classList.toggle('is-on', sections[i] === found); });
        links.forEach(function (a) { a.classList.toggle('is-on', a.getAttribute('href') === '#' + found.id); });
      }
      if (!RM) paras.forEach(function (el) {
        var r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
        var k = +el.dataset.para || 10, im = el.firstElementChild;
        im.style.setProperty('--py', (((r.top + r.height / 2) - vh / 2) * -.0022 * k).toFixed(1));
        im.style.setProperty('--px', (px * k).toFixed(1));
      });
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    W.addEventListener('scroll', req, { passive: true }); W.addEventListener('resize', req);
    W.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { px = (e.clientX / W.innerWidth - .5) * -1.6; req(); } }, { passive: true });
    update();
    // 出現アニメーション
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .08, rootMargin: '0px 0px -7% 0px' });
    $$('.rv, [data-split]').forEach(function (el) { if (!el.closest('.hero')) io.observe(el); });
  }

  /* ---------- 画像の横スクロール（ドラッグ対応） ---------- */
  function initStrips() {
    var strips = $$('.strip');
    function mark() { strips.forEach(function (s) { s.parentNode.classList.toggle('is-scroll', s.scrollWidth > s.clientWidth + 8); }); }
    strips.forEach(function (s) {
      var down = false, moved = false, sx = 0, sl = 0;
      s.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button !== 0) return; down = true; moved = false; sx = e.clientX; sl = s.scrollLeft; });
      W.addEventListener('pointermove', function (e) {
        if (!down) return; var dx = e.clientX - sx;
        if (!moved && Math.abs(dx) > 6) { moved = true; s.classList.add('is-grab'); }
        if (moved) s.scrollLeft = sl - dx;
      });
      W.addEventListener('pointerup', function () { if (!down) return; down = false; if (moved) setTimeout(function () { s.classList.remove('is-grab'); }, 0); });
      s.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
      $$('img', s).forEach(function (im) { if (!im.complete) im.addEventListener('load', mark, { once: true }); });
    });
    mark(); W.addEventListener('resize', mark); W.addEventListener('load', mark);
  }

  /* ---------- 画像ビューア ---------- */
  function initLightbox() {
    var lb = $('#lb'), img = $('#lbImg'), cap = $('#lbCap'), ttl = $('#lbTtl'), cnt = $('#lbCnt'), fig = $('#lbFig');
    var work = null, idx = 0, opener = null, tx = 0;
    function show(i) {
      var n = work.images.length; idx = (i + n) % n; var m = work.images[idx];
      fig.classList.remove('is-ready'); fig.style.setProperty('--acc', '');
      img.onload = function () { fig.classList.add('is-ready'); };
      img.src = m.src; img.alt = m.caption || work.title;
      cap.textContent = m.caption || ''; ttl.textContent = work.title; cnt.textContent = pad(idx + 1) + ' / ' + pad(n);
      if (img.complete) fig.classList.add('is-ready');
      var nx = work.images[(idx + 1) % n]; if (nx) { new Image().src = nx.src; }
      $('#lbP').hidden = $('#lbN').hidden = n < 2;
    }
    function open(w, i, from) {
      work = w; opener = from; lb.hidden = false; body.classList.add('is-lock');
      var c = CATS.filter(function (x) { return x.id === w.category; })[0]; lb.style.setProperty('--acc', color(c && c.color));
      requestAnimationFrame(function () { lb.classList.add('is-on'); }); show(i); $('#lbX').focus();
    }
    function close() {
      if (lb.hidden) return; lb.classList.remove('is-on'); body.classList.remove('is-lock');
      setTimeout(function () { lb.hidden = true; img.removeAttribute('src'); }, 350); if (opener) opener.focus({ preventScroll: true });
    }
    D.addEventListener('click', function (e) { var b = e.target.closest('.shot button'); if (b) open(WORKS[+b.dataset.w], +b.dataset.i, b); });
    $('#lbX').addEventListener('click', close);
    $('#lbP').addEventListener('click', function () { show(idx - 1); });
    $('#lbN').addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === fig) close(); });
    D.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(idx - 1); else if (e.key === 'ArrowRight') show(idx + 1);
      else if (e.key === 'Tab') { var f = $$('button:not([hidden])', lb), a = D.activeElement, k = f.indexOf(a); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
    lb.addEventListener('touchstart', function (e) { tx = e.changedTouches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); }, { passive: true });
  }

  /* ---------- カーソル ---------- */
  function initCursor() {
    var c = $('#cursor'); if (!c || !W.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    var lab = $('span', c);
    W.addEventListener('pointermove', function (e) { c.classList.add('is-on'); c.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)'; }, { passive: true });
    D.addEventListener('pointerover', function (e) {
      var t = e.target, text = '';
      if (t.closest('.shot button')) text = 'VIEW'; else if (t.closest('.strip') || t.closest('[data-drag] .win__bar')) text = 'DRAG';
      lab.textContent = text; c.classList.toggle('is-label', !!text);
      c.classList.toggle('is-link', !text && !!t.closest('a,button'));
    });
  }

  /* ---------- ドラッグできるウィンドウ ---------- */
  function initDrag() {
    $$('[data-drag]').forEach(function (el) {
      var bar = $('.win__bar', el), x = 0, y = 0, sx = 0, sy = 0, on = false;
      bar.addEventListener('pointerdown', function (e) { on = true; sx = e.clientX - x; sy = e.clientY - y; el.classList.add('is-drag'); bar.setPointerCapture(e.pointerId); });
      bar.addEventListener('pointermove', function (e) { if (!on) return; x = e.clientX - sx; y = e.clientY - sy; el.style.translate = x + 'px ' + y + 'px'; });
      function end() { on = false; el.classList.remove('is-drag'); }
      bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
    });
  }

  /* ---------- 時計・隠しボタン ---------- */
  function initMisc() {
    var clock = $('#clock');
    function tick() { try { clock.textContent = new Date().toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour12: false }); } catch (e) { clock.textContent = new Date().toTimeString().slice(0, 8); } }
    tick(); setInterval(tick, 1000);
    // オーナー専用：フッター右下の見えないボタンを 1.5 秒以内に 3 回押すと更新ページへ
    var secret = $('#secret'), n = 0, timer = 0;
    secret.addEventListener('click', function () {
      n++; clearTimeout(timer); timer = setTimeout(function () { n = 0; }, 1500);
      if (n >= 3) { n = 0; location.href = 'admin.html'; }
    });
  }

  /* ---------- ローディング ---------- */
  function initLoader() {
    var num = $('#loaderNum'), bar = $('#loaderBar'), v = 0, ready = false, t0 = performance.now();
    var hero = $('.hero__fig img');
    function done() { ready = true; }
    var waits = [D.fonts && D.fonts.ready ? D.fonts.ready : Promise.resolve(), new Promise(function (r) { if (!hero || hero.complete) r(); else { hero.addEventListener('load', r); hero.addEventListener('error', r); } })];
    Promise.all(waits).then(done, done); setTimeout(done, 4500);
    (function step() {
      var cap = ready ? 100 : 88; v = Math.min(cap, v + (ready ? 4 : Math.max(.4, (cap - v) * .06)));
      num.textContent = Math.floor(v); bar.style.width = v + '%';
      if (v >= 100 && performance.now() - t0 > (RM ? 0 : 700)) {
        body.classList.remove('is-loading');
        $$('.hero [data-split]').forEach(function (el) { el.classList.add('in'); });
        if (location.hash.length > 1) { try { var t = $(location.hash); if (t) setTimeout(function () { t.scrollIntoView(); }, 60); } catch (e) { /* 無効なハッシュは無視 */ } }
      } else requestAnimationFrame(step);
    })();
  }

  /* ---------- 起動 ---------- */
  renderWorks(); renderNav(); split(); initCats(); initWavy(); initGrid(); initHeroColor();
  initScroll(); initStrips(); initLightbox(); initCursor(); initDrag(); initMisc(); initLoader();
})();
