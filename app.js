(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'tipsplit.v1';
  const MAX_PEOPLE = 60;
  const MAX_CENTS = 99999999;   // $999,999.99
  const MAX_DIGITS = 8;
  const MAX_HUNDREDTHS = 9999;  // 99.99 hours
  const ROLES = ['bt', 'bb'];
  const LABEL = { bt: 'Bartender', bb: 'Barback' };

  // ---------- helpers ----------
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  function fmt(cents) { return usd.format(cents / 100); }
  function plain(cents) { return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function centsWord(n) { return n < 100 ? n + '¢' : fmt(n); }
  function fmtHrs(h) { return String(+(h / 100).toFixed(2)); }
  function clampCount(n) { return Math.max(0, Math.min(MAX_PEOPLE, n | 0)); }
  // Round a/b to the nearest whole number, halves up (a >= 0, b > 0). Exact integer math.
  function roundDiv(a, b) { return Math.floor((2 * a + b) / (2 * b)); }

  // A written amount ("1,200.50", "$1200", "45,50") -> cents. Used for pasted text.
  function parseCents(raw) {
    let s = String(raw || '').replace(/[^\d.,]/g, '');
    if (!/\d/.test(s)) return null;
    if (s.indexOf('.') === -1 && /,\d{1,2}$/.test(s)) s = s.replace(/,(\d{1,2})$/, '.$1');
    s = s.replace(/,/g, '');
    const m = s.match(/^(\d*)(?:\.(\d*))?/);
    const cents = parseInt(m[1] || '0', 10) * 100 + parseInt(((m[2] || '') + '00').slice(0, 2), 10);
    return Number.isFinite(cents) ? Math.min(cents, MAX_CENTS) : null;
  }

  // Hours: "6", "6.5", "6,5", "6:30" -> hundredths of an hour (650). Blank/invalid -> null.
  function parseHours(raw) {
    const s = String(raw || '').trim().replace(',', '.');
    if (!s) return null;
    let m = s.match(/^(\d{1,2}):(\d{1,2})$/);
    if (m) return Math.min(MAX_HUNDREDTHS, +m[1] * 100 + Math.round(+m[2] * 100 / 60));
    m = s.match(/^(\d*)(?:\.(\d*))?$/);
    if (!m || (!m[1] && !m[2])) return null;
    return Math.min(MAX_HUNDREDTHS, Math.round(parseFloat((m[1] || '0') + '.' + (m[2] || '0')) * 100));
  }

  /* The split.
     rows: [{ role: 'bt'|'bb', hrs: hundredths|null, fixed: cents|null }]
     Fixed people get exactly their amount. The rest (R) is split by weight:
       equal shares: bartender 1 hr, barback ½ hr
       hours worked: bartender = hours, barback = ½ × hours
     Per hour = R ÷ total weighted hours. Each payout is rounded to the cent.
     Weights are in 1/200ths of an hour so all math stays in whole numbers. */
  function computeFrom(pool, rows, mode) {
    rows = rows.map((r) => Object.assign({}, r));
    const out = { rows, pool, mode };
    if (!pool || !rows.length) return Object.assign(out, { empty: true });
    let fixedTot = 0, fixedCount = 0;
    rows.forEach((r) => { if (r.fixed != null) { fixedTot += r.fixed; fixedCount++; } });
    const R = pool - fixedTot;
    Object.assign(out, { fixedTot, fixedCount, R });
    if (R < 0) return Object.assign(out, { overFixed: true });
    let W = 0, missing = 0;
    rows.forEach((r) => {
      if (r.fixed != null) { r.w = 0; return; }
      if (mode === 'hours') { r.w = (r.hrs || 0) * (r.role === 'bt' ? 2 : 1); if (!r.hrs) missing++; }
      else r.w = r.role === 'bt' ? 200 : 100;
      W += r.w;
    });
    rows.forEach((r) => { r.pay = r.fixed != null ? r.fixed : (W ? roundDiv(R * r.w, W) : 0); });
    const paid = rows.reduce((a, r) => a + r.pay, 0);
    return Object.assign(out, {
      W, missing, paid, diff: pool - paid, unsplit: W === 0 ? R : 0,
      rate: W ? roundDiv(R * 200, W) : 0, exactRate: W ? (R * 200) % W === 0 : true,
      bbRate: W ? roundDiv(R * 100, W) : 0, exactBbRate: W ? (R * 100) % W === 0 : true,
    });
  }

  function roundingText(c) {
    if (c.unsplit > 0) return { cls: 'over', text: fmt(c.unsplit) + " isn't assigned to anyone yet (everyone has a fixed amount or no hours)." };
    if (c.diff === 0) return { cls: 'even', text: 'Splits evenly. Nothing left over.' };
    if (c.diff > 0) return { cls: 'over', text: centsWord(c.diff) + ' left over from rounding (not paid out)' };
    return { cls: 'short', text: centsWord(-c.diff) + ' short from rounding (payouts are ' + centsWord(-c.diff) + ' more than the pool)' };
  }

  // ---------- state (kept only in this phone's localStorage) ----------
  const blankPerson = () => ({ name: '', hours: '', fixed: null });
  let state = { poolCents: null, bt: 2, bb: 1, mode: 'shares', people: { bt: [], bb: [] }, detailsOn: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') {
      if (typeof s.poolCents === 'number') state.poolCents = Math.min(MAX_CENTS, Math.max(0, Math.round(s.poolCents)));
      else if (typeof s.pool === 'string') state.poolCents = parseCents(s.pool);   // older version
      ROLES.forEach((r) => { if (Number.isFinite(s[r])) state[r] = clampCount(s[r]); });
      if (s.mode === 'hours') state.mode = 'hours';
      state.detailsOn = !!(s.detailsOn || s.namesOn);
      ROLES.forEach((r) => {
        const src = (s.people && Array.isArray(s.people[r])) ? s.people[r]
          : (s.names && Array.isArray(s.names[r])) ? s.names[r].map((n) => ({ name: n })) : [];
        // Saved data is shared with any other page on this web address, so check every field.
        state.people[r] = src.slice(0, MAX_PEOPLE).map((p) => ({
          name: String((p && p.name) || '').slice(0, 40),
          hours: String((p && p.hours) || '').replace(/[^\d.,:]/g, '').slice(0, 5),
          fixed: (p && Number.isInteger(p.fixed) && p.fixed >= 0) ? Math.min(MAX_CENTS, p.fixed) : null,
        }));
      });
    }
  } catch (e) { /* private mode or bad data: start fresh */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
  function person(role, i) { if (!state.people[role][i]) state.people[role][i] = blankPerson(); return state.people[role][i]; }
  const nameOf = (role, i) => (person(role, i).name.trim()) || (LABEL[role] + ' ' + (i + 1));

  function compute() {
    const rows = [];
    ROLES.forEach((role) => {
      for (let i = 0; i < state[role]; i++) {
        const p = person(role, i);
        rows.push({ role, i, name: nameOf(role, i), hrs: state.mode === 'hours' ? parseHours(p.hours) : null, fixed: p.fixed });
      }
    });
    return computeFrom(state.poolCents, rows, state.mode);
  }

  // ---------- register-style money boxes: digits fill in from the cents ----------
  function moneyInput(input, get, set) {
    const show = () => { const c = get(); input.value = c == null ? '' : plain(c); };
    const toEnd = () => { const n = input.value.length; try { input.setSelectionRange(n, n); } catch (e) {} };
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS);
      set(digits ? Math.min(MAX_CENTS, parseInt(digits, 10)) : null);
      show(); toEnd();
    });
    input.addEventListener('paste', (e) => {
      const text = (e.clipboardData || window.clipboardData).getData('text');
      e.preventDefault();
      set(parseCents(text)); show(); toEnd();
    });
    input.addEventListener('focus', () => setTimeout(() => { if (input.selectionStart === input.selectionEnd) toEnd(); }, 0));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    show();
    return show;
  }

  // ---------- elements ----------
  const pool = $('pool'), btCount = $('btCount'), bbCount = $('bbCount');
  const showPool = moneyInput(pool, () => state.poolCents, (c) => { state.poolCents = c; save(); render(); });

  // When the pool entry is finished (keyboard Done/Enter, or tapping empty space), bring the two results
  // into view. Skip it when the tap that ended the entry landed on another control, so nothing moves under the thumb.
  let lastDown = { el: null, at: 0 };
  document.addEventListener('pointerdown', (e) => { lastDown = { el: e.target, at: performance.now() }; }, true);
  function revealResults() {
    if (!last) return;
    const top = $('rowBt').getBoundingClientRect().top, bottom = $('rowBb').getBoundingClientRect().bottom;
    if (top >= 0 && bottom <= innerHeight) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollBy({ top: $('rowBt').closest('.card').getBoundingClientRect().top - 12, behavior: reduce ? 'auto' : 'smooth' });
  }
  pool.addEventListener('blur', () => {
    const recent = performance.now() - lastDown.at < 400;
    if (recent && lastDown.el && lastDown.el.closest && lastDown.el.closest('button, input, label, a, dialog')) return;
    setTimeout(revealResults, 120); // let the on-screen keyboard close first
  });

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function syncRows(role) {
    const wrap = $(role + 'Names');
    const n = state[role];
    while (wrap.children.length > n) wrap.lastElementChild.remove();
    for (let i = wrap.children.length; i < n; i++) {
      const p = person(role, i);
      const label = LABEL[role] + ' ' + (i + 1);
      const row = el('div', 'person');
      row.innerHTML =
        '<div class="person-top"><span class="pnum">' + (i + 1) + '</span>' +
          '<input class="pname" type="text" autocomplete="off" autocapitalize="words" enterkeyhint="next" maxlength="40">' +
          '<b class="ppay num"></b></div>' +
        '<div class="person-sub">' +
          '<label class="mini hours-field"><span>Hours</span><input class="phours" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 6.5" maxlength="5"></label>' +
          '<label class="mini"><span>Fixed $</span><span class="affix"><i aria-hidden="true">$</i><input class="pfixed" type="text" inputmode="numeric" autocomplete="off" placeholder="0.00"></span></label>' +
        '</div>';
      const name = row.querySelector('.pname'), hours = row.querySelector('.phours'), fixed = row.querySelector('.pfixed');
      name.placeholder = label; name.setAttribute('aria-label', label + ' name'); name.value = p.name;
      hours.setAttribute('aria-label', label + ' hours'); hours.value = p.hours;
      fixed.setAttribute('aria-label', label + ' fixed amount in dollars');
      name.addEventListener('input', () => { p.name = name.value; save(); render(); });
      hours.addEventListener('input', () => {
        const clean = hours.value.replace(/[^\d.,:]/g, '');
        if (clean !== hours.value) hours.value = clean;
        p.hours = clean; save(); render();
      });
      [name, hours, fixed].forEach((f) => { f.setAttribute('enterkeyhint', 'next'); f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); nextField(f); } }); });
      moneyInput(fixed, () => p.fixed, (c) => { p.fixed = c; save(); render(); });
      wrap.appendChild(row);
    }
    $(role + 'NamesHead').hidden = n === 0;
  }
  // Keyboard "next" on a phone moves to the next person field; the last one closes the keyboard.
  function nextField(input) {
    const all = [...document.querySelectorAll('#namesWrap input')].filter((i) => i.offsetParent);
    const n = all[all.indexOf(input) + 1];
    if (n) n.focus(); else input.blur();
  }
  function rebuildRows() { ROLES.forEach((r) => { $(r + 'Names').innerHTML = ''; syncRows(r); }); }

  function updateDetails() {
    const forced = state.mode === 'hours';
    const open = forced || state.detailsOn;
    $('namesWrap').hidden = !open;
    const t = $('namesToggle');
    t.hidden = forced;
    t.setAttribute('aria-expanded', String(open));
    t.textContent = open ? 'Hide' : 'Add details';
    $('peopleOpt').textContent = forced ? '' : 'optional';
    $('peopleHelp').textContent = forced ? "Type each person's hours below." : 'Names, hours, or a fixed amount for anyone.';
  }

  let last = null; // last good result, for the payout list and sharing

  function roleSummary(c, role) {
    const rows = c.rows.filter((r) => r.role === role);
    const big = $(role === 'bt' ? 'rBt' : 'rBb');
    const row = $(role === 'bt' ? 'rowBt' : 'rowBb');
    const sub = $(role + 'Sub');
    let subText = rows.length + ' on shift';
    if (c.mode === 'hours') subText += ' · ' + fmtHrs(rows.reduce((a, r) => a + (r.fixed == null ? (r.hrs || 0) : 0), 0)) + ' hrs';
    row.classList.toggle('off', rows.length === 0);
    big.classList.remove('varies');
    if (!rows.length) { big.textContent = '—'; sub.textContent = 'none on shift'; return rows; }
    const pays = rows.map((r) => r.pay);
    const lo = Math.min.apply(null, pays), hi = Math.max.apply(null, pays);
    if (lo === hi) big.textContent = fmt(lo);
    else { big.textContent = fmt(lo) + ' – ' + fmt(hi); big.classList.add('varies'); subText += ' · amounts vary, see list'; }
    sub.textContent = subText;
    return rows;
  }

  function setDd(id, smallText, value) {
    const dd = $(id); dd.innerHTML = '';
    if (smallText) dd.appendChild(el('small', null, smallText));
    dd.append(value);
  }

  function render() {
    document.body.classList.toggle('mode-shares', state.mode === 'shares');
    document.querySelectorAll('.seg button').forEach((b) => { const on = b.dataset.mode === state.mode; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    $('modeHelp').textContent = state.mode === 'hours'
      ? 'Per hour = pool ÷ (bartender hours + ½ × barback hours). Barbacks earn half the hourly rate.'
      : 'Per hour = pool ÷ (bartenders + ½ × barbacks).';
    if (document.activeElement !== btCount) btCount.value = state.bt;
    if (document.activeElement !== bbCount) bbCount.value = state.bb;
    document.querySelectorAll('.step').forEach((b) => {
      const v = state[b.dataset.role], d = +b.dataset.delta;
      b.disabled = (d < 0 && v <= 0) || (d > 0 && v >= MAX_PEOPLE);
    });
    updateDetails();

    const c = compute();
    const hint = $('hint'), body = $('resultBody');
    let msg = '', bad = false;
    if (!c.pool) msg = 'Type the tip pool to see the split';
    else if (!c.rows.length) msg = 'Add at least one bartender or barback';
    else if (c.overFixed) { msg = 'Fixed amounts add up to ' + fmt(c.fixedTot) + ', which is more than the ' + fmt(c.pool) + ' pool. Lower a fixed amount.'; bad = true; }
    else if (c.mode === 'hours' && c.W === 0 && c.fixedCount === 0) msg = "Type each person's hours below";

    // per-person payout next to each row; flag empty hours once a split is showing
    ROLES.forEach((role) => {
      const wrap = $(role + 'Names');
      for (let i = 0; i < wrap.children.length; i++) {
        const r = !msg && c.rows.find((x) => x.role === role && x.i === i);
        wrap.children[i].querySelector('.ppay').textContent = r ? fmt(r.pay) : '';
        const h = wrap.children[i].querySelector('.phours');
        const flag = !!(r && isMissing(r));
        h.classList.toggle('missing', flag);
        if (flag) h.setAttribute('aria-invalid', 'true'); else h.removeAttribute('aria-invalid');
        const f = wrap.children[i].querySelector('.pfixed');
        const over = !!(c.overFixed && person(role, i).fixed != null);
        f.classList.toggle('over', over);
        if (over) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', 'hint'); }
        else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); }
      }
    });

    if (msg) {
      body.hidden = true; hint.hidden = false; hint.textContent = msg; hint.classList.toggle('bad', bad);
      last = null;
    } else {
      body.hidden = false; hint.hidden = true;
      last = c;
      const bts = roleSummary(c, 'bt'), bbs = roleSummary(c, 'bb');
      $('rRateLabel').textContent = c.mode === 'hours' ? 'Bartender per hour' : 'Per hour';
      $('rRate').textContent = c.W ? (c.exactRate ? '' : '≈ ') + fmt(c.rate) : '—';
      $('rowBbRate').hidden = !(c.mode === 'hours' && bbs.length && c.W);
      $('rBbRate').textContent = (c.exactBbRate ? '' : '≈ ') + fmt(c.bbRate);
      $('rowFixed').hidden = !c.fixedCount;
      setDd('rFixed', c.fixedCount + (c.fixedCount === 1 ? ' person' : ' people'), fmt(c.fixedTot));
      const tot = (rows) => rows.reduce((a, r) => a + r.pay, 0);
      const same = (rows) => rows.length && rows.every((r) => r.pay === rows[0].pay);
      setDd('rBtTot', same(bts) ? bts.length + ' × ' + fmt(bts[0].pay) : bts.length + (bts.length === 1 ? ' person' : ' people'), fmt(tot(bts)));
      setDd('rBbTot', same(bbs) ? bbs.length + ' × ' + fmt(bbs[0].pay) : bbs.length + (bbs.length === 1 ? ' person' : ' people'), fmt(tot(bbs)));
      setDd('rPaid', 'of ' + fmt(c.pool), fmt(c.paid));
      const w = $('rWarn');
      w.hidden = !(c.mode === 'hours' && c.missing);
      w.textContent = missingText(c);
      const rt = roundingText(c);
      const rr = $('rRound'); rr.className = 'rounding ' + (c.mode === 'hours' && c.missing && rt.cls === 'even' ? 'neutral' : rt.cls); rr.textContent = rt.text;
    }
    $('shareList').disabled = !last;
    renderPayout();
    announce(msg || ($('rowBt').classList.contains('off') ? '' : 'Each bartender ' + $('rBt').textContent + '. ') +
      ($('rowBb').classList.contains('off') ? '' : 'Each barback ' + $('rBb').textContent + '.'));
  }

  // One short, debounced announcement for screen readers instead of re-reading the whole results card.
  let announceTimer, announced = null;
  function announce(text) {
    clearTimeout(announceTimer);
    if (announced === null) { announced = text; return; } // not on first load
    announceTimer = setTimeout(() => { if (text !== announced) { announced = text; $('announce').textContent = text; } }, 800);
  }

  const today = () => new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  function isMissing(r) { return state.mode === 'hours' && r.fixed == null && !r.hrs; }
  function missingText(c) { return c.missing + (c.missing === 1 ? ' person has' : ' people have') + ' no hours entered and ' + (c.missing === 1 ? 'gets' : 'get') + ' $0'; }
  function rowNote(r) {
    if (r.fixed != null) return 'fixed';
    if (last.mode === 'hours') return r.hrs ? fmtHrs(r.hrs) + ' hrs' : 'no hours entered';
    return '';
  }

  function renderPayout() {
    const card = $('payout');
    if (!last) { card.hidden = true; return; }
    card.hidden = false;
    $('pDate').textContent = today();
    $('pSub').textContent = 'Pool ' + fmt(last.pool) + (last.W ? ' · ' + fmt(last.rate) + ' per hour' : '') + (last.mode === 'hours' ? ' · by hours worked' : '');
    const list = $('pList'); list.innerHTML = '';
    last.rows.forEach((r) => {
      const li = el('li');
      const note = rowNote(r);
      const line = el('div', 'line');
      line.append(el('span', 'who', r.name), el('span', 'lead'), el('span', 'amt', fmt(r.pay)));
      li.append(line, el('div', 'note' + (isMissing(r) ? ' flag' : ''), LABEL[r.role] + (note ? ' · ' + note : '')));
      list.appendChild(li);
    });
    const foot = $('pFoot'); foot.innerHTML = '';
    const d = el('div'); d.append('Total paid: '); d.appendChild(el('b', null, fmt(last.paid)));
    if (last.mode === 'hours' && last.missing) foot.append(d, el('div', 'flag', missingText(last)));
    else foot.append(d);
    foot.append(el('div', null, roundingText(last).text));
  }

  function payoutText() {
    const c = last;
    const lines = ['Tip payout · ' + today(), 'Pool ' + fmt(c.pool) + (c.W ? ' · ' + fmt(c.rate) + ' per hour' : '') + (c.mode === 'hours' ? ' · by hours worked' : ''), ''];
    ROLES.forEach((role) => {
      const rows = c.rows.filter((r) => r.role === role);
      if (!rows.length) return;
      lines.push(role === 'bt' ? 'BARTENDERS' : 'BARBACKS');
      rows.forEach((r) => { const note = rowNote(r); lines.push(r.name + ': ' + fmt(r.pay) + (note ? ' (' + note + ')' : '')); });
      lines.push('');
    });
    lines.push('Total paid: ' + fmt(c.paid));
    if (c.mode === 'hours' && c.missing) lines.push(missingText(c));
    lines.push(roundingText(c).text);
    return lines.join('\n');
  }

  // ---------- inputs ----------
  document.querySelectorAll('.step').forEach((b) => b.addEventListener('click', () => {
    const role = b.dataset.role;
    state[role] = clampCount(state[role] + +b.dataset.delta);
    save(); syncRows(role); render();
  }));
  [['bt', btCount], ['bb', bbCount]].forEach(([role, input]) => {
    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '').slice(0, 2);
      if (digits !== input.value) input.value = digits;
      if (digits === '') return; // let them clear the box while typing
      state[role] = clampCount(parseInt(digits, 10));
      save(); syncRows(role); render();
    });
    input.addEventListener('blur', () => { input.value = state[role]; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  });

  const segBtns = [...document.querySelectorAll('.seg button')];
  segBtns.forEach((b) => b.addEventListener('click', () => {
    state.mode = b.dataset.mode; save(); render();
    if (state.mode === 'hours') {
      const first = document.querySelector('.phours');
      if (first && !first.value) first.focus({ preventScroll: false });
    }
  }));
  // Radio group keys: arrows (and Home/End) move and select; Tab leaves the group.
  segBtns.forEach((b, i) => b.addEventListener('keydown', (e) => {
    const k = e.key, n = segBtns.length;
    let j = k === 'ArrowRight' || k === 'ArrowDown' ? (i + 1) % n : k === 'ArrowLeft' || k === 'ArrowUp' ? (i - 1 + n) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    state.mode = segBtns[j].dataset.mode; save(); render(); segBtns[j].focus();
  }));

  $('namesToggle').addEventListener('click', () => { state.detailsOn = !state.detailsOn; save(); render(); });
  $('clearNames').addEventListener('click', () => {
    if (!confirm('Clear all names, hours and fixed amounts on this phone?')) return;
    state.people = { bt: [], bb: [] }; save(); rebuildRows(); render();
  });

  $('newShift').addEventListener('click', () => {
    const before = JSON.stringify(state);
    state.poolCents = null;
    ROLES.forEach((r) => state.people[r].forEach((p) => { p.hours = ''; p.fixed = null; }));
    save(); showPool(); rebuildRows(); render();
    toast('Pool, hours and fixed amounts cleared', { label: 'Undo', run: () => {
      state = JSON.parse(before); save(); showPool(); rebuildRows(); render(); toast('Restored');
    } });
  });

  // ---------- sharing ----------
  const toastEl = $('toast'); let toastTimer;
  function toast(msg, action) {
    toastEl.textContent = msg;
    toastEl.classList.toggle('has-action', !!action);
    if (action) {
      const btn = el('button', null, action.label); btn.type = 'button';
      btn.addEventListener('click', () => { hideToast(); action.run(); });
      toastEl.appendChild(btn);
    }
    toastEl.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 6000 : 1800);
  }
  function hideToast() { clearTimeout(toastTimer); toastEl.classList.remove('show'); }
  // Keep an Undo toast up while someone is pressing or has focus on it.
  const holdToast = () => clearTimeout(toastTimer);
  const releaseToast = () => { if (toastEl.classList.contains('show') && toastEl.classList.contains('has-action') && !toastEl.contains(document.activeElement)) { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 4000); } };
  toastEl.addEventListener('pointerenter', holdToast); toastEl.addEventListener('focusin', holdToast);
  toastEl.addEventListener('pointerleave', releaseToast); toastEl.addEventListener('focusout', () => setTimeout(releaseToast, 0));

  async function copy(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg); return; } catch (e) {}
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('Could not copy'); }
    ta.remove();
  }
  async function share(data, copyText, okMsg) {
    if (navigator.share) {
      try { await navigator.share(data); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    copy(copyText, okMsg);
  }

  const appUrl = () => location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '');

  $('shareList').addEventListener('click', () => {
    if (!last) return;
    if (last.mode === 'hours' && last.missing && !confirm(missingText(last) + '. Send anyway?')) return;
    const text = payoutText();
    share({ title: 'Tip payout', text }, text, 'Payout list copied');
  });

  const dlg = $('shareDlg');
  $('openShare').addEventListener('click', () => {
    const url = appUrl();
    $('shareUrl').textContent = url;
    const svg = QR.svg(url);
    $('qrBox').hidden = !svg;
    if (svg) $('qrBox').innerHTML = svg;
    $('shareLink').hidden = !navigator.share;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    morphDialog(true);
  });
  // The share sheet grows out of the Share button and shrinks back into it. Interruptible: a new
  // open or close starts from wherever the current animation is.
  let dlgAnim = null;
  function morphDialog(opening) {
    if (!dlg.animate) { if (!opening) dlg.close(); return; }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const d = dlg.getBoundingClientRect(), b = $('openShare').getBoundingClientRect();
    dlg.style.transformOrigin = (b.left + b.width / 2 - d.left) + 'px ' + (b.top + b.height / 2 - d.top) + 'px';
    const shut = reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.4)' };
    const open = reduce ? { opacity: 1 } : { opacity: 1, transform: 'none' };
    const from = dlgAnim ? getComputedStyle(dlg) : null;
    const start = from ? { opacity: from.opacity, transform: from.transform === 'none' ? 'none' : from.transform } : (opening ? shut : open);
    if (dlgAnim) dlgAnim.cancel();
    dlgAnim = dlg.animate([start, opening ? open : shut], { duration: opening ? 280 : 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
    dlgAnim.onfinish = () => { dlgAnim.cancel(); dlgAnim = null; if (!opening) dlg.close(); };
  }
  const closeDialog = () => { if (dlg.open) morphDialog(false); };
  $('closeShare').addEventListener('click', closeDialog);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(); });
  $('shareLink').addEventListener('click', () => {
    const url = appUrl();
    share({ title: 'Tip Split', text: 'Tip split calculator. Open it, then add it to your Home Screen:', url }, url, 'Link copied');
  });
  $('copyLink').addEventListener('click', () => copy(appUrl(), 'Link copied'));

  // ---------- Add to Home Screen help ----------
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferredPrompt = null;
  if (!standalone) {
    if (isIOS) {
      $('installText').innerHTML = '<b>Save it to your Home Screen:</b> in Safari, tap Share <svg class="ico ico-inline" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg> then <b>Add to Home Screen</b>.';
      $('installCard').classList.add('show');
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); deferredPrompt = e;
      $('installText').innerHTML = '<b>Save it to your Home Screen</b> so it opens like an app, even offline.';
      $('installBtn').hidden = false;
      $('installCard').classList.add('show');
    });
    $('installBtn').addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => {});
      deferredPrompt = null; $('installCard').classList.remove('show');
    });
    window.addEventListener('appinstalled', () => $('installCard').classList.remove('show'));
  }

  // ---------- offline ----------
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  document.addEventListener('touchstart', () => {}, { passive: true }); // lets iOS Safari show :active press states

  // ---------- go ----------
  rebuildRows();
  render();

  // exposed for testing
  window.__tipsplit = { parseCents, parseHours, computeFrom };
})();

