/* PRESSRA — archive page: filters, search, topic chips, pagination */
(function () {
  'use strict';
  var P = window.PRESSRA;
  var esc = P.esc;
  var PAGE = 12;

  P.boot('news');

  /* ---------- state from URL ---------- */
  var params = new URLSearchParams(location.search);
  var state = {
    q: params.get('q') || '',
    cat: P.categoryFromSlug(params.get('cat') || params.get('category')) || '',
    topics: (params.get('topic') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    time: params.get('time') || 'any',
    src: params.get('src') || '',
    sort: params.get('sort') || 'newest',
    limit: PAGE,
    showAllTopics: false
  };
  if (['any', 'today', '7d', '30d'].indexOf(state.time) === -1) state.time = 'any';
  if (['newest', 'oldest', 'source'].indexOf(state.sort) === -1) state.sort = 'newest';

  var all = P.all();
  var el = {
    q: document.getElementById('f-q'),
    cats: document.getElementById('f-cats'),
    topics: document.getElementById('f-topics'),
    moreTopics: document.getElementById('more-topics'),
    time: document.getElementById('f-time'),
    source: document.getElementById('f-source'),
    sort: document.getElementById('f-sort'),
    clear: document.getElementById('f-clear'),
    pills: document.getElementById('active-filters'),
    grid: document.getElementById('archive-grid'),
    empty: document.getElementById('archive-empty'),
    emptyClear: document.getElementById('empty-clear'),
    count: document.getElementById('result-count'),
    title: document.getElementById('archive-title'),
    loadMore: document.getElementById('load-more'),
    loadNote: document.getElementById('load-note')
  };

  el.q.value = state.q;
  el.time.value = state.time;
  el.sort.value = state.sort;

  /* ---------- sources select ---------- */
  var sourceCounts = {};
  all.forEach(function (a) { sourceCounts[a.source] = (sourceCounts[a.source] || 0) + 1; });
  P.SOURCES.forEach(function (s) {
    if (!sourceCounts[s.name]) return;
    var o = document.createElement('option');
    o.value = s.name;
    o.textContent = s.name + ' (' + sourceCounts[s.name] + ')';
    el.source.appendChild(o);
  });
  if (state.src && !sourceCounts[state.src]) state.src = '';
  el.source.value = state.src;

  /* ---------- filter chip builders ---------- */
  function catCount(c) {
    return c ? all.filter(function (a) { return a.category === c; }).length : all.length;
  }

  function renderCats() {
    var html = '<button type="button" class="chip' + (!state.cat ? ' is-active' : '') + '" data-cat="">All<span>' + all.length + '</span></button>';
    P.CATEGORIES.forEach(function (c) {
      html += '<button type="button" class="chip' + (state.cat === c ? ' is-active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '<span>' + catCount(c) + '</span></button>';
    });
    el.cats.innerHTML = html;
  }

  var allTopics = P.topics();
  function renderTopics() {
    var list = state.showAllTopics ? allTopics : allTopics.slice(0, 16);
    el.topics.innerHTML = list.map(function (t) {
      var on = state.topics.indexOf(t.name) !== -1;
      return '<button type="button" class="chip' + (on ? ' is-active' : '') + '" data-topic="' + esc(t.name) + '" aria-pressed="' + on + '">' + esc(t.name) + '<span>' + t.count + '</span></button>';
    }).join('');
    el.moreTopics.hidden = allTopics.length <= 16;
    el.moreTopics.textContent = state.showAllTopics ? 'Show fewer topics' : 'Show all ' + allTopics.length + ' topics';
    el.moreTopics.setAttribute('aria-expanded', String(state.showAllTopics));
  }

  /* ---------- filtering ---------- */
  function matchesTime(a) {
    if (state.time === 'any') return true;
    var newest = new Date(all[0].published).getTime();
    var ref = Math.max(Date.now(), newest);
    var t = new Date(a.published).getTime();
    if (state.time === 'today') return ref - t <= 24 * 3600 * 1000;
    if (state.time === '7d') return ref - t <= 7 * 24 * 3600 * 1000;
    if (state.time === '30d') return ref - t <= 30 * 24 * 3600 * 1000;
    return true;
  }

  function filtered() {
    var list = state.q ? P.search(state.q) : all.slice();
    list = list.filter(function (a) {
      if (state.cat && a.category !== state.cat) return false;
      if (state.src && a.source !== state.src) return false;
      if (state.time !== 'any' && !matchesTime(a)) return false;
      if (state.topics.length) {
        var hit = state.topics.some(function (t) { return (a.topics || []).indexOf(t) !== -1; });
        if (!hit) return false;
      }
      return true;
    });
    if (state.sort === 'oldest') list.sort(function (a, b) { return new Date(a.published) - new Date(b.published); });
    else if (state.sort === 'source') list.sort(function (a, b) { return a.source.localeCompare(b.source) || new Date(b.published) - new Date(a.published); });
    else list.sort(function (a, b) { return new Date(b.published) - new Date(a.published); });
    return list;
  }

  function syncUrl() {
    var p = new URLSearchParams();
    if (state.cat) p.set('cat', state.cat);
    if (state.topics.length) p.set('topic', state.topics.join(','));
    if (state.q) p.set('q', state.q);
    if (state.time !== 'any') p.set('time', state.time);
    if (state.src) p.set('src', state.src);
    if (state.sort !== 'newest') p.set('sort', state.sort);
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }

  function renderPills() {
    var pills = [];
    if (state.cat) pills.push({ label: 'Section: ' + state.cat, type: 'cat' });
    state.topics.forEach(function (t) { pills.push({ label: 'Topic: ' + t, type: 'topic', value: t }); });
    if (state.src) pills.push({ label: 'Source: ' + state.src, type: 'src' });
    if (state.time !== 'any') {
      var names = { today: 'Today', '7d': 'Past 7 days', '30d': 'Past 30 days' };
      pills.push({ label: 'Published: ' + names[state.time], type: 'time' });
    }
    if (state.q) pills.push({ label: 'Search: “' + state.q + '”', type: 'q' });
    if (state.sort !== 'newest') pills.push({ label: 'Sorted: ' + (state.sort === 'oldest' ? 'Oldest first' : 'Source A–Z'), type: 'sort' });

    el.pills.innerHTML = pills.map(function (p) {
      return '<button type="button" class="pill" data-pill="' + p.type + '" data-value="' + esc(p.value || '') + '">' +
        esc(p.label) + ' <span aria-hidden="true">×</span><span class="sr-only">Remove filter</span></button>';
    }).join('');
    el.clear.hidden = pills.length === 0;
  }

  function render() {
    var list = filtered();
    renderCats();
    renderTopics();
    renderPills();
    syncUrl();

    // heading
    if (state.cat && !state.topics.length && !state.q && !state.src) {
      el.title.textContent = state.cat;
      document.title = state.cat + ' News — PRESSRA';
    } else if (state.topics.length === 1 && !state.cat && !state.q && !state.src) {
      el.title.textContent = state.topics[0];
      document.title = state.topics[0] + ' — PRESSRA';
    } else if (state.q && !state.cat && !state.topics.length) {
      el.title.textContent = 'Search: “' + state.q + '”';
      document.title = 'Search — PRESSRA';
    } else {
      el.title.textContent = 'All News';
      document.title = 'All News — PRESSRA';
    }

    el.count.textContent = list.length + (list.length === 1 ? ' story' : ' stories') +
      (state.cat ? ' in ' + state.cat : '') +
      (state.topics.length ? ' on ' + state.topics.join(', ') : '');

    var shown = list.slice(0, state.limit);
    el.grid.innerHTML = shown.map(function (a) { return P.card(a); }).join('');
    el.empty.hidden = list.length !== 0;
    el.loadMore.hidden = list.length <= state.limit;
    el.loadNote.textContent = list.length > state.limit
      ? 'Showing ' + shown.length + ' of ' + list.length + ' stories'
      : '';
  }

  /* ---------- events ---------- */
  var qTimer;
  el.q.addEventListener('input', function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () {
      state.q = el.q.value.trim();
      state.limit = PAGE;
      render();
    }, 140);
  });

  el.cats.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]');
    if (!b) return;
    var c = b.getAttribute('data-cat');
    state.cat = (c === state.cat) ? '' : c;
    state.limit = PAGE;
    render();
  });

  el.topics.addEventListener('click', function (e) {
    var b = e.target.closest('[data-topic]');
    if (!b) return;
    var t = b.getAttribute('data-topic');
    var i = state.topics.indexOf(t);
    if (i === -1) state.topics.push(t); else state.topics.splice(i, 1);
    state.limit = PAGE;
    render();
  });

  el.moreTopics.addEventListener('click', function () {
    state.showAllTopics = !state.showAllTopics;
    renderTopics();
  });

  el.time.addEventListener('change', function () { state.time = el.time.value; state.limit = PAGE; render(); });
  el.source.addEventListener('change', function () { state.src = el.source.value; state.limit = PAGE; render(); });
  el.sort.addEventListener('change', function () { state.sort = el.sort.value; state.limit = PAGE; render(); });

  el.pills.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pill]');
    if (!b) return;
    var type = b.getAttribute('data-pill');
    var value = b.getAttribute('data-value');
    if (type === 'cat') state.cat = '';
    if (type === 'topic') {
      var i = state.topics.indexOf(value);
      if (i !== -1) state.topics.splice(i, 1);
    }
    if (type === 'src') { state.src = ''; el.source.value = ''; }
    if (type === 'time') { state.time = 'any'; el.time.value = 'any'; }
    if (type === 'q') { state.q = ''; el.q.value = ''; }
    if (type === 'sort') { state.sort = 'newest'; el.sort.value = 'newest'; }
    state.limit = PAGE;
    render();
  });

  function clearAll() {
    state.q = ''; state.cat = ''; state.topics = []; state.time = 'any'; state.src = ''; state.sort = 'newest'; state.limit = PAGE;
    el.q.value = ''; el.time.value = 'any'; el.source.value = ''; el.sort.value = 'newest';
    render();
  }
  el.clear.addEventListener('click', clearAll);
  el.emptyClear.addEventListener('click', clearAll);

  el.loadMore.addEventListener('click', function () {
    state.limit += PAGE;
    render();
  });

  render();
})();
