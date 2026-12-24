/* PRESSRA — shared app logic: data, header, footer, search, helpers */
(function () {
  'use strict';

  var MAX_AGE_DAYS = 45; // drop old archive items from feeds

  var CATEGORIES = ['World', 'Business', 'Technology', 'Science', 'Climate', 'Health', 'Culture', 'Sports', 'Travel', 'Lifestyle'];

  var CATEGORY_INFO = {
    World:      { slug: 'world',      blurb: 'Reporting from every continent on the events and decisions shaping our time.' },
    Business:   { slug: 'business',   blurb: 'Markets, companies, the economy and the people moving them.' },
    Technology: { slug: 'technology', blurb: 'The products, ideas and shifts rewiring how we live and work.' },
    Science:    { slug: 'science',    blurb: 'Discoveries, research and the questions they open.' },
    Climate:    { slug: 'climate',    blurb: 'The changing planet, the policies and the people responding.' },
    Health:     { slug: 'health',     blurb: 'Medicine, public health and the science of well-being.' },
    Culture:    { slug: 'culture',    blurb: 'Books, film, music, art and the ideas shaping taste.' },
    Sports:     { slug: 'sports',     blurb: 'Results, rivalries and the stories behind the scoreboard.' },
    Travel:     { slug: 'travel',     blurb: 'Places, journeys and practical advice for seeing the world.' },
    Lifestyle:  { slug: 'lifestyle',  blurb: 'Style, design and modern living.' }
  };

  var SOURCES = [
    { name: 'The New York Times', short: 'NYT', url: 'https://www.nytimes.com' },
    { name: 'BBC News', short: 'BBC', url: 'https://www.bbc.com/news' },
    { name: 'BBC Sport', short: 'BBC Sport', url: 'https://www.bbc.com/sport' },
    { name: 'France 24', short: 'France 24', url: 'https://www.france24.com/en/' },
    { name: 'Sky News', short: 'Sky News', url: 'https://news.sky.com' },
    { name: 'CBS News', short: 'CBS News', url: 'https://www.cbsnews.com' }
  ];

  var _articles = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function all() {
    if (_articles) return _articles;
    var raw = (window.PRESSRA_ARTICLES || []).slice();
    raw.sort(function (a, b) { return new Date(b.published) - new Date(a.published); });
    if (!raw.length) { _articles = []; return _articles; }
    var newest = new Date(raw[0].published).getTime();
    var cutoff = MAX_AGE_DAYS * 24 * 3600 * 1000;
    _articles = raw.filter(function (a) { return newest - new Date(a.published).getTime() <= cutoff; });
    return _articles;
  }

  function byId(id) {
    var list = all();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function byCategory(cat, n) {
    var out = all().filter(function (a) { return a.category === cat; });
    return n ? out.slice(0, n) : out;
  }

  function bySource(src, n) {
    var out = all().filter(function (a) { return a.source === src; });
    return n ? out.slice(0, n) : out;
  }

  function latest(n, excludeId) {
    return all().filter(function (a) { return a.id !== excludeId; }).slice(0, n);
  }

  function topics() {
    var counts = {};
    all().forEach(function (a) {
      (a.topics || []).forEach(function (t) {
        if (CATEGORIES.indexOf(t) !== -1) return;
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    return Object.keys(counts).map(function (k) { return { name: k, count: counts[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); });
  }

  function categorySlug(name) { return (CATEGORY_INFO[name] || {}).slug || String(name || '').toLowerCase(); }
  function categoryFromSlug(slug) {
    for (var k in CATEGORY_INFO) if (CATEGORY_INFO[k].slug === slug) return k;
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].toLowerCase() === String(slug).toLowerCase()) return CATEGORIES[i];
    return null;
  }

  function search(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return all();
    var words = q.split(/\s+/).filter(Boolean);
    return all().filter(function (a) {
      var hay = (a.title + ' ' + a.summary + ' ' + a.category + ' ' + a.source + ' ' + (a.topics || []).join(' ') + ' ' + (a.creator || '')).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
  }

  function related(a, n) {
    n = n || 6;
    var list = all().filter(function (x) { return x.id !== a.id; });
    var own = (a.topics || []).filter(function (t) { return CATEGORIES.indexOf(t) === -1; });
    var scored = [];
    list.forEach(function (x) {
      var xTopics = (x.topics || []).filter(function (t) { return CATEGORIES.indexOf(t) === -1; });
      var shared = xTopics.filter(function (t) { return own.indexOf(t) !== -1; }).length;
      var s = shared * 4 + (x.category === a.category ? 1 : 0);
      if (s >= 2) scored.push({ x: x, s: s });
    });
    scored.sort(function (p, q) { return q.s - p.s || new Date(q.x.published) - new Date(p.x.published); });
    var out = scored.slice(0, n).map(function (o) { return o.x; });
    function add(cands) {
      for (var i = 0; i < cands.length && out.length < n; i++) {
        if (!out.some(function (o) { return o.id === cands[i].id; })) out.push(cands[i]);
      }
    }
    add(list.filter(function (x) { return x.category === a.category; }));
    add(list);
    return out.slice(0, n);
  }

  function topStories(n, excludeIds) {
    excludeIds = excludeIds || [];
    var seenCats = {};
    var pick = [];
    var list = all().filter(function (a) { return excludeIds.indexOf(a.id) === -1; });
    // first pass: one strong story per category (long summary = more substantial)
    CATEGORIES.forEach(function (c) {
      var c0 = list.filter(function (a) { return a.category === c && a.summary.length > 90; })[0];
      if (c0) { pick.push(c0); seenCats[c] = true; }
    });
    // second pass: newest remaining
    for (var i = 0; i < list.length && pick.length < n; i++) {
      if (excludeIds.indexOf(list[i].id) === -1 && !pick.some(function (p) { return p.id === list[i].id; })) pick.push(list[i]);
    }
    pick.sort(function (a, b) { return new Date(b.published) - new Date(a.published); });
    return pick.slice(0, n);
  }

  /* ---------- formatting ---------- */

  function timeAgo(iso) {
    var d = new Date(iso).getTime();
    var diff = Date.now() - d;
    if (diff < 0) diff = 0;
    var m = Math.floor(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var days = Math.floor(h / 24);
    if (days < 7) return days + (days === 1 ? ' day ago' : ' days ago');
    return formatDate(iso);
  }

  function formatDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  function formatDateShort(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function formatDateTime(iso) {
    var d = new Date(iso);
    var date = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    var time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return date + ' at ' + time;
  }

  function author(a) { return a.creator || a.source; }

  function articleUrl(a) { return 'article.html?id=' + encodeURIComponent(a.id); }
  function categoryUrl(cat) { return 'news.html?cat=' + encodeURIComponent(cat); }
  function topicUrl(t) { return 'news.html?topic=' + encodeURIComponent(t); }

  /* ---------- markup helpers ---------- */

  function kicker(a, cls) {
    return '<a class="kicker ' + (cls || '') + '" href="' + categoryUrl(a.category) + '">' + esc(a.category) + '</a>';
  }

  function metaLine(a) {
    return '<p class="meta"><span>' + esc(a.source) + '</span><i></i><time datetime="' + a.published + '">' + esc(timeAgo(a.published)) + '</time></p>';
  }

  function card(a, opts) {
    opts = opts || {};
    var size = opts.size ? ' card--' + opts.size : '';
    return '' +
      '<article class="card' + size + '">' +
        '<a class="card__media" href="' + articleUrl(a) + '" aria-label="' + esc(a.title) + '">' +
          '<img src="' + a.image + '" alt="' + esc(a.title) + '" loading="lazy" width="1200" height="800">' +
        '</a>' +
        '<div class="card__body">' +
          kicker(a) +
          '<h3 class="card__title"><a href="' + articleUrl(a) + '">' + esc(a.title) + '</a></h3>' +
          (opts.noSummary ? '' : '<p class="card__summary">' + esc(a.summary) + '</p>') +
          metaLine(a) +
        '</div>' +
      '</article>';
  }

  function listItem(a, opts) {
    opts = opts || {};
    return '' +
      '<li class="list-item' + (opts.thumb === false ? ' list-item--text' : '') + '">' +
        (opts.thumb === false ? '' :
          '<a class="list-item__thumb" href="' + articleUrl(a) + '" tabindex="-1" aria-hidden="true">' +
            '<img src="' + a.image + '" alt="" loading="lazy" width="1200" height="800">' +
          '</a>') +
        '<div class="list-item__body">' +
          kicker(a) +
          '<h3 class="list-item__title"><a href="' + articleUrl(a) + '">' + esc(a.title) + '</a></h3>' +
          metaLine(a) +
        '</div>' +
      '</li>';
  }

  /* ---------- header / footer ---------- */

  function navLinks(active) {
    return '<a href="index.html"' + (active === 'home' ? ' class="is-active"' : '') + '>Home</a>' +
      '<a href="news.html"' + (active === 'news' ? ' class="is-active"' : '') + '>All News</a>' +
      CATEGORIES.map(function (c) {
        var on = active === categorySlug(c) ? ' class="is-active"' : '';
        return '<a href="' + categoryUrl(c) + '"' + on + '>' + esc(c) + '</a>';
      }).join('');
  }

  function renderHeader(active) {
    var host = document.getElementById('site-header');
    if (!host) return;
    var latestList = latest(8);
    var tickerItems = latestList.map(function (a) {
      return '<a href="' + articleUrl(a) + '">' + esc(a.title) + '</a>';
    }).join('');
    var today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    host.innerHTML = '' +
      '<div class="utility">' +
        '<div class="container utility__inner">' +
          '<span class="utility__date">' + esc(today) + '</span>' +
          '<span class="utility__mid">Global Edition · Independent Journalism</span>' +
          '<div class="utility__links">' +
            '<a href="news.html">Today’s News</a>' +
            '<button type="button" id="search-open">Search</button>' +
            '<a class="utility__sub" href="index.html#newsletter">Subscribe</a>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<header class="masthead">' +
        '<div class="container masthead__bar">' +
          '<button class="hamburger" type="button" id="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav">' +
            '<span></span><span></span><span></span>' +
          '</button>' +
          '<a class="masthead__logo" href="index.html" aria-label="PRESSRA — home">Pressra</a>' +
          '<div class="masthead__tools">' +
            '<button class="tool-btn" type="button" id="search-toggle" aria-label="Search">' +
              '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '</button>' +
            '<a class="btn-sub" href="index.html#newsletter">Subscribe</a>' +
          '</div>' +
        '</div>' +
        '<nav class="sections container" id="section-nav" aria-label="Sections">' + navLinks(active) + '</nav>' +
      '</header>' +
      '<div class="ticker" aria-label="Latest headlines">' +
        '<div class="ticker__label"><span class="pulse"></span>Latest</div>' +
        '<div class="ticker__viewport">' +
          '<div class="ticker__track">' +
            '<div class="ticker__group">' + tickerItems + '</div>' +
            '<div class="ticker__group" aria-hidden="true">' + tickerItems + '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="drawer" id="mobile-nav" hidden>' +
        '<nav class="drawer__nav" aria-label="Mobile sections">' +
          '<a href="index.html">Home</a>' +
          '<a href="news.html">All News</a>' +
          CATEGORIES.map(function (c) {
            return '<a href="' + categoryUrl(c) + '">' + esc(c) + '</a>';
          }).join('') +
          '<a href="index.html#newsletter" class="drawer__sub">Subscribe to the Briefing</a>' +
        '</nav>' +
      '</div>' +
      '<div class="searchbox" id="searchbox" hidden>' +
        '<div class="container searchbox__inner">' +
          '<form class="searchbox__form" id="search-form" action="news.html" method="get" role="search">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input type="search" name="q" id="search-input" placeholder="Search stories, topics and sources…" autocomplete="off" aria-label="Search stories">' +
            '<button type="button" class="searchbox__close" id="search-close" aria-label="Close search">ESC</button>' +
          '</form>' +
          '<div class="searchbox__results" id="search-results"></div>' +
        '</div>' +
      '</div>';
  }

  function renderFooter() {
    var host = document.getElementById('site-footer');
    if (!host) return;
    host.innerHTML = '' +
      '<footer class="footer">' +
        '<div class="container footer__inner">' +
          '<div class="footer__brand">' +
            '<a class="footer__logo" href="index.html">Pressra</a>' +
            '<p>Independent perspective. Stories with substance.</p>' +
            '<p class="footer__note">PRESSRA is an editorial template. Headlines, summaries and photos belong to their original publishers.</p>' +
          '</div>' +
          '<div class="footer__cols">' +
            '<div><h4>Sections</h4><ul>' +
              CATEGORIES.map(function (c) { return '<li><a href="' + categoryUrl(c) + '">' + esc(c) + '</a></li>'; }).join('') +
            '</ul></div>' +
            '<div><h4>Explore</h4><ul>' +
              '<li><a href="news.html">All News</a></li>' +
              '<li><a href="news.html?time=today">Published Today</a></li>' +
              '<li><a href="news.html?sort=oldest">From the Archive</a></li>' +
              '<li><a href="index.html#topics-band">Browse Topics</a></li>' +
              '<li><a href="index.html#newsletter">Newsletter</a></li>' +
            '</ul></div>' +
            '<div><h4>Sources</h4><ul>' +
              SOURCES.map(function (s) {
                return '<li><a href="news.html?src=' + encodeURIComponent(s.name) + '">' + esc(s.name) + '</a></li>';
              }).join('') +
            '</ul></div>' +
          '</div>' +
        '</div>' +
        '<div class="container footer__bottom">' +
          '<span>© 2024 PRESSRA. All rights reserved.</span>' +
          '<span>Designed &amp; developed by Mahmoud Atya Kasem · 2024</span>' +
        '</div>' +
      '</footer>';
  }

  /* ---------- shared behaviours ---------- */

  function wireHeader() {
    var toggle = document.getElementById('menu-toggle');
    var drawer = document.getElementById('mobile-nav');
    if (toggle && drawer) {
      toggle.addEventListener('click', function () {
        var open = drawer.hidden;
        drawer.hidden = !open;
        toggle.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        document.body.classList.toggle('no-scroll', open);
      });
      drawer.addEventListener('click', function (e) {
        if (e.target.tagName === 'A') {
          drawer.hidden = true;
          toggle.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          document.body.classList.remove('no-scroll');
        }
      });
    }

    var box = document.getElementById('searchbox');
    var input = document.getElementById('search-input');
    var results = document.getElementById('search-results');
    function openSearch() {
      if (!box) return;
      box.hidden = false;
      document.body.classList.add('no-scroll');
      if (input) { input.value = ''; input.focus(); renderResults(''); }
    }
    function closeSearch() {
      if (!box) return;
      box.hidden = true;
      document.body.classList.remove('no-scroll');
    }
    function renderResults(q) {
      if (!results) return;
      q = (q || '').trim();
      if (!q) {
        results.innerHTML = '<p class="searchbox__hint">Popular topics</p><div class="chip-row">' +
          topics().slice(0, 10).map(function (t) {
            return '<a class="chip" href="news.html?topic=' + encodeURIComponent(t.name) + '">' + esc(t.name) + '</a>';
          }).join('') + '</div>';
        return;
      }
      var hits = search(q).slice(0, 6);
      if (!hits.length) {
        results.innerHTML = '<p class="searchbox__empty">No stories match “' + esc(q) + '”.</p>';
        return;
      }
      results.innerHTML = '<p class="searchbox__hint">' + search(q).length + ' stories match</p><ul class="searchbox__list">' +
        hits.map(function (a) {
          return '<li><a href="' + articleUrl(a) + '"><span class="searchbox__cat">' + esc(a.category) + '</span>' +
            '<strong>' + esc(a.title) + '</strong><small>' + esc(a.source) + ' · ' + esc(timeAgo(a.published)) + '</small></a></li>';
        }).join('') + '</ul>' +
        '<a class="searchbox__all" href="news.html?q=' + encodeURIComponent(q) + '">See all results →</a>';
    }
    ['search-open', 'search-toggle'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', openSearch);
    });
    var closeBtn = document.getElementById('search-close');
    if (closeBtn) closeBtn.addEventListener('click', closeSearch);
    if (input) {
      input.addEventListener('input', function () { renderResults(input.value); });
    }
    var form = document.getElementById('search-form');
    if (form) form.addEventListener('submit', function () { closeSearch(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box && !box.hidden) closeSearch();
    });
    var secNav = document.getElementById('section-nav');
    if (secNav) {
      // centre the active link in the scrollable sections bar
      var activeEl = secNav.querySelector('.is-active');
      if (activeEl && secNav.scrollWidth > secNav.clientWidth) {
        secNav.scrollLeft = activeEl.offsetLeft - secNav.clientWidth / 2 + activeEl.offsetWidth / 2;
      }
    }
  }

  function wireNewsletter() {
    var form = document.getElementById('newsletter-form');
    var note = document.getElementById('newsletter-note');
    if (!form || !note) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var value = (input && input.value || '').trim();
      var ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      note.classList.remove('is-error', 'is-success');
      if (!ok) {
        note.classList.add('is-error');
        note.textContent = 'Please enter a valid email address.';
        return;
      }
      note.classList.add('is-success');
      note.textContent = 'Thank you — you are on the list for the PRESSRA Briefing.';
      form.reset();
    });
  }

  function boot(active) {
    document.body.classList.add('motion-on');
    all();
    renderHeader(active);
    renderFooter();
    wireHeader();
    wireNewsletter();
  }

  window.PRESSRA = {
    CATEGORIES: CATEGORIES,
    CATEGORY_INFO: CATEGORY_INFO,
    SOURCES: SOURCES,
    esc: esc,
    all: all,
    byId: byId,
    byCategory: byCategory,
    bySource: bySource,
    latest: latest,
    topics: topics,
    categorySlug: categorySlug,
    categoryFromSlug: categoryFromSlug,
    search: search,
    related: related,
    topStories: topStories,
    timeAgo: timeAgo,
    formatDate: formatDate,
    formatDateShort: formatDateShort,
    formatDateTime: formatDateTime,
    author: author,
    articleUrl: articleUrl,
    categoryUrl: categoryUrl,
    topicUrl: topicUrl,
    kicker: kicker,
    metaLine: metaLine,
    card: card,
    listItem: listItem,
    boot: boot,
    wireNewsletter: wireNewsletter
  };
})();
