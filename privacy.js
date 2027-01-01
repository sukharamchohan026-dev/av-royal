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
(() => {
const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile();
  const s = page.body[0].querySelectorAll('.stats > div')[1];
  if (s && person(view.id || me).username === 'vinodmeghwal077')
    s.replaceChildren(el('b', '', '10M'), el('div', '', 'follower'));
  return page;
};
if (me && S && S.profiles && !$('app').hidden) render();
})();
// स्टोरी व्यूअर: घूमने वाला (cube) बदलाव और देखने वालों की सूची
(() => {
const css = document.createElement('style');
css.textContent = `
#sv{position:fixed;inset:0;z-index:7;background:#000;color:#fff;max-width:480px;margin:auto;overflow:hidden;perspective:1200px;touch-action:none;user-select:none}
#sv .face{position:absolute;inset:0;display:flex;flex-direction:column;background:#0b1110;backface-visibility:hidden}
#sv .pic{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center}
#sv .pic img,#sv .pic video{width:100%;height:100%;object-fit:contain;pointer-events:none}
#sv .top{position:absolute;left:0;right:0;top:0;padding:8px;background:linear-gradient(#0008,#0000)}
#sv .bars{display:flex;gap:3px;margin-bottom:8px}
#sv .bars i{flex:1;height:3px;border-radius:2px;background:#fff5;overflow:hidden}
#sv .bars b{display:block;height:100%;width:0;background:#fff}
#sv .head,#sv .bar{display:flex;align-items:center;gap:10px}
#sv .head .grow{min-width:0;color:#fff;text-shadow:0 1px 3px #000}
#sv .head .grow *{color:#fff}
#sv .quick{display:none;justify-content:space-around;padding:6px}
#sv .face:focus-within .quick{display:flex}
#sv .bar{padding:10px;min-height:68px}
#sv button{color:#fff;font-size:24px}
#sv .bar input{flex:1;min-width:0;background:none;border:1px solid #fff6;border-radius:26px;color:#fff;padding:12px 16px}
#sv .act{font-size:12px;display:flex;flex-direction:column;align-items:center;gap:3px;min-width:56px}
#sv .stack{display:flex;height:26px}
#sv .stack .av{margin-right:-8px}
#sv .say{position:absolute;left:10px;right:10px;bottom:6px;text-shadow:0 1px 3px #000}
#sv .tag{display:inline-block;background:#fff;color:#000;border-radius:8px;padding:3px 8px;font-size:14px;margin:2px}
#sv .panel{position:absolute;inset:0;z-index:2;background:#fff;color:#111;display:flex;flex-direction:column;touch-action:auto}
#sv .panel button{color:#111;font-size:15px}
#sv .thumbs{display:flex;gap:8px;overflow-x:auto;padding:12px;background:#f1f3f2;align-items:center;flex:none}
#sv .thumbs button{flex:none;width:54px;height:92px;border-radius:8px;overflow:hidden;position:relative;padding:0}
#sv .thumbs button.on{width:76px;height:130px}
#sv .thumbs img{width:100%;height:100%;object-fit:cover}
#sv .thumbs span{position:absolute;left:0;right:0;bottom:3px;color:#fff;font-size:12px;text-shadow:0 0 4px #000}
#sv .list{flex:1;overflow:auto;padding:0 12px;touch-action:pan-y}
#sv .list .row{display:flex;align-items:center;gap:10px;padding:8px 0}
#sv .list .grow{flex:1;min-width:0;text-align:left}
`;
document.head.append(css);

const read = text => { try { return JSON.parse(text) || {}; } catch (e) { return {}; } };
const seen = new Set();
let close = null;

showStory = first => {
  if (!first || !first.length) return;
  if (close) close();
  closeSheet();
  const start = first[0].user_id;
  const live = liveStories(start);
  const isLive = first.every(s => live.some(x => x.id === s.id));
  let users = [start];
  if (isLive && start !== me) users = reachable().filter(p => p.id === start || (iFollow(p.id) && !muted(p.id) && liveStories(p.id).length)).map(p => p.id);
  const listOf = u => (isLive ? liveStories(u) : first.map(s => S.posts.find(p => p.id === s.id)).filter(Boolean))
    .slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  let u = Math.max(0, users.indexOf(start)), i = 0, face = null, fill = null, audio = null, media_ = null;
  let spent = 0, last = 0, frame = 0, hold = false, moving = false, typing = false, panel = null, menu = false;

  const root = el('div');
  root.id = 'sv';
  document.body.append(root);
  const stop = () => { if (audio) audio.pause(); audio = null; if (media_ && media_.pause) media_.pause(); };
  close = () => { stop(); cancelAnimationFrame(frame); root.remove(); close = null; };
  const leave = (page, id) => { close(); go(page, id); };
  const likersOf = s => S.likes.filter(l => l.post_id === s.id).map(l => l.user_id);
  const viewersOf = s => [...new Set([...(S.views || []).filter(v => v.post_id === s.id).map(v => v.user_id), ...likersOf(s)])].filter(id => id !== me);
  const repliesOf = s => S.comments.filter(c => c.post_id === s.id && !hiddenWord(c.body)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const picOf = s => { const m = media(s, ''); if (s.kind === 'video') { m.controls = false; m.autoplay = true; } return m; };

  // एक व्यक्ति की स्टोरी का पूरा पन्ना
  function build(user, index, active) {
    const list = listOf(user), s = list[index], box = el('div', 'face');
    if (!s) return box;
    const d = read(s.caption), own = user === me;
    const picture = picOf(s);
    const bars = el('div', 'bars', ...list.map((x, n) => { const b = el('b'); if (n < index) b.style.width = '100%'; if (n === index && active) fill = b; return el('i', '', b); }));
    const x = btn('', () => close(), '✕');
    const save = own || !s.close_only ? btn('', async () => {
      try {
        const a = el('a');
        a.href = URL.createObjectURL(await (await fetch(s.url)).blob());
        a.download = 'AV_ROYAL_' + s.id + (s.kind === 'video' ? '.mp4' : '.jpg');
        document.body.append(a); a.click(); a.remove();
        alert('डाउनलोड शुरू हो गया');
      } catch (e) { alert('डाउनलोड नहीं हो पाया'); }
    }, '⬇') : null;
    const head = el('div', 'head', btn('', () => leave('profile', user), avatar(user, 34)),
      el('div', 'grow', el('b', '', person(user).username + ' '), el('span', '', ago(s.created_at)),
        d.song ? el('div', '', '♫ ' + d.song.name) : null, s.close_only ? el('div', '', '⭐ खास दोस्त') : null), ...[save, x].filter(Boolean));
    const pic = el('div', 'pic', picture, el('div', 'top', bars, head),
      el('div', 'say', ...repliesOf(s).slice(-3).map(c => el('div', '', el('b', '', person(c.user_id).username + ' '), c.body)),
        ...(d.mentions || []).map(id => btn('tag', () => leave('profile', id), '@' + person(id).username))));
    let bar;
    if (own) {
      const seenBy = viewersOf(s);
      const act = (symbol, label, fn) => btn('act', fn, el('span', '', symbol), el('span', '', label));
      bar = el('div', 'bar', btn('act', () => openPanel(), el('div', 'stack', ...(seenBy.length ? seenBy.slice(0, 3).map(id => avatar(id, 26)) : ['👁'])), el('span', '', 'एक्टिविटी ' + seenBy.length)),
        el('span', 'grow'), act('➤', 'भेजें', () => choose(s, 'send')), act('@', 'मेंशन करें', () => choose(s, 'mention')), act('🗑', 'हटाएँ', () => remove(s)));
      bar.querySelector('.grow').style.flex = '1';
    } else {
      const input = el('input');
      input.placeholder = 'मैसेज भेजें';
      input.onfocus = () => { typing = true; };
      input.onblur = () => { typing = false; };
      const send = async () => {
        const body = input.value.trim();
        if (!body) return;
        input.value = '';
        input.blur();
        await add('comments', { post_id: s.id, user_id: me, body });
        show();
      };
      input.onkeydown = e => { if (e.key === 'Enter') send().catch(x => alert(x.message)); };
      const heart = btn('', async () => { await toggleLike(s); heart.textContent = likeInfo(s).mine ? '❤️' : '♡'; }, likeInfo(s).mine ? '❤️' : '♡');
      const quick = el('div', 'quick', ...['❤️', '😂', '😮', '😍', '😢', '👏', '🔥', '🎉'].map(e => {
        const b = btn('', async () => { input.blur(); await sendMsg(s.user_id, 'text', 'आपकी स्टोरी पर: ' + e); alert(e + ' भेज दिया'); }, e);
        b.onpointerdown = ev => ev.preventDefault();
        return b;
      }));
      box.append(quick);
      bar = el('div', 'bar', input, heart, btn('', () => input.focus(), '💬'), btn('', () => choose(s, 'send'), '➤'));
    }
    box.prepend(pic);
    box.append(bar);
    if (active) media_ = picture;
    return box;
  }

  function show() {
    if (!listOf(users[u]).length) return close();
    stop();
    i = Math.min(i, listOf(users[u]).length - 1);
    spent = 0; typing = false; fill = null;
    const s = listOf(users[u])[i], d = read(s.caption);
    face = build(users[u], i, true);
    root.replaceChildren(face);
    if (d.song) { audio = new Audio(d.song.url); audio.play().catch(() => {}); }
    if (s.user_id !== me && !seen.has(s.id) && !(S.views || []).some(v => v.post_id === s.id && v.user_id === me)) {
      seen.add(s.id);
      api.insert('views', { post_id: s.id, user_id: me }).catch(() => {});
    }
  }

  // अगली / पिछली स्टोरी
  function step(dir) {
    const n = i + dir;
    if (n >= 0 && n < listOf(users[u]).length) { i = n; return show(); }
    if (users[u + dir]) return turn(dir);
    if (dir > 0) close(); else show();
  }

  // cube जैसा घुमाव: p = 0 से -1 (अगला) या 0 से 1 (पिछला)
  let other = null, side = 0;
  function place(p) {
    face.style.transformOrigin = p < 0 ? 'right center' : 'left center';
    face.style.transform = `translateX(${p * 100}%) rotateY(${p * 90}deg)`;
    if (!other) return;
    other.style.transformOrigin = side > 0 ? 'left center' : 'right center';
    other.style.transform = `translateX(${(side + p) * 100}%) rotateY(${(side + p) * 90}deg)`;
  }
  function prepare(dir) {
    if (side === dir) return;
    if (other) other.remove();
    side = dir;
    other = users[u + dir] ? build(users[u + dir], 0, false) : null;
    if (other) root.append(other);
  }
  function settle(from, go_) {
    moving = true;
    const to = go_ ? -side : 0, begin = performance.now();
    const tick = now => {
      if (!face.isConnected) { moving = false; return; }
      const k = Math.min(1, (now - begin) / 280);
      place(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) return requestAnimationFrame(tick);
      moving = false;
      const dir = side;
      if (other) other.remove();
      other = null; side = 0;
      if (go_) { u += dir; i = 0; show(); } else place(0);
    };
    requestAnimationFrame(tick);
  }
  function turn(dir) { prepare(dir); settle(0, true); }

  // अपनी स्टोरी की एक्टिविटी
  function openPanel(pickedId) {
    const mine = listOf(me);
    if (!mine.length) return close();
    const s = mine.find(x => x.id === pickedId) || mine[i] || mine[0];
    i = mine.indexOf(s);
    if (audio) audio.pause();
    const seenBy = viewersOf(s), likers = likersOf(s), replies = repliesOf(s);
    const line = (id, sub, ...right) => el('div', 'row', btn('', () => leave('profile', id), avatar(id, 42)),
      btn('grow', () => leave('profile', id), el('b', '', person(id).username), el('div', '', sub)), ...right);
    const thumbs = el('div', 'thumbs', ...mine.map(x => btn(x.id === s.id ? 'on' : '', () => openPanel(x.id), picOf(x), el('span', '', '👥 ' + viewersOf(x).length))));
    const next = el('div', 'panel',
      el('div', 'bar', el('b', '', '👥 ' + seenBy.length + ' · ❤️ ' + likeInfo(s).count), el('span'), btn('', () => remove(s), '🗑'), btn('', () => { panel.remove(); panel = null; show(); }, '✕')),
      thumbs,
      el('div', 'list',
        replies.length ? el('b', '', 'कमेंट') : null,
        ...replies.map(c => line(c.user_id, c.body, c.user_id === me ? '' : btn('', () => leave('chat', c.user_id), 'जवाब दें'))),
        el('p', '', el('b', '', 'किसने देखा')),
        ...seenBy.map(id => line(id, person(id).name, likers.includes(id) ? '❤️' : '', btn('', () => leave('chat', id), '➤'))),
        seenBy.length ? null : el('p', '', 'अभी किसी ने नहीं देखा')));
    next.querySelector('.bar span').style.flex = '1';
    if (panel) panel.remove();
    panel = next;
    root.append(panel);
  }

  // किसे भेजें / किसे मेंशन करें
  function choose(s, what) {
    menu = true;
    const box = el('div', 'panel');
    const shut = () => { box.remove(); menu = false; };
    box.append(el('div', 'bar', el('b', '', what === 'send' ? 'किसे भेजें?' : 'किसे मेंशन करें?'), btn('', shut, '✕')),
      el('div', 'list', ...reachable().map(p => btn('row', async () => {
        try {
          if (what === 'send') await sendMsg(p.id, 'image', '', s.url);
          else {
            const d = read(s.caption);
            d.mentions = [...new Set([...(d.mentions || []), p.id])];
            await api.update('posts', { caption: JSON.stringify(d) }, { id: s.id });
            await refresh();
          }
        } catch (e) { return alert(e.message); }
        shut(); alert(what === 'send' ? person(p.id).username + ' को भेज दिया' : '@' + person(p.id).username + ' को मेंशन किया'); show();
      }, avatar(p.id, 40), el('b', '', p.username)))));
    root.append(box);
  }

  async function remove(s) {
    if (!confirm('यह स्टोरी हटाएँ?')) return;
    await del('posts', { id: s.id });
    if (panel) { panel.remove(); panel = null; }
    show();
  }

  // उंगली के इशारे
  let touch = null;
  root.onpointerdown = e => {
    if (panel || menu || moving || e.target.closest('button,input')) return;
    touch = { x: e.clientX, y: e.clientY, at: Date.now(), axis: '' };
    hold = true;
    if (audio) audio.pause();
    if (media_ && media_.pause) media_.pause();
    root.setPointerCapture(e.pointerId);
  };
  root.onpointermove = e => {
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (!touch.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 10) touch.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (touch.axis !== 'x') return;
    let p = Math.max(-1, Math.min(1, dx / root.clientWidth));
    prepare(p < 0 ? 1 : -1);
    place(other ? p : p / 4);
  };
  root.onpointerup = root.onpointercancel = e => {
    if (!touch) return;
    const t = touch, dx = e.clientX - t.x, dy = e.clientY - t.y;
    touch = null; hold = false;
    if (audio) audio.play().catch(() => {});
    if (media_ && media_.play) media_.play().catch(() => {});
    if (e.type === 'pointercancel') { if (side) settle(0, false); return; }
    if (t.axis === 'x') {
      const p = dx / root.clientWidth;
      return settle(other ? p : p / 4, !!other && Math.abs(p) > .2);
    }
    if (t.axis === 'y') {
      if (dy > 90) close();
      else if (dy < -60 && users[u] === me) openPanel();
      return;
    }
    if (Date.now() - t.at < 300) step(e.clientX - root.getBoundingClientRect().left < root.clientWidth / 3 ? -1 : 1);
  };

  // समय की पट्टी
  const run = now => {
    if (!close || !root.isConnected) return;
    const dt = last ? Math.min(100, now - last) : 0;
    last = now;
    if (fill && !hold && !moving && !typing && !panel && !menu && !document.hidden) {
      spent += dt;
      const total = audio ? 15000 : 6000;
      fill.style.width = Math.min(100, spent / total * 100) + '%';
      if (spent >= total) step(1);
    }
    frame = requestAnimationFrame(run);
  };
  show();
  frame = requestAnimationFrame(run);
};
})();
// घंटी, मैसेज की सूचना और बिना लिंक वाला पॉपअप
(() => {
const css = document.createElement('style');
css.textContent = `
#toasts{position:fixed;left:10px;right:10px;top:10px;z-index:30;max-width:460px;margin:auto;display:flex;flex-direction:column;gap:8px;pointer-events:none}
#toasts div{pointer-events:auto;background:#222;color:#fff;border-radius:14px;padding:13px 16px;box-shadow:0 4px 16px #0006;white-space:pre-wrap;overflow-wrap:anywhere}
`;
document.head.append(css);
const holder = el('div');
holder.id = 'toasts';
document.body.append(holder);
const toast = (text, onTap) => {
  const t = el('div', '', String(text));
  t.onclick = () => { t.remove(); if (onTap) onTap(); };
  holder.append(t);
  setTimeout(() => t.remove(), 4500);
};
window.alert = text => toast(text);

// आवाज़ (पहली बार स्क्रीन छूने पर चालू होती है)
let ac = null;
const unlock = () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) ac = new AC();
  if (ac.state === 'suspended') ac.resume().catch(() => {});
};
document.addEventListener('pointerdown', unlock, true);
const tone = (freqs, start, length, volume) => {
  if (!ac || ac.state !== 'running') return;
  for (const f of freqs) {
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + start;
    o.frequency.value = f;
    g.gain.setValueAtTime(volume, at);
    g.gain.setValueAtTime(0, at + length);
    o.connect(g); g.connect(ac.destination);
    o.start(at); o.stop(at + length);
  }
};

// कॉल की घंटी
let mode = '', next = 0;
const callMode = () => {
  const group = document.getElementById('gcall');
  if ((call && !call.outgoing && !call.accepted) || (group && group.querySelector('button.green'))) return 'in';
  if ((call && call.outgoing && !call.since) || (group && group.querySelectorAll('.tile').length === 1)) return 'out';
  return '';
};
setInterval(() => {
  const now = callMode();
  if (now !== mode) { if (mode === 'in' && navigator.vibrate) navigator.vibrate(0); mode = now; next = 0; }
  if (!mode || Date.now() < next) return;
  if (mode === 'in') {
    [0, .3, .6].forEach(s => { tone([880], s, .2, .25); tone([660], s + .1, .1, .25); });
    if (navigator.vibrate) navigator.vibrate([500, 200, 500]);
    next = Date.now() + 2000;
  } else {
    tone([400, 450], 0, 1, .08);
    next = Date.now() + 3000;
  }
}, 300);

// नया मैसेज आने की सूचना
let known = null, owner = null;
const label = m => ({ image: '📷 फ़ोटो', video: '🎬 वीडियो', audio: '🎤 आवाज़', post: '🔗 पोस्ट' }[m.kind] || String(m.body).slice(0, 60));
setInterval(() => {
  if (!me || !S || !S.messages) { known = null; return; }
  const mine = S.messages.filter(m => m.receiver === me);
  if (!known || owner !== me) { owner = me; known = new Set(mine.map(m => m.id)); return; }
  for (const m of mine) {
    if (known.has(m.id)) continue;
    known.add(m.id);
    if (view.id === m.sender || muted(m.sender)) continue;
    toast('💬 ' + person(m.sender).username + ': ' + label(m), () => go('chat', m.sender));
    tone([1200], 0, .12, .2); tone([1600], .15, .15, .2);
    if (navigator.vibrate) navigator.vibrate(200);
  }
}, 1000);
})();


