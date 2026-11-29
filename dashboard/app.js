// Token Radar's plain dashboard. It reads window.RADAR (written beside dashboard/ by main.ts)
// and renders the ranked board, a filterable table, and a per-protocol detail drawer with the
// model's own inputs and the protocol's farm plan. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usdFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function formatUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usdFmt.format(n);
  }
  function formatPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function formatAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  // The model in one function: the page recomputes a row from the snapshot figures and checks the
  // number board.json carries, so the page's code and the board's data are visibly the same arithmetic.
  // radar-3: a token valuation in dollars. TVL at a stated launch multiple, with diminishing returns
  // to scale, an asymmetric growth factor, a maturity factor and a chain-breadth factor.
  function recomputeImplied(row, model) {
    var rawGrowth = row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d;
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
    var growthMult = growth >= 0 ? 1 + (growth / 100) * model.growth_weight_pos : 1 + (growth / 100) * model.growth_weight_neg;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var breadth = Math.min((row.chains || []).length, 6);
    var chainMult = 1 + model.chain_breadth_weight * breadth;
    var safeTvl = Math.max(1, row.tvl_usd);
    var base = safeTvl * model.token_ratio;
    var scale = Math.pow(safeTvl / model.reference_tvl_usd, model.tvl_alpha - 1);
    return Math.max(1, Math.round(base * scale * growthMult * maturity * chainMult));
  }

  function makeEl(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan is the same derivation main.ts writes to board.json: category, chains, TVL and age
  // decide the action, the capital, the hold and every cost and time. No name is special-cased.
  function primaryChain(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function stakeSize(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdWindow(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionText(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('liquidity manager') >= 0 || c.indexOf('farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('option') >= 0 || c.indexOf('basis trading') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('index') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('btc') >= 0 || c.indexOf('bitcoin') >= 0) return 'Hold $' + capital + ' of wrapped or restaked BTC through ' + name + ' on ' + chain + ' and keep the receipt.';
    if (c.indexOf('marketplace') >= 0 || c.indexOf('otc') >= 0) return 'List or match $' + capital + ' of size through ' + name + ' on ' + chain + ', and record the order reference.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Route $' + capital + ' of on-chain value through ' + name + ' on ' + chain + ' and retain the settlement record.';
    if (c.indexOf('privacy') >= 0) return 'Make one $' + capital + ' privacy-preserving transfer through ' + name + ' on ' + chain + ' and keep the proof hash.';
    if (c.indexOf('governance') >= 0 || c.indexOf('incentive') >= 0) return 'Connect the farm wallet to ' + name + ' on ' + chain + ', complete one eligible incentive action, and save the claim record.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function renderStep(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }
  function buildFarmPlan(p) {
    var chain = primaryChain(p);
    var capital = stakeSize(p);
    var hold = holdWindow(p.age_days);
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionText(p, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Record the wallet, dates, transaction hashes and position size in a local farm log before any withdrawal.', cost: 'nothing but the log', time: '10 minutes' },
      { text: 'Review the position after each weekly action; unwind only from the protocol\'s own published interface and keep the exit record.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' }
    ].map(renderStep);
  }

  function loadHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
  }
  function saveHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function orderedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function topBar() {
    return makeEl('header', { class: 'top' },
      makeEl('div', { class: 'brand' }, makeEl('span', { class: 'mark' }), makeEl('span', { class: 'brand-name', text: 'Token Radar' })),
      makeEl('div', { class: 'top-meta' },
        makeEl('span', { text: 'Snapshot ' + DATA.as_of }),
        makeEl('span', { text: 'DefiLlama protocol index' }),
        makeEl('span', { text: DATA.model_version + ' model' })
      )
    );
  }

  function intro() {
    return makeEl('section', { class: 'lede' },
      makeEl('div', null,
        makeEl('h1', { text: DATA.watchlist_size + ' watchlist protocols, ranked by implied value' }),
        makeEl('p', { text: 'The watchlist is the floor: every protocol with at least $' + Math.round(DATA.floor_usd / 1e6) + 'M of TVL and no token on record. The early radar adds ' + DATA.early_size + ' pre-token protocols below that floor. Implied value is a model, not a promise.' })
      ),
      makeEl('div', { class: 'facts' },
        makeEl('div', { class: 'fact' }, makeEl('span', { text: 'Watchlist covered' }), makeEl('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        makeEl('div', { class: 'fact' }, makeEl('span', { text: 'Pre-token rows scored' }), makeEl('b', { text: String(DATA.board_size) })),
        makeEl('div', { class: 'fact' }, makeEl('span', { text: 'Early rows below the floor' }), makeEl('b', { text: String(DATA.early_size) })),
        makeEl('div', { class: 'fact' }, makeEl('span', { text: 'Live-token protocols set aside' }), makeEl('b', { text: String(DATA.live_size) }))
      )
    );
  }

  function filterBar() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = makeEl('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; saveHash(); draw(); });
    var select = makeEl('select', { id: 'category', 'aria-label': 'Filter by category' },
      makeEl('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return makeEl('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; saveHash(); draw(); });
    var pre = makeEl('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token', onclick: function () { state.tab = 'pre-token'; draw(); } });
    var live = makeEl('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live token', onclick: function () { state.tab = 'live'; draw(); } });
    return makeEl('div', { class: 'controls' },
      makeEl('div', { class: 'field' }, makeEl('label', { for: 'q', text: 'Search' }), search),
      makeEl('div', { class: 'field' }, makeEl('label', { for: 'category', text: 'Category' }), select),
      makeEl('div', { class: 'field' }, makeEl('span', { class: 'sub', text: 'Token status' }), makeEl('div', { class: 'tabs' }, pre, live)),
      makeEl('span', { class: 'count', text: state.tab === 'pre-token' ? filteredRows().length + ' rows shown' : DATA.live.length + ' live-token protocols' })
    );
  }

  function sortButton(key, label) {
    return makeEl('th', { scope: 'col' },
      makeEl('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } draw(); } },
        label,
        state.sort === key ? makeEl('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardView() {
    var list = orderedRows(filteredRows());
    if (list.length === 0) {
      return makeEl('div', { class: 'panel' }, makeEl('div', { class: 'empty' },
        makeEl('h2', { text: 'No protocol matches that filter' }),
        makeEl('p', { text: 'Clear the search or pick another category to see the board again.' }),
        makeEl('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; saveHash(); draw(); } })
      ));
    }
    var max = list[0].implied_value_usd || 1;
    var tbody = makeEl('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : formatPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = makeEl('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { showDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showDetail(r.slug); } }
      },
        makeEl('td', { class: 'num', text: String(r.rank) }),
        makeEl('td', null, makeEl('div', { class: 'name' },
          makeEl('b', { text: r.name }),
          makeEl('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') })
        )),
        makeEl('td', { class: 'num', text: formatUsd(r.tvl_usd) }),
        makeEl('td', { class: 'num ' + growthClass, text: growth }),
        makeEl('td', { class: 'num', text: formatAge(r.age_days) }),
        makeEl('td', null, makeEl('div', { class: 'implied' },
          makeEl('div', { class: 'bar', 'aria-hidden': 'true' }, makeEl('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          makeEl('span', { class: 'num', text: formatUsd(r.implied_value_usd) })
        )),
        makeEl('td', null, makeEl('span', { class: 'status', text: 'no token' }))
      );
      tbody.appendChild(tr);
    });
    return makeEl('div', { class: 'panel' },
      makeEl('div', { class: 'table-wrap' },
        makeEl('table', null,
          makeEl('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. Select a row for its model and farm plan.' }),
          makeEl('thead', null, makeEl('tr', null,
            sortButton('implied', 'Rank'),
            sortButton('name', 'Protocol'),
            sortButton('tvl', 'TVL'),
            sortButton('growth', '7d'),
            sortButton('age', 'Age'),
            sortButton('implied', 'Implied value'),
            makeEl('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    );
  }

  function liveView() {
    var tbody = makeEl('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(makeEl('tr', null,
        makeEl('td', { class: 'num', text: 'live' }),
        makeEl('td', null, makeEl('div', { class: 'name' }, makeEl('b', { text: r.name }), makeEl('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        makeEl('td', { class: 'num', text: formatUsd(r.tvl_usd) }),
        makeEl('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: formatPct(r.change_7d) }),
        makeEl('td', { class: 'num', text: formatUsd(r.mcap_usd) }),
        makeEl('td', null, makeEl('span', { class: 'status', text: 'already trades' }))
      ));
    });
    return makeEl('div', { class: 'panel' },
      makeEl('div', { class: 'table-wrap' },
        makeEl('table', null,
          makeEl('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking.' }),
          makeEl('thead', null, makeEl('tr', null, makeEl('th', { scope: 'col', text: 'Status' }), makeEl('th', { scope: 'col', text: 'Protocol' }), makeEl('th', { scope: 'col', text: 'TVL' }), makeEl('th', { scope: 'col', text: '7d' }), makeEl('th', { scope: 'col', text: 'Market cap' }), makeEl('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function modelNote() {
    var m = DATA.model;
    return makeEl('section', { class: 'panel model' },
      makeEl('h2', { text: 'How implied value is computed' }),
      makeEl('p', { class: 'sub', text: 'Every row is scored by one function of the snapshot figures. No protocol name is special-cased, and no row is hand-picked.' }),
      makeEl('div', { class: 'formula' },
        'implied = round(tvl_usd x ' + m.token_ratio + ' x (tvl_usd / ' + m.reference_tvl_usd + ') ^ ' + (m.tvl_alpha - 1) + ' x growth x maturity x chain breadth)'
      ),
      makeEl('p', { class: 'sub', text: 'TVL, seven-day growth, chain count and listing age come from the snapshot. A token is valued at ' + Math.round(m.token_ratio * 100) + '% of TVL at the reference scale, with diminishing returns above it, so TVL leads the ranking without deciding it alone. Growth is clamped to the model bounds and a falling protocol is penalised twice as hard as a rising one is rewarded; missing growth uses a neutral zero; missing age uses ' + m.unknown_age_days + ' days. The early radar keeps pre-token protocols below the watchlist floor, and live-token protocols are set aside with their market caps shown.' })
    );
  }

  var dialog = makeEl('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; saveHash(); });

  function showDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    saveHash();
    dialog.textContent = '';
    var steps = buildFarmPlan(row);
    dialog.appendChild(makeEl('div', { class: 'detail-head' },
      makeEl('div', null,
        makeEl('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size }),
        makeEl('h2', { id: 'detail-title', text: row.name }),
        makeEl('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      makeEl('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    dialog.appendChild(makeEl('section', { class: 'detail-section' },
      makeEl('h3', { text: 'Implied value' }),
      makeEl('div', { class: 'equation' },
        makeEl('div', null, makeEl('span', { text: 'TVL' }), makeEl('b', { class: 'num', text: formatUsd(row.tvl_usd) })),
        makeEl('div', null, makeEl('span', { text: 'Seven-day growth' }), makeEl('b', { class: 'num', text: formatPct(row.change_7d) })),
        makeEl('div', null, makeEl('span', { text: 'Age with no token' }), makeEl('b', { class: 'num', text: formatAge(row.age_days) })),
        makeEl('div', null, makeEl('span', { text: 'Growth multiplier' }), makeEl('b', { class: 'num', text: String(row.growth_multiplier) })),
        makeEl('div', null, makeEl('span', { text: 'Maturity multiplier' }), makeEl('b', { class: 'num', text: String(row.maturity_multiplier) })),
        makeEl('div', null, makeEl('span', { text: 'Chain breadth multiplier' }), makeEl('b', { class: 'num', text: String(row.chain_multiplier) })),
        makeEl('div', null, makeEl('span', { text: 'Implied value' }), makeEl('b', { class: 'num', text: formatUsd(row.implied_value_usd) }))
      ),
      makeEl('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the same function scores every protocol. The page recomputes this row as ' + formatUsd(recomputeImplied(row, DATA.model)) + (recomputeImplied(row, DATA.model) === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price.' })
    ));
    dialog.appendChild(makeEl('section', { class: 'detail-section' },
      makeEl('h3', { text: 'Farm plan' }),
      makeEl('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return makeEl('li', null, makeEl('b', { text: action }), makeEl('span', { class: 'cost', text: tail }));
      }))
    ));
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function draw() {
    app.textContent = '';
    var shell = makeEl('div', { class: 'shell' });
    shell.appendChild(topBar());
    shell.appendChild(intro());
    shell.appendChild(filterBar());
    shell.appendChild(state.tab === 'pre-token' ? boardView() : liveView());
    if (state.tab === 'pre-token') shell.appendChild(modelNote());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) showDetail(state.selected);
  }

  loadHash();
  draw();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && dialog.open) dialog.close();
  });
})();
