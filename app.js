/* ==========================================================================
   THRASHER 2001 — showcase replica: behaviour
   Vanilla JS, no dependencies, works from file://.
   All below-the-fold texts / names / products are illustrative fiction.
   ========================================================================== */
(function () {
  'use strict';

  var D = window.THRASH_DATA;
  if (!D) { return; }

  /* ---------------------------------------------------------------- helpers */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function plain(s) {
    return String(s).replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
  }
  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function fakeNow() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fakeStamp() { return '05/14/01 ' + fakeNow(); }

  /* ---------------------------------------------------------------- storage */
  var K = {
    poll: 'thrash_poll_v1', cart: 'thrash_cart_v1', hits: 'thrash_hits_v1',
    mailing: 'thrash_mailing_v1', sub: 'thrash_sub_v1', win: 'thrash_win_v1', trade: 'thrash_trade_v1'
  };
  var mem = {};
  function sget(key, fb) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw == null ? fb : JSON.parse(raw);
    } catch (e) {
      return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : fb;
    }
  }
  function sset(key, val) {
    mem[key] = val;
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* private mode / file:// quirks */ }
  }
  function sdel(key) {
    delete mem[key];
    try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  /* ---------------------------------------------------------------- dom cache */
  var sheet = $('#top'), stage = $('#stage'), mast = $('#mast');
  var modal = $('#modal'), modalWin = $('#modalWin'), modalBody = $('#modalBody'), modalBarTitle = $('#modalBarTitle');
  var toastEl = $('#toast'), cartChip = $('#cartChip');
  var searchForm = $('#searchForm'), searchInput = $('#q'), searchBtn = $('#searchBtn'), searchPanel = $('#searchPanel');
  var pollPanel = $('#pollPanel'), hitCounter = $('#hitCounter');

  var state = {
    modalOpen: false,
    lastFocus: null,
    page: null,
    cleanups: [],
    lbIndex: null,
    chatExtra: [],
    threadExtras: {},
    searchIdx: []
  };

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    window.clearTimeout(toast._t);
    toast._t = window.setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  /* ---------------------------------------------------------------- fit masthead */
  function fitMast() {
    var w = sheet.clientWidth || 1000;
    var s = Math.min(1, w / 1000);
    if (s >= 0.9995) {
      mast.style.transform = '';
      stage.style.height = '';
    } else {
      mast.style.transform = 'scale(' + s + ')';
      stage.style.height = (746 * s).toFixed(2) + 'px';
    }
  }

  /* ---------------------------------------------------------------- features */
  function renderFeatures() {
    var grid = $('#featGrid');
    if (!grid) { return; }
    grid.innerHTML = D.features.map(function (f) {
      return '<article class="feat-card">' +
        '<div class="fc-media">' +
          '<img src="' + f.img + '" alt="' + plain(f.title) + '" width="800" height="1000" loading="lazy">' +
          '<span class="fc-tag">' + f.tag + '</span>' +
          '<span class="fc-credit">PHOTO: ' + f.credit + '</span>' +
        '</div>' +
        '<div class="fc-body">' +
          '<span class="fc-kicker">' + f.kicker + ' · ' + f.read.toUpperCase() + ' READ</span>' +
          '<h3 class="fc-h">' + f.title + '</h3>' +
          '<p class="fc-dek">' + f.dek + '</p>' +
          '<button class="fc-cta" type="button" data-open="' + f.id + '">READ THE STORY →</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ---------------------------------------------------------------- gallery */
  function renderGallery() {
    var grid = $('#galleryGrid');
    if (!grid) { return; }
    grid.innerHTML = D.gallery.map(function (g, i) {
      var square = g.img.indexOf('plaza') >= 0 ? ' is-square' : '';
      var cap = g.cap ? '<span class="g-cap">' + g.cap + '</span>' : '';
      return '<button class="g-item' + square + '" type="button" data-open="gallery:' + i + '" aria-label="Open photo ' + (i + 1) + '">' +
        '<img src="' + g.img + '" alt="Sonya photo ' + (i + 1) + '" loading="lazy" width="800" height="600">' +
        cap +
      '</button>';
    }).join('');
    var c = $('#galCount');
    if (c) { c.textContent = D.gallery.length + ' фото'; }
  }

  /* ---------------------------------------------------------------- poll */
  function renderPoll() {
    if (!pollPanel) { return; }
    var poll = D.poll;
    var voted = sget(K.poll, null);
    var valid = poll.options.some(function (o) { return o.id === voted; });
    if (!valid) { voted = null; }
    var counts = poll.options.map(function (o) { return o.base + (o.id === voted ? 1 : 0); });
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    var q = $('#pollQ');
    if (q) { q.textContent = poll.q; }
    var box = $('#pollOpts');
    if (box) {
      box.innerHTML = poll.options.map(function (o, i) {
        var pct = Math.round(counts[i] / total * 100);
        var mine = o.id === voted;
        return '<button class="poll-opt' + (mine ? ' is-mine' : '') + '" type="button" data-poll="' + o.id + '"' +
          (voted ? ' disabled' : '') + ' aria-pressed="' + (mine ? 'true' : 'false') + '">' +
          '<span class="po-fill" style="width:' + (voted ? pct : 0) + '%"></span>' +
          '<span class="po-label"><span class="po-txt">' + o.label +
            (mine ? '<span class="po-mine">YOUR VOTE</span>' : '') + '</span>' +
            '<span class="po-pct">' + pct + '% · ' + counts[i] + '</span></span>' +
        '</button>';
      }).join('');
    }
    pollPanel.classList.toggle('is-results', !!voted);
    var foot = $('#pollFoot');
    if (foot) {
      if (voted) {
        foot.innerHTML = 'Total votes: ' + total + ' · Thanks for voting! ' +
          '<button class="poll-reset" type="button" id="pollReset">vote again</button>';
      } else {
        foot.textContent = 'One vote per reader. No hanging chads.';
      }
    }
  }

  /* ---------------------------------------------------------------- scores + board + chart */
  function renderScores() {
    var list = $('#scoreList');
    if (!list) { return; }
    list.innerHTML = D.scores.slice(0, 6).map(function (r) {
      return '<li class="score-row">' +
        '<span class="sr-rank">' + r[0] + '</span>' +
        '<span class="sr-name">' + r[1] + '<span class="sr-cat">' + r[3] + '</span></span>' +
        '<span class="sr-score">' + r[2] + '</span>' +
      '</li>';
    }).join('');
  }

  function threadPosts(b) {
    return b.thread.length + ((state.threadExtras[b.id] || []).length);
  }
  function renderBoardList() {
    var list = $('#boardList');
    if (!list) { return; }
    list.innerHTML = D.board.slice(0, 4).map(function (b) {
      return '<li><button class="br-btn" type="button" data-open="thread-' + b.id + '">' + b.title + '</button>' +
        '<span class="br-meta">' + b.by + ' · ' + b.when + ' · ' + threadPosts(b) + ' posts</span></li>';
    }).join('');
  }

  function renderChart() {
    var list = $('#chartList');
    if (!list) { return; }
    list.innerHTML = D.chart.map(function (c) {
      return '<li class="chart-row">' +
        '<span class="cr-n">' + c.n + '</span>' +
        '<span class="cr-main">' +
          '<span class="cr-band">' + c.band + (c.pick ? '<em class="cr-pick">STAFF PICK</em>' : '') + '</span>' +
          '<span class="cr-album">' + c.album + ' <i>· ' + c.label + '</i></span>' +
        '</span>' +
      '</li>';
    }).join('');
  }

  /* ---------------------------------------------------------------- credits */
  var CREDIT_EXTRA = [
    { img: 'assets/img/cover.jpg', role: 'Cover', title: 'DSC_9461', creator: 'Evan Brant', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/91967878@N05/13877730685' },
    { img: 'assets/img/banner.jpg', role: 'Banner', title: 'sad', creator: 'Adriano Agulló', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/21770219@N04/3523320402' },
    { img: 'assets/img/portrait.jpg', role: 'Portrait', title: 'defiance', creator: 'ernop', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/44823472@N00/1194263865' },
    { img: 'assets/img/feature-bowl.jpg', role: 'Feature', title: 'DSC_9507', creator: 'Evan Brant', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/91967878@N05/13878111774' },
    { img: 'assets/img/feature-stairs.jpg', role: 'Feature', title: 'flip!', creator: 'koadmunkee', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/29946035@N08/3795493050' },
    { img: 'assets/img/feature-vert.jpg', role: 'Feature', title: 'THE BERLIN EXPRESS...', creator: 'AUSTIN_O', lic: 'CC BY 2.0', src: 'https://www.flickr.com/photos/59488309@N00/1905596828' }
  ];
  function allCredits() {
    var seen = {}, out = [];
    CREDIT_EXTRA.forEach(function (c) { seen[c.img] = true; out.push(c); });
    D.gallery.forEach(function (g) {
      if (!seen[g.img]) {
        seen[g.img] = true;
        out.push({ img: g.img, role: 'Gallery', title: g.cap, creator: g.credit, lic: g.lic, src: g.src });
      }
    });
    return out;
  }
  function renderCredits() {
    var list = $('#creditList');
    if (!list) { return; }
    list.innerHTML = allCredits().map(function (c) {
      var link = c.src ? ' · <a href="' + c.src + '" target="_blank" rel="noopener noreferrer">' + c.lic + ' · source</a>' : ' · ' + c.lic;
      return '<li><b>' + c.title + '</b> (' + c.role.toLowerCase() + ') — ' + c.creator + link + '</li>';
    }).join('');
  }

  /* ---------------------------------------------------------------- visitor counter */
  function initHits() {
    if (!hitCounter) { return; }
    var n = parseInt(sget(K.hits, 47219), 10);
    if (!isFinite(n) || n < 47219) { n = 47219; }
    n += 1;
    if (n > 9999999) { n = 47220; }
    sset(K.hits, n);
    hitCounter.textContent = String(n).padStart(7, '0');
    hitCounter.setAttribute('aria-label', 'Visitor counter: ' + n);
  }

  /* ---------------------------------------------------------------- cart */
  var CART_KEYS = ['backpack', 'mag'];
  function getCart() {
    var raw = sget(K.cart, {});
    var cart = {};
    if (raw && typeof raw === 'object') {
      CART_KEYS.forEach(function (k) {
        var q = parseInt(raw[k], 10);
        if (q > 0) { cart[k] = Math.min(9, q); }
      });
    }
    return cart;
  }
  function cartLines() {
    var cart = getCart(), out = [];
    CART_KEYS.forEach(function (k) {
      if (cart[k]) {
        out.push({ key: k, qty: cart[k], name: D.store[k].name, price: D.store[k].price, line: D.store[k].price * cart[k] });
      }
    });
    return out;
  }
  function cartCount() { return cartLines().reduce(function (a, l) { return a + l.qty; }, 0); }
  function cartTotal() { return cartLines().reduce(function (a, l) { return a + l.line; }, 0); }
  function updateCartChip() {
    if (!cartChip) { return; }
    var n = cartCount();
    if (!n) { cartChip.hidden = true; cartChip.textContent = ''; return; }
    cartChip.hidden = false;
    cartChip.textContent = 'CART · ' + n + (n === 1 ? ' ITEM' : ' ITEMS') + ' · $' + cartTotal().toFixed(2);
  }
  function addToCart(key, qty) {
    if (CART_KEYS.indexOf(key) < 0) { return; }
    var cart = getCart();
    cart[key] = Math.min(9, (cart[key] || 0) + qty);
    sset(K.cart, cart);
    updateCartChip();
  }
  function setCartQty(key, qty) {
    var cart = getCart();
    if (qty > 0) { cart[key] = Math.min(9, qty); } else { delete cart[key]; }
    sset(K.cart, cart);
    updateCartChip();
  }
  function clearCart() { sdel(K.cart); updateCartChip(); }

  /* ---------------------------------------------------------------- modal chrome */
  function runCleanups() {
    state.cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    state.cleanups = [];
  }
  function onCleanup(fn) { state.cleanups.push(fn); }

  function scrollToId(id) {
    var el = (id === 'top') ? sheet : document.getElementById(id);
    if (!el) { return; }
    try { el.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }); }
    catch (e) { el.scrollIntoView(); }
  }

  function showModal(page) {
    if (!page) { return; }
    var wasOpen = state.modalOpen;
    if (!wasOpen) { state.lastFocus = document.activeElement; }
    runCleanups();
    if (!state.modalOpen) {
      modal.hidden = false;
      document.documentElement.classList.add('is-locked');
      state.modalOpen = true;
    }
    state.lbIndex = page.lightbox ? page.lbIndex : null;
    modalWin.classList.toggle('lightbox', !!page.lightbox);
    modalBarTitle.textContent = page.title || 'THRASHER.COM';
    modalBody.innerHTML = page.html;
    modalBody.scrollTop = 0;
    if (page.init) { page.init(modalBody, onCleanup); }
    try { modalWin.focus({ preventScroll: true }); } catch (e) { modalWin.focus(); }
  }

  function closeModal() {
    if (!state.modalOpen) { return; }
    runCleanups();
    modal.hidden = true;
    modalWin.classList.remove('lightbox');
    modalBody.innerHTML = '';
    document.documentElement.classList.remove('is-locked');
    state.modalOpen = false;
    state.page = null;
    state.lbIndex = null;
    var f = state.lastFocus;
    state.lastFocus = null;
    if (f && document.contains(f) && typeof f.focus === 'function') {
      try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
    }
  }

  function openLightbox(i) {
    var list = D.gallery, n = list.length;
    if (!n) { return; }
    i = ((i % n) + n) % n;
    var g = list[i];
    var total = String(n).padStart(2, '0'), num = String(i + 1).padStart(2, '0');
    state.page = 'gallery:' + i;
    showModal({
      title: 'PHOTO GALLERY · ' + num + ' / ' + total,
      lightbox: true,
      lbIndex: i,
      html: '<div class="lb-img"><img src="' + g.img + '" alt="Sonya photo ' + (i + 1) + '"></div>' +
        '<div class="lb-cap"><b>' + num + ' / ' + total + '</b>' +
          (g.cap ? '<span class="lb-cap-text">' + g.cap + '</span>' : '') +
        '</div>' +
        '<div class="lb-nav"><span class="lb-count">USE ← → KEYS · ESC TO CLOSE</span><span class="lb-btns">' +
          '<button class="lb-btn" type="button" data-lb="prev">← PREV</button>' +
          '<button class="lb-btn" type="button" data-lb="next">NEXT →</button>' +
        '</span></div>',
      init: function (body) {
        $$('[data-lb]', body).forEach(function (btn) {
          btn.addEventListener('click', function () {
            openLightbox(state.lbIndex + (btn.getAttribute('data-lb') === 'next' ? 1 : -1));
          });
        });
      }
    });
  }

  function openModal(id) {
    if (!id) { return; }
    hideSearch();
    if (id.indexOf('gallery:') === 0) { openLightbox(parseInt(id.slice(8), 10) || 0); return; }
    if (id === 'gallery-sec') { closeModal(); scrollToId('gallery'); return; }
    var page = pageFor(id);
    if (!page) { toast('NOT AVAILABLE IN THIS SHOWCASE'); return; }
    state.page = id;
    showModal(page);
  }

  /* ---------------------------------------------------------------- reader pages */
  function readerPage(o, label) {
    return {
      title: label + ' · ' + plain(o.title).toUpperCase(),
      html: '<article class="reader">' +
        '<span class="mb-kicker">' + o.kicker + '</span>' +
        '<h2 class="mb-title">' + o.title + '</h2>' +
        '<p class="mb-meta">' + (o.meta ? o.meta + ' · ' : '') + (o.read ? o.read + ' read · ' : '') + 'Illustrative fiction for this showcase</p>' +
        '<figure class="rd-fig"><img src="' + o.img + '" alt="' + plain(o.title) + '"><span class="rd-credit">PHOTO: ' + o.credit + ' · CC / PD (see credits)</span></figure>' +
        (o.pull ? '<p class="rd-pull">' + o.pull + '</p>' : '') +
        o.paras.map(function (p) { return '<p class="mb-p">' + p + '</p>'; }).join('') +
        '<div class="rd-end"><span>PHOTO: ' + o.credit + ' · CREATIVE COMMONS / PUBLIC DOMAIN · TEXT: ILLUSTRATIVE FICTION</span><span>— THRASHER 2001 SHOWCASE</span></div>' +
      '</article>'
    };
  }

  function pageInterviewsIndex() {
    var rows = D.interviews.map(function (iv) {
      return '<button class="list-link" type="button" data-open="' + iv.id + '">' +
        '<span>' + iv.name + '<span class="ll-sub">' + iv.meta + '</span></span>' +
        '<span class="list-meta">INTERVIEW →</span></button>';
    }).join('');
    return {
      title: 'INTERVIEWS · 2001',
      html: '<span class="mb-kicker">INTERVIEWS · 2001</span><h2 class="mb-title">The Interviews</h2>' +
        '<p class="mb-lead">Eight riders, eight conversations, one long summer. All names, quotes and bios are illustrative fiction written for this showcase.</p>' +
        '<div class="link-list">' + rows + '</div>'
    };
  }

  function pageInterview(iv) {
    var qas = iv.qas.map(function (qa) {
      return '<div class="iv-qa"><dt>' + qa[0] + '</dt><dd>' + qa[1] + '</dd></div>';
    }).join('');
    return {
      title: 'INTERVIEW · ' + iv.name.toUpperCase(),
      html: '<header class="iv-head">' +
          '<figure class="iv-photo"><img src="' + iv.img + '" alt="' + iv.name + '"></figure>' +
          '<div class="iv-head-txt"><span class="mb-kicker">INTERVIEW</span><h2 class="mb-title">' + iv.name + '</h2>' +
          '<p class="mb-meta">' + iv.meta + ' · PHOTO: ' + iv.credit + ' (CC / PD, see credits)</p></div>' +
        '</header>' +
        '<dl class="iv-qas">' + qas + '</dl>' +
        '<div class="rd-end"><span>ILLUSTRATIVE FICTIONAL INTERVIEW FOR THIS SHOWCASE</span><span>— THRASHER 2001 SHOWCASE</span></div>'
    };
  }

  /* ---------------------------------------------------------------- message board */
  function pageBoardIndex() {
    var rows = D.board.map(function (b) {
      return '<button class="list-link" type="button" data-open="thread-' + b.id + '">' +
        '<span>' + b.title + '<span class="ll-sub">started by ' + b.by + ' · ' + b.when + '</span></span>' +
        '<span class="list-meta">' + threadPosts(b) + ' POSTS →</span></button>';
    }).join('');
    return {
      title: 'MESSAGE BOARD · INDEX',
      html: '<span class="mb-kicker">LOUNGE</span><h2 class="mb-title">Message Board</h2>' +
        '<p class="mb-lead">Four threads from the lounge. Slow modem, be patient. New replies live only in this browser tab.</p>' +
        '<div class="link-list">' + rows + '</div>' +
        '<p class="fine-print">THREADS AND HANDLES ARE ILLUSTRATIVE FICTION FOR THIS SHOWCASE</p>'
    };
  }

  function pageThread(tid) {
    var b = D.board.filter(function (x) { return x.id === tid; })[0];
    if (!b) { return null; }
    var posts = b.thread.concat(state.threadExtras[tid] || []);
    var html = '<span class="mb-kicker">MESSAGE BOARD</span><h2 class="mb-title">' + b.title + '</h2>' +
      '<p class="mb-meta">Started by ' + b.by + ' · ' + b.when + ' · ' + posts.length + ' posts · illustrative fiction</p>' +
      '<div class="thread-posts">' + posts.map(function (p, i) {
        return '<div class="th-post"><div class="th-meta"><span class="th-by">#' + (i + 1) + ' · ' + p.by + '</span><span>' + p.when + '</span></div>' +
          '<p class="th-text">' + (p.local ? esc(p.text) : p.text) + '</p></div>';
      }).join('') + '</div>' +
      '<form class="th-form" id="thForm" novalidate autocomplete="off"><label class="sr-only" for="thReply">Add a reply</label>' +
      '<input class="inp" id="thReply" type="text" maxlength="160" placeholder="add a reply…"><button class="btn btn-yellow" type="submit">POST REPLY</button></form>' +
      '<p class="fine-print">YOUR REPLY STAYS IN THIS BROWSER TAB ONLY · NO MODERATION, IT IS 2001</p>';
    return {
      title: 'MESSAGE BOARD · ' + b.title.toUpperCase(),
      html: html,
      init: function (body) {
        var form = $('#thForm', body);
        if (!form) { return; }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var inp = $('#thReply', body);
          var text = (inp.value || '').trim();
          if (text.length < 2) { inp.focus(); toast('TYPE A FEW WORDS FIRST'); return; }
          var extra = state.threadExtras[tid] || (state.threadExtras[tid] = []);
          extra.push({ by: 'guest_2001', when: fakeStamp(), text: text, local: true });
          renderBoardList();
          openModal('thread-' + tid);
          modalBody.scrollTop = modalBody.scrollHeight;
          toast('REPLY POSTED (LOCAL DEMO)');
        });
      }
    };
  }

  /* ---------------------------------------------------------------- chat room */
  function chatLineHtml(l) {
    if (l.sys) {
      return '<p class="ch-line"><span class="ch-time">' + l.t + '</span><span class="ch-sys">' + esc(l.text) + '</span></p>';
    }
    return '<p class="ch-line"><span class="ch-time">' + l.t + '</span><span class="ch-user' + (l.you ? ' is-you' : '') + '">' + esc(l.user) + ':</span><span class="ch-text">' + esc(l.text) + '</span></p>';
  }

  function pageChat() {
    var base = D.chat.map(function (l) { return { t: l[0], user: l[1], text: l[2], sys: l[1] === 'system' }; });
    var lines = base.concat(state.chatExtra);
    return {
      title: 'CHAT ROOM · #THRASHER',
      html: '<span class="mb-kicker">LOUNGE</span><h2 class="mb-title">Chat Room</h2>' +
        '<p class="mb-meta">14 MAY 2001 · ROOM #THRASHER · 7 PEOPLE ONLINE (ALL FICTIONAL)</p>' +
        '<div class="chat-log" id="chatLog" role="log" aria-live="polite" aria-label="Chat log" tabindex="0">' + lines.map(chatLineHtml).join('') + '</div>' +
        '<form class="chat-form" id="chatForm" novalidate autocomplete="off"><label class="sr-only" for="chatMsg">Message</label>' +
        '<input class="inp" id="chatMsg" type="text" maxlength="120" placeholder="say something…"><button class="btn btn-yellow" type="submit">SEND</button></form>' +
        '<p class="chat-note">SIMULATED CHAT — NOBODY IS LISTENING ON THE OTHER END. YOUR LINES STAY IN THIS TAB AND DISAPPEAR ON RELOAD.</p>',
      init: function (body) {
        var log = $('#chatLog', body), form = $('#chatForm', body), inp = $('#chatMsg', body);
        if (log) { log.scrollTop = log.scrollHeight; }
        if (!form) { return; }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var text = (inp.value || '').trim();
          if (!text) { inp.focus(); return; }
          var msg = { t: fakeNow(), user: 'you_2001', text: text, you: true };
          state.chatExtra.push(msg);
          if (log) {
            log.insertAdjacentHTML('beforeend', chatLineHtml(msg));
            log.scrollTop = log.scrollHeight;
          }
          inp.value = '';
          inp.focus();
          var timer = window.setTimeout(function () {
            var sys = { t: fakeNow(), user: 'system', text: '*** message sent into the void. this is a 2001 simulation, nobody is listening. ***', sys: true };
            state.chatExtra.push(sys);
            if (state.page === 'chat' && document.body.contains(log)) {
              log.insertAdjacentHTML('beforeend', chatLineHtml(sys));
              log.scrollTop = log.scrollHeight;
            }
          }, 900);
          onCleanup(function () { window.clearTimeout(timer); });
        });
      }
    };
  }

  /* ---------------------------------------------------------------- scores + codes + chart */
  function pageScores() {
    var rows = D.scores.map(function (r) {
      return '<tr><td class="t-num">' + r[0] + '</td><td><b>' + r[1] + '</b></td>' +
        '<td class="t-r t-num">' + r[2] + '</td><td class="t-cat">' + r[3] + '</td></tr>';
    }).join('');
    return {
      title: 'GAMES · TOP SCORES',
      html: '<span class="mb-kicker">GAMES</span><h2 class="mb-title">Top Scores</h2>' +
        '<p class="mb-lead">The leaderboard for the (entirely fictional) Thrasher skate game. Ten handles, ten scores, zero proof any of it happened.</p>' +
        '<table class="mb-table"><thead><tr><th>#</th><th>PLAYER</th><th class="t-r">SCORE</th><th>CREW</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="mb-actions"><button class="btn btn-yellow" type="button" data-open="codes">VIEW GAME CODES →</button>' +
        '<button class="btn btn-ghost" type="button" data-open="chat">LOUNGE CHAT</button></div>' +
        '<p class="fine-print">ILLUSTRATIVE FICTION · NO GAME IS INCLUDED WITH THIS PAGE</p>'
    };
  }

  function pageCodes() {
    var cards = D.codes.map(function (c) {
      return '<div class="code-card"><code>' + c[0] + '</code><span>' + c[1] + '</span></div>';
    }).join('');
    return {
      title: 'GAMES · CODE BOOK',
      html: '<span class="mb-kicker">GAMES</span><h2 class="mb-title">Game Codes</h2>' +
        '<p class="mb-lead">Cheat codes for the (entirely fictional) Thrasher skate game. Type them on the title screen and see what happens.</p>' +
        '<div class="code-grid">' + cards + '</div>' +
        '<div class="mb-actions"><button class="btn btn-yellow" type="button" data-open="scores">FULL SCOREBOARD →</button></div>' +
        '<p class="fine-print">JOKE CODES FOR A GAME THAT DOES NOT EXIST · ILLUSTRATIVE FICTION</p>'
    };
  }

  function pagePunkorama() {
    var rows = D.chart.map(function (c) {
      return '<li class="chart-row"><span class="cr-n">' + c.n + '</span><span class="cr-main">' +
        '<span class="cr-band">' + c.band + (c.pick ? '<em class="cr-pick">STAFF PICK</em>' : '') + '</span>' +
        '<span class="cr-album">' + c.album + ' <i>· ' + c.label + '</i></span></span></li>';
    }).join('');
    return {
      title: 'MUSIC · PUNK O-RAMA',
      html: '<span class="mb-kicker">MUSIC</span><h2 class="mb-title">Punk O-Rama</h2>' +
        '<p class="mb-lead">What is spinning in the office this month. Bands, albums and labels are invented for this showcase; the real music is whatever is in your headphones.</p>' +
        '<ol class="chart">' + rows + '</ol>' +
        '<div class="mb-actions"><button class="btn btn-yellow" type="button" data-open="radio">TUNE IN TO LIVE RADIO JAM ▶</button></div>' +
        '<p class="fine-print">FICTIONAL CHART · NO AUDIO IS STREAMED FROM THIS PAGE</p>'
    };
  }

  /* ---------------------------------------------------------------- live radio (simulated) */
  function pageRadio() {
    var vu = '';
    for (var i = 0; i < 12; i++) { vu += '<i></i>'; }
    return {
      title: 'MUSIC · LIVE RADIO JAM',
      html: '<div class="radio-wrap" id="radioWrap"><div class="radio-win">' +
        '<div class="radio-art" aria-hidden="true"></div>' +
        '<div class="radio-main">' +
          '<p class="radio-status" id="radioStatus">STREAM IDLE · 96 KBPS</p>' +
          '<h2 class="radio-title">Live Radio Jam</h2>' +
          '<p class="radio-sub">Sonya\'s mixtape on air — реальные треки из плейлиста.</p>' +
          '<div class="radio-vu" id="radioVu" aria-hidden="true">' + vu + '</div>' +
          '<p class="radio-now" id="radioNow" style="margin:6px 0 0;font-family:var(--font-pixel,monospace);font-size:12px;color:#f2efcf;">NOW: —</p>' +
          '<div class="mb-actions"><button class="btn btn-yellow" id="radioToggle" type="button">TUNE IN ▶</button>' +
          '<span class="fine-print" style="margin:0">Плейлист Сони · 30 сек превью</span></div>' +
          '<p class="radio-note">CONNECTING AT 56 KBPS… BUFFERING 3%… THOSE WERE THE DAYS.</p>' +
        '</div></div></div>',
      init: function (body) {
        var wrap = $('#radioWrap', body), btn = $('#radioToggle', body), st = $('#radioStatus', body), now = $('#radioNow', body);
        if (!wrap || !btn || !st) { return; }
        var on = false, timers = [], rIndex = 0, rAudio = null;
        function clearTimers() { timers.forEach(function (t) { window.clearTimeout(t); }); timers = []; }
        function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
        function tracks() { return (D && D.music) ? D.music : []; }
        function stopAudio() { if (rAudio) { try { rAudio.pause(); rAudio.src = ''; } catch(e){} rAudio = null; } }
        function playTrack(i) {
          var tr = tracks();
          if (!tr.length) { if (now) now.textContent = 'NOW: нет треков'; return; }
          if (i < 0) i = tr.length - 1;
          if (i >= tr.length) i = 0;
          rIndex = i;
          stopAudio();
          rAudio = new Audio(tr[rIndex].src);
          rAudio.preload = 'auto';
          rAudio.addEventListener('ended', function () { if (on) playTrack(rIndex + 1); });
          rAudio.addEventListener('error', function () { if (on) { if (now) now.textContent = 'NOW: ошибка загрузки'; later(function(){ if(on) playTrack(rIndex+1); }, 800); } });
          if (now) now.textContent = 'NOW: ' + tr[rIndex].label;
          var p = rAudio.play();
          if (p && typeof p.catch === 'function') p.catch(function () { if (now) now.textContent = 'NOW: нажми ещё раз (автоплей заблокирован)'; });
        }
        onCleanup(function () { clearTimers(); stopAudio(); });
        btn.addEventListener('click', function () {
          if (!on) {
            on = true;
            wrap.classList.add('is-on');
            btn.disabled = true;
            btn.textContent = 'TUNING…';
            var steps = [8, 21, 37, 54, 69, 83, 96, 100];
            steps.forEach(function (p, idx) {
              later(function () {
                if (state.page !== 'radio' || !document.body.contains(wrap)) { return; }
                st.textContent = p < 100 ? 'BUFFERING ' + p + '% · 96 KBPS' : 'ON AIR · 96 KBPS · SONYA MIX';
                if (idx === steps.length - 1) {
                  btn.disabled = false;
                  btn.textContent = 'STOP ■';
                  btn.classList.remove('btn-yellow');
                  btn.classList.add('btn-red');
                  playTrack(Math.floor(Math.random() * Math.max(1, tracks().length)));
                }
              }, 260 * (idx + 1));
            });
          } else {
            clearTimers();
            stopAudio();
            on = false;
            wrap.classList.remove('is-on');
            st.textContent = 'STREAM STOPPED · 96 KBPS';
            if (now) now.textContent = 'NOW: —';
            btn.textContent = 'TUNE IN ▶';
            btn.classList.remove('btn-red');
            btn.classList.add('btn-yellow');
            toast('RADIO STOPPED');
          }
        });
      }
    };
  }

  /* ---------------------------------------------------------------- video clips (simulated) */
  function pageClips(type) {
    var grp = D.clips[type];
    var cards = grp.items.map(function (it, i) {
      return '<button class="clip-card" type="button" data-clip="' + i + '"><img src="' + it.img + '" alt="">' +
        '<span class="clip-info"><span class="clip-t">' + it.t + '</span>' +
        '<span class="clip-meta">' + it.len + ' · ' + it.size.toUpperCase() + ' · PHOTO: ' + it.credit + '</span></span></button>';
    }).join('');
    return {
      title: 'VIDEOS · ' + grp.title.toUpperCase(),
      html: '<span class="mb-kicker">VIDEOS · 2001</span><h2 class="mb-title">' + grp.title + '</h2>' +
        '<p class="mb-lead">' + grp.blurb + '</p>' +
        '<div class="clip-player" id="clipPlayer">' +
          '<div class="cp-screen" id="cpScreen"><img id="cpImg" src="" alt="">' +
            '<span class="cp-osd" id="cpOsd">QUICKTIME 5</span><span class="cp-rec" id="cpRec" hidden>SIMULATED PLAYBACK</span>' +
            '<div class="cp-buf" id="cpBuf" hidden></div></div>' +
          '<div class="cp-bar"><i id="cpFill"></i></div>' +
          '<div class="cp-ctrl"><button class="cp-btn cp-play" id="cpPlay" type="button">PLAY ▶</button>' +
            '<span class="cp-status" id="cpStatus">READY</span></div>' +
        '</div>' +
        '<div class="clip-grid" id="clipGrid">' + cards + '</div>' +
        '<p class="fine-print">CLIPS ARE SIMULATED WITH STILL PHOTOS + A FAKE PROGRESS BAR · NO VIDEO FILES ARE INCLUDED · CREDITS IN FOOTER</p>',
      init: function (body) {
        var idx = 0, progress = 0, phase = 'idle', timers = [];
        var screen = $('#cpScreen', body), img = $('#cpImg', body), osd = $('#cpOsd', body),
          rec = $('#cpRec', body), buf = $('#cpBuf', body), fill = $('#cpFill', body),
          play = $('#cpPlay', body), status = $('#cpStatus', body);
        var cardsEls = $$('.clip-card', body);
        function clearTimers() { timers.forEach(function (t) { window.clearTimeout(t); }); timers = []; }
        onCleanup(clearTimers);
        function later(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
        function it() { return grp.items[idx]; }
        function paint() {
          var cur = it();
          img.src = cur.img;
          img.alt = cur.t;
          osd.textContent = 'QUICKTIME 5 · ' + cur.len + ' · ' + cur.size.toUpperCase();
          fill.style.width = progress + '%';
          screen.classList.toggle('is-scan', phase === 'playing');
          rec.hidden = phase !== 'playing';
          cardsEls.forEach(function (c, i) { c.classList.toggle('is-playing', i === idx); });
          if (phase === 'idle') {
            play.disabled = false; play.textContent = 'PLAY ▶'; buf.hidden = true;
            status.textContent = 'READY — ' + cur.len + ' · ' + cur.size.toUpperCase();
          } else if (phase === 'buffering') {
            play.disabled = true; play.textContent = 'BUFFERING…'; buf.hidden = false;
            buf.innerHTML = 'BUFFERING… ' + progress + '%<small>56k modem simulation · please wait</small>';
            status.textContent = 'BUFFERING ' + progress + '% · 56K MODEM';
          } else if (phase === 'playing') {
            play.disabled = false; play.textContent = '❚❚ PAUSE'; buf.hidden = true;
            status.textContent = 'PLAYING ' + progress + '% · ' + cur.len + ' · SIMULATED';
          } else if (phase === 'paused') {
            play.disabled = false; play.textContent = 'RESUME ▶'; buf.hidden = true;
            status.textContent = 'PAUSED AT ' + progress + '% · ' + cur.len;
          } else if (phase === 'done') {
            play.disabled = false; play.textContent = 'PLAY AGAIN ▶'; buf.hidden = true;
            status.textContent = 'FINISHED · ' + cur.len + ' · REWIND BY REPLAYING';
          }
        }
        function tick() {
          if (state.page !== 'clips-' + type || !document.body.contains(screen)) { return; }
          if (phase === 'buffering') {
            progress = Math.min(100, progress + 17 + Math.floor(Math.random() * 9));
            if (progress >= 100) {
              progress = 0; phase = 'playing'; paint(); later(tick, 160);
            } else { paint(); later(tick, 170); }
          } else if (phase === 'playing') {
            progress = Math.min(100, progress + 5);
            if (progress >= 100) { progress = 100; phase = 'done'; paint(); }
            else { paint(); later(tick, 150); }
          }
        }
        function start() {
          if (phase === 'playing' || phase === 'buffering') { return; }
          if (phase === 'idle' || phase === 'done') { progress = 0; }
          phase = 'buffering';
          paint();
          later(tick, 170);
        }
        function pause() {
          if (phase !== 'playing' && phase !== 'buffering') { return; }
          clearTimers();
          phase = 'paused';
          paint();
        }
        play.addEventListener('click', function () {
          if (phase === 'playing' || phase === 'buffering') { pause(); } else { start(); }
        });
        cardsEls.forEach(function (c, i) {
          c.addEventListener('click', function () {
            if (idx === i && (phase === 'playing' || phase === 'buffering')) { return; }
            clearTimers();
            idx = i; progress = 0; phase = 'idle';
            paint();
          });
        });
        paint();
      }
    };
  }

  /* ---------------------------------------------------------------- store: products + forms */
  function storeArt(art, big, sub) {
    return '<div class="store-art art-' + art + '"><span class="sa-big">' + big + '</span><span class="sa-sub">' + sub + '</span></div>';
  }

  function pageProduct(key, big, sub) {
    var p = D.store[key];
    return {
      title: 'STORE · ' + p.name,
      html: '<div class="store-grid">' + storeArt(p.art, big, sub) +
        '<div class="store-info">' +
          '<span class="mb-kicker">STORE · 2001 CATALOG</span>' +
          '<h2 class="st-name">' + p.name + '</h2>' +
          '<p class="st-price">$' + p.price.toFixed(2) + ' · DEMO PRICE</p>' +
          '<p class="st-blurb">' + p.blurb + '</p>' +
          '<ul class="st-specs">' + p.specs.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>' +
          '<p class="st-ship">' + p.ship + ' This is a fan-made showcase: nothing is really sold, charged or shipped.</p>' +
          '<div class="st-actions">' +
            '<label class="sr-only" for="stQty">Quantity</label>' +
            '<input class="st-qty" id="stQty" type="number" min="1" max="9" step="1" value="1" inputmode="numeric">' +
            '<button class="btn btn-red" id="stAdd" type="button" data-key="' + key + '">ADD TO CART</button>' +
            '<button class="btn btn-ghost" type="button" data-open="cart">VIEW CART</button>' +
          '</div>' +
        '</div></div>' +
        '<p class="fine-print">ILLUSTRATIVE PRODUCT · FAN-MADE SHOWCASE · CART IS STORED ONLY IN THIS BROWSER (localStorage)</p>',
      init: function (body) {
        var add = $('#stAdd', body), qty = $('#stQty', body);
        if (!add || !qty) { return; }
        add.addEventListener('click', function () {
          var q = parseInt(qty.value, 10);
          if (!isFinite(q) || q < 1) { q = 1; }
          if (q > 9) { q = 9; }
          qty.value = q;
          addToCart(add.getAttribute('data-key'), q);
          toast(p.name + ' ×' + q + ' ADDED TO CART');
        });
      }
    };
  }

  function pageSubscribe() {
    var p = D.store.subscribe;
    var saved = sget(K.sub, null);
    var ok = saved
      ? '<div class="form-ok" id="subOk">You are subscribed, ' + esc(saved.name) + '! A pretend copy of Thrasher will arrive in 4–6 weeks. (Demo only — nothing is mailed and no payment is taken.)</div>'
      : '<div class="form-ok" id="subOk" hidden></div>';
    return {
      title: 'SUBSCRIBE · 12 ISSUES',
      html: '<div class="store-grid">' + storeArt(p.art, '12', 'ISSUES A YEAR') +
        '<div class="store-info">' +
          '<span class="mb-kicker">STORE · SUBSCRIPTIONS</span>' +
          '<h2 class="st-name">' + p.name + '</h2>' +
          '<p class="st-price">$' + p.price.toFixed(2) + ' / YEAR · DEMO PRICE</p>' +
          '<p class="st-blurb">' + p.blurb + '</p>' +
          '<ul class="st-specs">' + p.specs.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>' +
          '<p class="st-ship">' + p.ship + '</p>' + ok +
          '<form id="subForm" novalidate autocomplete="on">' +
            '<div class="form-row">' +
              '<label class="field"><span>YOUR NAME</span><input id="subName" type="text" maxlength="60" required autocomplete="name" value="' + (saved ? esc(saved.name) : '') + '" placeholder="Soda Martinez"></label>' +
              '<label class="field"><span>E-MAIL</span><input id="subEmail" type="email" maxlength="80" required autocomplete="email" value="' + (saved ? esc(saved.email) : '') + '" placeholder="you@example.com"></label>' +
            '</div>' +
            '<label class="field"><span>SHIPPING ADDRESS</span><input id="subAddr" type="text" maxlength="120" autocomplete="street-address" value="' + (saved ? esc(saved.address || '') : '') + '" placeholder="Street, city, zip"></label>' +
            '<label class="form-check"><input id="subStickers" type="checkbox"' + (!saved || saved.stickers ? ' checked' : '') + '> Yes, send the free sticker sheet with my first issue</label>' +
            '<div class="mb-actions"><button class="btn btn-red" type="submit">START SUBSCRIPTION (DEMO)</button><span class="fine-print" style="margin:0">No payment is taken · demo only</span></div>' +
          '</form>' +
        '</div></div>' +
        '<p class="fine-print">SUBSCRIPTION DETAILS ARE ILLUSTRATIVE · YOUR DETAILS STAY IN THIS BROWSER (localStorage) AND ARE NEVER SENT ANYWHERE</p>',
      init: function (body) {
        var form = $('#subForm', body);
        if (!form) { return; }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var name = $('#subName', body), email = $('#subEmail', body), addr = $('#subAddr', body), stickers = $('#subStickers', body);
          var nv = (name.value || '').trim(), ev = (email.value || '').trim(), av = (addr.value || '').trim();
          if (!nv) { name.focus(); toast('PLEASE ADD YOUR NAME'); return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ev)) { email.focus(); toast('PLEASE CHECK THE E-MAIL ADDRESS'); return; }
          sset(K.sub, { name: nv, email: ev, address: av, stickers: !!(stickers && stickers.checked), when: fakeStamp() });
          var okEl = $('#subOk', body);
          var wasHidden = !okEl || okEl.hidden;
          if (okEl) {
            okEl.hidden = false;
            okEl.textContent = 'You are subscribed, ' + nv + '! A pretend copy of Thrasher will arrive in 4–6 weeks. (Demo only — nothing is mailed and no payment is taken.)';
          }
          toast(wasHidden ? 'SUBSCRIPTION SAVED (DEMO)' : 'SUBSCRIPTION UPDATED (DEMO)');
        });
      }
    };
  }

  function pageTrade() {
    var p = D.store.trade;
    var saved = sget(K.trade, null);
    var ok = saved
      ? '<div class="form-ok" id="tradeOk">Thanks, ' + esc(saved.shop) + '! Your wholesale enquiry is saved in this browser. (Demo only — nobody is actually picking up the phone.)</div>'
      : '<div class="form-ok" id="tradeOk" hidden></div>';
    return {
      title: 'STORE · TRADE & WHOLESALE',
      html: '<div class="store-grid">' + storeArt(p.art, 'TRADE', 'WHOLESALE · 10+ COPIES') +
        '<div class="store-info">' +
          '<span class="mb-kicker">STORE · ' + p.name + '</span>' +
          '<h2 class="st-name">' + p.name + '</h2>' +
          '<p class="st-blurb">' + p.blurb + '</p>' +
          '<ul class="st-specs">' + p.specs.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>' +
          '<p class="st-ship">' + p.ship + '</p>' + ok +
          '<form id="tradeForm" novalidate autocomplete="off">' +
            '<div class="form-row">' +
              '<label class="field"><span>SHOP / COMPANY</span><input id="trShop" type="text" maxlength="60" value="' + (saved ? esc(saved.shop) : '') + '" placeholder="Rusty Bolt Skates"></label>' +
              '<label class="field"><span>E-MAIL</span><input id="trEmail" type="email" maxlength="80" value="' + (saved ? esc(saved.email) : '') + '" placeholder="orders@example.com"></label>' +
            '</div>' +
            '<label class="field"><span>WHAT DO YOU NEED?</span><textarea id="trMsg" maxlength="300" placeholder="Ten copies a month and a display rack…">' + (saved ? esc(saved.msg || '') : '') + '</textarea></label>' +
            '<div class="mb-actions"><button class="btn btn-red" type="submit">SEND TRADE ENQUIRY (DEMO)</button></div>' +
          '</form>' +
        '</div></div>' +
        '<p class="fine-print">ILLUSTRATIVE WHOLESALE PAGE · ENQUIRIES STAY IN THIS BROWSER (localStorage) AND ARE NEVER SENT ANYWHERE</p>',
      init: function (body) {
        var form = $('#tradeForm', body);
        if (!form) { return; }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var shop = $('#trShop', body), email = $('#trEmail', body), msg = $('#trMsg', body);
          var sv = (shop.value || '').trim(), ev = (email.value || '').trim(), mv = (msg.value || '').trim();
          if (!sv) { shop.focus(); toast('PLEASE ADD YOUR SHOP NAME'); return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ev)) { email.focus(); toast('PLEASE CHECK THE E-MAIL ADDRESS'); return; }
          sset(K.trade, { shop: sv, email: ev, msg: mv, when: fakeStamp() });
          var okEl = $('#tradeOk', body);
          var wasHidden = !okEl || okEl.hidden;
          if (okEl) {
            okEl.hidden = false;
            okEl.textContent = 'Thanks, ' + sv + '! Your wholesale enquiry is saved in this browser. (Demo only — nobody is actually picking up the phone.)';
          }
          toast(wasHidden ? 'TRADE ENQUIRY SAVED (DEMO)' : 'TRADE ENQUIRY UPDATED (DEMO)');
        });
      }
    };
  }

  function pageWin() {
    var p = D.store.win;
    var entered = !!sget(K.win, false);
    return {
      title: 'STORE · WIN A PAIR OF DC SHOES',
      html: '<div class="store-grid">' + storeArt('win', 'WIN', 'A PAIR OF DC SHOES') +
        '<div class="store-info">' +
          '<span class="mb-kicker">STORE · GIVEAWAY</span>' +
          '<h2 class="st-name">' + p.name + '</h2>' +
          '<p class="st-price">FREE TO ENTER · DRAW JUNE 1</p>' +
          '<p class="st-blurb">' + p.blurb + '</p>' +
          '<ul class="st-specs">' + p.specs.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul>' +
          '<p class="st-ship">' + p.ship + ' Demo only: no real giveaway is being run.</p>' +
          '<div class="form-ok" id="winOk"' + (entered ? '' : ' hidden') + '>You are in the draw! The shop dog will pick a winner on June 1. (Demo only.)</div>' +
          '<div class="mb-actions"><button class="btn btn-yellow" id="winEnter" type="button"' + (entered ? ' disabled' : '') + '>' + (entered ? "YOU'RE IN THE DRAW ✓" : p.action) + '</button>' +
          '<button class="btn btn-ghost" type="button" data-open="store-mag">THE MAG COMPLETE</button></div>' +
        '</div></div>' +
        '<p class="fine-print">DC SHOES IS A TRADEMARK OF ITS OWNER · GIVEAWAY IS ILLUSTRATIVE FICTION · NO PURCHASE NECESSARY, BECAUSE NOTHING IS FOR SALE</p>',
      init: function (body) {
        var b = $('#winEnter', body), ok = $('#winOk', body);
        if (!b) { return; }
        b.addEventListener('click', function () {
          if (b.disabled) { return; }
          sset(K.win, true);
          b.disabled = true;
          b.textContent = "YOU'RE IN THE DRAW ✓";
          if (ok) { ok.hidden = false; }
          toast('DRAW ENTRY SAVED (DEMO)');
        });
      }
    };
  }

  function pageMailing() {
    var saved = sget(K.mailing, null);
    var styles = ['Street & plazas', 'Parks & bowls', 'Vert ramps', 'All of the above'];
    var opts = styles.map(function (s) {
      return '<option' + (saved && saved.style === s ? ' selected' : '') + '>' + s + '</option>';
    }).join('');
    var ok = saved
      ? '<div class="form-ok" id="mailOk">You are on the list, ' + esc(saved.name) + '! (Demo only — no e-mails will be sent; details stay in this browser.)</div>'
      : '<div class="form-ok" id="mailOk" hidden></div>';
    return {
      title: 'MAILING LIST · MAIL DROP',
      html: '<div class="store-grid">' + storeArt('mail', 'MAIL', 'DROP · MONTHLY') +
        '<div class="store-info">' +
          '<span class="mb-kicker">MAILING LIST</span>' +
          '<h2 class="st-name">The Mailing List</h2>' +
          '<p class="st-blurb">One e-mail a month: new issues, contest dates, photo drops and the occasional sticker giveaway. We promise not to sell your address to anyone, mostly because this is a fan-made showcase and there is nobody to sell it to.</p>' +
          ok +
          '<form id="mailForm" novalidate autocomplete="on">' +
            '<div class="form-row">' +
              '<label class="field"><span>YOUR NAME</span><input id="mailName" type="text" maxlength="60" required autocomplete="name" value="' + (saved ? esc(saved.name) : '') + '" placeholder="Soda Martinez"></label>' +
              '<label class="field"><span>E-MAIL</span><input id="mailEmail" type="email" maxlength="80" required autocomplete="email" value="' + (saved ? esc(saved.email) : '') + '" placeholder="you@example.com"></label>' +
            '</div>' +
            '<label class="field"><span>WHAT DO YOU SKATE?</span><select id="mailStyle">' + opts + '</select></label>' +
            '<label class="form-check"><input id="mailStickers" type="checkbox"' + (!saved || saved.stickers ? ' checked' : '') + '> Yes, send me the free sticker sheet</label>' +
            '<div class="mb-actions"><button class="btn btn-red" type="submit">JOIN THE LIST (DEMO)</button></div>' +
          '</form>' +
        '</div></div>' +
        '<p class="fine-print">DEMO FORM · DETAILS ARE SAVED ONLY IN THIS BROWSER (localStorage) AND ARE NEVER SENT ANYWHERE</p>',
      init: function (body) {
        var form = $('#mailForm', body);
        if (!form) { return; }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var name = $('#mailName', body), email = $('#mailEmail', body), style = $('#mailStyle', body), stickers = $('#mailStickers', body);
          var nv = (name.value || '').trim(), ev = (email.value || '').trim();
          if (!nv) { name.focus(); toast('PLEASE ADD YOUR NAME'); return; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ev)) { email.focus(); toast('PLEASE CHECK THE E-MAIL ADDRESS'); return; }
          sset(K.mailing, { name: nv, email: ev, style: style ? style.value : styles[0], stickers: !!(stickers && stickers.checked), when: fakeStamp() });
          var okEl = $('#mailOk', body);
          var wasHidden = !okEl || okEl.hidden;
          if (okEl) {
            okEl.hidden = false;
            okEl.textContent = 'You are on the list, ' + nv + '! (Demo only — no e-mails will be sent; details stay in this browser.)';
          }
          toast(wasHidden ? 'MAILING LIST SAVED (DEMO)' : 'MAILING LIST UPDATED (DEMO)');
        });
      }
    };
  }

  /* ---------------------------------------------------------------- credits + links */
  function pageCredits() {
    var rows = allCredits().map(function (c) {
      return '<li><span class="cu-role">' + c.role + '</span><b>' + c.title + '</b> — ' + c.creator +
        ' · <a href="' + c.src + '" target="_blank" rel="noopener noreferrer">' + c.lic + ' · Flickr source</a></li>';
    }).join('');
    return {
      title: 'PHOTO CREDITS',
      html: '<span class="mb-kicker">CREDITS</span><h2 class="mb-title">Photo Credits</h2>' +
        '<p class="mb-lead">All photographs on this page are Creative Commons or public-domain pictures from Flickr, cropped and resized for this fan-made showcase. Click through to the originals and give the photographers some love.</p>' +
        '<ul class="credit-ul">' + rows + '</ul>' +
        '<p class="mb-note">TEXTS, HANDLES, BANDS, SHOP ITEMS AND EVENTS BELOW THE OLD FRONT PAGE ARE ILLUSTRATIVE FICTION · LOGO AND ICONS DRAWN IN CODE · TYPEFACES: ANTON, PIXELIFY SANS, SILKSCREEN (SIL OPEN FONT LICENSE) · UNOFFICIAL FAN SHOWCASE, NOT AFFILIATED WITH THRASHER MAGAZINE OR HIGH SPEED PRODUCTIONS.</p>'
    };
  }

  function pageLinks() {
    var rows = D.links.map(function (l) {
      return '<button class="list-link" type="button" data-open="' + l[1] + '"><span>' + l[0] + '</span><span class="list-meta">OPEN →</span></button>';
    }).join('');
    return {
      title: 'SKATE LINKS',
      html: '<span class="mb-kicker">LINKS</span><h2 class="mb-title">Skate Links</h2>' +
        '<p class="mb-lead">A hand-picked pile of links from the 2001 bookmarks folder. Everything opens right here inside the showcase.</p>' +
        '<div class="link-list">' + rows + '</div>' +
        '<p class="fine-print">ALL LINKS ARE INTERNAL TO THIS DEMO · NO EXTERNAL SITES ARE LINKED FROM HERE</p>'
    };
  }

  /* ---------------------------------------------------------------- events */
  function pageVans() {
    var v = D.vans;
    var sched = v.schedule.map(function (s) {
      return '<li><span class="vn-day">' + s[0] + '</span><span class="vn-ev">' + s[1] + '</span><span class="vn-desc">' + s[2] + '</span></li>';
    }).join('');
    var facts = v.facts.map(function (f) { return '<span>' + f + '</span>'; }).join('');
    return {
      title: 'EVENTS · ' + v.title.toUpperCase(),
      html: '<span class="mb-kicker">' + v.kicker + '</span><h2 class="mb-title">' + v.title + '</h2>' +
        '<p class="mb-meta">' + v.meta + ' · ILLUSTRATIVE EVENT DETAILS</p>' +
        '<figure class="vn-fig"><img src="' + v.img + '" alt="Skateboarder in the air on a vert ramp"><span class="rd-credit">PHOTO: ' + v.credit + ' · CC BY 2.0</span></figure>' +
        '<p class="mb-lead">' + v.blurb + '</p>' +
        '<ul class="vn-sched">' + sched + '</ul>' +
        '<div class="vn-facts">' + facts + '</div>' +
        '<div class="mb-actions"><button class="btn btn-yellow" type="button" data-open="art-slam">READ THE SLAM CITY JAM II REPORT →</button>' +
        '<button class="btn btn-ghost" type="button" data-open="mailing">GET EVENT UPDATES</button></div>' +
        '<p class="fine-print">EVENT NAME, SCHEDULE AND LINE-UP ARE ILLUSTRATIVE FICTION WRITTEN FOR THIS SHOWCASE · VANS AND ASR ARE TRADEMARKS OF THEIR OWNERS · NOT AFFILIATED WITH ANY REAL EVENT</p>'
    };
  }

  /* ---------------------------------------------------------------- cart + checkout */
  function pageCart() {
    var lines = cartLines();
    if (!lines.length) {
      return {
        title: 'YOUR CART',
        html: '<span class="mb-kicker">STORE</span><h2 class="mb-title">Your Cart</h2>' +
          '<p class="mb-lead">Your cart is empty. The store is full of things you do not need.</p>' +
          '<div class="mb-actions"><button class="btn btn-red" type="button" data-open="store-backpack">SHOP THE BACKPACK →</button>' +
          '<button class="btn btn-ghost" type="button" data-open="store-mag">THE MAG COMPLETE</button></div>'
      };
    }
    var n = cartCount(), total = cartTotal();
    var rows = lines.map(function (l) {
      return '<li><span>' + l.name + ' ×' + l.qty + '</span><span class="ol-r">$' + l.line.toFixed(2) +
        ' <button class="linkish" type="button" data-remove="' + l.key + '">remove</button></span></li>';
    }).join('');
    return {
      title: 'YOUR CART',
      html: '<span class="mb-kicker">STORE</span><h2 class="mb-title">Your Cart</h2>' +
        '<p class="mb-meta">' + n + (n === 1 ? ' ITEM' : ' ITEMS') + ' · DEMO ORDER: NOTHING WILL BE CHARGED OR SHIPPED</p>' +
        '<ul class="order-list">' + rows + '</ul>' +
        '<p class="order-total"><span>TOTAL (DEMO)</span><span>$' + total.toFixed(2) + '</span></p>' +
        '<div class="mb-actions"><button class="btn btn-red" id="checkoutBtn" type="button">CHECKOUT (DEMO)</button>' +
        '<button class="btn btn-ghost" type="button" data-open="store-backpack">KEEP SHOPPING</button>' +
        '<button class="btn btn-ghost" id="clearCart" type="button">EMPTY CART</button></div>' +
        '<p class="fine-print">CART IS STORED IN THIS BROWSER ONLY (localStorage) · ILLUSTRATIVE PRODUCTS AND PRICES</p>',
      init: function (body) {
        $$('[data-remove]', body).forEach(function (b) {
          b.addEventListener('click', function () {
            setCartQty(b.getAttribute('data-remove'), 0);
            state.page = 'cart';
            showModal(pageCart());
            toast('ITEM REMOVED FROM CART');
          });
        });
        var clear = $('#clearCart', body);
        if (clear) {
          clear.addEventListener('click', function () {
            clearCart();
            state.page = 'cart';
            showModal(pageCart());
            toast('CART EMPTIED');
          });
        }
        var co = $('#checkoutBtn', body);
        if (co) {
          co.addEventListener('click', function () {
            clearCart();
            state.page = 'order-done';
            showModal(pageOrderDone());
            toast('ORDER PLACED (DEMO) — NOTHING WAS CHARGED');
          });
        }
      }
    };
  }

  function pageOrderDone() {
    return {
      title: 'STORE · ORDER CONFIRMED (DEMO)',
      html: '<span class="mb-kicker">STORE · DEMO CHECKOUT</span><h2 class="mb-title">Order Confirmed (Demo)</h2>' +
        '<p class="mb-lead">Thanks! Your order is “on its way”. This is a showcase, so no payment was taken, no parcel will arrive, and the tracking number is imaginary.</p>' +
        '<div class="form-ok">Demo order placed — your cart has been emptied. Allow 4–6 weeks for nothing to arrive.</div>' +
        '<div class="mb-actions"><button class="btn btn-red" type="button" data-open="store-backpack">BACK TO THE STORE</button>' +
        '<button class="btn btn-ghost" type="button" data-open="store-mag">THE MAG COMPLETE</button></div>'
    };
  }

  /* ---------------------------------------------------------------- page dispatcher */
  function pageFor(id) {
    if (id === 'order-done') { return pageOrderDone(); }
    if (id === 'interviews-index') { return pageInterviewsIndex(); }
    if (id === 'board') { return pageBoardIndex(); }
    if (id.indexOf('thread-') === 0) { return pageThread(id.slice(7)); }
    if (id === 'chat') { return pageChat(); }
    if (id === 'codes') { return pageCodes(); }
    if (id === 'scores') { return pageScores(); }
    if (id === 'punkorama') { return pagePunkorama(); }
    if (id === 'radio') { return pageRadio(); }
    if (id === 'vans') { return pageVans(); }
    if (id === 'mailing') { return pageMailing(); }
    if (id === 'credits') { return pageCredits(); }
    if (id === 'links') { return pageLinks(); }
    if (id === 'cart') { return pageCart(); }
    if (id === 'parks') { return D.articles['art-park'] ? readerPage(D.articles['art-park'], 'PARK REVIEW') : null; }
    if (id === 'subscribe' || id === 'store-subscribe') { return pageSubscribe(); }
    if (id === 'store-trade' || id === 'trade') { return pageTrade(); }
    if (id === 'store-win') { return pageWin(); }
    if (id === 'store-backpack') { return pageProduct('backpack', 'BACKPACK', 'ONE COLOUR · BLACK'); }
    if (id === 'store-mag') { return pageProduct('mag', 'THE MAG', 'COMPLETE · 12 ISSUES'); }
    if (id.indexOf('clips-') === 0 && D.clips[id.slice(6)]) { return pageClips(id.slice(6)); }
    if (D.articles[id]) { return readerPage(D.articles[id], 'ARTICLE'); }
    var f = D.features.filter(function (x) { return x.id === id; })[0];
    if (f) { return readerPage(f, 'FEATURE'); }
    var iv = D.interviews.filter(function (x) { return x.id === id; })[0];
    if (iv) { return pageInterview(iv); }
    return null;
  }

  /* ---------------------------------------------------------------- search */
  function buildSearchIndex() {
    var idx = [];
    function add(kind, title, sub, open) {
      var t = plain(title || ''), s = plain(sub || '');
      idx.push({ kind: kind, title: t, sub: s, hay: (t + ' ' + s).toLowerCase(), open: open });
    }
    D.features.forEach(function (f) { add('FEATURE', f.title, f.dek, f.id); });
    Object.keys(D.articles).forEach(function (k) {
      var a = D.articles[k];
      add('ARTICLE', a.title, a.kicker, k);
    });
    D.interviews.forEach(function (iv) { add('INTERVIEW', iv.name, iv.meta, iv.id); });
    D.gallery.forEach(function (g, i) { add('PHOTO', g.cap, g.tag + ' · ' + g.credit, 'gallery:' + i); });
    Object.keys(D.clips).forEach(function (k) {
      var grp = D.clips[k];
      grp.items.forEach(function (it) { add('VIDEO', it.t, grp.title + ' · ' + it.len, 'clips-' + k); });
    });
    D.board.forEach(function (b) { add('FORUM', b.title, 'started by ' + b.by, 'thread-' + b.id); });
    add('STORE', D.store.backpack.name, 'backpack · $' + D.store.backpack.price.toFixed(2), 'store-backpack');
    add('STORE', D.store.mag.name, 'back issues bundle · $' + D.store.mag.price.toFixed(2), 'store-mag');
    add('STORE', D.store.win.name, 'giveaway · free to enter', 'store-win');
    add('STORE', D.store.subscribe.name, 'subscription · $' + D.store.subscribe.price.toFixed(2), 'subscribe');
    add('STORE', D.store.trade.name, 'wholesale for shops', 'store-trade');
    add('EVENT', D.vans.title, D.vans.meta, 'vans');
    D.chart.forEach(function (c) { add('MUSIC', c.band, c.album + ' · ' + c.label, 'punkorama'); });
    add('PAGE', 'Interviews', 'all eight interviews', 'interviews-index');
    add('PAGE', 'Message Board', 'lounge index', 'board');
    add('PAGE', 'Chat Room', '#thrasher lounge', 'chat');
    add('PAGE', 'Game Codes', 'cheat codes', 'codes');
    add('PAGE', 'Top Scores', 'game leaderboard', 'scores');
    add('PAGE', 'Punk O-Rama', 'music chart', 'punkorama');
    add('PAGE', 'Live Radio Jam', 'listen live', 'radio');
    add('PAGE', 'Mailing List', 'mail drop', 'mailing');
    add('PAGE', 'Skate Links', 'bookmarks', 'links');
    add('PAGE', 'Photo Credits', 'creative commons sources', 'credits');
    add('PAGE', 'Your Cart', 'store cart', 'cart');
    state.searchIdx = idx;
  }

  function hideSearch() {
    if (searchPanel) { searchPanel.hidden = true; }
  }

  function runSearch(q) {
    if (!searchPanel) { return; }
    var query = String(q || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!query) { hideSearch(); return; }
    var terms = query.split(' ');
    var results = state.searchIdx.filter(function (e) {
      return terms.every(function (t) { return e.hay.indexOf(t) >= 0; });
    });
    if (!results.length) {
      searchPanel.innerHTML = '<p class="sp-empty">No matches for “' + esc(query) + '”. Try “bowl”, “vans”, “radio”, “mag” or “backpack”.</p>';
    } else {
      var shown = results.slice(0, 14);
      searchPanel.innerHTML = '<span class="sp-head">' + results.length + (results.length === 1 ? ' RESULT' : ' RESULTS') +
        ' FOR “' + esc(query.toUpperCase()) + '”' + (results.length > shown.length ? ' · SHOWING FIRST ' + shown.length : '') + '</span>' +
        shown.map(function (e) {
          return '<button class="sp-item" type="button" data-open="' + e.open + '" data-search-open="1">' +
            '<span class="sp-kind">' + e.kind + '</span>' + esc(e.title) + '</button>';
        }).join('');
    }
    searchPanel.hidden = false;
  }

  /* ---------------------------------------------------------------- global events */
  function focusablesIn(root) {
    return $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', root)
      .filter(function (el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); });
  }

  function vote(id) {
    var ok = D.poll.options.some(function (o) { return o.id === id; });
    if (!ok) { return; }
    if (sget(K.poll, null)) { return; }
    sset(K.poll, id);
    renderPoll();
    toast('VOTE COUNTED — THANKS');
    var first = $('#pollOpts .poll-opt');
    if (first && typeof first.focus === 'function') { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  function resetPoll() {
    sdel(K.poll);
    renderPoll();
    toast('VOTE RESET — VOTE AGAIN');
    var first = $('#pollOpts .poll-opt');
    if (first && typeof first.focus === 'function') { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) { return; }

      var scrollEl = t.closest('[data-scroll]');
      if (scrollEl) {
        var href = scrollEl.getAttribute('href') || '';
        if (href.charAt(0) === '#') { e.preventDefault(); }
        hideSearch();
        if (state.modalOpen) { closeModal(); }
        if (href.length > 1) { scrollToId(href.slice(1)); }
        return;
      }

      var openEl = t.closest('[data-open]');
      if (openEl) {
        e.preventDefault();
        hideSearch();
        openModal(openEl.getAttribute('data-open'));
        return;
      }

      var closeEl = t.closest('[data-close]');
      if (closeEl) {
        e.preventDefault();
        closeModal();
        return;
      }

      var pollEl = t.closest('[data-poll]');
      if (pollEl) {
        e.preventDefault();
        vote(pollEl.getAttribute('data-poll'));
        return;
      }

      if (t.closest('#pollReset')) {
        e.preventDefault();
        resetPoll();
        return;
      }

      if (t.closest('#cartChip')) {
        openModal('cart');
      }
    });

    if (searchForm) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = (searchInput.value || '').trim();
        if (!q) { hideSearch(); toast('TYPE SOMETHING TO SEARCH'); return; }
        runSearch(q);
      });
    }
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var q = (searchInput.value || '').trim();
        if (q.length >= 2) { runSearch(q); } else { hideSearch(); }
      });
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          hideSearch();
        } else if (e.key === 'ArrowDown' && searchPanel && !searchPanel.hidden) {
          var first = $('.sp-item', searchPanel);
          if (first) { e.preventDefault(); first.focus(); }
        }
      });
    }
    if (searchPanel) {
      searchPanel.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { hideSearch(); if (searchInput) { searchInput.focus(); } return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') { return; }
        var items = $$('.sp-item', searchPanel);
        if (!items.length) { return; }
        var i = items.indexOf(document.activeElement);
        e.preventDefault();
        if (e.key === 'ArrowDown') {
          if (i < 0 || i === items.length - 1) { searchInput.focus(); } else { items[i + 1].focus(); }
        } else {
          if (i <= 0) { searchInput.focus(); } else { items[i - 1].focus(); }
        }
      });
    }

    document.addEventListener('pointerdown', function (e) {
      if (!searchPanel || searchPanel.hidden) { return; }
      var t = e.target;
      if (!t || !t.closest) { return; }
      if (t.closest('#searchPanel') || t.closest('#searchForm') || t.closest('#searchBtn')) { return; }
      hideSearch();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (state.modalOpen) { e.preventDefault(); closeModal(); return; }
        if (searchPanel && !searchPanel.hidden) { hideSearch(); }
        return;
      }
      if (!state.modalOpen) { return; }
      if (state.lbIndex !== null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        var tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') { return; }
        e.preventDefault();
        openLightbox(state.lbIndex + (e.key === 'ArrowRight' ? 1 : -1));
        return;
      }
      if (e.key === 'Tab' && modalWin) {
        var f = focusablesIn(modalWin);
        if (!f.length) { e.preventDefault(); try { modalWin.focus(); } catch (err) { /* ignore */ } return; }
        var first = f[0], last = f[f.length - 1], active = document.activeElement;
        var inside = modalWin.contains(active);
        if (e.shiftKey) {
          if (!inside || active === first || active === modalWin) { e.preventDefault(); last.focus(); }
        } else {
          if (!inside || active === last) { e.preventDefault(); first.focus(); }
        }
      }
    });
  }

  /* ---------------------------------------------------------- music player */
  var musicAudio = null;
  var musicIndex = -1;
  var musicPlaying = false;
  var musicSeeking = false;

  function musicTracks() { return (D && D.music) ? D.music : []; }

  function musicNowEl() { return $('#musicNow'); }
  function musicTimeEl() { return $('#musicTime'); }
  function musicFillEl() { return $('#musicFill'); }
  function musicListEl() { return $('#musicList'); }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function renderMusicList() {
    var list = musicListEl();
    if (!list) return;
    var tracks = musicTracks();
    list.innerHTML = tracks.map(function (t, i) {
      var active = i === musicIndex;
      return '<li class="music-item' + (active ? ' is-active' : '') + '" data-music="' + i + '" role="button" tabindex="0">' +
        '<span class="music-item-num">' + (i + 1) + '.</span>' +
        '<span class="music-item-name">' + esc(t.label) + '</span>' +
        '<span class="music-item-state">' + (active && musicPlaying ? '▶' : '') + '</span>' +
      '</li>';
    }).join('');
  }

  function syncMusicUI() {
    var tracks = musicTracks();
    var t = tracks[musicIndex];
    var now = musicNowEl();
    var time = musicTimeEl();
    var fill = musicFillEl();
    var btn = $('#musicPlay');
    if (now) now.textContent = t ? t.label : '— выбери трек —';
    if (btn) btn.textContent = musicPlaying ? '❚❚ PAUSE' : '► PLAY';
    var cur = (musicAudio && isFinite(musicAudio.currentTime)) ? musicAudio.currentTime : 0;
    var dur = (musicAudio && isFinite(musicAudio.duration) && musicAudio.duration > 0) ? musicAudio.duration : 30;
    if (time) time.textContent = fmtTime(cur) + ' / ' + fmtTime(dur);
    if (fill) fill.style.width = (dur > 0 ? Math.min(100, (cur / dur) * 100) : 0) + '%';
    renderMusicList();
  }

  function stopMusic(resetIndex) {
    if (musicAudio) {
      try { musicAudio.pause(); } catch (e) {}
    }
    musicPlaying = false;
    if (resetIndex) { musicIndex = -1; }
    syncMusicUI();
  }

  function loadMusic(index, autoplay) {
    var tracks = musicTracks();
    if (!tracks.length) return;
    if (index < 0) index = tracks.length - 1;
    if (index >= tracks.length) index = 0;
    musicIndex = index;
    var t = tracks[musicIndex];
    if (!musicAudio) {
      musicAudio = new Audio();
      musicAudio.preload = 'metadata';
      musicAudio.addEventListener('timeupdate', syncMusicUI);
      musicAudio.addEventListener('loadedmetadata', syncMusicUI);
      musicAudio.addEventListener('ended', function () { loadMusic(musicIndex + 1, true); });
      musicAudio.addEventListener('error', function () { musicPlaying = false; syncMusicUI(); showToast('Не удалось загрузить трек'); });
      musicAudio.addEventListener('play', function () { musicPlaying = true; syncMusicUI(); });
      musicAudio.addEventListener('pause', function () { musicPlaying = false; syncMusicUI(); });
    }
    var src = t.src;
    var abs = new URL(src, window.location.href).href;
    if (musicAudio.src !== abs) {
      musicAudio.src = src;
      musicAudio.currentTime = 0;
    }
    if (autoplay) {
      var p = musicAudio.play();
      if (p && typeof p.catch === 'function') p.catch(function () { musicPlaying = false; syncMusicUI(); });
    } else {
      syncMusicUI();
    }
  }

  function toggleMusic() {
    if (musicIndex < 0) { loadMusic(0, true); return; }
    if (!musicAudio) { loadMusic(musicIndex, true); return; }
    if (musicAudio.paused) {
      var p = musicAudio.play();
      if (p && typeof p.catch === 'function') p.catch(function () { musicPlaying = false; syncMusicUI(); });
    } else {
      musicAudio.pause();
    }
  }

  function bindMusic() {
    var list = musicListEl();
    if (list) {
      list.addEventListener('click', function (e) {
        var item = e.target && e.target.closest ? e.target.closest('[data-music]') : null;
        if (!item) return;
        var idx = parseInt(item.getAttribute('data-music'), 10);
        if (isNaN(idx)) return;
        if (idx === musicIndex && musicAudio && !musicAudio.paused) { musicAudio.pause(); }
        else { loadMusic(idx, true); }
      });
      list.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var item = e.target && e.target.closest ? e.target.closest('[data-music]') : null;
        if (!item) return;
        e.preventDefault();
        item.click();
      });
    }
    var prev = $('#musicPrev');
    var play = $('#musicPlay');
    var next = $('#musicNext');
    var mute = $('#musicMute');
    if (prev) prev.addEventListener('click', function () { loadMusic(musicIndex - 1, true); });
    if (next) next.addEventListener('click', function () { loadMusic(musicIndex + 1, true); });
    if (play) play.addEventListener('click', toggleMusic);
    if (mute) mute.addEventListener('click', function () {
      if (!musicAudio) return;
      musicAudio.muted = !musicAudio.muted;
      mute.textContent = musicAudio.muted ? 'UNMUTE' : 'MUTE';
    });
    renderMusicList();
    syncMusicUI();
  }

  /* ---------------------------------------------------------- inline radio */
  var inlineRadioAudio = null;
  var inlineRadioOn = false;
  var inlineRadioIndex = 0;

  function bindInlineRadio() {
    var btn = $('#inlineRadioToggle');
    var next = $('#inlineRadioNext');
    var st = $('#inlineRadioStatus');
    var now = $('#inlineRadioNow');
    var fill = $('#inlineRadioFill');
    if (!btn) return;
    var tracks = function(){ return (D && D.music) ? D.music : []; };

    function setStatus(txt){ if(st) st.textContent = txt; }
    function setNow(txt){ if(now) now.textContent = txt; }
    function updateFill(){
      if(!fill || !inlineRadioAudio || !isFinite(inlineRadioAudio.duration) || inlineRadioAudio.duration<=0){ if(fill) fill.style.width='0%'; return; }
      fill.style.width = Math.min(100, (inlineRadioAudio.currentTime/inlineRadioAudio.duration)*100) + '%';
    }
    function stop(){
      if(inlineRadioAudio){ try{ inlineRadioAudio.pause(); inlineRadioAudio.src=''; }catch(e){} inlineRadioAudio=null; }
      inlineRadioOn = false;
      btn.textContent = '▶ ВКЛЮЧИТЬ РАДИО';
      setStatus('РАДИО ВЫКЛ · 96 KBPS');
      setNow('Сейчас: —');
      if(fill) fill.style.width='0%';
    }
    function playIndex(i){
      var tr = tracks();
      if(!tr.length){ setNow('Сейчас: нет треков'); return; }
      if(i<0) i = tr.length-1;
      if(i>=tr.length) i = 0;
      inlineRadioIndex = i;
      if(inlineRadioAudio){ try{ inlineRadioAudio.pause(); }catch(e){} }
      inlineRadioAudio = new Audio(tr[i].src);
      inlineRadioAudio.preload = 'auto';
      inlineRadioAudio.addEventListener('timeupdate', updateFill);
      inlineRadioAudio.addEventListener('ended', function(){ if(inlineRadioOn) playIndex(inlineRadioIndex+1); });
      inlineRadioAudio.addEventListener('error', function(){ if(inlineRadioOn){ setNow('Сейчас: ошибка, переключаю...'); setTimeout(function(){ if(inlineRadioOn) playIndex(inlineRadioIndex+1); }, 800); } });
      setNow('Сейчас: ' + tr[i].label);
      setStatus('В ЭФИРЕ · 96 KBPS');
      btn.textContent = '■ ВЫКЛЮЧИТЬ';
      var p = inlineRadioAudio.play();
      if(p && typeof p.catch === 'function') p.catch(function(){ setStatus('Нажми ещё раз (браузер блокирует звук)'); });
    }
    btn.addEventListener('click', function(){
      if(inlineRadioOn){ stop(); return; }
      inlineRadioOn = true;
      var tr = tracks();
      var start = Math.floor(Math.random() * Math.max(1, tr.length));
      playIndex(start);
    });
    if(next) next.addEventListener('click', function(){
      if(!inlineRadioOn){ inlineRadioOn = true; playIndex(0); return; }
      playIndex(inlineRadioIndex+1);
    });
  }

  /* ---------------------------------------------------------------- init */
  function init() {
    fitMast();
    renderFeatures();
    renderGallery();
    renderPoll();
    renderScores();
    renderBoardList();
    renderChart();
    renderCredits();
    initHits();
    updateCartChip();
    buildSearchIndex();
    bindEvents();
    bindMusic();
    bindInlineRadio();

    window.addEventListener('resize', fitMast);
    window.addEventListener('orientationchange', fitMast);
    window.addEventListener('load', fitMast);
    if (window.ResizeObserver) {
      try { new window.ResizeObserver(fitMast).observe(sheet); } catch (e) { /* ignore */ }
    }
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(fitMast).catch(function () { /* ignore */ });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
