// AV ROYAL भाग 1: नोट, मेसेज डिलीट, गायब होने वाले मेसेज, चैट की जानकारी
(() => {
const css = document.createElement('style');
css.textContent = `
.notes{display:flex;gap:12px;overflow-x:auto;padding:6px 14px 10px;align-items:flex-end}
.note{flex:none;width:96px;text-align:center;font-size:12px}
.note .say{background:#eef0f3;border-radius:16px;padding:7px 8px;margin-bottom:-8px;position:relative;z-index:1;font-size:12px;line-height:1.3;max-height:74px;overflow:hidden;word-break:break-word}
.note .av{margin:0 auto 4px}
.note .name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bigsay{width:200px;margin:30px auto -10px;text-align:center;border-radius:22px;background:#eef0f3;font-size:20px;resize:none;border:0;display:block;position:relative}
.center{display:flex;justify-content:center;gap:12px;margin:14px 0;flex-wrap:wrap}
.msg.vanish{outline:2px dashed #b620e0}
.line{display:block;width:100%;text-align:center;padding:14px}
.four{display:grid;grid-template-columns:repeat(4,1fr);text-align:center;font-size:12px;padding:12px 8px}
.four button{display:flex;flex-direction:column;align-items:center;gap:6px}
`;
document.head.append(css);

const store = (key, value) => {
  const k = 'ts4bx' + me + key;
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(k)) || [];
    localStorage.setItem(k, JSON.stringify(value.slice(-500)));
  } catch (e) {}
  return [];
};
const read = text => { try { return JSON.parse(text) || {}; } catch (e) { return {}; } };
const between = id => newest(S.messages.filter(m => (m.sender === id && m.receiver === me) || (m.sender === me && m.receiver === id))).reverse();
const shownTo = id => between(id).filter(m => !store('hidden').includes(String(m.id)));

// ---------- नोट ----------
const noteOf = id => newest(S.posts.filter(p => p.kind === 'note' && p.user_id === id && Date.now() - new Date(p.created_at) < 864e5))[0];
const oldNotifications = notifications;
notifications = () => oldNotifications().filter(n => !n.post || (n.post.kind !== 'note' && n.post.kind !== 'song'));

function noteParts(n) {
  const d = read(n.caption);
  const parts = [];
  if (d.song) parts.push(el('div', '', '♫ ' + d.song.name));
  if (d.text) parts.push(el('div', '', d.text));
  if (d.place) parts.push(el('div', '', '📍 लोकेशन'));
  if (d.gif) { const i = el('img'); i.src = d.gif; i.alt = 'GIF'; i.style.cssText = 'width:100%;height:44px;object-fit:cover;border-radius:8px'; parts.push(i); }
  return parts;
}

function openNote(n) {
  const d = read(n.caption), mine = n.user_id === me;
  const input = el('input');
  input.placeholder = 'जवाब लिखें…';
  let audio = null;
  if (d.song) { audio = el('audio'); audio.controls = true; audio.src = d.song.url; audio.style.width = '100%'; }
  openSheet(() => {
    const like = likeInfo(n);
    const gif = d.gif ? el('img') : null;
    if (gif) { gif.src = d.gif; gif.alt = 'GIF'; gif.style.cssText = 'max-width:100%;max-height:40vh;display:block;margin:auto'; }
    let map = null;
    if (d.place) { map = el('a', 'btn', '📍 नक्शे पर देखें'); map.href = 'https://maps.google.com/?q=' + Number(d.place.lat) + ',' + Number(d.place.lng); map.target = '_blank'; map.rel = 'noopener'; }
    return [
      el('div', 'row', avatar(n.user_id, 44), el('b', 'grow', person(n.user_id).username), el('span', 'gray', ago(n.created_at))),
      d.text ? el('h2', 'pad', d.text) : null,
      d.song ? el('div', 'pad', '♫ ' + d.song.name) : null,
      audio, gif, map ? el('p', '', map) : null,
      mine ? el('div', 'pad gray', like.count + ' लाइक') : null,
      mine ? el('div', 'two', btn('btn', newNote, 'नया नोट'), btn('btn', async () => { closeSheet(); await del('posts', { id: n.id }); }, 'नोट हटाएँ'))
        : el('div', 'row', el('div', 'grow', input), btn('btn blue', async () => {
            const body = input.value.trim();
            if (!body) return;
            input.value = '';
            await sendMsg(n.user_id, 'text', 'आपके नोट पर: ' + body);
            closeSheet();
          }, 'भेजें'), iconBtn('heart', 'लाइक', () => toggleLike(n), like.mine ? 'liked' : ''))
    ].filter(Boolean);
  });
}

