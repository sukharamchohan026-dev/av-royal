// AV ROYAL भाग 2: स्टोरी एडिटर, फ़िल्टर, गाना, मेंशन, खास दोस्त, व्यू और लाइक
(() => {
const css = document.createElement('style');
css.textContent = `
#ed{position:fixed;inset:0;z-index:6;background:#000;color:#fff;display:flex;flex-direction:column;max-width:480px;margin:auto}
#ed .stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center}
#ed canvas{max-width:100%;max-height:100%;touch-action:none}
#ed .x{position:absolute;left:10px;top:10px;width:42px;height:42px;border-radius:50%;background:#0009;font-size:20px}
#ed .side{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:12px}
#ed .side button{width:46px;height:46px;border-radius:50%;background:#0009;font-size:20px;color:#fff}
#ed .panel{padding:0 10px;max-height:34vh;overflow:auto}
#ed .panel input{margin:6px 0;background:#222;color:#fff;border-color:#444}
#ed .panel .gray{color:#bbb}
#ed .foot{display:flex;gap:10px;padding:12px}
#ed .foot button{flex:1;padding:13px;border-radius:26px;background:#262626;font-weight:700}
`;
document.head.append(css);

const read = text => { try { return JSON.parse(text) || {}; } catch (e) { return {}; } };
const friends = () => (S.close || []).filter(c => c.owner === me).map(c => c.friend);

// नई टेबल भी लोड करें
if (api && !DEMO) {
  TABLES.push('close', 'views');
  const load = api.load;
  api.load = async () => {
    try { return await load(); }
    catch (e) {
      if (!/t_close|t_views/.test(e.message || '')) throw e;
      TABLES.splice(TABLES.indexOf('close'), 2);
      return load();
    }
  };
}

// ---------- एडिटर ----------
const FILTERS = [['असली', 'none'], ['ब्लैक-वाइट', 'grayscale(1)'], ['पुरानी', 'sepia(.7)'], ['चमकीली', 'saturate(1.8)'],
  ['तेज़', 'contrast(1.35)'], ['रोशन', 'brightness(1.25)'], ['गर्म', 'sepia(.3) saturate(1.5)'], ['ठंडी', 'hue-rotate(20deg) saturate(1.2)']];

function loadImage(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => no(new Error('यह फ़ोटो नहीं खुल पाई'));
    img.src = url;
  });
}

