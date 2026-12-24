/* PRESSRA — homepage rendering */
(function () {
  'use strict';
  var P = window.PRESSRA;
  var esc = P.esc;

  P.boot('home');

  var all = P.all();
  if (!all.length) return;

  /* ---------- Lead story ---------- */
  var lead = all.filter(function (a) { return a.summary.length > 110; })[0] || all[0];
  var leadHost = document.getElementById('lead-story');
  leadHost.innerHTML = '' +
    '<a class="lead__media" href="' + P.articleUrl(lead) + '">' +
      '<img src="' + lead.image + '" alt="' + esc(lead.title) + '" width="1200" height="800" fetchpriority="high">' +
    '</a>' +
    '<div class="lead__body">' +
      '<div class="lead__kickers">' + P.kicker(lead) + '<span class="lead__flag">Top Story</span></div>' +
      '<h1 class="lead__title"><a href="' + P.articleUrl(lead) + '">' + esc(lead.title) + '</a></h1>' +
      '<p class="lead__summary">' + esc(lead.summary) + '</p>' +
      '<p class="meta meta--lead"><span>By ' + esc(P.author(lead)) + '</span><i></i><span>' + esc(lead.source) + '</span><i></i><time datetime="' + lead.published + '">' + esc(P.timeAgo(lead.published)) + '</time></p>' +
    '</div>';

  /* ---------- Latest rail ---------- */
  var railHost = document.getElementById('latest-rail');
  railHost.innerHTML = P.latest(7, lead.id).map(function (a) {
    return '<li><a href="' + P.articleUrl(a) + '">' +
      '<time datetime="' + a.published + '">' + esc(P.timeAgo(a.published)) + '</time>' +
      '<strong>' + esc(a.title) + '</strong>' +
      '<span>' + esc(a.category) + ' · ' + esc(a.source) + '</span>' +
      '</a></li>';
  }).join('');

  /* ---------- Top stories ---------- */
  var top = P.topStories(6, [lead.id]);
  document.getElementById('top-stories-grid').innerHTML = top.map(function (a) {
    return P.card(a, { size: 'md' });
  }).join('');

  /* ---------- Category sections ---------- */
  var sectionsHost = document.getElementById('category-sections');
  var html = '';
  P.CATEGORIES.forEach(function (cat, idx) {
    var items = P.byCategory(cat, 7);
    if (items.length < 3) return;
    var info = P.CATEGORY_INFO[cat];
    var main = items.filter(function (a) { return a.summary.length > 80; })[0] || items[0];
    var side = items.filter(function (a) { return a.id !== main.id; }).slice(0, 4);
    var alt = idx % 2 === 1;
    var reverse = idx % 3 === 1;
    html += '' +
      '<section class="cat-section' + (alt ? ' cat-section--alt' : '') + '" id="' + info.slug + '" aria-labelledby="sec-' + info.slug + '">' +
        '<div class="container">' +
          '<header class="sec-head sec-head--row">' +
            '<div>' +
              '<p class="eyebrow">' + esc(cat) + '</p>' +
              '<h2 id="sec-' + info.slug + '">' + esc(cat) + '</h2>' +
              '<p class="sec-head__sub">' + esc(info.blurb) + '</p>' +
            '</div>' +
            '<a class="see-all" href="' + P.categoryUrl(cat) + '">See all ' + P.byCategory(cat).length + ' stories <span aria-hidden="true">→</span></a>' +
          '</header>' +
          '<div class="cat-grid' + (reverse ? ' cat-grid--reverse' : '') + '">' +
            '<article class="feature-card">' +
              '<a class="feature-card__media" href="' + P.articleUrl(main) + '">' +
                '<img src="' + main.image + '" alt="' + esc(main.title) + '" loading="lazy" width="1200" height="800">' +
              '</a>' +
              '<h3 class="feature-card__title"><a href="' + P.articleUrl(main) + '">' + esc(main.title) + '</a></h3>' +
              '<p class="feature-card__summary">' + esc(main.summary) + '</p>' +
              P.metaLine(main) +
            '</article>' +
            '<ul class="cat-side">' + side.map(function (a) { return P.listItem(a); }).join('') + '</ul>' +
          '</div>' +
        '</div>' +
      '</section>';
  });
  sectionsHost.innerHTML = html;

  /* ---------- Topics ---------- */
  var cloud = document.getElementById('topic-cloud');
  if (cloud) {
    cloud.innerHTML = P.topics().slice(0, 28).map(function (t) {
      return '<a class="chip" href="' + P.topicUrl(t.name) + '">' + esc(t.name) + '<span>' + t.count + '</span></a>';
    }).join('');
  }

  /* ---------- Most read ---------- */
  var mostSeen = {};
  var most = [];
  P.CATEGORIES.forEach(function (c) {
    if (most.length >= 5) return;
    var a = P.byCategory(c).filter(function (x) { return x.id !== lead.id && x.summary.length > 100 && !mostSeen[x.id]; })[0];
    if (a) { most.push(a); mostSeen[a.id] = true; }
  });
  all.forEach(function (a) {
    if (most.length < 5 && !mostSeen[a.id] && a.id !== lead.id) { most.push(a); mostSeen[a.id] = true; }
  });
  document.getElementById('mostread').innerHTML = most.map(function (a, i) {
    return '<li><a href="' + P.articleUrl(a) + '">' +
      '<span class="mostread__num">' + String(i + 1).padStart(2, '0') + '</span>' +
      '<span class="mostread__body"><strong>' + esc(a.title) + '</strong>' +
      '<small>' + esc(a.category) + ' · ' + esc(a.source) + ' · ' + esc(P.timeAgo(a.published)) + '</small></span>' +
      '</a></li>';
  }).join('');

  /* ---------- Editors' picks ---------- */
  var picks = [];
  var usedCats = {};
  all.forEach(function (a) {
    if (picks.length >= 4) return;
    if (usedCats[a.category] || mostSeen[a.id] || a.id === lead.id || a.summary.length < 130) return;
    // prefer stories that carry at least one real topic
    var realTopics = (a.topics || []).filter(function (t) { return P.CATEGORIES.indexOf(t) === -1; });
    if (!realTopics.length) return;
    picks.push(a);
    usedCats[a.category] = true;
  });
  document.getElementById('picks').innerHTML = picks.map(function (a) {
    return '' +
      '<article class="pick">' +
        '<a class="pick__media" href="' + P.articleUrl(a) + '">' +
          '<img src="' + a.image + '" alt="' + esc(a.title) + '" loading="lazy" width="1200" height="800">' +
        '</a>' +
        '<div class="pick__body">' +
          P.kicker(a) +
          '<h3><a href="' + P.articleUrl(a) + '">' + esc(a.title) + '</a></h3>' +
          P.metaLine(a) +
        '</div>' +
      '</article>';
  }).join('');
})();