async function chooseFile(accept, mb) {
  const file = await pick(accept);
  if (!file) return null;
  if (file.size > mb * 1e6) { alert(mb + ' MB से छोटी फ़ाइल चुनें'); return null; }
  return file;
}

function newNote() {
  const data = {};
  let page = 'main', tab = 'all', busy = false;
  const text = el('textarea', 'bigsay');
  text.placeholder = 'किसी प्रेरणा की ज़रूरत है…';
  text.maxLength = 60;
  text.rows = 3;
  const search = el('input');
  search.placeholder = 'सर्च करें…';
  const results = el('div');
  const drawSongs = () => {
    const q = search.value.trim().toLowerCase(), saved = store('songs');
    const songs = newest(S.posts.filter(p => p.kind === 'song'))
      .filter(p => (tab === 'all' || (tab === 'saved' ? saved.includes(String(p.id)) : p.user_id === me)) && p.caption.toLowerCase().includes(q));
    results.replaceChildren(...songs.map(p => el('div', 'row',
      btn('grow', () => { data.song = { name: p.caption, url: p.url }; page = 'main'; sheetDraw(); }, el('b', '', '♫ ' + p.caption), el('div', 'gray', person(p.user_id).username)),
      btn('btn', () => new Audio(p.url).play(), '▶'),
      btn('btn', () => { const id = String(p.id); store('songs', saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id]); drawSongs(); }, saved.includes(String(p.id)) ? '★' : '☆'))));
    if (!songs.length) results.append(el('div', 'empty', 'अभी कोई गाना नहीं है। अपना ऑडियो डालें।'));
  };
  search.oninput = drawSongs;
  const addSong = async () => {
    if (busy) return;
    const file = await chooseFile('audio/*', 8);
    if (!file) return;
    const name = (prompt('गाने का नाम', file.name.replace(/\.[^.]+$/, '')) || '').trim();
    if (!name) return;
    busy = true;
    try { await add('posts', { user_id: me, kind: 'song', caption: name, url: await api.upload(file) }); drawSongs(); }
    finally { busy = false; }
  };
  const round = (label, onClick, on) => btn('btn' + (on ? ' blue' : ''), onClick, label);
  openSheet(() => {
    if (page === 'songs') {
      drawSongs();
      const chip = (key, label) => btn('btn' + (tab === key ? ' on' : ''), () => { tab = key; sheetDraw(); }, label);
      return [btn('btn', () => { page = 'main'; sheetDraw(); }, '← वापस'), search,
        el('div', 'chips', chip('all', 'सभी'), chip('saved', 'सेव किए गए'), chip('mine', 'मेरे गाने')),
        el('p', '', btn('btn', addSong, '+ अपना गाना डालें')),
        el('div', 'gray', 'सिर्फ़ अपनी या कॉपीराइट-फ़्री आवाज़ डालें'), results];
    }
    return [
      btn('', closeSheet, el('b', '', '✕')),
      text,
      el('div', 'center', avatar(me, 96)),
      el('div', 'center',
        round('♫ गाना', () => { page = 'songs'; sheetDraw(); }, data.song),
        round('📍 लोकेशन', () => new Promise(done => {
          if (data.place) { delete data.place; sheetDraw(); return done(); }
          if (!confirm('आपकी लोकेशन ऐप के सभी लोगों को दिखेगी। जोड़ें?')) return done();
          navigator.geolocation.getCurrentPosition(
            p => { data.place = { lat: p.coords.latitude.toFixed(3), lng: p.coords.longitude.toFixed(3) }; sheetDraw(); done(); },
            () => { alert('लोकेशन की अनुमति नहीं मिली'); done(); });
        }), data.place),
        round('GIF', async () => {
          const file = await chooseFile('image/gif', 5);
          if (!file) return;
          data.gif = await api.upload(file);
          sheetDraw();
        }, data.gif)),
      data.song ? el('div', 'pad', '♫ ' + data.song.name) : null,
      el('p', '', btn('btn blue', async () => {
        if (busy) return;
        data.text = text.value.trim();
        if (!data.text && !data.song && !data.place && !data.gif) return alert('कुछ लिखें या जोड़ें');
        busy = true;
        try {
          await api.remove('posts', { user_id: me, kind: 'note' });
          await add('posts', { user_id: me, kind: 'note', url: '', caption: JSON.stringify(data) });
          closeSheet();
        } finally { busy = false; }
      }, 'शेयर करें'))
    ].filter(Boolean);
  });
}