async function editor(kind, caption) {
  const file = await pick('image/*');
  if (!file) return;
  const img = await loadImage(file);
  const canvas = el('canvas');
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  const ctx = canvas.getContext('2d');
  const items = [], mentions = [];
  let filter = 'none', song = null, busy = false;

  const draw = () => {
    ctx.filter = filter;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const it of items) {
      ctx.font = 'bold ' + Math.round(canvas.width * it.size) + 'px sans-serif';
      ctx.lineWidth = canvas.width / 150;
      ctx.strokeStyle = '#000';
      ctx.strokeText(it.text, it.x * canvas.width, it.y * canvas.height);
      ctx.fillStyle = '#fff';
      ctx.fillText(it.text, it.x * canvas.width, it.y * canvas.height);
    }
  };
  // लिखावट या स्टिकर को उंगली से खिसकाएँ
  let drag = null;
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  canvas.onpointerdown = e => {
    const p = point(e);
    drag = [...items].reverse().find(it => Math.abs(it.y - p.y) < .08 && Math.abs(it.x - p.x) < .35) || null;
    if (drag) canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => { if (drag) { Object.assign(drag, point(e)); draw(); } };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  const put = (text, size) => { items.push({ text, size, x: .5, y: .3 + (items.length % 5) * .1 }); draw(); };

  return new Promise(resolve => {
    const root = el('div');
    root.id = 'ed';
    const panel = el('div', 'panel');
    const close = result => { root.remove(); resolve(result); };
    const show = (...nodes) => panel.replaceChildren(...nodes);

    const textTool = () => {
      const i = el('input');
      i.placeholder = 'यहाँ लिखें…';
      i.maxLength = 60;
      show(i, btn('btn blue', () => { if (i.value.trim()) put(i.value.trim(), .07); show(); }, 'लगाएँ'),
        el('div', 'gray', 'लगाने के बाद उंगली से खिसका सकते हैं'));
      i.focus();
    };
    const stickerTool = () => show(...['❤️', '😂', '😍', '😎', '🔥', '🎉', '🙏', '👑', '🌹', '💯'].map(s => btn('emo', () => { put(s, .14); show(); }, s)));
    const filterTool = () => {
      const row = el('div', 'chips', ...FILTERS.map(([name, value]) => btn('btn' + (filter === value ? ' on' : ''), () => { filter = value; draw(); filterTool(); }, name)));
      show(row);
    };
    const songTool = () => {
      const q = el('input');
      q.placeholder = 'गाना सर्च करें…';
      const out = el('div');
      const list = () => {
        const songs = newest(S.posts.filter(p => p.kind === 'song' && p.caption.toLowerCase().includes(q.value.trim().toLowerCase())));
        out.replaceChildren(...songs.map(p => el('div', 'row', btn('grow', () => { song = { name: p.caption, url: p.url }; show(el('div', 'row', '♫ ' + song.name + ' जुड़ गया')); }, '♫ ' + p.caption),
          btn('btn', () => new Audio(p.url).play(), '▶'))));
      };
      q.oninput = list;
      list();
      show(q, btn('btn', async () => {
        const audio = await pick('audio/*');
        if (!audio) return;
        if (audio.size > 8e6) return alert('8 MB से छोटी फ़ाइल चुनें');
        const name = (prompt('गाने का नाम', audio.name.replace(/\.[^.]+$/, '')) || '').trim();
        if (!name) return;
        await add('posts', { user_id: me, kind: 'song', caption: name, url: await api.upload(audio) });
        list();
      }, '+ अपना गाना डालें'), out);
    };
    const mentionTool = () => {
      const i = el('input');
      i.placeholder = '@ लगाकर ID लिखें';
      i.value = '@';
      const out = el('div');
      const list = () => {
        const q = i.value.replace('@', '').trim().toLowerCase();
        out.replaceChildren(...reachable().filter(p => !mentions.includes(p.id) && (p.username + ' ' + p.name).toLowerCase().includes(q)).slice(0, 6)
          .map(p => btn('row', () => { mentions.push(p.id); put('@' + p.username, .05); show(); }, avatar(p.id, 34), el('b', '', p.username))));
      };
      i.oninput = list;
      list();
      show(i, out);
      i.focus();
    };
    const friendTool = () => show(el('b', '', 'खास दोस्त चुनें'), ...reachable().map(p => {
      const on = friends().includes(p.id);
      return el('div', 'row', avatar(p.id, 34), el('b', 'grow', p.username), btn(on ? 'btn blue' : 'btn', async () => {
        try {
          if (on) await api.remove('close', { owner: me, friend: p.id });
          else await api.insert('close', { owner: me, friend: p.id });
        } catch (e) { return alert('खास दोस्त सेव नहीं हुआ। नया SQL Run करें।'); }
        await refresh();
        friendTool();
      }, on ? 'जुड़ा है ✓' : 'जोड़ें'));
    }));

    const share = async closeOnly => {
      if (busy) return;
      if (closeOnly && !friends().length) return friendTool();
      busy = true;
      try {
        draw();
        const blob = await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('फ़ोटो तैयार नहीं हुई')), 'image/jpeg', .85));
        const url = await api.upload(blob);
        if (kind === 'photo') await add('posts', { user_id: me, kind, url, caption: caption || '' });
        else {
          const tagged = closeOnly ? mentions.filter(id => friends().includes(id)) : mentions;
          if (tagged.length < mentions.length) alert('जो खास दोस्त नहीं हैं, उन्हें मेंशन नहीं दिखेगा');
          const row = { user_id: me, kind: 'story', url, caption: JSON.stringify({ song, mentions: tagged }) };
          if (closeOnly) row.close_only = true;
          await add('posts', row);
        }
        close(true);
      } finally { busy = false; }
    };

    const tool = (label, symbol, onClick) => { const b = btn('', onClick, symbol); b.setAttribute('aria-label', label); return b; };
    const x = tool('बंद करें', '✕', () => close(false));
    x.className = 'x';
    const side = el('div', 'side', tool('लिखें', 'Aa', textTool), tool('स्टिकर', '😊', stickerTool), tool('फ़िल्टर', '🎨', filterTool),
      kind === 'story' ? tool('गाना', '♫', songTool) : null, kind === 'story' ? tool('मेंशन', '@', mentionTool) : null,
      kind === 'story' ? tool('खास दोस्त की सूची', '👥', friendTool) : null);
    const foot = kind === 'story'
      ? el('div', 'foot', btn('', () => share(false), 'आपकी स्टोरी'), btn('', () => share(true), '⭐ खास दोस्त'))
      : el('div', 'foot', btn('blue', () => share(false), 'पोस्ट करें'));
    root.append(el('div', 'stage', canvas, x, side), panel, foot);
    document.body.append(root);
    draw();
    filterTool();
  });
}
const oldNewPost = newPost;
newPost = (kind, caption) => kind === 'story' || kind === 'photo' ? editor(kind, caption) : oldNewPost(kind, caption);

