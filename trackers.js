// A small, built-in list of well-known trackers. It is not exhaustive.
// domain -> [company, kind]
const TRACKERS = {
  'google-analytics.com': ['Google Analytics', 'analytics'],
  'analytics.google.com': ['Google Analytics', 'analytics'],
  'googletagmanager.com': ['Google Tag Manager', 'analytics'],
  'app-measurement.com': ['Google Analytics', 'analytics'],
  'doubleclick.net': ['Google Ads', 'ads'],
  'googlesyndication.com': ['Google Ads', 'ads'],
  'googleadservices.com': ['Google Ads', 'ads'],
  'facebook.net': ['Meta Pixel', 'social'],
  'ads-twitter.com': ['X Ads', 'ads'],
  'analytics.twitter.com': ['X Ads', 'ads'],
  'analytics.tiktok.com': ['TikTok Pixel', 'social'],
  'snap.licdn.com': ['LinkedIn Insight', 'social'],
  'px.ads.linkedin.com': ['LinkedIn Insight', 'social'],
  'sc-static.net': ['Snap Pixel', 'social'],
  'ct.pinterest.com': ['Pinterest Tag', 'social'],
  'bat.bing.com': ['Microsoft Ads', 'ads'],
  'clarity.ms': ['Microsoft Clarity', 'session replay'],
  'hotjar.com': ['Hotjar', 'session replay'],
  'hotjar.io': ['Hotjar', 'session replay'],
  'fullstory.com': ['FullStory', 'session replay'],
  'mouseflow.com': ['Mouseflow', 'session replay'],
  'crazyegg.com': ['Crazy Egg', 'session replay'],
  'mixpanel.com': ['Mixpanel', 'analytics'],
  'segment.io': ['Segment', 'analytics'],
  'segment.com': ['Segment', 'analytics'],
  'amplitude.com': ['Amplitude', 'analytics'],
  'heapanalytics.com': ['Heap', 'analytics'],
  'chartbeat.com': ['Chartbeat', 'analytics'],
  'parsely.com': ['Parse.ly', 'analytics'],
  'scorecardresearch.com': ['Comscore', 'analytics'],
  'quantserve.com': ['Quantcast', 'analytics'],
  'hs-analytics.net': ['HubSpot', 'analytics'],
  'track.hubspot.com': ['HubSpot', 'analytics'],
  'optimizely.com': ['Optimizely', 'analytics'],
  'omtrdc.net': ['Adobe Analytics', 'analytics'],
  'demdex.net': ['Adobe Audience', 'ads'],
  'criteo.com': ['Criteo', 'ads'],
  'criteo.net': ['Criteo', 'ads'],
  'taboola.com': ['Taboola', 'ads'],
  'outbrain.com': ['Outbrain', 'ads'],
  'adnxs.com': ['Xandr', 'ads'],
  'pubmatic.com': ['PubMatic', 'ads'],
  'rubiconproject.com': ['Magnite', 'ads'],
  'openx.net': ['OpenX', 'ads'],
  'casalemedia.com': ['Index Exchange', 'ads'],
  'moatads.com': ['Oracle Moat', 'ads'],
  'adsrvr.org': ['The Trade Desk', 'ads'],
  'amazon-adsystem.com': ['Amazon Ads', 'ads'],
  'bluekai.com': ['Oracle BlueKai', 'ads'],
  'crwdcntrl.net': ['Lotame', 'ads'],
  'everesttech.net': ['Adobe Advertising', 'ads']
};
const TWO_PART = new Set(['co.uk','org.uk','ac.uk','com.au','co.jp','co.kr','com.br','co.in','com.cn','com.mx','co.nz','co.za']);
function registrable(host) {
  const p = host.split('.');
  if (p.length <= 2) return host;
  const l2 = p.slice(-2).join('.');
  return TWO_PART.has(l2) ? p.slice(-3).join('.') : l2;
}
function matchTracker(url, pageHost) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname;
  if (pageHost && registrable(host) === registrable(pageHost)) return null; // same site, not third party
  if ((host === 'facebook.com' || host.endsWith('.facebook.com')) && u.pathname.startsWith('/tr')) return ['Meta Pixel', 'social'];
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const hit = TRACKERS[parts.slice(i).join('.')];
    if (hit) return hit;
  }
  return null;
}
// How the face feels about N different trackers
const INK = '#23202b';
function mood(n) {
  if (n === 0) return { id: 'calm',    face: '( •ᴗ• )',  short: '^_^',  color: '#cfe5f7', c1: '#bcdcf5', c2: '#e2d9fb', line: 'no known trackers', lines: ['nobody\'s watching. nice!', 'just you and the page :)', 'all clear — enjoy!', 'ahh, a quiet one.'] };
  if (n <= 2)  return { id: 'curious', face: '( •_• )',  short: '•_•',  color: '#fbeaa8', c1: '#f9e08a', c2: '#fbd0b8', line: 'a couple of trackers', lines: ['someone\'s taking notes...', 'hm? a couple of onlookers.', 'not alone, but close.', 'oh. a little company.'] };
  if (n <= 6)  return { id: 'wary',    face: '( ¬_¬ )',  short: '¬_¬',  color: '#f9c9a5', c1: '#f8b88a', c2: '#f6b6d2', line: 'quite a few trackers', lines: ['this page has company...', 'they\'re comparing notes, huh.', 'quite a crowd back there.', 'more eyes than expected...'] };
  return           { id: 'alarmed', face: '( ⊙﹏⊙ )', short: 'O_O', color: '#f8b3d3', c1: '#f59cc6', c2: '#d6c6f7', line: 'so many trackers', lines: ['it\'s crowded in here!', 'everyone\'s invited, apparently?!', 'well... that\'s a lot of watching.', 'wow — quite the audience!'] };
}
// Pick a line for this mood; the same site always gets the same one.
function moodLine(m, host) {
  if (!m.lines) return m.line;
  let h = 0;
  for (const c of host || '') h = (h * 31 + c.charCodeAt(0)) | 0;
  return m.lines[Math.abs(h) % m.lines.length];
}
// What each kind of tracker does, in plain words, and how the face reacts to it.
const KINDS = {
  'ads':            { what: 'builds an ad profile of you.',      face: '( ¬_¬ )' },
  'analytics':      { what: 'counts what you do here.',          face: '( •_• )' },
  'social':         { what: 'tells a social network you came by.', face: '( •︵• )' },
  'session replay': { what: 'records your clicks and scrolls!',  face: '( ⊙_⊙ )' }
};