/* Minimal QR code generator (byte mode, error correction M, versions 1–10). Draws the app link as an SVG, offline. */
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]; // EC codewords per block, level M
  const BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];           // number of blocks, level M
  const rawModules = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCap = (v) => Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v];
  const gmul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  function rsDivisor(d) { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = gmul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1]; } root = gmul(root, 2); } return r; }
  function rsRemainder(data, div) { const r = new Array(div.length).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); for (let i = 0; i < div.length; i++) r[i] ^= gmul(div[i], f); } return r; }

  function encode(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    let v = 1;
    for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCap(v) * 8) break;
    if (v > 10) return null;

    const bits = []; const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
    const capBits = dataCap(v) * 8;
    put(0, Math.min(4, capBits - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let p = 0xEC; bits.length < capBits; p ^= 0xEC ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }

    const nb = BLK[v], el = ECC[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - raw % nb, shortLen = Math.floor(raw / nb);
    const div = rsDivisor(el), blocks = []; let k = 0;
    for (let i = 0; i < nb; i++) { const dat = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += dat.length; const ecc = rsRemainder(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ecc)); }
    const cw = []; for (let i = 0; i < blocks[0].length; i++) for (let j = 0; j < nb; j++) if (i !== shortLen - el || j >= nShort) cw.push(blocks[j][i]);

    const size = v * 4 + 17;
    const m = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    if (v > 1) {
      const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, pos = [6];
      for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
    const drawFormat = (mask) => {
      const d = mask; // level M = 00
      let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, g = (i) => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, g(i));
      set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i));
      set(8, size - 8, true);
    };
    drawFormat(0);
    if (v >= 7) {
      let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); }
    }
    let bi = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && bi < cw.length * 8) { m[y][x] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) === 1; bi++; }
      }
    }

    const masks = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
      (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
    ];
    const apply = (k) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && masks[k](x, y)) m[y][x] = !m[y][x]; };
    const penalty = () => {
      let p = 0, dark = 0;
      for (let a = 0; a < size; a++) {
        let rr = 1, rc = 1;
        for (let b = 1; b < size; b++) {
          if (m[a][b] === m[a][b - 1]) { rr++; if (rr === 5) p += 3; else if (rr > 5) p++; } else rr = 1;
          if (m[b][a] === m[b - 1][a]) { rc++; if (rc === 5) p += 3; else if (rc > 5) p++; } else rc = 1;
        }
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (m[y][x]) dark++;
        if (x < size - 1 && y < size - 1) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
      }
      return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    };
    let best = 0, bestP = Infinity;
    for (let k = 0; k < 8; k++) { apply(k); drawFormat(k); const p = penalty(); if (p < bestP) { bestP = p; best = k; } apply(k); }
    apply(best); drawFormat(best);
    return { size, m };
  }

  function svg(text) {
    const q = encode(text); if (!q) return '';
    const n = q.size + 8; let d = '';
    for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.m[y][x]) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  return { encode, svg };
})();