PAGES.messages = () => {
  const people = reachable();
  const last = id => shownTo(id).pop();
  const what = m => !m ? 'बातचीत शुरू करें' : ({ image: '📷 फ़ोटो', video: '🎬 वीडियो', audio: '🎤 आवाज़', post: '🔗 पोस्ट' }[m.kind] || m.body);
  const input = el('input');
  input.placeholder = 'सर्च करें';
  input.value = view.extra || '';
  const list = el('div');
  const draw = () => {
    view.extra = input.value;
    const q = input.value.trim().toLowerCase();
    const found = people.filter(p => (p.name + ' ' + p.username).toLowerCase().includes(q))
      .sort((a, b) => (last(b.id)?.created_at || '').localeCompare(last(a.id)?.created_at || ''));
    list.replaceChildren(...found.map(p => btn('row', () => go('chat', p.id), avatar(p.id, 50),
      el('div', 'grow', el('b', '', p.username), el('div', 'gray', what(last(p.id)))))));
    if (!found.length) list.append(el('div', 'empty', 'कोई नहीं मिला'));
  };
  input.oninput = draw;
  draw();
  const card = (id, note, label) => btn('note', () => note ? openNote(note) : newNote(),
    el('div', 'say', ...(note ? noteParts(note) : ['नोट लिखें…'])), avatar(id, 68), el('div', 'name', label));
  return {
    top: [el('div', 'title', 'मैसेज')],
    body: [el('div', 'pad', input),
      el('div', 'notes', card(me, noteOf(me), 'आपका नोट'),
        ...people.filter(p => !muted(p.id) && noteOf(p.id)).map(p => card(p.id, noteOf(p.id), p.username))),
      list]
  };
};

// ---------- मेसेज हटाना ----------
function messageMenu(m) {
  const hide = () => { store('hidden', [...store('hidden'), String(m.id)]); closeSheet(); render(); };
  openSheet(() => [el('b', '', 'मेसेज'),
    m.kind === 'text' ? el('p', '', btn('btn', async () => { await navigator.clipboard.writeText(m.body); closeSheet(); }, 'कॉपी करें')) : null,
    m.sender === me ? el('p', '', btn('btn', async () => {
      closeSheet();
      await del('messages', { id: m.id });
      if (S.messages.some(x => x.id === m.id)) alert('मेसेज नहीं हट पाया। नया SQL Run करें।');
    }, '🗑️ सबके लिए हटाएँ')) : null,
    el('p', '', btn('btn', hide, 'सिर्फ़ मेरे लिए हटाएँ'))].filter(Boolean));
}
const oldBubble = bubble;
bubble = m => {
  if (store('hidden').includes(String(m.id))) return null;
  const b = oldBubble(m);
  if (m.vanish) b.classList.add('vanish');
  b.oncontextmenu = e => { e.preventDefault(); messageMenu(m); };
  if (m.kind === 'text') b.onclick = () => messageMenu(m);
  return b;
};

