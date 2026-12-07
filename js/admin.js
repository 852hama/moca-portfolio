/* 作品の更新ページ（オーナー専用）
   保存先：GitHub リポジトリ（data/works.js と assets/works/ 以下の画像）を GitHub API で直接更新します。
   外部ライブラリは使っていません。トークンはこの端末のブラウザーにだけ保存されます。 */
(function () {
  'use strict';
  var D = document, API = 'https://api.github.com', MAX = 5;
  var K_TOKEN = 'mt_admin_token', K_CFG = 'mt_admin_cfg', K_DRAFT = 'mt_portfolio_draft';
  var HEAD = '/* 作品データ。管理ページ（admin.html）から更新されます。手で編集する場合は JSON の形を崩さないでください。 */\nwindow.PORTFOLIO_DATA = ';
  var S = { mode: null, token: '', cfg: null, data: null, edit: null };
  function $(id) { return D.getElementById(id); }
  function h(tag, props, kids) {
    var el = D.createElement(tag), k;
    for (k in (props || {})) { if (k === 'text') el.textContent = props[k]; else if (k in el && k !== 'list') el[k] = props[k]; else el.setAttribute(k, props[k]); }
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function enc(s) { return encodeURIComponent(s); }
  function encPath(p) { return p.split('/').map(enc).join('/'); }
  function repoPath(p) { var d = (S.cfg.dir || '').replace(/^\/+|\/+$/g, ''); return (d ? d + '/' : '') + p; }
  function busy(t) { $('busy').hidden = !t; if (t) $('busyTxt').textContent = t; }
  var toastT = 0;
  function toast(t) { var el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 7000); }
  function showErr(id, t) { var el = $(id); el.textContent = t || ''; el.hidden = !t; if (t) el.scrollIntoView({ block: 'nearest' }); }
  function store(k, v, keep) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); if (v != null) (keep ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* 保存できない環境では毎回入力 */ } }
  function read(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } }

  /* ---------- データの読み書き ---------- */
  function parseData(txt) {
    var i = txt.indexOf('window.PORTFOLIO_DATA'), a = txt.indexOf('{', i), b = txt.lastIndexOf('}');
    if (i < 0 || a < 0 || b < a) throw new Error('data/works.js の形式を読み取れませんでした。');
    return normalize(JSON.parse(txt.slice(a, b + 1)));
  }
  function normalize(d) {
    d = d || {}; d.version = d.version || 1;
    d.categories = Array.isArray(d.categories) ? d.categories : []; d.works = Array.isArray(d.works) ? d.works : []; d.clients = Array.isArray(d.clients) ? d.clients : [];
    d.categories.forEach(function (c) { c.genres = Array.isArray(c.genres) ? c.genres : []; });
    d.works.forEach(function (w) { w.images = Array.isArray(w.images) ? w.images : []; if (w.client && d.clients.indexOf(w.client) < 0) d.clients.push(w.client); });
    return d;
  }
  function serialize(d) { return HEAD + JSON.stringify(d, null, 1) + ';\n'; }
  function filePaths(w) { var out = []; (w.images || []).forEach(function (m) { [m.src, m.thumb].forEach(function (p) { if (p && /^assets\/works\//.test(p)) out.push(p); }); }); return out; }

  /* ---------- GitHub API ---------- */
  function gh(path, opt) {
    opt = opt || {};
    var headers = { 'Accept': opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'Authorization': 'Bearer ' + S.token, 'X-GitHub-Api-Version': '2022-11-28' };
    if (opt.body) headers['Content-Type'] = 'application/json';
    return fetch(API + '/repos/' + enc(S.cfg.owner) + '/' + enc(S.cfg.repo) + path, { method: opt.method || 'GET', headers: headers, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' })
      .then(function (r) {
        if (r.ok) return opt.raw ? r.text() : r.json();
        return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.message || ('HTTP ' + r.status)); e.status = r.status; throw e; });
      });
  }
  function explain(e) {
    if (e && e.status === 401) return 'トークンが正しくないか、有効期限が切れています。新しいトークンを作成して接続し直してください。';
    if (e && e.status === 403) return 'このトークンでは書き込みできません。トークンの権限「Contents：Read and write」と、対象リポジトリの指定を確認してください。\n（GitHub からの応答：' + e.message + '）';
    if (e && e.status === 404) return 'リポジトリ、ブランチ、または data/works.js が見つかりません。「リポジトリの設定」と、トークンの対象リポジトリを確認してください。';
    if (e && e.status) return 'GitHub でエラーが発生しました（' + e.status + '）：' + e.message;
    if (e instanceof TypeError) return 'GitHub に接続できませんでした。通信環境を確認して、もう一度お試しください。';
    return (e && e.message) || '不明なエラーが発生しました。';
  }
  function toB64(blob) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1]); }; fr.onerror = function () { rej(new Error('画像を読み込めませんでした。')); }; fr.readAsDataURL(blob); }); }
  function toDataURL(blob) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result)); }; fr.onerror = function () { rej(new Error('画像を読み込めませんでした。')); }; fr.readAsDataURL(blob); }); }
  function seq(list, fn) { var out = []; return list.reduce(function (p, it, i) { return p.then(function () { return fn(it, i); }).then(function (r) { out.push(r); }); }, Promise.resolve()).then(function () { return out; }); }

  /* 最新のデータを取得 → 変更を適用 → 画像とデータを1回のコミットで公開 */
  function publishGitHub(message, mutate, adds, retry) {
    var br = S.cfg.branch, head, base, latest, tree, dels;
    busy('最新のデータを確認しています…');
    return gh('/git/ref/heads/' + encPath(br)).then(function (ref) { head = ref.object.sha; return gh('/git/commits/' + head); })
      .then(function (c) { base = c.tree.sha; return gh('/contents/' + encPath(repoPath('data/works.js')) + '?ref=' + head, { raw: true }); })
      .then(function (txt) {
        latest = parseData(txt); dels = mutate(latest) || []; latest.updatedAt = new Date().toISOString();
        var used = {}; latest.works.forEach(function (w) { filePaths(w).forEach(function (p) { used[p] = 1; }); });
        dels = dels.filter(function (p) { return !used[p]; });
        return seq(adds, function (a, i) {
          busy('画像をアップロードしています…（' + (i + 1) + ' / ' + adds.length + '）');
          return toB64(a.blob).then(function (b64) { return gh('/git/blobs', { method: 'POST', body: { content: b64, encoding: 'base64' } }); })
            .then(function (r) { return { path: repoPath(a.path), mode: '100644', type: 'blob', sha: r.sha }; });
        });
      })
      .then(function (entries) {
        tree = entries; if (!dels.length) return [];
        return gh('/git/trees/' + base + '?recursive=1').then(function (t) { var has = {}; (t.tree || []).forEach(function (e) { has[e.path] = 1; }); return dels.map(repoPath).filter(function (p) { return has[p]; }); });
      })
      .then(function (gone) {
        gone.forEach(function (p) { tree.push({ path: p, mode: '100644', type: 'blob', sha: null }); });
        tree.push({ path: repoPath('data/works.js'), mode: '100644', type: 'blob', content: serialize(latest) });
        busy('公開しています…');
        return gh('/git/trees', { method: 'POST', body: { base_tree: base, tree: tree } });
      })
      .then(function (t) { return gh('/git/commits', { method: 'POST', body: { message: message, tree: t.sha, parents: [head] } }); })
      .then(function (c) { return gh('/git/refs/heads/' + encPath(br), { method: 'PATCH', body: { sha: c.sha } }); })
      .then(function () { S.data = latest; return latest; }, function (e) {
        // 同時に別の更新が入った場合は、最新の状態からやり直す（1回だけ）
        if (!retry && e && (e.status === 409 || e.status === 422)) return publishGitHub(message, mutate, adds, true);
        throw e;
      });
  }
  /* お試しモード：この端末のブラウザーにだけ保存 */
  function publishTrial(message, mutate, adds) {
    return seq(adds, function (a) { return toDataURL(a.blob).then(function (u) { return [a.path, u]; }); }).then(function (pairs) {
      var map = {}; pairs.forEach(function (p) { map[p[0]] = p[1]; });
      var d = clone(S.data); mutate(d);
      d.works.forEach(function (w) { w.images.forEach(function (m) { if (map[m.src]) m.src = map[m.src]; if (map[m.thumb]) m.thumb = map[m.thumb]; }); });
      d.updatedAt = new Date().toISOString();
      try { localStorage.setItem(K_DRAFT, JSON.stringify(d)); } catch (e) { throw new Error('この端末の保存容量を超えました。お試しモードでは画像を減らすか、「お試しデータを消す」を押してからやり直してください。'); }
      S.data = d; return d;
    });
  }
  function publish(message, mutate, adds) { return S.mode === 'github' ? publishGitHub(message, mutate, adds || []) : publishTrial(message, mutate, adds || []); }

  /* ---------- 画像の縮小・変換 ---------- */
  function viaImg(file) { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('「' + file.name + '」を画像として読み込めませんでした。')); }; im.src = u; }); }
  function bitmap(file) {
    if (!window.createImageBitmap) return viaImg(file);
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(file); }).catch(function () { return viaImg(file); });
  }
  function draw(src, max) {
    var w = src.naturalWidth || src.width, ht = src.naturalHeight || src.height, s = Math.min(1, max / Math.max(w, ht)), c = D.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(ht * s));
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function hasAlpha(c) { try { var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, i; for (i = 3; i < d.length; i += 28) if (d[i] < 250) return true; } catch (e) { /* 判定できないときは不透明として扱う */ } return false; }
  function blobOf(c, type, q) { return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(new Error('画像を変換できませんでした。')); }, type, q); }); }
  function encode(c) {
    return blobOf(c, 'image/webp', .86).then(function (b) {
      if (b.type === 'image/webp') return { blob: b, ext: 'webp' };
      if (hasAlpha(c)) return blobOf(c, 'image/png').then(function (p) { return { blob: p, ext: 'png' }; });
      return blobOf(c, 'image/jpeg', .88).then(function (j) { return { blob: j, ext: 'jpg' }; });
    });
  }
  function processFile(file) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return Promise.reject(new Error('「' + file.name + '」は対応していない形式です（JPEG／PNG／WebP／GIF）。'));
    if (file.size > 30 * 1024 * 1024) return Promise.reject(new Error('「' + file.name + '」は大きすぎます（30MBまで）。'));
    var gif = file.type === 'image/gif';
    if (gif && file.size > 8 * 1024 * 1024) return Promise.reject(new Error('「' + file.name + '」：GIF は 8MB までです。'));
    return bitmap(file).then(function (bm) {
      var full = draw(bm, 1600), th = draw(bm, 720);
      return Promise.all([gif ? { blob: file, ext: 'gif' } : encode(full), encode(th)]).then(function (r) {
        var size = gif ? draw(bm, 1e9) : full; if (bm.close) bm.close();
        return { w: size.width, h: size.height, caption: '', _new: { blob: r[0].blob, ext: r[0].ext, tblob: r[1].blob, text: r[1].ext, url: URL.createObjectURL(r[1].blob) } };
      });
    });
  }

  /* ---------- 画面：接続 ---------- */
  function detect() {
    var m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname), seg = location.pathname.split('/').filter(Boolean), o = '', r = '';
    if (m) { o = m[1]; r = (seg.length && !/\.html?$/i.test(seg[0])) ? seg[0] : o + '.github.io'; }
    return { owner: o, repo: r, branch: '', dir: '' };
  }
  function fillLogin() {
    var cfg = detect(); try { var saved = JSON.parse(read(K_CFG) || 'null'); if (saved && saved.owner) cfg = saved; } catch (e) { /* 既定値を使う */ }
    $('owner').value = cfg.owner || ''; $('repo').value = cfg.repo || ''; $('branch').value = cfg.branch || ''; $('dir').value = cfg.dir || '';
    if (!cfg.owner || !cfg.repo) $('adv').open = true;
    return cfg;
  }
  function connect(token, cfg, keep) {
    S.token = token; S.cfg = cfg; busy('GitHub に接続しています…');
    return gh('').then(function (repo) {
      if (repo.permissions && repo.permissions.push === false) { var e = new Error('このアカウントにはリポジトリへの書き込み権限がありません。'); e.status = 403; throw e; }
      if (!cfg.branch) cfg.branch = repo.default_branch || 'main';
      return gh('/contents/' + encPath(repoPath('data/works.js')) + '?ref=' + enc(cfg.branch), { raw: true });
    }).then(function (txt) {
      S.data = parseData(txt); S.mode = 'github';
      store(K_TOKEN, token, keep); store(K_CFG, JSON.stringify(cfg), true);
      showMain();
    });
  }
  function showLogin() {
    S.mode = null; $('viewLogin').hidden = false; $('viewMain').hidden = true; $('logout').hidden = true; $('state').hidden = true;
  }
  function showMain() {
    var trial = S.mode === 'trial';
    $('viewLogin').hidden = true; $('viewMain').hidden = false; $('logout').hidden = false;
    $('state').hidden = false; $('state').textContent = trial ? 'お試しモード' : '接続中：' + S.cfg.owner + '/' + S.cfg.repo + '（' + S.cfg.branch + '）';
    $('trialNote').hidden = $('previewLink').hidden = $('resetTrial').hidden = !trial;
    $('saveBtn').textContent = trial ? '保存（お試し）' : '保存して公開';
    renderList();
  }

  /* ---------- 画面：作品一覧 ---------- */
  function catOf(id) { return S.data.categories.filter(function (c) { return c.id === id; })[0]; }
  function renderList() {
    var box = $('list'), d = S.data; box.textContent = ''; $('count').textContent = '全 ' + d.works.length + ' 件';
    if (!d.works.length) box.appendChild(h('p', { className: 'empty', text: 'まだ作品がありません。「＋ 新しい作品を追加」から登録してください。' }));
    d.categories.forEach(function (c) {
      var ws = d.works.filter(function (w) { return w.category === c.id; }); if (!ws.length) return;
      var grp = h('div', { className: 'grp' }, [h('h2', { className: 'grp__t', text: c.label + '（' + ws.length + '）' })]);
      ws.forEach(function (w) {
        var cover = w.images[0], img = h('img', { className: 'item__img', alt: '', loading: 'lazy' }); if (cover) img.src = cover.thumb || cover.src;
        var edit = h('button', { className: 'b b--s', type: 'button', text: '編集' }), del = h('button', { className: 'b b--s b--danger', type: 'button', text: '削除' });
        edit.addEventListener('click', function () { openEditor(w); }); del.addEventListener('click', function () { removeWork(w); });
        grp.appendChild(h('div', { className: 'item' }, [img,
          h('div', {}, [h('p', { className: 'item__t', text: w.title }), h('p', { className: 'item__m' }, [h('span', { text: w.genre || '—' }), h('span', { text: w.client || '—' }), h('span', { text: '画像 ' + w.images.length + ' 枚' })])]),
          h('div', { className: 'item__b' }, [edit, del])]));
      });
      box.appendChild(grp);
    });
  }
  function removeWork(w) {
    if (!confirm('「' + w.title + '」を削除します。\n' + (S.mode === 'github' ? '公開サイトからも削除されます。' : '') + 'よろしいですか？')) return;
    publish('作品を削除: ' + w.title, function (d) {
      var old = d.works.filter(function (x) { return x.id === w.id; })[0]; d.works = d.works.filter(function (x) { return x.id !== w.id; });
      return old ? filePaths(old) : [];
    }).then(function () { busy(false); renderList(); toast(S.mode === 'github' ? '削除しました。公開サイトへの反映には1〜2分ほどかかります。' : '削除しました（お試しモード）。'); },
      function (e) { busy(false); toast(explain(e)); });
  }

  /* ---------- 画面：編集フォーム ---------- */
  function buildCatSelect(sel) {
    var el = $('fCat'); el.textContent = '';
    el.appendChild(h('option', { value: '', text: '選択してください', disabled: true, selected: !sel }));
    S.data.categories.forEach(function (c, ci) {
      var g = h('optgroup', { label: c.label });
      c.genres.forEach(function (name, gi) { g.appendChild(h('option', { value: ci + ':' + gi, text: name, selected: sel === ci + ':' + gi })); });
      g.appendChild(h('option', { value: ci + ':new', text: '＋ 新しいジャンルを追加（' + c.label + '）' }));
      el.appendChild(g);
    });
  }
  function buildClientSelect(keep) {
    var el = $('fClient'), v = $('fCat').value.split(':'), cat = S.data.categories[+v[0]], used = [], rest = [];
    S.data.clients.forEach(function (name) {
      var inCat = cat && S.data.works.some(function (w) { return w.category === cat.id && w.client === name; });
      (inCat ? used : rest).push(name);
    });
    el.textContent = ''; el.appendChild(h('option', { value: '', text: '選択してください', disabled: true, selected: !keep }));
    function group(label, names) { if (!names.length) return; var g = h('optgroup', { label: label }); names.forEach(function (n) { g.appendChild(h('option', { value: n, text: n, selected: n === keep })); }); el.appendChild(g); }
    group(cat ? cat.label + ' で登録のあるクライアント' : '登録済みのクライアント', used); group(used.length ? 'その他のクライアント' : '登録済みのクライアント', rest);
    el.appendChild(h('option', { value: '__new', text: '＋ 新しいクライアントを追加', selected: keep === '__new' }));
  }
  function syncNewFields() {
    $('newGenreWrap').hidden = !/:new$/.test($('fCat').value); $('newClientWrap').hidden = $('fClient').value !== '__new';
  }
  function renderThumbs() {
    var ul = $('thumbs'), imgs = S.edit.images, n = imgs.length; ul.textContent = '';
    $('imgCount').textContent = n + ' / ' + MAX + ' 枚' + (n > MAX ? '（6枚以上あるため追加はできません）' : '');
    $('drop').classList.toggle('is-off', n >= MAX);
    imgs.forEach(function (m, i) {
      var cap = h('input', { type: 'text', value: m.caption || '', placeholder: 'キャプション（任意）', maxLength: 40 }); cap.setAttribute('aria-label', (i + 1) + '枚目のキャプション');
      cap.addEventListener('input', function () { m.caption = cap.value; });
      function op(text, label, fn, off) { var b = h('button', { type: 'button', text: text, disabled: !!off }); b.setAttribute('aria-label', (i + 1) + '枚目を' + label); b.addEventListener('click', fn); return b; }
      ul.appendChild(h('li', {}, [h('img', { src: m._new ? m._new.url : (m.thumb || m.src), alt: (i + 1) + '枚目' }), cap,
        h('div', { className: 'ops' }, [
          op('←', '前へ', function () { imgs.splice(i - 1, 0, imgs.splice(i, 1)[0]); renderThumbs(); }, i === 0),
          op('→', '後ろへ', function () { imgs.splice(i + 1, 0, imgs.splice(i, 1)[0]); renderThumbs(); }, i === n - 1),
          op('×', '削除', function () { imgs.splice(i, 1); renderThumbs(); })])]));
    });
  }
  function addFiles(list) {
    var files = Array.prototype.slice.call(list || []), room = MAX - S.edit.images.length, errs = [];
    if (!files.length) return;
    if (files.length > room) errs.push('画像は ' + MAX + ' 枚までです。' + (room > 0 ? '先頭の ' + room + ' 枚だけ追加しました。' : ''));
    busy('画像を準備しています…');
    seq(files.slice(0, Math.max(0, room)), function (f) { return processFile(f).then(function (m) { S.edit.images.push(m); }, function (e) { errs.push(e.message); }); })
      .then(function () { busy(false); $('files').value = ''; renderThumbs(); showErr('editErr', errs.join('\n')); });
  }
  function openEditor(w) {
    S.edit = { id: w ? w.id : null, images: w ? clone(w.images) : [] };
    $('dlgTtl').textContent = w ? '作品を編集' : '作品を追加';
    var sel = '';
    if (w) S.data.categories.forEach(function (c, ci) { if (c.id === w.category) { var gi = c.genres.indexOf(w.genre); if (gi < 0) { c.genres.push(w.genre || ''); gi = c.genres.length - 1; } sel = ci + ':' + gi; } });
    buildCatSelect(sel); buildClientSelect(w ? w.client : '');
    $('fTitle').value = w ? w.title : ''; $('fDesc').value = w ? (w.description || '') : ''; $('fNewGenre').value = ''; $('fNewClient').value = '';
    syncNewFields(); renderThumbs(); showErr('editErr', '');
    var dlg = $('dlg'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function closeEditor() { var dlg = $('dlg'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); S.edit = null; }
  function submitEditor(ev) {
    ev.preventDefault();
    var v = $('fCat').value.split(':'), cat = S.data.categories[+v[0]], title = $('fTitle').value.trim(), client = $('fClient').value, desc = $('fDesc').value.replace(/\s+$/, '');
    var genre = v[1] === 'new' ? $('fNewGenre').value.trim() : (cat ? cat.genres[+v[1]] : '');
    if (client === '__new') client = $('fNewClient').value.trim();
    var errs = [];
    if (!S.edit.images.length) errs.push('画像を1枚以上追加してください。');
    if (!cat || $('fCat').value === '') errs.push('カテゴリーを選択してください。'); else if (!genre) errs.push('新しいジャンル名を入力してください。');
    if (!title) errs.push('タイトルを入力してください。');
    if (!client) errs.push('クライアントを選択（または入力）してください。');
    if (errs.length) return showErr('editErr', errs.join('\n'));
    var id = S.edit.id || 'w' + Date.now().toString(36), adds = [];
    var images = S.edit.images.map(function (m, i) {
      var o = { src: m.src, thumb: m.thumb, w: m.w, h: m.h, caption: (m.caption || '').trim() };
      if (m._new) {
        var base = 'assets/works/' + id + '/' + (i + 1) + '-' + Math.random().toString(36).slice(2, 7);
        o.src = base + '.' + m._new.ext; o.thumb = base + '_t.' + m._new.text;
        adds.push({ path: o.src, blob: m._new.blob }, { path: o.thumb, blob: m._new.tblob });
      }
      return o;
    });
    var work = { id: id, category: cat.id, genre: genre, title: title, client: client, description: desc, images: images }, isNew = !S.edit.id;
    publish((isNew ? '作品を追加: ' : '作品を更新: ') + title, function (d) {
      var c = d.categories.filter(function (x) { return x.id === work.category; })[0]; if (c && c.genres.indexOf(genre) < 0) c.genres.push(genre);
      if (d.clients.indexOf(client) < 0) d.clients.push(client);
      var k = -1; d.works.forEach(function (x, i) { if (x.id === id) k = i; });
      var old = k >= 0 ? filePaths(d.works[k]) : [];
      if (k >= 0) d.works[k] = clone(work); else d.works.push(clone(work));
      return old;
    }, adds).then(function () {
      busy(false); closeEditor(); renderList();
      toast(S.mode === 'github' ? '公開しました。サイトへの反映には1〜2分ほどかかります。' : '保存しました（お試しモード）。「プレビューを見る」で確認できます。');
    }, function (e) { busy(false); showErr('editErr', explain(e)); });
  }

  /* ---------- イベント ---------- */
  $('loginForm').addEventListener('submit', function (ev) {
    ev.preventDefault(); showErr('loginErr', '');
    var cfg = { owner: $('owner').value.trim(), repo: $('repo').value.trim(), branch: $('branch').value.trim(), dir: $('dir').value.trim() };
    if (!cfg.owner || !cfg.repo) { $('adv').open = true; return showErr('loginErr', 'ユーザー名とリポジトリ名を入力してください。'); }
    connect($('token').value.trim(), cfg, $('remember').checked).then(function () { busy(false); $('token').value = ''; }, function (e) { busy(false); showErr('loginErr', explain(e)); });
  });
  $('trialBtn').addEventListener('click', function () {
    var d = null; try { d = JSON.parse(localStorage.getItem(K_DRAFT) || 'null'); } catch (e) { /* 下書きなし */ }
    if (!d && !window.PORTFOLIO_DATA) return showErr('loginErr', 'data/works.js を読み込めませんでした。');
    S.mode = 'trial'; S.cfg = { dir: '' }; S.data = normalize(d || clone(window.PORTFOLIO_DATA)); showMain();
  });
  $('logout').addEventListener('click', function () { store(K_TOKEN, null); S.token = ''; showLogin(); });
  $('resetTrial').addEventListener('click', function () {
    if (!confirm('お試しモードで保存した内容を消して、公開中のデータに戻します。よろしいですか？')) return;
    try { localStorage.removeItem(K_DRAFT); } catch (e) { /* 何もしない */ }
    S.data = normalize(clone(window.PORTFOLIO_DATA)); renderList(); toast('お試しデータを消しました。');
  });
  $('addBtn').addEventListener('click', function () { openEditor(null); });
  $('dlgX').addEventListener('click', closeEditor); $('cancelBtn').addEventListener('click', closeEditor);
  $('editForm').addEventListener('submit', submitEditor);
  $('fCat').addEventListener('change', function () { var cur = $('fClient').value; buildClientSelect(cur); syncNewFields(); if (!$('newGenreWrap').hidden) $('fNewGenre').focus(); });
  $('fClient').addEventListener('change', function () { syncNewFields(); if (!$('newClientWrap').hidden) $('fNewClient').focus(); });
  $('files').addEventListener('change', function () { addFiles(this.files); });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { if (S.edit && e.dataTransfer) addFiles(e.dataTransfer.files); });

  /* ---------- 起動 ---------- */
  var cfg0 = fillLogin(), token0 = read(K_TOKEN);
  if (token0 && cfg0.owner && cfg0.repo) {
    var keep = false; try { keep = !!localStorage.getItem(K_TOKEN); } catch (e) { /* 保存なし */ }
    connect(token0, cfg0, keep).then(function () { busy(false); }, function (e) { busy(false); showLogin(); showErr('loginErr', explain(e)); });
  }
})();
