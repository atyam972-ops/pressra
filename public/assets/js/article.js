/* PRESSRA — single story page with related stories and topic links */
(function () {
  'use strict';
  var P = window.PRESSRA;
  var esc = P.esc;

  P.boot('news');

  var id = new URLSearchParams(location.search).get('id') || '';
  var a = P.byId(id);

  var crumbs = document.getElementById('crumbs');
  var story = document.getElementById('story');
  var rail = document.getElementById('story-rail');
  var relatedHost = document.getElementById('related');

  if (!a) {
    document.title = 'Story not found — PRESSRA';
    crumbs.innerHTML = '<a href="index.html">Home</a><span>/</span><span>Story not found</span>';
    story.innerHTML = '' +
      '<div class="notfound">' +
        '<p class="eyebrow">404</p>' +
        '<h1>We couldn’t find that story.</h1>' +
        '<p>It may have moved, or the link is incomplete. Browse the latest reporting instead.</p>' +
        '<a class="btn-dark" href="news.html">Browse all news</a>' +
      '</div>';
    rail.innerHTML = railBlock('Latest News', P.latest(6).map(function (x) { return P.listItem(x); }).join(''));
    relatedHost.innerHTML = '';
    return;
  }

  document.title = a.title + ' — ' + a.source + ' | PRESSRA';
  var descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) descMeta.setAttribute('content', a.summary);

  /* ---------- breadcrumbs ---------- */
  crumbs.innerHTML = '<a href="index.html">Home</a><span>/</span>' +
    '<a href="' + P.categoryUrl(a.category) + '">' + esc(a.category) + '</a><span>/</span>' +
    '<span class="crumbs__here">' + esc(a.title) + '</span>';

  /* ---------- body: split the summary into readable paragraphs ---------- */
  function paragraphs(text) {
    var sentences = text.split(/(?<=[.!?])\s+(?=[A-Z“"‘])/).filter(Boolean);
    if (sentences.length <= 1) return [text];
    var mid = Math.ceil(sentences.length / 2);
    return [sentences.slice(0, mid).join(' '), sentences.slice(mid).join(' ')];
  }
  var paras = paragraphs(a.summary);

  var shareUrl = encodeURIComponent(location.href);
  var shareTitle = encodeURIComponent(a.title);

  story.innerHTML = '' +
    '<header class="story__head">' +
      '<div class="story__kickers">' + P.kicker(a) +
        (a.topics || []).filter(function (t) { return t !== a.category && P.CATEGORIES.indexOf(t) === -1; }).slice(0, 2).map(function (t) {
          return '<a class="kicker kicker--muted" href="' + P.topicUrl(t) + '">' + esc(t) + '</a>';
        }).join('') +
      '</div>' +
      '<h1 class="story__title">' + esc(a.title) + '</h1>' +
      '<p class="story__standfirst">' + esc(a.summary) + '</p>' +
      '<div class="story__meta">' +
        '<div>' +
          '<p class="story__byline">' + (a.creator ? 'By ' + esc(a.creator) : 'From ' + esc(a.source)) + '</p>' +
          '<p class="story__pub"><a href="' + esc(a.link) + '" target="_blank" rel="noopener nofollow">' + esc(a.source) + '</a> · Published ' +
            '<time datetime="' + a.published + '">' + esc(P.formatDateTime(a.published)) + '</time> · ' + esc(P.timeAgo(a.published)) + '</p>' +
        '</div>' +
        '<div class="story__share">' +
          '<a class="share-btn" target="_blank" rel="noopener" aria-label="Share on X" href="https://twitter.com/intent/tweet?url=' + shareUrl + '&text=' + shareTitle + '">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M17.5 3h3.2l-7 8 8.2 10h-6.4l-5-6.2L4.6 21H1.4l7.5-8.6L1 3h6.6l4.6 5.7L17.5 3z"/></svg></a>' +
          '<a class="share-btn" target="_blank" rel="noopener" aria-label="Share on Facebook" href="https://www.facebook.com/sharer/sharer.php?u=' + shareUrl + '">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.6V14h2.8v8h3.1z"/></svg></a>' +
          '<a class="share-btn" target="_blank" rel="noopener" aria-label="Share on LinkedIn" href="https://www.linkedin.com/sharing/share-offsite/?url=' + shareUrl + '">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3V9zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.2 1.4-2.2 2.9V21h-4V9z"/></svg></a>' +
          '<button type="button" class="share-btn" id="copy-link" aria-label="Copy link">' +
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button>' +
        '</div>' +
      '</div>' +
    '</header>' +
    '<figure class="story__figure">' +
      '<img src="' + a.image + '" alt="' + esc(a.title) + '" width="1200" height="800">' +
      '<figcaption><span class="story__cap">' + esc(a.title) + '.</span> Photo: ' + esc(a.source) + '</figcaption>' +
    '</figure>' +
    '<div class="story__body">' +
      paras.map(function (p, i) { return '<p' + (i === 0 ? ' class="dropcap"' : '') + '>' + esc(p) + '</p>'; }).join('') +
      '<div class="story__source">' +
        '<div>' +
          '<p class="story__source-label">Full report</p>' +
          '<p>This story is summarized from reporting published by <strong>' + esc(a.source) + '</strong>. Read the complete article at the original source.</p>' +
        '</div>' +
        '<a class="btn-dark" href="' + esc(a.link) + '" target="_blank" rel="noopener nofollow">Read full story on ' + esc(a.source) + ' <span aria-hidden="true">↗</span></a>' +
      '</div>' +
      '<div class="story__topics">' +
        '<p class="filters__label">Topics in this story</p>' +
        '<div class="chip-row chip-row--wrap">' +
          (a.topics || []).map(function (t) {
            return '<a class="chip" href="' + P.topicUrl(t) + '">' + esc(t) + '</a>';
          }).join('') +
        '</div>' +
      '</div>' +
    '</div>';

  var copyBtn = document.getElementById('copy-link');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var done = function () {
        copyBtn.classList.add('is-done');
        copyBtn.setAttribute('aria-label', 'Link copied');
        setTimeout(function () { copyBtn.classList.remove('is-done'); copyBtn.setAttribute('aria-label', 'Copy link'); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(location.href).then(done, function () { fallbackCopy(); done(); });
      } else { fallbackCopy(); done(); }
    });
  }
  function fallbackCopy() {
    var t = document.createElement('textarea');
    t.value = location.href; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
  }

  /* ---------- sidebar ---------- */
  function railBlock(title, inner, linkHref, linkText) {
    return '<section class="rail-block">' +
      '<header class="rail-block__head"><h2>' + esc(title) + '</h2>' +
      (linkHref ? '<a href="' + linkHref + '">' + esc(linkText) + ' →</a>' : '') + '</header>' +
      '<ul class="rail-list">' + inner + '</ul></section>';
  }

  var moreInCat = P.byCategory(a.category).filter(function (x) { return x.id !== a.id; }).slice(0, 4);
  var latestSide = P.latest(5, a.id);
  rail.innerHTML =
    railBlock('More in ' + a.category, moreInCat.map(function (x) { return P.listItem(x); }).join(''), P.categoryUrl(a.category), 'See all') +
    railBlock('Latest News', latestSide.map(function (x) { return P.listItem(x, { thumb: false }); }).join(''), 'news.html', 'All news');

  /* ---------- related stories ---------- */
  var rel = P.related(a, 6);
  var sharedTopics = (a.topics || []).filter(function (t) { return P.CATEGORIES.indexOf(t) === -1; });
  relatedHost.innerHTML = '' +
    '<div class="container">' +
      '<header class="sec-head sec-head--row">' +
        '<div>' +
          '<p class="eyebrow">Keep reading</p>' +
          '<h2 id="related-title">Related Stories</h2>' +
          '<p class="sec-head__sub">' +
            (sharedTopics.length
              ? 'More reporting on ' + sharedTopics.slice(0, 3).map(function (t) { return esc(t); }).join(', ') + ' and the wider ' + esc(a.category) + ' story.'
              : 'More reporting from ' + esc(a.category) + '.') +
          '</p>' +
        '</div>' +
        '<a class="see-all" href="' + (sharedTopics.length ? P.topicUrl(sharedTopics[0]) : P.categoryUrl(a.category)) + '">' +
          'Follow ' + esc(sharedTopics[0] || a.category) + ' <span aria-hidden="true">→</span></a>' +
      '</header>' +
      '<div class="card-grid card-grid--3">' + rel.map(function (x) { return P.card(x, { noSummary: true }); }).join('') + '</div>' +
    '</div>';
})();