// ---------- स्टोरी देखना ----------
const viewed = new Set();
showStory = list => {
  let i = 0, shown = null, picture = null, audio = null, viewers = false;
  const input = el('input');
  input.placeholder = 'जवाब लिखें…';
  openSheet(() => {
    const s = list[i] && S.posts.find(p => p.id === list[i].id);
    if (!s) return [el('div', 'empty', 'स्टोरी हट चुकी है'), btn('btn', closeSheet, 'बंद करें')];
    const d = read(s.caption), own = s.user_id === me;
    if (shown !== s.id) {
      shown = s.id;
      viewers = false;
      input.value = '';
      picture = media(s, 'media');
      picture.style.cssText = 'max-height:52vh;aspect-ratio:auto;object-fit:contain;background:#000';
      audio = null;
      if (d.song) { audio = el('audio'); audio.controls = true; audio.src = d.song.url; audio.style.width = '100%'; audio.play().catch(() => {}); }
      if (!own && !viewed.has(s.id) && !(S.views || []).some(v => v.post_id === s.id && v.user_id === me)) {
        viewed.add(s.id);
        api.insert('views', { post_id: s.id, user_id: me }).catch(() => {});
      }
    }
    const like = likeInfo(s);
    const likedBy = S.likes.filter(l => l.post_id === s.id).map(l => l.user_id);
    const seenBy = [...new Set([...(S.views || []).filter(v => v.post_id === s.id).map(v => v.user_id), ...likedBy])].filter(id => id !== me);
    const replies = S.comments.filter(c => c.post_id === s.id && !hiddenWord(c.body)).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const send = async () => {
      const body = input.value.trim();
      if (!body) return;
      input.value = '';
      await add('comments', { post_id: s.id, user_id: me, body });
    };
    input.onkeydown = e => { if (e.key === 'Enter') send().catch(x => alert(x.message)); };
    const emojis = el('div', '', ...['❤️', '😂', '😮', '😍', '😢', '👏', '🔥', '🎉'].map(x => btn('emo', async () => {
      await sendMsg(s.user_id, 'text', 'आपकी स्टोरी पर: ' + x);
      alert(x + ' भेज दिया');
    }, x)));
    emojis.style.cssText = 'display:grid;grid-template-columns:repeat(8,1fr)';
    emojis.querySelectorAll('button').forEach(b => { b.style.padding = '6px 0'; b.style.fontSize = '26px'; });
    const tags = (d.mentions || []).map(id => btn('btn', () => go('profile', id), '@' + person(id).username));
    return [
      el('div', 'row', avatar(s.user_id, 32), el('b', 'grow', person(s.user_id).username),
        s.close_only ? el('span', 'badge', '⭐ खास दोस्त') : null, el('span', 'gray', ago(s.created_at))),
      picture,
      d.song ? el('div', 'pad', '♫ ' + d.song.name) : null,
      audio,
      tags.length ? el('div', 'chips', ...tags) : null,
      own ? el('div', 'pad', btn('gray', () => { viewers = !viewers; sheetDraw(); }, '👁 ' + seenBy.length + ' ने देखा · ❤️ ' + like.count + ' लाइक')) : null,
      ...(own && viewers ? seenBy.map(id => el('div', 'row', avatar(id, 32), el('b', 'grow', person(id).username), likedBy.includes(id) ? '❤️' : '')) : []),
      ...replies.slice(-3).map(c => el('div', 'pad', el('b', '', person(c.user_id).username + ' '), c.body)),
      own ? null : el('div', 'row', el('div', 'grow', input), btn('btn blue', send, 'भेजें'), iconBtn('heart', 'लाइक', () => toggleLike(s), like.mine ? 'liked' : '')),
      own ? null : emojis,
      el('div', 'two',
        btn('btn', () => { i++; if (i < list.length) sheetDraw(); else closeSheet(); }, i + 1 < list.length ? 'अगली' : 'बंद करें'),
        own ? btn('btn', async () => { closeSheet(); await del('posts', { id: s.id }); }, 'हटाएँ') : null)
    ].filter(Boolean);
  });
};

// ---------- मेंशन का नोटिफ़िकेशन ----------
const oldNotes = notifications;
notifications = () => newest([...oldNotes(), ...S.posts
  .filter(p => p.kind === 'story' && p.user_id !== me && !muted(p.user_id) && (read(p.caption).mentions || []).includes(me))
  .map(p => ({ type: 'mention', who: p.user_id, post: p, created_at: p.created_at, text: ' ने आपको अपनी स्टोरी में मेंशन किया।' }))]);
const oldPost = PAGES.post;
PAGES.post = () => {
  const p = S.posts.find(x => x.id === view.id);
  if (!p || p.kind !== 'story') return oldPost();
  const pic = media(p, 'media');
  pic.style.cssText = 'aspect-ratio:auto';
  return { top: [iconBtn('back', 'वापस', () => go('notes')), el('div', 'title', 'स्टोरी'), el('span')],
    body: [pic, el('div', 'two', btn('btn blue', () => showStory([p]), 'स्टोरी खोलें'))] };
};

if (me && S && S.profiles && !$('app').hidden) render();
})();
