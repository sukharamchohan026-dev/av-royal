// प्राइवेट अकाउंट और ऑनलाइन वाली हरी बत्ती
(() => {
if (DEMO) return;
const css = document.createElement('style');
css.textContent = `.av.live-now::after{content:'';position:absolute;top:8%;right:8%;width:24%;height:24%;min-width:9px;min-height:9px;border-radius:50%;background:#22c55e;border:2px solid #fff}`;
document.head.append(css);

// ---------- प्राइवेट अकाउंट ----------
const oldVisible = visible;
visible = d => {
  const v = oldVisible(d);
  v.requests = v.follows.filter(f => f.accepted === false);
  v.follows = v.follows.filter(f => f.accepted !== false);
  return v;
};
const asked = id => (S.requests || []).some(f => f.follower === me && f.following === id);
followBtn = id => {
  const on = iFollow(id), wait = asked(id);
  return btn(on || wait ? 'btn' : 'btn blue',
    () => on || wait ? del('follows', { follower: me, following: id }) : add('follows', { follower: me, following: id }),
    on ? 'फ़ॉलो कर रहे हैं' : wait ? 'रिक्वेस्ट भेजी' : 'फ़ॉलो');
};
function requests() {
  return (S.requests || []).filter(f => f.following === me).map(f => el('div', 'row', avatar(f.follower, 40),
    el('div', 'grow', el('b', '', person(f.follower).username), el('div', 'gray', 'आपको फ़ॉलो करना चाहते हैं')),
    btn('btn blue', async () => { await api.update('follows', { accepted: true }, { follower: f.follower, following: me }); await refresh(); }, 'स्वीकार'),
    btn('btn', () => del('follows', { follower: f.follower, following: me }), 'हटाएँ')));
}
const oldHome = PAGES.home;
PAGES.home = () => { const page = oldHome(); page.body.unshift(...requests()); return page; };
const oldNotes = PAGES.notes;
PAGES.notes = () => { const page = oldNotes(); page.body.splice(1, 0, ...requests()); return page; };

const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile(), id = view.id || me, p = person(id);
  if (id === me || !p.private || iFollow(id)) return page;
  page.body = [
    el('div', 'row', avatar(id, 86), el('div', 'grow', el('b', '', p.name), el('div', 'gray', '@' + p.username))),
    el('div', 'pad', p.bio || ''),
    el('div', 'two', followBtn(id), btn('btn', () => go('chat', id), 'मैसेज भेजें'), btn('btn', () => safety(id, 'profile'), '⋮')),
    el('div', 'empty', '🔒 यह अकाउंट प्राइवेट है। फ़ोटो, वीडियो और फ़ॉलोअर्स देखने के लिए फ़ॉलो रिक्वेस्ट भेजें।')
  ];
  return page;
};

// ---------- ऑनलाइन बत्ती ----------
let online = new Set();
const oldAvatar = avatar;
avatar = (id, size) => {
  const a = oldAvatar(id, size);
  a.dataset.uid = id;
  a.classList.toggle('live-now', online.has(id));
  return a;
};
const showOnline = () => { try { return localStorage.getItem('ts4online') !== 'off'; } catch (e) { return true; } };
let busy = false;
async function ping(visibleNow) {
  if (!me || busy) return;
  busy = true;
  try {
    const token = JSON.parse(localStorage.getItem('sb-' + new URL(URL_).hostname.split('.')[0] + '-auth-token')).access_token;
    const r = await fetch(URL_ + '/rest/v1/rpc/av_ping', { method: 'POST', keepalive: true, headers: { apikey: KEY_, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ show: visibleNow && showOnline() }) });
    if (r.ok) {
      online = new Set(await r.json());
      document.querySelectorAll('.av[data-uid]').forEach(a => a.classList.toggle('live-now', online.has(a.dataset.uid)));
    }
  } catch (e) {}
  busy = false;
}
setInterval(() => { if (!document.hidden) ping(true); }, 20000);
document.addEventListener('visibilitychange', () => { busy = false; ping(!document.hidden); });
let first = null;
const oldRender = render;
render = () => { oldRender(); if (first !== me) { first = me; ping(true); } };

// ---------- सेटिंग ----------
const oldMain = SETTINGS.main[1];
SETTINGS.main[1] = () => {
  const secret = !!person(me).private;
  return [head('प्राइवेसी'),
    item('🔒 प्राइवेट अकाउंट', async () => {
      if (!confirm(secret ? 'अकाउंट सबके लिए खोलें?' : 'अकाउंट प्राइवेट करें? नए लोगों को आपकी रिक्वेस्ट मंज़ूरी चाहिए होगी।')) return;
      await api.saveProfile({ private: !secret });
      if (secret) await api.update('follows', { accepted: true }, { following: me });
      await refresh();
    }, secret ? 'चालू' : 'बंद'),
    item('🟢 ऑनलाइन दिखाएँ', () => {
      try { localStorage.setItem('ts4online', showOnline() ? 'off' : 'on'); } catch (e) {}
      ping(true);
      render();
    }, showOnline() ? 'चालू' : 'बंद'),
    ...oldMain()];
};

if (me && S && S.profiles && !$('app').hidden) refresh().catch(() => {});
})();
// फ़ॉलोअर्स और फ़ॉलो की सूची
(() => {
function followList(id, tab) {
  openSheet(() => {
    const fans = S.follows.filter(f => f.following === id).map(f => f.follower);
    const follows = S.follows.filter(f => f.follower === id).map(f => f.following);
    const list = tab === 'fans' ? fans : follows;
    const chip = (key, label, n) => btn('btn' + (tab === key ? ' on' : ''), () => { tab = key; sheetDraw(); }, label + ' ' + n);
    return [
      el('b', '', person(id).username),
      el('div', 'chips', chip('fans', 'फ़ॉलोअर्स', fans.length), chip('follows', 'फ़ॉलो में', follows.length)),
      ...list.map(u => el('div', 'row',
        btn('', () => go('profile', u), avatar(u, 40)),
        btn('grow', () => go('profile', u), el('b', '', person(u).username), el('div', 'gray', person(u).name)),
        u === me ? null : followBtn(u),
        id === me && tab === 'fans' ? btn('btn', async () => {
          if (confirm(person(u).username + ' को अपने फ़ॉलोअर्स से हटाएँ?')) await del('follows', { follower: u, following: me });
        }, 'हटाएँ') : null)),
      list.length ? null : el('div', 'empty', 'अभी कोई नहीं'),
      el('p', '', btn('btn', closeSheet, 'बंद करें'))
    ].filter(Boolean);
  });
}
const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile(), id = view.id || me;
  const stats = page.body[0].querySelectorAll('.stats > div');
  ['fans', 'follows'].forEach((key, i) => { const s = stats[i + 1]; if (s) { s.style.cursor = 'pointer'; s.onclick = () => followList(id, key); } });
  return page;
};
if (me && S && S.profiles && !$('app').hidden) render();
})();
// डेमो गिनती (मज़ाक): साफ़ लिखा रहेगा कि नकली है
(() => {
const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile();
  const s = page.body[0].querySelectorAll('.stats > div')[1];
  if (s && person(view.id || me).username === 'vinodmeghwal077')
    s.replaceChildren(el('b', '', '10M'),
  return page;
};
if (me && S && S.profiles && !$('app').hidden) render();
})();


