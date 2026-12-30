// एडमिन की पहचान सबको दिखे, और एडमिन पैनल का बटन सिर्फ़ एडमिन को
(() => {
let asked = null, admins = [];
async function check() {
  if (!me || asked === me) return;
  const id = asked = me;
  try {
    const token = JSON.parse(localStorage.getItem('sb-' + new URL(URL_).hostname.split('.')[0] + '-auth-token')).access_token;
    const r = await fetch(URL_ + '/rest/v1/t_admins?select=user_id', { headers: { apikey: KEY_, Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error(r.status);
    admins = (await r.json()).map(a => a.user_id);
    render();
  } catch (e) { setTimeout(() => { if (asked === id) asked = null; }, 10000); }
}
const label = () => el('span', 'badge', '👑 एडमिन');
const oldProfile = PAGES.profile;
PAGES.profile = () => {
  const page = oldProfile(), id = view.id || me;
  if (admins.includes(id)) page.body.splice(1, 0, el('div', 'pad', label()));
  if (id === me && admins.includes(me)) page.body.splice(2, 0, el('div', 'two', btn('btn blue', () => { location.href = 'admin.html'; }, '🛡️ एडमिन पैनल')));
  return page;
};
const oldCard = postCard;
postCard = post => {
  const card = oldCard(post), name = card.querySelector('.row b');
  if (name && admins.includes(post.user_id)) name.append(' ', label());
  return card;
};
const oldRender = render;
render = () => { oldRender(); check(); };
if (me && S && S.profiles && !$('app').hidden) render();
})();
