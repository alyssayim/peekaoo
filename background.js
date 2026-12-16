importScripts('trackers.js');

// per-tab state: { host, trackers: { [company]: { kind, count } } }
const tabs = new Map();
const timers = new Map();

const loading = new Map();
function load(id) {
  if (tabs.has(id)) return Promise.resolve(tabs.get(id));
  if (!loading.has(id)) {
    loading.set(id, chrome.storage.session.get('t' + id).then((got) => {
      if (!tabs.has(id)) tabs.set(id, got['t' + id] || { host: '', trackers: {} });
      loading.delete(id);
      return tabs.get(id);
    }));
  }
  return loading.get(id);
}
function persist(id) {
  chrome.storage.session.set({ ['t' + id]: tabs.get(id) }).catch(() => {});
}

// The toolbar icon is drawn pixel by pixel on a 16x16 grid, so it stays
// crisp at every size (no font smoothing involved).
const FACES = {
  calm:    ['.X.......X.', 'X.X.....X.X', '...........', '..X.....X..', '...XXXXX...'],
  curious: ['.XX.....XX.', '.XX.....XX.', '...........', '...XXXXX...', '...........'],
  wary:    ['XXX.....XXX', '..X.....X..', '...........', '...XXXXX...', '...........'],
  alarmed: ['XXX.....XXX', 'X.X.....X.X', 'XXX.....XXX', '...........', '...XXXXX...']
};
const DIGITS = {
  0: ['XXX','X.X','X.X','X.X','XXX'], 1: ['.X.','XX.','.X.','.X.','XXX'],
  2: ['XXX','..X','XXX','X..','XXX'], 3: ['XXX','..X','XXX','..X','XXX'],
  4: ['X.X','X.X','XXX','..X','..X'], 5: ['XXX','X..','XXX','..X','XXX'],
  6: ['XXX','X..','XXX','X.X','XXX'], 7: ['XXX','..X','..X','.X.','.X.'],
  8: ['XXX','X.X','XXX','X.X','XXX'], 9: ['XXX','X.X','XXX','..X','XXX']
};

async function drawIcon(size, m, n) {
  const s = size / 16;
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = m.color; g.fillRect(0, 0, size, size);
  g.fillStyle = INK;
  const px = (x, y) => { const x1 = Math.round(x * s), y1 = Math.round(y * s); g.fillRect(x1, y1, Math.round((x + 1) * s) - x1, Math.round((y + 1) * s) - y1); };
  FACES[m.id].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') px(2 + x, 1 + y); }));
  const digits = String(Math.min(n, 999));
  const w = digits.length * 4 - 1;
  const x0 = Math.floor((16 - w) / 2);
  [...digits].forEach((d, i) => DIGITS[d].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') px(x0 + i * 4 + x, 9 + y); })));
  return g.getImageData(0, 0, size, size);
}

function refresh(id) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(async () => {
    const s = await load(id);
    const n = Object.keys(s.trackers).length;
    const m = mood(n);
    try {
      await chrome.action.setIcon({ tabId: id, imageData: Object.fromEntries(await Promise.all([16, 20, 24, 32, 40, 48].map(async z => [z, await drawIcon(z, m, n)]))) });
      await chrome.action.setBadgeText({ tabId: id, text: '' });
    } catch (e) { /* tab closed */ }
    persist(id);
  }, 150));
}

chrome.webRequest.onBeforeRequest.addListener(async (d) => {
  if (d.tabId < 0) return;
  if (d.type === 'main_frame') {
    let host = '';
    try { host = new URL(d.url).hostname; } catch {}
    tabs.set(d.tabId, { host, trackers: {} });
    refresh(d.tabId);
    return;
  }
  const s = await load(d.tabId);
  const hit = matchTracker(d.url, s.host);
  if (!hit) return;
  const [name, kind] = hit;
  const t = s.trackers[name] || (s.trackers[name] = { kind, count: 0, hosts: [] });
  t.count++;
  let dom = '';
  try { dom = registrable(new URL(d.url).hostname); } catch {}
  if (!t.hosts) t.hosts = [];
  if (dom && !t.hosts.includes(dom)) t.hosts.push(dom);
  remember(name, registrable(s.host));
  refresh(d.tabId);
}, { urls: ['<all_urls>'] });

// Which sites each tracker company has turned up on. Kept only on this
// computer (storage.local), so the popup can say "also on 9 of your sites".
let seen = null, seenTimer;
async function loadSeen() {
  if (!seen) seen = (await chrome.storage.local.get('seen')).seen || {};
  return seen;
}
async function remember(name, site) {
  if (!site) return;
  const all = await loadSeen();
  const list = all[name] || (all[name] = []);
  if (list.includes(site)) return;
  list.push(site);
  if (list.length > 1000) list.shift();
  clearTimeout(seenTimer);
  seenTimer = setTimeout(() => chrome.storage.local.set({ seen }).catch(() => {}), 500);
}

chrome.tabs.onRemoved.addListener((id) => {
  tabs.delete(id);
  chrome.storage.session.remove('t' + id).catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, _s, send) => {
  if (msg && msg.type === 'get') {
    Promise.all([load(msg.tabId), loadSeen()]).then(([s, all]) => {
      const site = registrable(s.host || '');
      const elsewhere = {};
      for (const name in s.trackers) elsewhere[name] = (all[name] || []).filter(x => x !== site).length;
      send({ ...s, elsewhere });
    });
    return true;
  }
  if (msg && msg.type === 'forget') {
    clearTimeout(seenTimer);
    seen = {};
    chrome.storage.local.remove('seen').then(() => send(true), () => send(false));
    return true;
  }
});
