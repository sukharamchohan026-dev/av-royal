// AV ROYAL भाग 3: नया रील पेज, डाउनलोड, बायो में @ और प्रोफ़ाइल गाना
(() => {
const css = document.createElement('style');
css.textContent = `
body.reelmode header{display:none}
body.reelmode nav{background:#000;color:#fff;border-color:#222}
#reelbox{position:fixed;left:0;right:0;top:0;bottom:50px;max-width:480px;margin:auto;overflow-y:auto;scroll-snap-type:y mandatory;background:#000;color:#fff;z-index:2}
.rl{position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden}
.rl video{width:100%;height:100%;object-fit:contain}
.rl .mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:70px;height:70px;border-radius:50%;background:#0008;font-size:30px;display:flex;align-items:center;justify-content:center;pointer-events:none}
.rl .side{position:absolute;right:10px;bottom:24px;display:flex;flex-direction:column;gap:18px;align-items:center;font-size:12px;text-shadow:0 1px 4px #000}
.rl .side button{display:flex;flex-direction:column;align-items:center;gap:3px;color:#fff;font-size:20px}
.rl .side .liked{color:#ff2e50}
.rl .info{position:absolute;left:12px;right:64px;bottom:14px;text-shadow:0 1px 4px #000}
.rl .info .who{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.rl .info .btn{background:#0004;color:#fff;border:1px solid #fff9;padding:5px 10px}
.rl .cap{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rl .cap.open{white-space:normal;max-height:30vh;overflow:auto}
#reeltop{position:fixed;left:0;right:0;top:0;max-width:480px;margin:auto;z-index:3;display:flex;align-items:center;gap:18px;padding:12px 14px;color:#fff;text-shadow:0 1px 4px #000;font-size:18px;font-weight:700}
#reeltop button{color:#fff}
#reeltop .off{opacity:.55}
#reeltop .av{display:inline-flex;margin-left:-8px;border:2px solid #000;vertical-align:middle}
.at{color:#0a66c2;font-weight:600}
`;
document.head.append(css);

// ---------- डाउनलोड ----------
async function download(post) {
  const r = await fetch(post.url);
  if (!r.ok) throw new Error('डाउनलोड नहीं हो पाया');
  const blob = await r.blob();
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  const ext = (blob.type.split('/')[1] || (post.kind === 'video' ? 'mp4' : 'jpg')).split(';')[0].replace('jpeg', 'jpg').replace('quicktime', 'mov');
  a.download = 'AV_ROYAL_' + post.id + '.' + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  alert('डाउनलोड शुरू हो गया। गैलरी या Downloads फ़ोल्डर में देखें।');
}

const oldShowStory = showStory;
showStory = list => {
  oldShowStory(list);
  const draw = sheetDraw;
  sheetDraw = () => {
    draw();
    const pic = $('sheetBody').querySelector('img.media');
    const post = pic && S.posts.find(p => p.url === pic.getAttribute('src'));
    if (post && (post.user_id === me || !post.close_only))
      $('sheetBody').append(el('p', '', btn('btn', () => download(post), '⬇ डाउनलोड करें')));
  };
  sheetDraw();
};

// ---------- रील ----------
let tab = 'all', current = null, sound = true, watcher = null;
const videos = new Map();
function videoFor(p) {
  let v = videos.get(p.id);
  if (!v) {
    v = el('video');
    v.src = p.url;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.dataset.id = p.id;
    videos.set(p.id, v);
  }
  return v;
}
function play(v) {
  v.muted = !sound;
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
}
function options(p) {
  openSheet(() => [el('b', '', 'रील'),
    el('p', '', btn('btn', async () => { closeSheet(); await download(p); }, '⬇ डाउनलोड करें')),
    p.user_id === me
      ? el('p', '', btn('btn', async () => { if (!confirm('रील हटानी है?')) return; closeSheet(); await del('posts', { id: p.id }); }, '🗑️ हटाएँ'))
      : el('p', '', btn('btn', () => safety(p.user_id, 'reel ' + p.id), '🚩 रिपोर्ट / ब्लॉक'))]);
}
function reel(p) {
  const v = videoFor(p), who = person(p.user_id), like = likeInfo(p);
  const mid = el('div', 'mid');
  mid.hidden = true;
  v.onclick = () => {
    if (v.muted && sound) { v.muted = false; return; }
    if (v.paused) { play(v); mid.hidden = true; }
    else { v.pause(); mid.textContent = '▶'; mid.hidden = false; }
  };
  const act = (name, label, count, onClick, cls) => {
    const b = btn(cls || '', onClick, icon(name), count === '' ? null : el('span', '', String(count)));
    b.setAttribute('aria-label', label);
    return b;
  };
  const speaker = btn('', () => { sound = !sound; videos.forEach(x => x.muted = !sound); speaker.textContent = sound ? '🔊' : '🔇'; }, sound ? '🔊' : '🔇');
  const dots = btn('', () => options(p), '⋯');
  const cap = el('div', 'cap', p.caption || '');
  cap.onclick = () => cap.classList.toggle('open');
  const box = el('div', 'rl', v, mid,
    el('div', 'side', speaker,
      act('heart', 'लाइक', pref('nocount', false) ? '' : like.count, () => toggleLike(p), like.mine ? 'liked' : ''),
      act('comment', 'कमेंट', S.comments.filter(c => c.post_id === p.id && !hiddenWord(c.body)).length, () => comments(p)),
      act('send', 'भेजें', '', () => sharePost(p)),
      act('bookmark', 'सेव करें', '', () => { flip('saved', p.id); render(); }, pref('saved', []).includes(p.id) ? 'liked-save' : ''),
      dots),
    el('div', 'info',
      el('div', 'who', btn('', () => go('profile', who.id), avatar(who.id, 34)), btn('', () => go('profile', who.id), el('b', '', who.username)),
        who.id === me || iFollow(who.id) ? null : followBtn(who.id)),
      cap));
  box.dataset.id = p.id;
  return box;
}
PAGES.reels = () => {
  const list = feedPosts().filter(p => p.kind === 'video' && !muted(p.user_id) && (tab === 'all' || iFollow(p.user_id)));
  const choose = key => { tab = key; current = null; render(); };
  const faces = reachable().filter(p => iFollow(p.id)).slice(0, 3).map(p => avatar(p.id, 26));
  const top = el('div', '', btn('', createMenu, '＋'), btn(tab === 'all' ? '' : 'off', () => choose('all'), 'Reels'),
    btn(tab === 'friends' ? '' : 'off', () => choose('friends'), 'दोस्त ', ...faces));
  top.id = 'reeltop';
  const scroller = el('div', '', ...list.map(reel), list.length ? null : el('div', 'empty', tab === 'all' ? 'अभी कोई रील नहीं। ＋ दबाकर वीडियो डालें।' : 'जिन्हें आप फ़ॉलो करते हैं, उनकी कोई रील नहीं।'));
  scroller.id = 'reelbox';
  setTimeout(() => {
    if (view.page !== 'reels' || !scroller.isConnected) return;
    const start = scroller.querySelector('.rl[data-id="' + current + '"]');
    if (start) scroller.scrollTop = start.offsetTop;
    if (watcher) watcher.disconnect();
    watcher = new IntersectionObserver(entries => entries.forEach(e => {
      const v = e.target.querySelector('video');
      if (e.intersectionRatio >= .6) {
        current = e.target.dataset.id;
        if (e.target.querySelector('.mid').hidden) play(v);
      } else v.pause();
    }), { root: scroller, threshold: [0, .6] });
    scroller.querySelectorAll('.rl').forEach(x => watcher.observe(x));
  });
  return { top: [], body: [top, scroller] };
};

// ---------- प्रोफ़ाइल: बायो और गाना ----------
let song = null, songFor = null;
const stopSong = () => { if (song) song.pause(); song = null; songFor = null; };
const songOf = id => newest(S.posts.filter(p => p.kind === 'profilesong' && p.user_id === id))[0];

function linked(text) {
  return String(text).split(/(@[^\s@,]+)/).map(part => {
    const p = part[0] === '@' && S.profiles.find(x => x.username.toLowerCase() === part.slice(1).toLowerCase() && (x.id === me || !isBlocked(x.id)));
    return p ? btn('at', () => go('profile', p.id), part) : part;
  });
}
async function setSong(name, url) {
  stopSong();
  await api.remove('posts', { user_id: me, kind: 'profilesong' });
  if (url) await api.insert('posts', { user_id: me, kind: 'profilesong', caption: name, url });
  closeSheet();
  await refresh();
}
function pickSong() {
  const q = el('input');
  q.placeholder = 'गाना सर्च करें…';
  const out = el('div');
  const list = () => {
    const songs = newest(S.posts.filter(p => p.kind === 'song' && p.caption.toLowerCase().includes(q.value.trim().toLowerCase())));
    out.replaceChildren(...songs.map(p => el('div', 'row', btn('grow', () => setSong(p.caption, p.url), '♫ ' + p.caption), btn('btn', () => new Audio(p.url).play(), '▶'))));
    if (!songs.length) out.append(el('div', 'empty', 'अभी कोई गाना नहीं। अपना ऑडियो डालें।'));
  };
  q.oninput = list;
  openSheet(() => {
    list();
    return [el('b', '', 'प्रोफ़ाइल का गाना'), q,
      el('p', '', btn('btn', async () => {
        const file = await pick('audio/*');
        if (!file) return;
        if (file.size > 8e6) return alert('8 MB से छोटी फ़ाइल चुनें');
        const name = (prompt('गाने का नाम', file.name.replace(/\.[^.]+$/, '')) || '').trim();
        if (!name) return;
        const url = await api.upload(file);
        await api.insert('posts', { user_id: me, kind: 'song', caption: name, url });
        await setSong(name, url);
      }, '+ अपना गाना डालें')),
      songOf(me) ? el('p', '', btn('btn', () => setSong(), 'गाना हटाएँ')) : null,
      out].filter(Boolean);
  });
}

const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile(), id = view.id || me, p = person(id), s = songOf(id);
  page.body[1] = el('div', 'pad', ...linked(p.bio || ''));
  page.body[1].style.whiteSpace = 'pre-wrap';
  const chips = [];
  if (s) {
    const playing = () => song && songFor === s.id && !song.paused;
    const chip = btn('btn', () => {
      if (playing()) song.pause();
      else {
        if (songFor !== s.id) { stopSong(); song = new Audio(s.url); songFor = s.id; song.onended = () => { chip.textContent = '▷ ' + s.caption; }; }
        song.play().catch(() => {});
      }
      chip.textContent = (playing() ? '❚❚ ' : '▷ ') + s.caption;
    }, (playing() ? '❚❚ ' : '▷ ') + s.caption);
    chips.push(chip);
  }
  if (id === me) chips.push(btn('btn', pickSong, s ? '♫ गाना बदलें' : '+ गाना जोड़ें'));
  if (chips.length) page.body.splice(2, 0, el('div', 'chips', ...chips));
  return page;
};

// बायो लिखते समय @ पर नाम सुझाएँ
const oldEdit = editProfile;
editProfile = () => {
  oldEdit();
  const bio = [...$('sheetBody').querySelectorAll('input')].find(i => i.placeholder === 'अपने बारे में');
  if (!bio) return;
  const out = el('div');
  bio.after(out);
  bio.oninput = () => {
    const m = bio.value.match(/@([^\s@]*)$/);
    out.replaceChildren(...(m ? reachable().filter(p => p.username.toLowerCase().includes(m[1].toLowerCase())).slice(0, 4)
      .map(p => btn('row', () => { bio.value = bio.value.slice(0, m.index) + '@' + p.username + ' '; out.replaceChildren(); bio.focus(); }, avatar(p.id, 30), el('b', '', p.username))) : []));
  };
};

const oldRender = render;
render = () => {
  document.body.classList.toggle('reelmode', view.page === 'reels');
  if (view.page !== 'profile' || (song && !S.posts.some(p => p.id === songFor && p.user_id === (view.id || me)))) stopSong();
  if (view.page !== 'reels') { videos.forEach(v => v.pause()); if (watcher) watcher.disconnect(); }
  oldRender();
};

if (me && S && S.profiles && !$('app').hidden) render();
})();
