(async () => {
  const qs = new URLSearchParams(location.search);
  let tabId = qs.get('tab') ? Number(qs.get('tab')) : null;
  if (tabId == null) {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = t && t.id;
  }
  const s = (await chrome.runtime.sendMessage({ type: 'get', tabId })) || { host: '', trackers: {}, elsewhere: {} };
  const elsewhere = s.elsewhere || {};
  const rows = Object.entries(s.trackers).sort((a, b) => b[1].count - a[1].count);
  const m = mood(rows.length);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  document.documentElement.style.setProperty('--bg', m.color);
  document.body.classList.add('mood-' + m.id);
  $('host').textContent = s.host || '';

  // ---- face: wakes up, blinks once, reacts to whatever you point at
  const face = $('face');
  let shown = m.face;
  const closed = f => f.replace(/[•¬⊙]/g, '-');
  const setFace = f => { shown = f; face.textContent = f; };
  if (still) setFace(m.face);
  else {
    face.textContent = closed(m.face);
    setTimeout(() => { face.textContent = shown; }, 280);
    setTimeout(() => {
      face.textContent = closed(shown);
      setTimeout(() => { face.textContent = shown; }, 140);
    }, 2000);
  }

  // ---- number: quick count up
  const num = $('num'), n = rows.length;
  if (still || n === 0) num.textContent = n;
  else {
    const t0 = performance.now(), dur = 420 + Math.min(n, 12) * 25;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur);
      num.textContent = Math.round(n * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    num.textContent = 0;
    requestAnimationFrame(tick);
  }

  // ---- the two lines under the face: mood + tally, or details on hover
  const l1 = $('l1'), l2 = $('l2');
  const tally = {};
  for (const [, t] of rows) tally[t.kind] = (tally[t.kind] || 0) + 1;
  const summary = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, c]) => c + ' ' + (k === 'ads' && c === 1 ? 'ad' : k)).join(' · ');
  const rest = (first) => {
    if (!first) setFace(m.face);
    l1.textContent = moodLine(m, s.host);
    l2.textContent = summary;
  };
  const about = (name, t) => {
    const k = KINDS[t.kind] || { what: '', face: m.face };
    const e = elsewhere[name] || 0;
    setFace(k.face);
    l1.textContent = k.what;
    l2.textContent = e === 0 ? 'first time you\'ve crossed paths.'
      : e === 1 ? 'also on 1 other site you\'ve visited.'
      : 'also on ' + e + ' other sites you\'ve visited.';
  };
  rest(true);

  // ---- the list
  const ul = $('list');
  for (const [name, t] of rows) {
    const li = document.createElement('li');
    li.tabIndex = 0;
    li.innerHTML = '<span class="name"></span><span class="kind"></span><span class="ct"></span>';
    li.children[0].textContent = name;
    li.children[1].textContent = t.kind;
    li.children[2].textContent = '×' + t.count;
    if (t.hosts && t.hosts.length) li.title = 'via ' + t.hosts.join(', ');
    li.addEventListener('mouseenter', () => about(name, t));
    li.addEventListener('focus', () => about(name, t));
    li.addEventListener('mouseleave', () => { if (document.activeElement !== li) rest(); });
    li.addEventListener('blur', () => { if (!li.matches(':hover')) rest(); });
    ul.appendChild(li);
  }

  // ---- forget the cross-site memory
  const forget = $('forget');
  forget.addEventListener('click', async () => {
    if (await chrome.runtime.sendMessage({ type: 'forget' })) {
      for (const k in elsewhere) elsewhere[k] = 0;
      forget.textContent = 'forgotten.';
      forget.disabled = true;
    }
  });
})();