// ---------- गायब होने वाले मेसेज ----------
const vanishOn = id => store('vanish').includes(id);
function toggleVanish(id) {
  const on = vanishOn(id);
  store('vanish', on ? store('vanish').filter(x => x !== id) : [...store('vanish'), id]);
  if (!on) alert('अब आपके भेजे नए मेसेज, सामने वाले के देखकर चैट से बाहर जाने पर हट जाएँगे। वह स्क्रीनशॉट ले सकता है।');
  render();
}
const oldAdd = add;
add = (table, row) => oldAdd(table, table === 'messages' && vanishOn(row.receiver) ? { ...row, vanish: true } : row);

const removing = new Set();
function clean() {
  if (!me || !S || !S.messages) return;
  const open = view.page === 'chat' ? view.id : null;
  const seen = store('seen');
  const gone = S.messages.filter(m => m.vanish && m.receiver === me && m.sender !== open && seen.includes(String(m.id)));
  if (gone.length) {
    const ids = new Set(gone.map(m => m.id));
    S.messages = S.messages.filter(m => !ids.has(m.id));
    gone.filter(m => !removing.has(m.id)).forEach(m => {
      removing.add(m.id);
      api.remove('messages', { id: m.id }).catch(() => {}).finally(() => removing.delete(m.id));
    });
  }
  if (open && !document.hidden) {
    const fresh = S.messages.filter(m => m.vanish && m.sender === open && m.receiver === me && !seen.includes(String(m.id)));
    if (fresh.length) store('seen', [...seen, ...fresh.map(m => String(m.id))]);
  }
}
const oldRender = render;
render = () => { clean(); oldRender(); };

// ---------- चैट और जानकारी ----------
const oldChat = PAGES.chat;
PAGES.chat = () => {
  const id = view.id, page = oldChat();
  page.top[1].onclick = () => go('info', id);
  page.body.splice(page.body.length - 1, 0,
    btn('line gray', () => toggleVanish(id), vanishOn(id) ? '👻 गायब होने वाले मेसेज चालू हैं — बंद करें' : '👻 गायब होने वाले मेसेज चालू करें'));
  return page;
};
PAGES.info = () => {
  const id = view.id, p = person(id);
  const action = (label, symbol, onClick) => btn('', onClick, el('div', 'emo', symbol), label);
  const files = shownTo(id).filter(m => m.kind === 'image' || m.kind === 'video').reverse();
  return {
    top: [iconBtn('back', 'वापस', () => go('chat', id)), el('div', 'title', p.username), el('span')],
    body: [
      el('div', 'center', avatar(id, 90)),
      el('div', 'four',
        action('कस्टमाइज़ करें', '🎨', () => wallpaper(id)),
        action('प्रोफ़ाइल', '👤', () => go('profile', id)),
        action(muted(id) ? 'अनम्यूट करें' : 'म्यूट करें', muted(id) ? '🔕' : '🔔', () => { flip('muted', id); render(); }),
        action('विकल्प', '⋯', () => safety(id, 'chat'))),
      btn('item', () => openSheet(() => [el('b', '', 'चैट के कंट्रोल'),
        el('p', '', btn('btn', () => { closeSheet(); toggleVanish(id); }, vanishOn(id) ? 'गायब होने वाले मेसेज बंद करें' : 'गायब होने वाले मेसेज चालू करें')),
        el('p', '', btn('btn', () => {
          if (!confirm('यह चैट सिर्फ़ आपके लिए साफ़ करें?')) return;
          store('hidden', [...store('hidden'), ...between(id).map(m => String(m.id))]);
          closeSheet(); go('chat', id);
        }, 'चैट साफ़ करें'))]), '💬 चैट के कंट्रोल'),
      el('div', 'head', 'शेयर की गई मीडिया फ़ाइल'),
      files.length ? el('div', 'grid', ...files.map(m => { const x = media({ kind: m.kind === 'video' ? 'video' : 'photo', url: m.url }, ''); return x; }))
        : el('div', 'empty', 'अभी कोई फ़ोटो या वीडियो नहीं')
    ]
  };
};

if (me && S && S.profiles && !$('app').hidden) render();
})();
