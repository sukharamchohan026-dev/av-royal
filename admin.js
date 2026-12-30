// सिर्फ़ एडमिन को एडमिन पैनल का बटन
(() => {
let asked = null, admin = null;
async function check() {
  if (!me || asked === me) return;
  const id = asked = me;
  try {
    const token = JSON.parse(localStorage.getItem('sb-' + new URL(URL_).hostname.split('.')[0] + '-auth-token')).access_token;
    const r = await fetch(URL_ + '/rest/v1/rpc/av_is_admin', { method: 'POST', headers: { apikey: KEY_, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) throw new Error(r.status);
    if (await r.json() === true) { admin = id; render(); }
  } catch (e) { setTimeout(() => { if (asked === id) asked = null; }, 10000); }
}
const open = () => { location.href = 'admin.html'; };
const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile();
  if (admin === me && (view.id || me) === me) page.body.splice(1, 0, el('div', 'two', btn('btn blue', open, '🛡️ एडमिन पैनल')));
  return page;
};
const oldRender = render;
render = () => { oldRender(); check(); };
if (me && S && S.profiles && !$('app').hidden) render();
})();
