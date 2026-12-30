// AV ROYAL भाग 5: ग्रुप कॉल, लाइव लोकेशन, माता-पिता की अनुमति
(() => {
if (DEMO || !api) return;
const css = document.createElement('style');
css.textContent = `
#gcall{position:fixed;inset:0;z-index:10;background:#10131a;color:#fff;display:flex;flex-direction:column}
#gcall .tiles{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:4px;padding:4px}
#gcall .tile{position:relative;min-height:0;background:#222733;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center}
#gcall video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#gcall .name{position:absolute;left:8px;bottom:6px;font-size:13px;text-shadow:0 1px 3px #000;z-index:1}
#gcall .bar{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;padding:14px}
#gcall .bar button{width:68px;height:68px;border-radius:50%;background:#ffffff33;font-size:13px;color:#fff}
#gcall .bar .red{background:#e11d48}#gcall .bar .green{background:#16a34a}
#gate{position:fixed;inset:0;z-index:7;background:#fff;overflow:auto}
#locbar{position:fixed;left:8px;right:8px;bottom:58px;max-width:464px;margin:auto;z-index:2;background:#16a34a;color:#fff;border-radius:10px;padding:7px 10px;font-size:13px;width:fit-content}
body.chat #locbar,body.reelmode #locbar{bottom:auto;top:58px}
`;
document.head.append(css);

TABLES.push('locations', 'family');
const load = api.load;
api.load = async () => {
  try { return await load(); }
  catch (e) {
    if (!/t_locations|t_family/.test(e.message || '') || !TABLES.includes('family')) throw e;
    TABLES.splice(TABLES.indexOf('locations'), 2);
    return load();
  }
};

// ---------- ग्रुप कॉल (7 लोगों तक) ----------
const MAX = 7;
let group = null, queue = Promise.resolve();
const handled = new Set();
const gsend = (to, type, id, data) => signal(to, type, id, data).catch(e => console.warn(e));
const stopMedia = stream => stream.getTracks().forEach(t => t.stop());

function gdraw() {
  let root = $('gcall');
  if (!group) { if (root) root.remove(); return; }
  if (!root) { root = el('div'); root.id = 'gcall'; document.body.append(root); }
  const g = group;
  const tile = (id, stream, mine) => {
    const box = el('div', 'tile', avatar(id, 64), el('span', 'name', mine ? 'आप' : person(id).username));
    if (stream) {
      const v = g.videos.get(id) || el('video');
      g.videos.set(id, v);
      v.autoplay = true; v.playsInline = true; v.muted = mine;
      if (v.srcObject !== stream) v.srcObject = stream;
      if (!g.video) v.style.opacity = 0;
      box.append(v);
    }
    return box;
  };
  if (g.ringing) {
    root.replaceChildren(el('div', 'tiles', tile(g.from)),
      el('div', 'pad', person(g.from).username + (g.video ? ' की ग्रुप वीडियो कॉल' : ' की ग्रुप कॉल')),
      el('div', 'bar', btn('red', () => { gsend(g.from, 'g-leave', g.id); group = null; gdraw(); }, 'काटें'), btn('green', join, 'उठाएँ')));
    return;
  }
  const toggle = (kind, label) => {
    const track = g.local && g.local.getTracks().find(t => t.kind === kind);
    return track ? btn('', () => { track.enabled = !track.enabled; gdraw(); }, track.enabled ? label + ' बंद' : label + ' चालू') : null;
  };
  root.replaceChildren(
    el('div', 'tiles', tile(me, g.local, true), ...[...g.peers].map(([id, p]) => tile(id, p.stream))),
    el('div', 'bar', toggle('audio', 'माइक'), toggle('video', 'कैमरा'),
      btn('', () => pickPeople(g.members, ids => invite(ids)), '➕ जोड़ें'),
      btn('red', leave, 'काटें')));
  root.querySelectorAll('video').forEach(v => v.play().catch(() => {}));
}
function pickPeople(already, done) {
  const chosen = new Set();
  const room = MAX - Math.max(already.length, 1);
  openSheet(() => [el('b', '', 'किसे जोड़ें? (और ' + room + ' लोग)'),
    ...reachable().filter(p => !already.includes(p.id)).map(p => el('div', 'row', avatar(p.id, 36), el('b', 'grow', p.username),
      btn(chosen.has(p.id) ? 'btn blue' : 'btn', () => {
        if (chosen.has(p.id)) chosen.delete(p.id);
        else if (chosen.size >= room) return alert('एक कॉल में ' + MAX + ' लोग ही आ सकते हैं');
        else chosen.add(p.id);
        sheetDraw();
      }, chosen.has(p.id) ? 'चुना ✓' : 'चुनें'))),
    el('div', 'two', btn('btn blue', () => { if (!chosen.size) return alert('कम से कम एक व्यक्ति चुनें'); closeSheet(); return done([...chosen]); }, 'कॉल करें'))]);
  // शीट कॉल स्क्रीन के ऊपर दिखे
  $('sheet').style.zIndex = 11;
}
const oldClose = closeSheet;
closeSheet = () => { $('sheet').style.zIndex = ''; oldClose(); };

function invite(ids, auto) {
  const g = group;
  g.members = [...new Set([...g.members, ...ids])].slice(0, MAX);
  ids.forEach(id => gsend(id, 'g-invite', g.id, { video: g.video, members: g.members, auto: !!auto }));
  g.members.filter(id => id !== me && !ids.includes(id)).forEach(id => gsend(id, 'g-members', g.id, { members: g.members }));
}
async function startGroup(ids, video, auto) {
  if (group || call || live) return;
  const g = group = { id: 'g' + Date.now() + me.slice(0, 6), video, members: [me], peers: new Map(), videos: new Map() };
  gdraw();
  try {
    const stream = await getMedia(video);
    if (group !== g) return stopMedia(stream);
    g.local = stream;
    invite(ids, auto);
    gdraw();
  } catch (e) { group = null; gdraw(); alert(e.message); }
}
async function join() {
  const g = group;
  g.ringing = false;
  gdraw();
  try {
    const stream = await getMedia(g.video);
    if (group !== g) return stopMedia(stream);
    g.local = stream;
    g.members.filter(id => id !== me).forEach(id => gsend(id, 'g-join', g.id));
    gdraw();
  } catch (e) { alert(e.message); leave(); }
}
function drop(id) {
  const p = group && group.peers.get(id);
  if (!p) return;
  p.pc.close();
  group.peers.delete(id);
  group.videos.delete(id);
  gdraw();
}
function leave() {
  const g = group;
  if (!g) return;
  group = null;
  g.members.filter(id => id !== me).forEach(id => gsend(id, 'g-leave', g.id));
  g.peers.forEach(p => p.pc.close());
  if (g.local) stopMedia(g.local);
  gdraw();
}
function connect(id) {
  const g = group;
  drop(id);
  const pc = new RTCPeerConnection(ICE), p = { pc };
  g.peers.set(id, p);
  g.local.getTracks().forEach(t => pc.addTrack(t, g.local));
  pc.ontrack = e => { p.stream = e.streams[0]; gdraw(); };
  pc.onconnectionstatechange = () => { if (group === g && g.peers.get(id) === p && pc.connectionState === 'failed') drop(id); };
  return p;
}
async function describe(id, type, pc) {
  const g = group;
  await pc.setLocalDescription(type === 'g-offer' ? await pc.createOffer() : await pc.createAnswer());
  await gathered(pc);
  if (group === g && pc.signalingState !== 'closed') await gsend(id, type, g.id, { sdp: pc.localDescription.sdp });
}
async function receive(s) {
  if (isBlocked(s.sender) || Date.now() - new Date(s.created_at) > 60000) return;
  const data = s.data || {};
  if (s.type === 'g-invite') {
    const fromCall = data.auto && call && call.other === s.sender;
    if (fromCall) endCall(false);
    if (group || call || live) return gsend(s.sender, 'g-leave', s.call_id);
    group = { id: s.call_id, from: s.sender, video: data.video, members: data.members, ringing: true, peers: new Map(), videos: new Map() };
    const g = group;
    setTimeout(() => { if (group === g && g.ringing) { group = null; gdraw(); } }, 45000);
    if (fromCall) await join(); else gdraw();
    return;
  }
  const g = group;
  if (!g || s.call_id !== g.id) return;
  if (s.type === 'g-leave') { if (g.ringing && s.sender === g.from) { group = null; return gdraw(); } return drop(s.sender); }
  if (s.type === 'g-members') { g.members = data.members; return; }
  if (g.ringing || !g.local) return;
  if (s.type === 'g-join') {
    if (!g.members.includes(s.sender)) { if (g.members.length >= MAX) return; g.members.push(s.sender); }
    await describe(s.sender, 'g-offer', connect(s.sender).pc);
  } else if (s.type === 'g-offer') {
    const old = g.peers.get(s.sender);
    // दोनों ने एक साथ ऑफ़र भेजा हो तो एक का ही चले
    if (old && old.pc.signalingState === 'have-local-offer' && me < s.sender) return;
    const p = connect(s.sender);
    await p.pc.setRemoteDescription({ type: 'offer', sdp: data.sdp });
    await describe(s.sender, 'g-answer', p.pc);
  } else if (s.type === 'g-answer') {
    const p = g.peers.get(s.sender);
    if (p && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
  }
}
const signals = api.signals;
api.signals = async after => {
  const all = await signals(after);
  all.filter(s => String(s.type).startsWith('g-') && !handled.has(s.id)).forEach(s => {
    handled.add(s.id);
    api.doneSignal(s.id).catch(() => {});
    queue = queue.then(() => receive(s)).catch(e => console.warn(e));
  });
  return all.filter(s => !String(s.type).startsWith('g-'));
};
// 1-से-1 कॉल के बीच में दोस्त जोड़ें
const oldDrawCall = drawCall;
drawCall = () => {
  oldDrawCall();
  const bar = document.querySelector('#call .bar');
  if (bar && call && call.since) {
    const c = call;
    bar.append(btn('', () => pickPeople([me, c.other], async ids => {
      const other = c.other, video = c.video;
      endCall(false);
      await startGroup([other], video, true);
      if (group) invite(ids);
    }), '➕ जोड़ें'));
  }
};
function newGroup() {
  openSheet(() => [el('b', '', 'ग्रुप कॉल (' + MAX + ' लोग तक)'),
    el('p', '', btn('btn', () => pickPeople([me], ids => startGroup(ids, false)), '📞 आवाज़ वाली कॉल')),
    el('p', '', btn('btn', () => pickPeople([me], ids => startGroup(ids, true)), '📹 वीडियो कॉल'))]);
}
const oldMessages = PAGES.messages;
PAGES.messages = () => {
  const page = oldMessages();
  page.body.splice(1, 0, el('div', 'pad', btn('btn', newGroup, '👥 ग्रुप कॉल')));
  return page;
};

// ---------- परिवार और लाइव लोकेशन ----------
const family = () => (S && S.family) || [];
const mine = () => family().find(f => f.user_id === me);
const age = birth => { const d = new Date(birth), n = new Date(); return n.getFullYear() - d.getFullYear() - (n < new Date(n.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0); };
const active = l => !l.until || new Date(l.until) > new Date();
const myShares = () => ((S && S.locations) || []).filter(l => l.owner === me && active(l));
const toParent = () => { const f = mine(); return f && f.approved && age(f.birth) < 18 ? f.parent : null; };

let gateKey = '';
function gate() {
  const f = me && S && S.family && mine();
  const key = !me || !S || !S.family ? '' : !f ? 'form' : age(f.birth) >= 18 || f.approved ? '' : 'wait' + f.parent;
  if (key === gateKey && (!key || $('gate'))) return;
  gateKey = key;
  if ($('gate')) $('gate').remove();
  if (!key) return;
  const box = el('div');
  box.id = 'gate';
  const logout = btn('link', async () => { await api.logout(); }, 'लॉग आउट करें');
  const byName = text => S.profiles.find(p => p.id !== me && p.username.toLowerCase() === text.trim().replace(/^@/, '').toLowerCase());
  const parentInput = el('input');
  parentInput.placeholder = 'माता या पिता की AV ROYAL ID';
  if (key === 'form') {
    const birth = el('input'), phone = el('input'), agree = el('input'), extra = el('div');
    birth.type = 'date';
    birth.max = new Date().toISOString().slice(0, 10);
    phone.type = 'tel';
    phone.placeholder = 'मोबाइल नंबर (10 अंक)';
    agree.type = 'checkbox';
    agree.style.cssText = 'width:auto;margin-right:8px';
    birth.onchange = () => extra.replaceChildren(...(birth.value && age(birth.value) < 18
      ? [parentInput, el('p', '', 'आप 18 से कम हैं। माता-पिता की अनुमति के बाद ऐप खुलेगा, और ऐप खुला रहने पर आपकी लाइव लोकेशन उन्हें दिखेगी।'), el('label', '', agree, 'मुझे यह मंज़ूर है')] : []));
    box.append(el('div', 'form', el('h2', '', 'एक बार यह भरें'), el('p', 'gray', 'जन्म तारीख़ (बाद में बदल नहीं सकते)'), birth, phone, extra,
      btn('btn blue', async () => {
        if (!birth.value || age(birth.value) > 120) return alert('सही जन्म तारीख़ चुनें');
        if (!/^[6-9]\d{9}$/.test(phone.value.trim())) return alert('10 अंकों का सही मोबाइल नंबर लिखें');
        const row = { user_id: me, birth: birth.value, phone: phone.value.trim() };
        if (age(birth.value) < 18) {
          const p = byName(parentInput.value);
          if (!p) return alert('यह ID नहीं मिली। पहले माता-पिता अपना अकाउंट बनाएँ।');
          if (!agree.checked) return alert('आगे बढ़ने के लिए मंज़ूरी पर टिक करें');
          row.parent = p.id;
        }
        try { await api.insert('family', row); }
        catch (e) { return alert(/row-level|policy/i.test(e.message) ? 'इस नंबर से पहले ही 2 ID बन चुकी हैं' : e.message); }
        await refresh();
      }, 'सेव करें'), logout));
  } else {
    box.append(el('div', 'form', el('h2', '', 'माता-पिता की अनुमति बाकी है'),
      el('p', 'gray', f.parent ? person(f.parent).username + ' अपने ऐप में होम पेज पर "अनुमति दें" दबाएँ' : ''),
      btn('btn blue', refresh, 'दोबारा जाँचें'), parentInput,
      btn('btn', async () => {
        const p = byName(parentInput.value);
        if (!p) return alert('यह ID नहीं मिली');
        await api.update('family', { parent: p.id }, { user_id: me });
        await refresh();
      }, 'ID बदलें'), logout));
  }
  document.body.append(box);
}

function position() {
  return new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
    p => ok({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }),
    () => no(new Error('लोकेशन की अनुमति नहीं मिली')), { enableHighAccuracy: true, timeout: 15000 }));
}
let sending = false, denied = false;
async function track() {
  if (!me || !S || !S.locations || document.hidden || sending) return;
  const parent = toParent(), shares = myShares();
  if (!shares.length && !parent) return;
  sending = true;
  try {
    const at = { ...await position(), updated_at: new Date().toISOString() };
    denied = false;
    if (parent && !shares.some(l => l.viewer === parent)) {
      await api.remove('locations', { owner: me, viewer: parent });
      await api.insert('locations', { owner: me, viewer: parent, ...at });
    }
    for (const l of shares) await api.update('locations', at, { owner: me, viewer: l.viewer });
  } catch (e) { denied = /अनुमति/.test(e.message); console.warn(e); }
  sending = false;
  bar();
}
function bar() {
  const old = $('locbar');
  if (old) old.remove();
  const parent = me && S && S.locations && toParent();
  if (!me || !S || !S.locations || (!parent && !myShares().length)) return;
  const b = btn('', () => go('settings', 'location'), denied ? '⚠️ लोकेशन की अनुमति बंद है' : parent ? '📍 आपकी लोकेशन माता-पिता को दिख रही है' : '📍 लाइव लोकेशन चालू है');
  b.id = 'locbar';
  $('app').append(b);
}
async function share(viewer, hours) {
  const at = await position();
  await api.remove('locations', { owner: me, viewer });
  await api.insert('locations', { owner: me, viewer, ...at, updated_at: new Date().toISOString(), until: new Date(Date.now() + hours * 36e5).toISOString() });
  await sendMsg(viewer, 'text', '📍 मैंने आपके साथ अपनी लाइव लोकेशन शेयर की है। सेटिंग → लाइव लोकेशन में देखें।');
  await refresh();
}
function shareMenu(viewer) {
  openSheet(() => [el('b', '', person(viewer).username + ' को लाइव लोकेशन'),
    el('div', 'gray', 'ऐप खुला रहने तक ही लोकेशन अपडेट होगी'),
    ...[[0.25, '15 मिनट'], [1, '1 घंटा'], [8, '8 घंटे']].map(([h, label]) => el('p', '', btn('btn', async () => { closeSheet(); await share(viewer, h); }, label)))]);
}
function requests() {
  return family().filter(f => f.parent === me && !f.approved).map(f => el('div', 'box',
    el('b', '', person(f.user_id).username), ' ने आपको माता-पिता चुना है। अनुमति देने पर उनकी लाइव लोकेशन आपको दिखेगी।',
    el('p', '', btn('btn blue', async () => {
      if (!confirm('क्या यह आपका बच्चा है और आप उसे यह ऐप चलाने की अनुमति देते हैं?')) return;
      await api.update('family', { approved: true }, { user_id: f.user_id });
      await refresh();
    }, 'अनुमति दें'))));
}
SETTINGS.location = ['लाइव लोकेशन', () => {
  const shared = ((S && S.locations) || []).filter(l => l.viewer === me && active(l));
  const out = myShares();
  return [...requests(), head('आपको दिख रही है'),
    ...shared.map(l => {
      const map = el('a', 'btn', 'नक्शा');
      map.href = 'https://maps.google.com/?q=' + Number(l.lat) + ',' + Number(l.lng);
      map.target = '_blank'; map.rel = 'noopener';
      return el('div', 'row', avatar(l.owner, 40), el('div', 'grow', el('b', '', person(l.owner).username), el('div', 'gray', ago(l.updated_at) + ' पहले अपडेट')), map);
    }),
    shared.length ? null : el('div', 'empty', 'अभी किसी की नहीं'),
    head('आप भेज रहे हैं'),
    ...out.map(l => el('div', 'row', avatar(l.viewer, 40), el('b', 'grow', person(l.viewer).username),
      l.viewer === toParent() ? el('span', 'gray', 'माता-पिता') : btn('btn', () => del('locations', { owner: me, viewer: l.viewer }), 'बंद करें'))),
    head('किसी को भेजें'),
    ...reachable().filter(p => !out.some(l => l.viewer === p.id)).map(p => el('div', 'row', avatar(p.id, 40), el('b', 'grow', p.username), btn('btn', () => shareMenu(p.id), '📍 भेजें')))
  ].filter(Boolean);
}];
const oldMain = SETTINGS.main[1];
SETTINGS.main[1] = () => [item('📍 लाइव लोकेशन और परिवार', sub('location')), ...oldMain()];
const oldInfo = PAGES.info;
if (oldInfo) PAGES.info = () => {
  const page = oldInfo(), id = view.id;
  page.body.splice(2, 0, btn('item', () => shareMenu(id), '📍 लाइव लोकेशन भेजें'));
  return page;
};
const oldHome = PAGES.home;
PAGES.home = () => { const page = oldHome(); page.body.unshift(...requests()); return page; };

const oldRender = render;
render = () => {
  if (!S) return oldRender();
  oldRender();
  gate();
  bar();
};
setInterval(() => {
  if (!me) { if ($('gate')) $('gate').remove(); gateKey = ''; if (group) leave(); return; }
  track();
}, 15000);
if (me && S && S.profiles && !$('app').hidden) render();
})();
