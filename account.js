// AV ROYAL भाग 4: पासवर्ड लॉक, ऐप इंस्टॉल, समय वाला ब्लॉक, वेरिफ़िकेशन टिक
(() => {
const css = document.createElement('style');
css.textContent = `
#lock{position:fixed;inset:0;z-index:8;background:#fff;overflow:auto}
.tick{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;color:#fff;font:700 11px/1 sans-serif;margin-left:4px;vertical-align:middle;-webkit-text-fill-color:#fff}
.av .tick{position:absolute;bottom:1px;right:10%;width:34%;height:34%;margin:0;font-size:8px;border:1px solid #fff}
`;
document.head.append(css);
const get = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
const set = (s, k, v) => { try { v === null ? s.removeItem(k) : s.setItem(k, v); } catch (e) {} };

// ---------- पासवर्ड लॉक ----------
const unlocked = () => { set(sessionStorage, 'ts4unlocked', '1'); const l = $('lock'); if (l) l.remove(); };
const passed = () => { unlocked(); if (get(localStorage, 'ts4block') !== 'off') set(localStorage, 'ts4block', 'on'); };
if (auth && !DEMO) {
  const login = auth.login, signup = auth.signup;
  auth.login = async (who, password) => { set(sessionStorage, 'ts4unlocked', '1'); try { const r = await login(who, password); passed(); return r; } catch (e) { if (!$('lock')) set(sessionStorage, 'ts4unlocked', null); throw e; } };
  auth.signup = async (...a) => { set(sessionStorage, 'ts4unlocked', '1'); const r = await signup(...a); passed(); return r; };
}
function lockScreen() {
  let email = '';
  try { email = JSON.parse(localStorage.getItem('sb-' + new URL(URL_).hostname.split('.')[0] + '-auth-token')).user.email; } catch (e) {}
  if (!email) return;
  const password = el('input');
  password.type = 'password';
  password.placeholder = 'पासवर्ड';
  password.autocomplete = 'current-password';
  const open = async () => {
    if (!password.value) return alert('पासवर्ड लिखें');
    try { await auth.login({ email }, password.value); }
    catch (e) { alert(/invalid/i.test(e.message) ? 'पासवर्ड गलत है' : e.message); }
  };
  password.onkeydown = e => { if (e.key === 'Enter') open(); };
  const box = el('div', '', el('div', 'form', el('div', '', el('span', 'logo', 'AV ROYAL')), el('p', 'gray', email), password,
    btn('btn blue', open, 'खोलें'),
    btn('link', async () => { if (!confirm('लॉग आउट करें? फिर ईमेल और पासवर्ड से लॉग इन करना होगा।')) return; await api.logout(); unlocked(); set(sessionStorage, 'ts4unlocked', null); }, 'लॉग आउट करें')));
  box.id = 'lock';
  document.body.append(box);
}
if (!DEMO && get(localStorage, 'ts4block') === 'on' && !get(sessionStorage, 'ts4unlocked')) lockScreen();

// ---------- ऐप इंस्टॉल ----------
const base = location.href.split(/[?#]/)[0].replace(/[^/]*$/, '');
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f58529"/><stop offset=".5" stop-color="#dd2a7b"/><stop offset="1" stop-color="#8134af"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/><text x="256" y="320" font-family="serif" font-style="italic" font-weight="700" font-size="200" text-anchor="middle" fill="#fff">AV</text></svg>';
const icon_ = 'data:image/svg+xml,' + encodeURIComponent(svg);
const link = el('link');
link.rel = 'manifest';
link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify({ name: 'AV ROYAL', short_name: 'AV ROYAL', start_url: base, scope: base, display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff',
  icons: ['192x192', '512x512'].map(sizes => ({ src: icon_, sizes, type: 'image/svg+xml', purpose: 'any' })) }));
document.head.append(link);
let installer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; });
async function install() {
  if (installer) { installer.prompt(); installer = null; }
  else alert('Chrome में ऊपर ⋮ दबाएँ, फिर "होम स्क्रीन में जोड़ें" या "ऐप इंस्टॉल करें" चुनें।');
}

// ---------- समय वाला ब्लॉक ----------
const oldVisible = visible;
visible = d => oldVisible({ ...d, blocks: (d.blocks || []).filter(b => !b.until || new Date(b.until) > new Date()) });
safety = (id, what) => {
  const block = days => async () => {
    if (!confirm(person(id).username + ' को ' + (days ? days + ' दिन के लिए ' : '') + 'ब्लॉक करें?')) return;
    closeSheet();
    const row = { blocker: me, blocked: id };
    if (days) row.until = new Date(Date.now() + days * 864e5).toISOString();
    await api.remove('blocks', { blocker: me, blocked: id });
    await add('blocks', row);
    go('home');
  };
  openSheet(() => [el('b', '', person(id).username),
    el('p', '', btn('btn', () => report(id, what), '🚩 रिपोर्ट करें')),
    el('p', '', btn('btn', block(1), '⛔ 1 दिन के लिए ब्लॉक')),
    el('p', '', btn('btn', block(7), '⛔ 7 दिन के लिए ब्लॉक')),
    el('p', '', btn('btn', block(0), '⛔ जब तक आप चाहें'))]);
};
SETTINGS.blocked[1] = () => {
  const list = S.blocks.filter(b => b.blocker === me);
  return [...list.map(b => el('div', 'row', avatar(b.blocked, 40),
    el('div', 'grow', el('b', '', person(b.blocked).username), el('div', 'gray', b.until ? new Date(b.until).toLocaleString('hi-IN') + ' तक' : 'जब तक आप न हटाएँ')),
    btn('btn', () => del('blocks', { blocker: me, blocked: b.blocked }), 'अनब्लॉक'))), list.length ? null : el('div', 'empty', 'कोई ब्लॉक नहीं')].filter(Boolean);
};

// ---------- वेरिफ़िकेशन टिक ----------
if (api && !DEMO) {
  TABLES.push('badges');
  const load = api.load;
  api.load = async () => {
    try { return await load(); }
    catch (e) {
      if (!/t_badges/.test(e.message || '') || !TABLES.includes('badges')) throw e;
      TABLES.splice(TABLES.indexOf('badges'), 1);
      return load();
    }
  };
}
const LEVELS = [['blue', 'ब्लू टिक', 10000, '#1d9bf0'], ['silver', 'सिल्वर टिक', 100000, '#9ca3af'], ['gold', 'गोल्डन टिक', 1000000, '#e0a100']];
const rows = id => ((S && S.badges) || []).filter(b => b.user_id === id);
function tick(id) {
  const best = [...LEVELS].reverse().find(l => rows(id).some(b => b.level === l[0] && b.status === 'approved'));
  if (!best) return null;
  const t = el('span', 'tick', '✓');
  t.style.background = best[3];
  t.title = best[1];
  return t;
}
const oldAvatar = avatar;
avatar = (id, size) => { const a = oldAvatar(id, size), t = tick(id); if (t && size >= 30) a.append(t); return a; };
const oldCard = postCard;
postCard = post => { const card = oldCard(post), name = card.querySelector('.row b'), t = tick(post.user_id); if (name && t) name.append(t); return card; };
const oldProfile = PAGES.profile;
PAGES.profile = () => { const page = oldProfile(), t = tick(view.id || me); if (t) page.top[1].append(t); return page; };

function verifyForm() {
  const name = el('input'), reason = el('input');
  name.placeholder = 'पूरा नाम';
  reason.placeholder = 'आप किस लिए जाने जाते हैं?';
  openSheet(() => {
    const followers = S.follows.filter(f => f.following === me).length;
    return [el('b', '', 'वेरिफ़िकेशन टिक'), el('div', 'gray', 'आपके फ़ॉलोअर्स: ' + followers), name, reason,
      ...LEVELS.map(([level, label, need, color]) => {
        const mine = rows(me).find(b => b.level === level);
        const dot = el('span', 'tick', '✓');
        dot.style.background = color;
        const status = mine ? ({ pending: 'जाँच हो रही है', approved: 'मिल गया', rejected: 'मना हो गया' })[mine.status] : need.toLocaleString('en-IN') + ' फ़ॉलोअर्स पर';
        return el('div', 'row', dot, el('div', 'grow', el('b', '', label), el('div', 'gray', status)),
          !mine && followers >= need ? btn('btn blue', async () => {
            if (!name.value.trim()) return alert('पूरा नाम लिखें');
            await add('badges', { user_id: me, level, full_name: name.value.trim(), reason: reason.value.trim() });
            alert('फ़ॉर्म भेज दिया गया');
          }, 'फ़ॉर्म भेजें') : null);
      })];
  });
}

// ---------- सेटिंग ----------
const oldMain = SETTINGS.main[1];
SETTINGS.main[1] = () => {
  const on = get(localStorage, 'ts4block') === 'on';
  return [head('वेरिफ़िकेशन और सुरक्षा'),
    item('✔️ वेरिफ़िकेशन टिक', verifyForm),
    item('🔒 ऐप खोलने पर पासवर्ड', () => {
      if (!on && !confirm('आपको अपना पासवर्ड याद है? भूल गए तो ऐप नहीं खुलेगा।')) return;
      set(localStorage, 'ts4block', on ? 'off' : 'on');
      set(sessionStorage, 'ts4unlocked', '1');
      render();
    }, on ? 'चालू' : 'बंद'),
    item('📲 ऐप इंस्टॉल करें', install),
    ...oldMain()];
};

if (me && S && S.profiles && !$('app').hidden) render();
})();
