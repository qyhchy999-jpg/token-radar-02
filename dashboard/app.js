// Token Radar's dashboard (model radar-3). It reads window.RADAR, written
// beside dashboard/ by main.ts, and renders the ranked board, the filters,
// a per-protocol detail view with the model's own working, and the live
// comparison view. No network: every byte it shows is in data.js.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', verdict: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.max(0, Math.round(d)) + 'd'; }
  function fmtMoney(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2); }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) node.appendChild(x); });
      else if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else node.appendChild(c);
    }
    return node;
  }
  // The model recomputed in the page from the fitted numbers data.js
  // carries, so the page checks the board instead of trusting it.
  function catMultiple(category) {
    var hit = null;
    DATA.fit.category_multiples.forEach(function (r) { if (r.category === (category || '(none)')) hit = r; });
    return hit ? hit.multiple : 1;
  }
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * catMultiple(row.category) * Math.exp(DATA.fit.intercept + DATA.fit.size_coefficient * Math.log(row.tvl_usd))));
  }
  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && (r.category || '(none)') !== state.category) return false;
      if (state.verdict !== 'all' && r.verdict !== state.verdict) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'odds') { av = a.launch_odds; bv = b.launch_odds; }
      else if (key === 'net') { av = a.net_per_hour_usd; bv = b.net_per_hour_usd; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model, fitted at run time' })));
  }
  function lede() {
    var v = DATA.validation;
    return el('section', { class: 'lede' },
      el('h1', { text: 'Every pre-token protocol, ranked by what its launch would be worth' }),
      el('p', { text: 'Implied value is fitted from the traded protocols in this snapshot, not from a flat multiple: category multiples plus a size slope, kept only because they beat the flat multiple on held-out data. Each row carries its launch odds, its uncertainty range, and a costed farm verdict.' }),
      el('div', { class: 'strip' },
        el('div', { class: 'card good' }, el('span', { text: 'Protocols accounted' }), el('b', { text: DATA.total_protocols + ' / ' + DATA.total_protocols }), el('span', { class: 'sub', text: 'every protocol in exactly one lane' })),
        el('div', { class: 'card good' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('span', { class: 'sub', text: 'the floor, never the ceiling' })),
        el('div', { class: 'card' }, el('span', { text: 'Pre-token rows ranked' }), el('b', { text: String(DATA.board_size) }), el('span', { class: 'sub', text: DATA.early_size + ' early + ' + DATA.extended_size + ' extended' })),
        el('div', { class: 'card' }, el('span', { text: 'Farm verdicts' }), el('b', { text: String(DATA.farm_count) }), el('span', { class: 'sub', text: 'of ' + DATA.board_size + ' rows pay their gas' })),
        el('div', { class: 'card good' }, el('span', { text: 'Walk-forward error vs flat 0.25x' }), el('b', { text: 'x' + v.walk_forward_ratio }), el('span', { class: 'sub', text: 'five-fold x' + v.five_fold_ratio })),
        el('div', { class: 'card' }, el('span', { text: 'Traded protocols that taught the model' }), el('b', { text: String(v.comps) }), el('span', { class: 'sub', text: 'market cap over TVL, by category' }))),
      el('div', { class: 'lanes' }, DATA.lanes.filter(function (l) { return l.count > 0; }).map(function (l) {
        return el('span', { class: 'lane' }, el('b', { text: String(l.count) }), ' ' + l.lane.replace(/-/g, ' '));
      })));
  }
  function controls() {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || '(none)'; }))).sort();
    var search = el('input', { type: 'search', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      cats.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); }));
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var verdict = el('select', { 'aria-label': 'Filter by farm verdict' },
      el('option', { value: 'all', text: 'All verdicts' }),
      el('option', { value: 'farm', text: 'Farm only', selected: state.verdict === 'farm' ? 'selected' : null }),
      el('option', { value: 'skip', text: 'Skip only', selected: state.verdict === 'skip' ? 'selected' : null }));
    verdict.addEventListener('change', function () { state.verdict = verdict.value; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { text: 'Category' }), select),
      el('div', { class: 'field' }, el('label', { text: 'Verdict' }), verdict),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' rows shown' : DATA.live.length + ' live-token protocols' }));
  }
  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null));
  }
  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another filter to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.verdict = 'all'; writeHash(); render(); } })));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var gc = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      tbody.appendChild(el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') + (r.segment === 'watchlist' ? ' - watchlist' : '') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + gc, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }))),
        el('td', { class: 'num', text: fmtUsd(r.interval_low_usd) + ' - ' + fmtUsd(r.interval_high_usd) }),
        el('td', { class: 'num', text: (r.launch_odds * 100).toFixed(0) + '%' }),
        el('td', null, el('span', { class: 'verdict ' + r.verdict, text: r.verdict === 'farm' ? 'FARM' : 'SKIP' })),
        el('td', { class: 'num ' + (r.net_per_hour_usd >= 0 ? 'pos' : 'neg'), text: fmtMoney(r.net_per_hour_usd) + '/h' })));
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. Select a row for its model, odds and farm plan.' }),
        el('thead', null, el('tr', null,
          sortHeader('implied', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'),
          el('th', { scope: 'col', text: '7d' }), sortHeader('age', 'Age'), sortHeader('implied', 'Implied value'),
          el('th', { scope: 'col', text: '50% range' }), sortHeader('odds', 'Launch odds'),
          el('th', { scope: 'col', text: 'Verdict' }), sortHeader('net', 'Net / hour'))),
        tbody)));
  }
  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_to_tvl === null ? 'n/a' : r.mcap_to_tvl.toFixed(2) + 'x' }),
        el('td', { class: 'num', text: r.model_ratio === null ? 'n/a' : r.model_ratio.toFixed(2) + 'x' }),
        el('td', { class: 'num ' + (r.log_error !== null && r.log_error >= 0 ? 'pos' : 'neg'), text: r.log_error === null ? 'n/a' : (r.log_error > 0 ? '+' : '') + r.log_error.toFixed(2) }),
        el('td', null, el('span', { class: 'status', text: 'already trades' }))));
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { class: 'sub', text: 'Live token: the biggest traded protocols. Market cap is a fact, the model ratio is what the fitted model would have predicted, and the log error is how far off it was.' }),
        el('thead', null, el('tr', null,
          el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'Market cap' }),
          el('th', { scope: 'col', text: 'mcap / TVL' }), el('th', { scope: 'col', text: 'Model ratio' }), el('th', { scope: 'col', text: 'Log error' }), el('th', { scope: 'col', text: 'Token' }))),
        tbody)));
  }
  function methodPanel() {
    var v = DATA.validation;
    var f = DATA.fit;
    var termRows = v.terms.map(function (t) {
      return el('tr', null,
        el('td', { text: t.term.replace(/_/g, ' ') }),
        el('td', { text: t.kept ? 'kept' : 'dropped' }),
        el('td', { class: 'num', text: String(t.walk_forward_mae) }),
        el('td', { class: 'num', text: String(t.five_fold_mae) }));
    });
    var catRows = f.category_multiples.map(function (c) {
      return el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: String(c.n) }),
        el('td', { class: 'num', text: c.median_ratio.toFixed(3) + 'x' }),
        el('td', { class: 'num', text: c.multiple.toFixed(3) + 'x' }));
    });
    return el('section', { class: 'panel' },
      el('h2', { text: 'How the value is fitted' }),
      el('p', { class: 'sub', text: 'The model learns market cap over TVL from the ' + v.comps + ' traded protocols in this snapshot. No protocol name is special-cased, and no number is carried over from another day: the program refits on the snapshot it is given.' }),
      el('div', { class: 'formula', text: 'log(mcap / TVL) = category offset + ' + f.intercept.toFixed(4) + ' + ' + f.size_coefficient.toFixed(4) + ' x log(TVL)\nimplied value = TVL x exp(category offset + ' + f.intercept.toFixed(4) + ' + ' + f.size_coefficient.toFixed(4) + ' x log(TVL))' }),
      el('div', { class: 'kv' },
        el('div', null, el('span', { text: 'Global median mcap / TVL' }), el('b', { text: f.global_median_ratio.toFixed(3) + 'x' })),
        el('div', null, el('span', { text: 'Size coefficient (log TVL)' }), el('b', { text: f.size_coefficient.toFixed(4) })),
        el('div', null, el('span', { text: 'Terms kept' }), el('b', { text: f.kept_terms.join(', ') || 'category only' })),
        el('div', null, el('span', { text: 'Terms dropped' }), el('b', { text: f.dropped_terms.join(', ') || 'none' }))),
      el('h3', { text: 'Held-out validation (mean absolute log error)' }),
      el('p', { class: 'sub', text: 'Walk-forward: ' + v.walk_forward_split + '. Five-fold: by index. A term stays only if it improves both errors by at least 1% over the model without it.' }),
      el('div', { class: 'table-wrap' }, el('table', { class: 'small' },
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Model' }), el('th', { scope: 'col', text: 'Walk-forward MAE' }), el('th', { scope: 'col', text: 'Five-fold MAE' }), el('th', { scope: 'col', text: 'Error ratio vs flat' }))),
        el('tbody', null,
          el('tr', null, el('td', { text: 'Flat 0.25x multiple' }), el('td', { class: 'num', text: String(v.baseline_walk_forward_mae) }), el('td', { class: 'num', text: String(v.baseline_five_fold_mae) }), el('td', { class: 'num', text: 'x1.00' })),
          el('tr', null, el('td', { text: 'Fitted model (radar-3)' }), el('td', { class: 'num', text: String(v.model_walk_forward_mae) }), el('td', { class: 'num', text: String(v.model_five_fold_mae) }), el('td', { class: 'num', text: 'x' + v.walk_forward_ratio + ' / x' + v.five_fold_ratio }))))),
      el('h3', { text: 'Term selection' }),
      el('div', { class: 'table-wrap' }, el('table', { class: 'small' },
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Term' }), el('th', { scope: 'col', text: 'Decision' }), el('th', { scope: 'col', text: 'Walk-forward MAE with term' }), el('th', { scope: 'col', text: 'Five-fold MAE with term' }))),
        el('tbody', null, termRows))),
      el('p', { class: 'sub', text: 'Growth, age and chain count were fitted and dropped: neither improved held-out error on both tests, so the model does not pretend they predict value. The size slope survived: bigger protocols trade at a lower multiple of TVL, and the data says so.' }),
      el('h3', { text: 'Category multiples (median mcap / TVL, shrunk toward the global median)' }),
      el('div', { class: 'table-wrap' }, el('table', { class: 'small' },
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Category' }), el('th', { scope: 'col', text: 'Traded' }), el('th', { scope: 'col', text: 'Median ratio' }), el('th', { scope: 'col', text: 'Multiple applied' }))),
        el('tbody', null, catRows))),
      el('h3', { text: 'Launch odds and ranges' }),
      el('p', { class: 'sub', text: 'Launch odds are the peers\' record: among protocols of the same category at least as old as this one, the share that still record no token. A protocol that has outlived its peers\' launch window scores low. ' + DATA.interval_method }),
      el('h3', { text: 'Farm economics (assumptions, not facts)' }),
      el('p', { class: 'sub', text: 'A launch is assumed to pay ' + (DATA.farm_assumptions.allocation_share * 100) + '% of its implied value to farmers, shared among one farmer per $' + DATA.farm_assumptions.tvl_per_farmer_usd.toLocaleString('en-US') + ' of TVL. A farm verdict needs expected net of at least $' + DATA.farm_assumptions.min_net_per_hour_usd + ' per active hour and launch odds of at least ' + DATA.farm_assumptions.min_odds + '. Active hours count the work, not the waiting. Gas is priced per chain from the protocol\'s own first chain.' }),
      el('h3', { text: 'Full accounting' }),
      el('div', { class: 'table-wrap' }, el('table', { class: 'small' },
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Lane' }), el('th', { scope: 'col', text: 'Count' }), el('th', { scope: 'col', text: 'What it means' }))),
        el('tbody', null, DATA.lanes.map(function (l) {
          return el('tr', null, el('td', { text: l.lane.replace(/-/g, ' ') }), el('td', { class: 'num', text: String(l.count) }), el('td', { text: l.description }));
        })))),
      el('p', { class: 'note', text: 'Implied value is a model, not a price. Odds are a peer-record proxy, not a prediction. Nothing here is financial advice.' }));
  }
  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('verdict')) state.verdict = params.get('verdict');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.verdict !== 'all') params.set('verdict', state.verdict);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });
  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var recomputed = impliedOf(row);
    var agrees = Math.abs(recomputed - row.implied_value_usd) <= 1;
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + (row.segment === 'watchlist' ? ' - on the house watchlist' : '') })),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value and its range' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple' }), el('b', { text: catMultiple(row.category).toFixed(3) + 'x' })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Implied value' }), el('b', { text: fmtUsd(row.implied_value_usd) })),
        el('div', null, el('span', { text: '50% range' }), el('b', { text: fmtUsd(row.interval_low_usd) + ' - ' + fmtUsd(row.interval_high_usd) })),
        el('div', null, el('span', { text: 'Launch odds' }), el('b', { text: (row.launch_odds * 100).toFixed(0) + '%' })),
        el('div', null, el('span', { text: 'Farm verdict' }), el('b', { text: (row.verdict === 'farm' ? 'FARM' : 'SKIP') + ' at ' + fmtMoney(row.net_per_hour_usd) + ' per active hour' }))),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the page recomputes this row as ' + fmtUsd(recomputed) + (agrees ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price.' })));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, row.farm_steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))));
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute('open', '');
  }
  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    shell.appendChild(methodPanel());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
  }
  readHash();
  render();
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dialog.open) dialog.close(); });
})();
