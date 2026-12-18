// All screens, rendered as HTML strings from state.
import {
  S, active, person, nameOf, monsterOf, pagesToday, pagesLeftToday, weekPages, streak, quests, raid, ranking,
  achievements, duelView, badges, today, daily, foughtToday, trainer, boostEnd, ownsMusic, bgm, labPair,
} from './state.js';
import {
  ELEMENTS, levelInfo, stageName, monsterImg, timeAgo, fighter, elementMult, MOVES, league, hash,
  HABITATS, DUEL_TYPES, addDays, parseDay, weekStart, perkText, guardFactor, STARTERS, fusable, isHybrid, RARE_WILD_CHANCE, RARE_WILD_CHANCE_HYBRID, HATCH_PAGES, DAILY_PAGE_LIMIT, MAX_ENERGY, PAGES_PER_ENERGY, EVOLVE_1, EVOLVE_2, diffDays, streakBonus, XP_BOOST_PRICE, XP_BOOST_MINUTES, MUSIC, FINISH_BOOST_MIN_PAGES, FINISH_BOOST_HOURS, FINISH_BONUS, MAX_LEVEL, xpForLevel, frozenDays,
} from './game.js';
import { db } from './db.js';
import { prefs, previewing } from './audio.js';
import { ic } from './icons.js';

const RAID_IMG = 'assets/monsters/dark-3.webp', RAID_DEAD_IMG = 'assets/monsters/dark-defeated.webp';
const elIc = (k) => ic(ELEMENTS[k].icon, `i-el el-${k}`);
const lgIc = (lg) => ic(lg.icon, `i-${lg.tint}`);
export const COIN = '<img class="ico" src="assets/coin.webp" alt="coins">';
export const ENERGY = '<img class="ico" src="assets/energy.webp" alt="energy">';
export const STREAK = '<img class="ico" src="assets/streak.webp" alt="">';
// an icon name from icons.js, or ready-made <img> HTML like STREAK
const anyIc = (x) => (x.startsWith('<') ? x : ic(x));
export const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString();
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const until = (ms) => `${new Date(ms).toDateString() === new Date().toDateString() ? '' : 'tomorrow '}${clock(ms)}`; // "17:05" or "tomorrow 17:05"
const pct = (a, b) => Math.max(0, Math.min(100, b ? (a / b) * 100 : 0));
const bar = (a, b, cls = '') => `<div class="bar ${cls}"><i style="width:${pct(a, b)}%"></i></div>`;
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;

const NAV_ICONS = { home: 'house', library: 'books', arena: 'sword', friends: 'users', stats: 'chart-bar', me: 'user-circle' };

const monImg = (mon, cls = '') => {
  const { stage } = levelInfo(mon.xp);
  return `<img class="${cls}" src="${monsterImg(mon.element, stage)}" alt="${h(stageName(mon.element, stage))}" draggable="false">`;
};
const avatar = (profile, size = '') => {
  const m = profile && monsterOf(profile);
  return `<span class="avatar ${size} ${m ? 'el-' + m.element : ''}">${m ? monImg(m) : ic('egg')}</span>`;
};
const cover = (b, cls = '') => b.cover_url?.startsWith('https://covers.openlibrary.org/')
  ? `<img class="cover ${cls}" src="${h(b.cover_url)}" alt="" loading="lazy">`
  : `<div class="cover fake ${cls}" style="--hue:${hash(b.title) % 360}"><span>${h(b.title)}</span></div>`;

// ---------- auth + starter ----------
function authView() {
  const signup = S.auth.mode === 'signup';
  return `<main class="auth">
    <div class="eggs">${['water', 'fire', 'plant'].map((e, i) => `<img src="${monsterImg(e, 0)}" alt="" style="--i:${i}">`).join('')}</div>
    <h1 class="logo">Pagelings</h1>
    <p class="tagline">Read pages. Raise a monster. Out-read your friends.</p>
    <div class="seg">
      <button data-a="authMode" data-mode="signup" class="${signup ? 'on' : ''}">New trainer</button>
      <button data-a="authMode" data-mode="login" class="${signup ? '' : 'on'}">Log in</button>
    </div>
    <form data-form="auth" class="stack">
      <input id="au-name" value="${h(S.auth.name || '')}" placeholder="Trainer name" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" required>
      <input id="au-pass" type="password" placeholder="Password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="6" required>
      ${S.auth.error ? `<p class="err">${h(S.auth.error)}</p>` : ''}
      <button class="btn primary big">${signup ? 'Get my egg' : 'Log in'}</button>
    </form>
    <p class="fine">${db.online
      ? (signup ? 'No email needed. Pick a password you will remember — there is no reset.' : 'Welcome back, trainer.')
      : 'Demo mode: saved on this device only, with practice bots as friends.'}</p>
  </main>`;
}

function starterView() {
  const pick = S.starter.element;
  return `<main class="starter">
    <h1>Choose your egg</h1>
    <p class="muted">It hatches after ${HATCH_PAGES} pages of reading.</p>
    <div class="starters">${STARTERS.map((k) => [k, ELEMENTS[k]]).map(([k, e]) => `
      <button class="starter-card el-${k} ${pick === k ? 'on' : ''}" data-a="pickStarter" data-el="${k}">
        <img src="${monsterImg(k, 0)}" alt="${e.name} egg">
        <div><b>${elIc(k)} ${e.name}</b><small>${e.blurb}</small><small class="beats">Strong against ${e.beats.map((b) => ELEMENTS[b].name).join(' & ')}</small><small class="perk">${ic('sparkle')} ${e.perk.name}: ${perkText(k)}</small></div>
      </button>`).join('')}</div>
    <form data-form="starter" class="stack">
      <input id="st-name" placeholder="Name your monster" maxlength="20" value="${h(S.starter.name)}" required>
      <button class="btn primary big" ${pick ? '' : 'disabled'}>${pick ? `Start with ${ELEMENTS[pick].name}` : 'Pick an egg'}</button>
    </form>
  </main>`;
}

// ---------- home ----------
function mood(mon, info) {
  const pt = pagesToday(), goal = S.me.daily_goal, st = streak();
  if (info.level === 0) return info.cur >= HATCH_PAGES * 0.6 ? 'Something is moving inside…' : '…zzz… (read to me?)';
  if (pt >= goal) return 'That was delicious. Same time tomorrow?';
  if (pt > 0) return `Yum, pages! ${goal - pt} more to hit our goal.`;
  if (S.me.last_read && diffDays(S.me.last_read, today()) >= 2) return 'I missed you. Read me something?';
  if (st > 0) return `Our ${st}-day streak needs you today!`;
  return 'Got ten minutes? Let’s read!';
}

function topbar() {
  const st = streak(), lit = S.me.last_read === today();
  return `<header class="topbar">
    <span class="stat ${lit ? 'lit' : ''}" title="Day streak">${STREAK} <b>${st}</b></span>
    <span class="stat" title="Battle energy">${ENERGY} <b>${S.me.energy}</b><small>/${MAX_ENERGY}</small></span>
    <button class="stat" data-a="go" data-tab="shop" title="Coins">${COIN} <b>${fmt(S.me.coins)}</b></button>
  </header>`;
}

function stageCard() {
  const mon = active(), info = levelInfo(mon.xp);
  const next = info.level === 0 ? 'to hatch' : info.level + 1 === EVOLVE_1 || info.level + 1 === EVOLVE_2 ? 'to evolve!' : `to level ${info.level + 1}`;
  return `<section class="stage hab-${S.me.habitat} el-${mon.element}">
    <div class="stage-top">
      <span class="chip">${info.level ? `Lv ${info.level}` : 'Egg'}</span>
      <span class="chip">${ic(ELEMENTS[mon.element].icon)} ${stageName(mon.element, info.stage)}</span>
    </div>
    <p class="bubble">${h(mood(mon, info))}</p>
    <button class="mon ${info.level === 0 ? 'egg' : ''}" data-a="pet" aria-label="Pet ${h(mon.name)}">${monImg(mon)}</button>
    <div class="stage-info">
      <h2>${h(mon.name)}</h2>
      ${bar(info.cur, info.need, 'xp')}
      <small>${info.need - info.cur} pages ${next}</small>
    </div>
    ${S.monsters.length > 1 ? `<div class="team">${S.monsters.map((m) => `
      <button class="${m.id === mon.id ? 'on' : ''} el-${m.element}" data-a="setActive" data-id="${m.id}" aria-label="Switch to ${h(m.name)}">${monImg(m)}</button>`).join('')}</div>` : ''}
  </section>`;
}

function homeView() {
  const pt = pagesToday(), goal = S.me.daily_goal, reading = S.books.filter((b) => b.status === 'reading');
  const r = raid(), bonus = streakBonus(streak());
  return `${topbar()}${stageCard()}
    <button class="btn primary big wide" data-a="openLog">${ic('book-open')} Log reading</button>
    ${fusionBanner()}
    <section class="card goal">
      <div class="ring" style="--p:${pct(pt, goal)}"><b>${pt}</b><small>/ ${goal}</small></div>
      <div><h3>${pt >= goal ? 'Daily goal done!' : 'Today’s pages'}</h3>
        <p class="muted">${pt >= goal ? 'Everything extra is bonus XP for your monster.' : `${goal - pt} pages to go.`}
        ${bonus > 1 ? `<br>Streak bonus: +${Math.round((bonus - 1) * 100)}% XP` : ''}
        ${boostEnd() ? `<br><img class="ico" src="assets/xp-potion.webp" alt=""> Double XP until ${until(boostEnd())}` : ''}</p></div>
    </section>
    ${reading.length ? `<h3 class="h">Keep reading</h3><div class="hscroll">${reading.map((b) => `
      <button class="bookchip" data-a="openLog" data-id="${b.id}">${cover(b)}
        <span><b>${h(b.title)}</b>${bar(b.current_page, b.total_pages)}<small>p. ${b.current_page} / ${b.total_pages}</small></span>
      </button>`).join('')}</div>` : `
      <button class="card empty" data-a="sheet" data-s="addbook"><b>＋ Add your first book</b><small>Search by title or type it in.</small></button>`}
    <h3 class="h">Daily quests</h3>
    <section class="card list">${quests().map((q) => `
      <div class="quest ${q.claimed ? 'claimed' : q.done ? 'ready' : ''}">
        <div><b>${h(q.text)}</b>${bar(q.cur, q.max)}</div>
        ${q.claimed ? `<span class="qdone" role="img" aria-label="Reward claimed">${ic('tick')}</span>` : q.done
          ? `<button class="qclaim" data-a="claimQuest" data-id="${q.id}" aria-label="Claim ${q.reward} coins">+${q.reward} ${COIN}</button>`
          : `<span class="reward">${q.reward} ${COIN}</span>`}
      </div>`).join('')}</section>
    <button class="card raidmini" data-a="go" data-tab="arena" data-sub="raid">
      <img class="shadowbeast ${r.dead ? 'dead' : ''}" src="${r.dead ? RAID_DEAD_IMG : RAID_IMG}" alt="">
      <span><small>WEEKLY RAID</small><b>${h(r.name)}</b>${bar(r.left, r.hp, 'hp')}
      <small>${r.dead ? 'Defeated! Claim your reward.' : `${fmt(r.left)} HP left · ${plural(r.daysLeft, 'day')}`}</small></span>
    </button>`;
}

// ---------- library ----------
function libraryView() {
  const sub = S.sub.library;
  const books = S.books.filter((b) => b.status === sub);
  const empty = { reading: 'Nothing on the go. Add a book to start feeding your monster.', finished: 'Finished books land here.', wishlist: 'Save books you want to read next.' }[sub];
  return `<header class="title"><h1>Library</h1><button class="btn primary sm" data-a="sheet" data-s="addbook">＋ Add book</button></header>
    <div class="seg">${[['reading', 'Reading'], ['finished', 'Finished'], ['wishlist', 'Wishlist']].map(([k, n]) =>
      `<button data-a="sub" data-tab="library" data-sub="${k}" class="${sub === k ? 'on' : ''}">${n} <small>${S.books.filter((b) => b.status === k).length}</small></button>`).join('')}</div>
    ${books.length ? `<div class="books">${books.map((b) => `
      <button class="book" data-a="sheet" data-s="book" data-id="${b.id}">${cover(b)}
        <span class="meta"><b>${h(b.title)}</b><small>${h(b.author)}</small>
        ${b.status === 'reading' ? `${bar(b.current_page, b.total_pages)}<small>${Math.round(pct(b.current_page, b.total_pages))}% · p. ${b.current_page} / ${b.total_pages}</small>` : ''}
        ${b.status === 'finished' ? `<small class="stars">${[1, 2, 3, 4, 5].map((n) => ic('star', n <= (b.rating || 0) ? '' : 'off')).join('')}</small>` : ''}
        ${b.status === 'wishlist' ? `<small>${b.total_pages} pages</small>` : ''}</span>
      </button>`).join('')}</div>` : `<p class="emptynote">${empty}</p>`}`;
}

// ---------- arena ----------
function matchup(mine, theirs) {
  const m = elementMult(mine, theirs), r = elementMult(theirs, mine);
  if (m > 1) return '<span class="tag good">You have the edge</span>';
  if (r > 1) return '<span class="tag bad">Risky matchup</span>';
  return '';
}

function battleTab() {
  const mon = active(), me = fighter(mon), lg = league(S.me.trophies);
  const egg = me.level === 0, can = !egg && S.me.energy > 0;
  const pips = Array.from({ length: MAX_ENERGY }, (_, i) => `<i class="${i < S.me.energy ? 'on' : ''}"></i>`).join('');
  const el = ELEMENTS[mon.element], perk = el.perk;
  return `<section class="fcard el-${mon.element}"><div class="fcard-frame">
      <div class="fcard-in">
        <span class="fcard-ribbon" aria-label="${el.name} family">${ic(el.icon)}</span>
        <div class="fcard-mon">${monImg(mon)}<i class="fcard-rock"></i></div>
        <div class="fcard-info">
          <h2 class="fcard-name"><span>${h(mon.name)}</span><em>Lv. ${me.level}</em></h2>
          ${egg ? '<p class="fcard-box fcard-note">Eggs can’t fight. Hatch it first!</p>' : `
          <div class="fcard-stats">
            <span class="fcard-box">${ic('heart', 'i-hp')} <b>${me.maxHp}</b> HP</span>
            <span class="fcard-box">${ic('sword')} <b>${me.atk}</b> ATK</span>
          </div>
          <div class="fcard-box fcard-perk"><span class="hexa">${ic(el.icon)}</span>
            <p><b>${perk.name}</b> <small>· ${perk.healMult || perk.immuneGuard ? 'Guard' : el.blast}</small><br><span>${perkText(mon.element, false)}</span></p></div>`}
          <div class="fcard-box fcard-league">${lgIc(lg)} ${lg.name} league <i>·</i> ${ic('trophy', 'i-gold')} ${fmt(S.me.trophies)}</div>
          <div class="fcard-energy" aria-label="${S.me.energy} of ${MAX_ENERGY} energy"><span class="orb">${ENERGY}</span>${pips}</div>
        </div>
      </div>
    </div></section>
    <p class="hint">Every ${PAGES_PER_ENERGY} pages you read charges 1 ${ENERGY}. A battle costs 1 ${ENERGY}.</p>
    <h3 class="h">Opponents</h3>
    <section class="card list">
      <div class="row"><span class="avatar wild">${ic('spiral')}</span>
        <div><b>Wild encounter</b><small>A random monster near your level${isHybrid(mon.element) ? ` · ${ic('sparkle', 'i-gold')} rare monsters show up 1 in ${Math.round(1 / RARE_WILD_CHANCE_HYBRID)} battles with ${h(mon.name)} (normally 1 in ${Math.round(1 / RARE_WILD_CHANCE)})` : ''}</small></div>
        <button class="btn primary sm" data-a="fight" ${can ? '' : 'disabled'}>Fight</button></div>
      ${S.friends.map((f) => {
        const fm = monsterOf(f); if (!fm) return '';
        const fi = levelInfo(fm.xp);
        return `<div class="row">${avatar(f)}
          <div><b>${h(f.username)}</b><small>${h(fm.name)} · ${fi.level ? `Lv ${fi.level} ${stageName(fm.element, fi.stage)}` : 'still an egg'}</small>${fi.level && !egg ? matchup(mon.element, fm.element) : ''}</div>
          <button class="btn primary sm" data-a="fight" data-id="${f.id}" ${can && fi.level && !foughtToday(f.id) ? '' : 'disabled'}>${foughtToday(f.id) ? 'Tomorrow' : 'Fight'}</button></div>`;
      }).join('')}
    </section>
    ${S.battles.length ? `<h3 class="h">Battle log</h3><section class="card list">${S.battles.map((b) => {
      const atk = b.attacker === S.me.id, won = atk ? b.won : !b.won;
      const text = atk
        ? `You ${b.won ? 'beat' : 'lost to'} ${b.defender ? h(nameOf(b.defender)) + '’s ' : 'a wild '}${h(b.d_mon.name)}`
        : `${h(nameOf(b.attacker))} attacked ${h(b.d_mon.name)} and ${b.won ? 'won' : 'lost'}`;
      return `<div class="row"><span class="result ${won ? 'w' : 'l'}">${won ? 'W' : 'L'}</span><div><b>${text}</b><small>${timeAgo(b.created_at)}</small></div></div>`;
    }).join('')}</section>` : ''}`;
}

function duelsTab() {
  const groups = { invites: [], active: [], sent: [], done: [] };
  for (const d of S.duels) {
    const v = duelView(d);
    if (d.status === 'pending') groups[v.mine ? 'sent' : 'invites'].push([d, v]);
    else if (d.status === 'active') groups.active.push([d, v]);
    else if (!v.claimed) groups.done.push([d, v]);
  }
  const versus = (d, v) => {
    const total = Math.max(1, v.my + v.their);
    return `<div class="versus"><span>You<b>${v.my}</b></span>
      <div class="tug"><i style="width:${v.my + v.their ? (v.my / total) * 100 : 50}%"></i></div>
      <span>${h(nameOf(v.other))}<b>${v.their}</b></span></div>`;
  };
  const type = (d) => `${DUEL_TYPES[d.days]?.name || 'Duel'} · ${plural(d.days, 'day')} · ${d.prize} ${COIN}`;
  return `<button class="btn primary wide" data-a="sheet" data-s="newduel" ${S.friends.length ? '' : 'disabled'}>${ic('sword')} Challenge a friend</button>
    <p class="hint">A reading race: whoever reads more pages before time runs out takes the prize.</p>
    ${groups.invites.map(([d, v]) => `<section class="card duel invite"><small>INVITE · ${type(d)}</small>
      <div class="row">${avatar(person(v.other))}<div><b>${h(nameOf(v.other))} challenged you!</b></div></div>
      <div class="btns"><button class="btn primary sm" data-a="duelAccept" data-id="${d.id}">Accept</button>
      <button class="btn ghost sm" data-a="duelDecline" data-id="${d.id}">Decline</button></div></section>`).join('')}
    ${groups.done.map(([d, v]) => {
      const won = d.winner === S.me.id, tie = !d.winner;
      return `<section class="card duel ${won ? 'won' : ''}"><small>FINISHED · ${type(d)}</small>${versus(d, v)}
        <button class="btn ${won || tie ? 'gold' : 'ghost'} sm wide" data-a="duelClaim" data-id="${d.id}">
        ${won ? `You won! Claim ${d.prize} ${COIN}` : tie ? `Tie! Claim ${Math.floor(d.prize / 2)} ${COIN}` : `${h(nameOf(v.other))} won. Rematch later!`}</button></section>`;
    }).join('')}
    ${groups.active.map(([d, v]) => `<section class="card duel"><small>${type(d)} · ${v.daysLeft <= 1 ? 'ends tonight' : `${v.daysLeft} days left`}</small>${versus(d, v)}</section>`).join('')}
    ${groups.sent.map(([d, v]) => `<section class="card duel"><small>WAITING · ${type(d)}</small>
      <div class="row">${avatar(person(v.other))}<div><b>Waiting for ${h(nameOf(v.other))}</b></div>
      <button class="btn ghost sm" data-a="duelDecline" data-id="${d.id}">Cancel</button></div></section>`).join('')}
    ${Object.values(groups).every((g) => !g.length) ? `<p class="emptynote">${S.friends.length ? 'No duels yet. Pick a friend and start one.' : 'Add a friend first, then challenge them here.'}</p>` : ''}`;
}

function raidTab() {
  const r = raid();
  return `<section class="card raid ${r.dead ? 'dead' : ''}">
      <small>WEEKLY RAID · ${r.dead ? 'DEFEATED' : `${plural(r.daysLeft, 'day')} left`}</small>
      <img class="shadowbeast big" src="${r.dead ? RAID_DEAD_IMG : RAID_IMG}" alt="">
      <h2>${h(r.name)}</h2><p class="muted">${h(r.line)}</p>
      ${bar(r.left, r.hp, 'hp')}<p><b>${fmt(r.left)}</b> / ${fmt(r.hp)} HP</p>
      ${r.dead ? (r.claimed ? `<p class="tick">Reward claimed ${ic('check')}</p>`
        : r.mine > 0 ? `<button class="btn gold wide" data-a="raidClaim">Claim ${r.reward} ${COIN} + <img class="ico" src="assets/streak-freeze.webp" alt=""> streak freeze</button>` : '<p class="muted">Read at least a page this week to share the loot.</p>')
        : '<p class="hint">Every page you and your friends read this week deals 1 damage. Beat it together before Monday.</p>'}
    </section>
    <h3 class="h">Damage dealt</h3>
    <section class="card list">${r.members.map((m, i) => `<div class="row"><span class="rank">${i + 1}</span>${avatar(m.p)}
      <div><b>${h(nameOf(m.p.id))}</b>${bar(m.pages, Math.max(1, r.members[0].pages))}</div><b>${fmt(m.pages)}</b></div>`).join('')}</section>`;
}

function arenaView() {
  const sub = S.sub.arena, b = badges();
  return `<header class="title"><h1>Arena</h1></header>
    <div class="seg">${[['battle', 'Battle'], ['duels', 'Duels'], ['raid', 'Raid']].map(([k, n]) =>
      `<button data-a="sub" data-tab="arena" data-sub="${k}" class="${sub === k ? 'on' : ''}">${n}${k === 'duels' && b.arena ? `<em>${b.arena}</em>` : ''}</button>`).join('')}</div>
    ${sub === 'battle' ? battleTab() : sub === 'duels' ? duelsTab() : raidTab()}`;
}

// ---------- friends ----------
function eventLine(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'read': return `read <b>${plural(d.pages, 'page')}</b> of <i>${h(d.title)}</i>`;
    case 'start': return `started reading <i>${h(d.title)}</i>`;
    case 'finish': return `finished <i>${h(d.title)}</i> ${ic('confetti', 'i-gold')}`;
    case 'hatch': return `hatched <b>${h(d.name)}</b> the ${stageName(d.element, 1)} ${ic('egg-crack', 'i-gold')}`;
    case 'evolve': return `<b>${h(d.name)}</b> evolved into ${stageName(d.element, d.stage)} ${ic('sparkle', 'i-gold')}`;
    case 'level': return `<b>${h(d.name)}</b> reached level ${d.level}`;
    case 'streak': return `is on a <b>${d.days}-day streak</b> ${STREAK}`;
    case 'battle': return `beat <b>${h(d.foe)}</b> in battle ${ic('sword')}`;
    case 'egg': return `adopted a new ${ELEMENTS[d.element]?.name} egg ${ic('egg')}`;
    case 'fuse': return `bred a <b>${ELEMENTS[d.element]?.name}</b> egg from ${(d.parents || []).map((p) => ELEMENTS[p]?.name).join(' + ')} ${ic('dna')}`;
    default: return 'did something bookish';
  }
}

function feedTab() {
  if (!S.events.length) return '<p class="emptynote">Your feed is quiet. Log some reading or add friends to see what they’re up to.</p>';
  return `<section class="feed">${S.events.map((e) => {
    const n = S.cheers.filter((c) => c.event_id === e.id), mine = n.some((c) => c.user_id === S.me.id);
    return `<article class="card post"><button class="avbtn" ${openProfile(e.user_id)} aria-label="View ${h(nameOf(e.user_id))}’s profile">${avatar(person(e.user_id))}</button>
      <div><p>${['evolve', 'level'].includes(e.type) ? (e.user_id === S.me.id ? 'Your' : `${h(nameOf(e.user_id))}’s`) : `<b>${h(nameOf(e.user_id))}</b>`} ${eventLine(e)}</p><small>${timeAgo(e.created_at)}</small></div>
      <button class="cheer ${mine ? 'on' : ''}" data-a="cheer" data-id="${e.id}" aria-label="Cheer">${ic('hands-clapping')}${n.length ? ` <b>${n.length}</b>` : ''}</button>
    </article>`;
  }).join('')}</section>`;
}

function rankTab() {
  const rows = ranking();
  return `<p class="hint">Pages read since Monday. Resets every week.</p>
    <section class="card list">${rows.map((r, i) => `<button class="row ${r.p.id === S.me.id ? 'me' : ''}" ${openProfile(r.p.id)}>
      <span class="rank r${i + 1}">${['gold', 'silver', 'bronze'][i] ? ic('medal', `i-${['gold', 'silver', 'bronze'][i]}`) : i + 1}</span>${avatar(r.p)}
      <div><b>${h(nameOf(r.p.id))}</b><small>${STREAK} ${r.p.id === S.me.id ? streak() : r.p.streak} day streak</small></div>
      <b class="num">${fmt(r.pages)}<small> pages</small></b></button>`).join('')}</section>
    ${rows.length < 2 ? '<p class="emptynote">Add friends to make this a real race.</p>' : ''}`;
}

function friendsTab() {
  return `<form data-form="addFriend" class="addfriend">
      <input id="fr-name" placeholder="Friend’s trainer name" autocapitalize="none" spellcheck="false" maxlength="16" required>
      <button class="btn primary">Add</button></form>
    <p class="hint">Your trainer name is <b>${h(S.me.username)}</b>. Share it so friends can add you.</p>
    ${S.incoming.length ? `<h3 class="h">Requests</h3><section class="card list">${S.incoming.map((f) => `<div class="row">${avatar(person(f.requester))}
      <div><b>${h(nameOf(f.requester))}</b><small>wants to be friends</small></div>
      <button class="btn primary sm" data-a="friendAccept" data-id="${f.id}">Accept</button>
      <button class="btn ghost sm" data-a="friendRemove" data-id="${f.id}" aria-label="Decline">${ic('x')}</button></div>`).join('')}</section>` : ''}
    ${S.friends.length ? `<h3 class="h">Friends</h3><section class="card list">${S.friends.map((f) => {
      const m = monsterOf(f), i = m && levelInfo(m.xp);
      return `<button class="row" ${openProfile(f.id)}>${avatar(f)}
        <div><b>${h(f.username)}</b><small>${m ? `${h(m.name)} · ${i.level ? `Lv ${i.level}` : 'Egg'}` : 'No monster yet'} · ${STREAK} ${f.streak}</small></div><span class="chev">›</span></button>`;
    }).join('')}</section>` : ''}
    ${S.outgoing.length ? `<h3 class="h">Sent</h3><section class="card list">${S.outgoing.map((f) => `<div class="row">${avatar(person(f.addressee))}
      <div><b>${h(nameOf(f.addressee))}</b><small>request sent</small></div>
      <button class="btn ghost sm" data-a="friendRemove" data-id="${f.id}">Cancel</button></div>`).join('')}</section>` : ''}`;
}

function friendsView() {
  const sub = S.sub.friends, b = badges();
  return `<header class="title"><h1>Friends</h1></header>
    <div class="seg">${[['feed', 'Feed'], ['rank', 'Ranking'], ['list', 'Friends']].map(([k, n]) =>
      `<button data-a="sub" data-tab="friends" data-sub="${k}" class="${sub === k ? 'on' : ''}">${n}${k === 'list' && b.friends ? `<em>${b.friends}</em>` : ''}</button>`).join('')}</div>
    ${sub === 'feed' ? feedTab() : sub === 'rank' ? rankTab() : friendsTab()}`;
}

// ---------- stats ----------
// Charts are inline SVG in the monster's element color. Every bar/point carries data-tip;
// app.js shows it in the chart's readout line on hover/tap (no re-render).
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const shortDate = (d) => parseDay(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const longDate = (d) => parseDay(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const niceMax = (v) => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1))); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * p >= v) * p; };
const W = 320, PAD_L = 30, PAD_B = 22, PAD_T = 8;

function readsByDay() {
  const m = {};
  for (const l of S.logs) if (l.user_id === S.me.id) m[l.day] = (m[l.day] || 0) + l.pages;
  return m;
}

/** Vertical bar chart. items: [{ v, label?, tip, on? }]; goal draws a dashed reference line. */
function barChart(items, { goal = 0, h = 150, read = '' } = {}) {
  const max = niceMax(Math.max(goal * 1.15, ...items.map((i) => i.v), 5)), ch = h - PAD_B - PAD_T;
  const y = (v) => PAD_T + ch - (v / max) * ch, slot = (W - PAD_L) / items.length, bw = Math.max(3, Math.min(26, slot - 2));
  const grid = [0, max / 2, max].map((t) => `<line x1="${PAD_L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" class="c-grid"/>
    <text x="${PAD_L - 6}" y="${y(t) + 3.5}" class="c-ax" text-anchor="end">${fmt(Math.round(t))}</text>`).join('');
  const bars = items.map((it, i) => {
    const x = PAD_L + i * slot + (slot - bw) / 2, top = y(it.v), r = Math.min(4, bw / 2), hgt = PAD_T + ch - top;
    const mark = it.v > 0 ? `<path class="c-bar ${it.on ? 'on' : ''}" d="M${x},${PAD_T + ch}V${top + r}q0,-${r} ${r},-${r}h${bw - 2 * r}q${r},0 ${r},${r}V${PAD_T + ch}Z"/>` : '';
    return `<g class="c-hit" data-tip="${h_(it.tip)}"><rect x="${PAD_L + i * slot}" y="${PAD_T}" width="${slot}" height="${ch}" fill="transparent"/>${hgt > 0 ? mark : ''}
      ${it.label ? `<text x="${x + bw / 2}" y="${h - 6}" class="c-ax" text-anchor="middle">${it.label}</text>` : ''}</g>`;
  }).join('');
  const goalLine = goal ? `<line x1="${PAD_L}" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="c-goal"/>` : '';
  return `<div class="chart"><p class="chart-read" data-default="${h_(read)}">${read}</p>
    <svg viewBox="0 0 ${W} ${h}" role="img">${grid}${goalLine}${bars}</svg></div>`;
}

/** Area/line chart of a running total, with a tap target per point. */
function lineChart(points, { h = 150, read = '' } = {}) {
  const vals = points.map((p) => p.v), lo = Math.min(...vals), hiV = Math.max(...vals);
  const min = Math.max(0, Math.floor(lo - (hiV - lo) * 0.15)), max = niceMax(hiV + (hiV - min) * 0.1) || 1;
  const ch = h - PAD_B - PAD_T, step = (W - PAD_L) / Math.max(1, points.length - 1);
  const x = (i) => PAD_L + i * step, y = (v) => PAD_T + ch - ((v - min) / Math.max(1, max - min)) * ch;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const grid = [min, (min + max) / 2, max].map((t) => `<line x1="${PAD_L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" class="c-grid"/>
    <text x="${PAD_L - 6}" y="${y(t) + 3.5}" class="c-ax" text-anchor="end">${t >= 1000 ? `${(t / 1000).toFixed(t >= 10000 ? 0 : 1)}k` : Math.round(t)}</text>`).join('');
  const last = points.length - 1;
  const labels = [0, Math.round(last / 2), last].map((i) => `<text x="${x(i)}" y="${h - 6}" class="c-ax" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}">${points[i].label}</text>`).join('');
  const hits = points.map((p, i) => `<g class="c-hit c-pt" data-tip="${h_(p.tip)}"><rect x="${x(i) - step / 2}" y="${PAD_T}" width="${step}" height="${ch}" fill="transparent"/>
    <line class="c-cross" x1="${x(i)}" x2="${x(i)}" y1="${PAD_T}" y2="${PAD_T + ch}"/><circle cx="${x(i)}" cy="${y(p.v)}" r="4.5" class="c-dot"/></g>`).join('');
  return `<div class="chart"><p class="chart-read" data-default="${h_(read)}">${read}</p>
    <svg viewBox="0 0 ${W} ${h}" role="img"><defs><linearGradient id="c-fill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="var(--el)" stop-opacity=".45"/><stop offset="1" stop-color="var(--el)" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${line}L${x(last)},${PAD_T + ch}L${x(0)},${PAD_T + ch}Z" fill="url(#c-fill)"/><path d="${line}" class="c-line"/>
      <circle cx="${x(last)}" cy="${y(points[last].v)}" r="4.5" class="c-dot end"/>${labels}${hits}</svg></div>`;
}
const h_ = (s) => h(s).replace(/&lt;(\/?b)&gt;/g, '<$1>'); // tips may use <b>; everything else stays escaped

function statsView() {
  const by = readsByDay(), t = today(), goal = S.me.daily_goal, range = S.sub.stats;
  const days = (n) => Array.from({ length: n }, (_, i) => addDays(t, i - n + 1));
  const sum = (ds) => ds.reduce((n, d) => n + (by[d] || 0), 0);
  const last30 = days(30), read30 = last30.filter((d) => by[d]).length;
  const best = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  const avg30 = Math.round(sum(last30) / 30);
  const st = streak(), lit = S.me.last_read === t;

  // streak strip: this week Mon..Sun
  const wk = weekStart(t), frozen = frozenDays(S.me, by, wk, t);
  const week = DOW.map((n, i) => { const d = addDays(wk, i); return { n, d, on: !!by[d], frozen: !by[d] && frozen.has(d), future: d > t, today: d === t }; });

  // main chart
  let items, chartRead, chartGoal;
  if (range === '90') {
    const start = addDays(weekStart(t), -7 * 12);
    items = Array.from({ length: 13 }, (_, i) => {
      const ws = addDays(start, i * 7), v = sum(Array.from({ length: 7 }, (_, k) => addDays(ws, k)));
      return { v, on: v >= goal * 7, label: i % 3 === 0 || i === 12 ? shortDate(ws) : '', tip: `Week of ${shortDate(ws)} · <b>${fmt(v)}</b> pages` };
    });
    chartGoal = goal * 7;
    chartRead = `<b>${fmt(items.reduce((n, i) => n + i.v, 0))}</b> pages in 13 weeks`;
  } else {
    const ds = days(+range);
    items = ds.map((d, i) => ({ v: by[d] || 0, on: (by[d] || 0) >= goal,
      label: range === '7' ? DOW[(parseDay(d).getDay() + 6) % 7] : (ds.length - 1 - i) % 7 === 0 ? shortDate(d) : '',
      tip: `${longDate(d)} · <b>${fmt(by[d] || 0)}</b> pages` }));
    chartGoal = goal;
    chartRead = `<b>${fmt(sum(ds))}</b> pages · ${Math.round(sum(ds) / ds.length)} a day on average`;
  }

  // running total (all-time total, walked back through the 90 days of logs we have)
  const d90 = days(90);
  let run = S.me.total_pages - sum(d90);
  const cum = d90.map((d) => { run += by[d] || 0; return { v: run, label: shortDate(d), tip: `${longDate(d)} · <b>${fmt(run)}</b> pages total` }; });

  // weekday habits
  const dowTot = [0, 0, 0, 0, 0, 0, 0], dowN = [0, 0, 0, 0, 0, 0, 0];
  for (const d of d90) { const k = (parseDay(d).getDay() + 6) % 7; dowTot[k] += by[d] || 0; dowN[k]++; }
  const dowAvg = dowTot.map((v, i) => Math.round(v / Math.max(1, dowN[i]))), topDow = dowAvg.indexOf(Math.max(...dowAvg));
  const dowItems = dowAvg.map((v, i) => ({ v, on: i === topDow && v > 0, label: DOW[i], tip: `${DOW[i]} · <b>${v}</b> pages on average` }));

  // books + battles
  const fin = S.books.filter((b) => b.status === 'finished'), reading = S.books.filter((b) => b.status === 'reading').length;
  const wish = S.books.filter((b) => b.status === 'wishlist').length, rated = fin.filter((b) => b.rating);
  const avgRating = rated.length ? rated.reduce((n, b) => n + b.rating, 0) / rated.length : 0;
  const longest = [...fin].sort((a, b) => b.total_pages - a.total_pages)[0];
  const myBattles = S.battles.map((b) => (b.attacker === S.me.id ? b.won : !b.won));
  const duelsWon = S.duels.filter((d) => d.status === 'done' && d.winner === S.me.id).length;
  const lg = league(S.me.trophies);

  const kpi = (icon, c, n, label, sub = '') => `<div class="kpi" style="--c:${c}"><span>${anyIc(icon)}</span><b>${n}</b><small>${label}</small>${sub ? `<em>${sub}</em>` : ''}</div>`;
  return `<header class="title"><h1>Stats</h1></header>
    <section class="streakhero ${lit ? 'lit' : ''}">
      <div class="sh-flame"><img src="assets/streak.webp" alt=""><b>${st}</b></div>
      <div class="sh-main"><h2>${st ? `${fmt(st)}-day streak` : 'No streak yet'}</h2>
        <small>${lit ? 'You read today. Nice!' : st ? 'Read today to keep it going' : 'Read today to start one'} · Best ${plural(S.me.best_streak, 'day')}</small>
        <div class="sh-week">${week.map((w) => `<span class="${w.on ? 'on' : ''} ${w.frozen ? 'frozen' : ''} ${w.future ? 'future' : ''} ${w.today ? 'today' : ''}"${w.frozen ? ' title="Saved by a streak freeze"' : ''}><i>${w.frozen ? '<img src="assets/streak-freeze.webp" alt="Frozen">' : ''}</i><small>${w.n[0]}</small></span>`).join('')}</div>
      </div>
      ${S.me.freezes ? `<span class="sh-freeze" title="Streak freezes"><img class="ico" src="assets/streak-freeze.webp" alt=""> ${S.me.freezes}</span>` : ''}
    </section>
    <section class="kpis">
      ${kpi('book-open', 'var(--c-blue)', fmt(S.me.total_pages), 'pages read', 'all time')}
      ${kpi('books', 'var(--good)', fmt(S.me.books_done), 'books finished', reading ? `${reading} in progress` : '')}
      ${kpi('lightning', 'var(--gold)', avg30, 'pages / day', 'last 30 days')}
      ${kpi('star', 'var(--c-orange)', best ? fmt(best[1]) : 0, 'best day', best ? shortDate(best[0]) : '')}
      ${kpi('check-circle', 'var(--c-violet)', `${read30}<small>/30</small>`, 'days read', 'last 30 days')}
      ${kpi(STREAK, 'var(--bad)', S.me.best_streak, 'best streak', 'days')}
    </section>
    <h3 class="h"><span>${ic('chart-bar')} Pages read</span></h3>
    <section class="card chartcard">
      <div class="dexfilter">${[['7', '7 days'], ['30', '30 days'], ['90', '3 months']].map(([k, n]) => `<button class="${range === k ? 'on' : ''}" data-a="sub" data-tab="stats" data-sub="${k}">${n}</button>`).join('')}</div>
      ${barChart(items, { goal: chartGoal, read: chartRead })}
      <div class="c-key"><span><i class="k-bar"></i> ${range === '90' ? 'Weekly' : 'Daily'} goal hit</span><span><i class="k-bar off"></i> Under goal</span><span><i class="k-goal"></i> Goal (${fmt(chartGoal)})</span></div>
    </section>
    <h3 class="h"><span>${ic('shooting-star')} Total pages</span><small>last 3 months</small></h3>
    <section class="card chartcard">${lineChart(cum, { read: `<b>+${fmt(sum(d90))}</b> pages in 3 months · <b>${fmt(S.me.total_pages)}</b> total` })}</section>
    <h3 class="h"><span>${ic('sparkle')} Reading habits</span></h3>
    <section class="card chartcard">${barChart(dowItems, { h: 130, read: dowAvg[topDow] ? `You read the most on <b>${['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'][topDow]}</b>` : 'Log some reading to see your habits' })}</section>
    <h3 class="h"><span>${ic('books')} Bookshelf</span></h3>
    <section class="card shelfstats">
      <div class="shelfbar">${[['finished', fin.length, 'Finished'], ['reading', reading, 'Reading'], ['wishlist', wish, 'Wishlist']].map(([k, n, l]) =>
        n ? `<i class="sb-${k}" style="flex:${n}" title="${l}: ${n}"></i>` : '').join('') || '<i class="sb-empty" style="flex:1"></i>'}</div>
      <div class="shelfkey">${[['finished', fin.length, 'Finished'], ['reading', reading, 'Reading'], ['wishlist', wish, 'Wishlist']].map(([k, n, l]) => `<span><i class="sb-${k}"></i><b>${n}</b> ${l}</span>`).join('')}</div>
      <div class="shelfrows">
        <div><small>Average rating</small><b class="stars">${avgRating ? `${[1, 2, 3, 4, 5].map((n) => ic('star', n <= Math.round(avgRating) ? '' : 'off')).join('')} <span>${avgRating.toFixed(1)}</span>` : '—'}</b></div>
        <div><small>Longest book finished</small><b>${longest ? `${h(longest.title)} <span>· ${fmt(longest.total_pages)} p.</span>` : '—'}</b></div>
      </div>
    </section>
    <h3 class="h"><span>${ic('sword')} Battle record</span></h3>
    <section class="kpis">
      ${kpi('trophy', 'var(--gold)', fmt(S.me.trophies), 'trophies', `${lg.name} league`)}
      ${kpi('boxing-glove', 'var(--bad)', fmt(S.me.wins), 'battles won', 'all time')}
      ${kpi('flag-checkered', 'var(--c-blue)', duelsWon, 'duels won', 'recent')}
    </section>
    ${myBattles.length ? `<section class="card form"><small>Last ${myBattles.length} battles</small><div>${myBattles.map((w) => `<i class="${w ? 'w' : 'l'}">${w ? 'W' : 'L'}</i>`).join('')}</div>
      <small>${Math.round((myBattles.filter(Boolean).length / myBattles.length) * 100)}% won</small></section>` : ''}`;
}

// ---------- trainer card (your profile and every friend's) ----------
/** data-attrs that open a player's trainer card: your own Me tab, or a friend's sheet. */
const openProfile = (id) => (id === S.me.id ? 'data-a="go" data-tab="me"' : `data-a="profile" data-id="${id}"`);

function trainerCard(p) {
  const t = trainer(p), mon = monsterOf(p), lg = league(p.trophies), me = p.id === S.me.id;
  const ach = me && achievements();
  const stats = [
    ['book-open', fmt(p.total_pages), 'pages read', 'var(--c-blue)'],
    ['books', fmt(p.books_done), 'books finished', 'var(--good)'],
    ['egg', t.monsters.length, t.monsters.length === 1 ? 'monster' : 'monsters', 'var(--c-violet)'],
    [STREAK, p.best_streak, 'best streak', 'var(--c-orange)'],
    ['sword', fmt(p.wins), 'battles won', 'var(--bad)'],
    ['trophy', fmt(p.trophies), 'trophies', 'var(--gold)'],
  ];
  const team = [...t.monsters].sort((a, b) => b.xp - a.xp);
  return `<section class="tcard ${mon ? 'el-' + mon.element : ''}" style="--tc:${t.title.color}">
    <div class="tc-hero hab-${h(p.habitat || 'default')}">
      <span class="tc-streak">${STREAK} <b>${me ? streak() : p.streak}</b></span>
      <span class="tc-league">${lgIc(lg)} ${lg.name}</span>
      <div class="tc-mon">${mon ? monImg(mon) : ic('egg')}</div>
      <span class="tc-lv" title="Trainer level"><small>LV</small><b>${t.level}</b></span>
    </div>
    <div class="tc-id">
      <h2>${h(p.username)}</h2>
      <span class="tc-title">${ic(t.title.icon)} ${t.title.name}</span>
    </div>
    <div class="tc-xp">
      <div><b>${ic('sparkle')} ${fmt(t.xp)} XP</b><small>${t.max ? 'Max level!' : `${fmt(t.need - t.cur)} XP to Lv ${t.level + 1}`}</small></div>
      ${bar(t.cur, t.need, 'tc-bar')}
    </div>
    <div class="tc-stats">${stats.map(([icon, n, label, c]) => `
      <div style="--c:${c}"><span>${anyIc(icon)}</span><b>${n}</b><small>${label}</small></div>`).join('')}</div>
    ${team.length ? `<div class="tc-team">${team.map((m) => {
      const lv = levelInfo(m.xp).level;
      return `<span class="el-${m.element}" title="${h(m.name)}">${monImg(m)}<small>${lv ? `Lv ${lv}` : 'Egg'}</small></span>`;
    }).join('')}</div>` : ''}
    ${me ? `<div class="tc-foot"><span>${ic('medal', 'i-gold')} <b>${ach.filter((a) => a.got).length}</b>/${ach.length} badges</span>
      <span>${COIN} <b>${fmt(S.me.coins)}</b> coins</span></div>` : ''}
  </section>`;
}

// ---------- fusion lab (a page of its own, like the Shop) ----------
// A breeding rig: load two monster families into the glass tubes and the chamber in the middle shows what
// they would make. Each tube's liquid is its monster's progress to the final form. Below the rig sits the
// Pagedex, drawn as a family tree. The hybrid stays a silhouette until you can actually breed it.
const HYBRIDS = Object.keys(ELEMENTS).filter((k) => ELEMENTS[k].parents);
const bestOf = (el) => S.monsters.filter((m) => m.element === el).sort((a, b) => b.xp - a.xp)[0];
const recipeFor = (a, b) => (a && b && a !== b ? HYBRIDS.find((k) => ELEMENTS[k].parents.includes(a) && ELEMENTS[k].parents.includes(b)) : null);
// What you can load: every starter, owned or not (so you can plan ahead), and the hybrids you own.
const labFamilies = () => Object.keys(ELEMENTS).filter((k) => !isHybrid(k) || bestOf(k));

/** What the rig shows for the loaded pair: idle, same, none (no recipe), locked, ready or bred. */
function labReaction(a, b) {
  if (!a || !b) return { state: 'idle' };
  if (a === b) return { state: 'same' };
  const k = recipeFor(a, b);
  if (!k) return { state: 'none' };
  return { state: bestOf(k) ? 'bred' : fusable(S.monsters).includes(k) ? 'ready' : 'locked', k };
}

function labTube(el, slot) {
  if (!el) return `<div class="lab-tube empty"><span class="lt-cap"></span><span class="lt-glass"><span class="lt-hint">Tube ${slot}<br>empty</span></span><span class="lt-base"></span></div>`;
  const m = bestOf(el), lv = m ? levelInfo(m.xp).level : 0, full = lv >= EVOLVE_2;
  return `<button class="lab-tube el-${el} ${m ? '' : 'missing'} ${full ? 'full' : ''}" style="--fill:${m ? Math.max(10, pct(lv, EVOLVE_2)) : 0}%" data-a="labPick" data-el="${el}" aria-label="Take ${ELEMENTS[el].name} out of tube ${slot}">
    <span class="lt-cap"></span>
    <span class="lt-glass"><span class="lt-liquid"><i></i><i></i><i></i><i></i></span>${m ? monImg(m) : `<img src="${monsterImg(el, 0)}" alt="">`}</span>
    <span class="lt-base"></span></button>`;
}
function labPlate(el) {
  if (!el) return '<span class="lab-plate empty"><small>Pick a monster</small></span>';
  const m = bestOf(el), lv = m ? levelInfo(m.xp).level : 0;
  return `<span class="lab-plate el-${el}"><b>${ic(ELEMENTS[el].icon)} ${m ? h(m.name) : ELEMENTS[el].name}</b>
    <small>${!m ? 'Not on your team' : lv >= EVOLVE_2 ? `${ic('check-circle')} Final form` : lv ? `Lv ${lv} / ${EVOLVE_2}` : 'Still an egg'}</small></span>`;
}

function labChamber(r) {
  const k = r.k, mine = k && bestOf(k);
  const art = r.state === 'bred' ? monImg(mine)
    : r.state === 'ready' ? `<img src="${monsterImg(k, 0)}" alt="">`
    : r.state === 'locked' ? `<img class="sil" src="${monsterImg(k, 3)}" alt="">`
    : r.state === 'idle' ? '<b class="lc-q">?</b>' : '<span class="lc-smoke"><i></i><i></i><i></i></span>';
  return `<div class="lab-chamber"><span class="lc-neck"></span>
    <span class="lc-bulb"><span class="lc-swirl"></span><span class="lc-liquid"><i></i><i></i><i></i></span>${art}
      ${r.state === 'ready' ? '<span class="lc-sparks"><i></i><i></i><i></i><i></i></span>' : ''}</span>
    <span class="lc-stand"></span></div>`;
}

function labConsole(a, b, r) {
  const k = r.k, e = k && ELEMENTS[k], fam = (x) => (x ? `${elIc(x)} ${ELEMENTS[x].name}` : '<span class="muted">?</span>');
  const known = r.state === 'ready' || r.state === 'bred';
  const result = k ? (known ? `${elIc(k)} ${e.name}` : '???') : r.state === 'idle' ? '<span class="muted">?</span>' : '<span class="muted">nothing</span>';
  const missing = k && e.parents.find((p) => !bestOf(p));
  const name = (x) => ELEMENTS[x].name;
  const msg = { // functions, so only the message for this state is built
    idle: () => !a && !b ? 'Load two monsters from the tray below to see what they could breed.' : 'Now pick a second monster.',
    same: () => `Two ${name(a)} monsters won't fuse. Mix two different elements.`,
    none: () => isHybrid(a) || isHybrid(b) ? 'No reaction. Hybrids can\'t be fused again… yet.' : 'No reaction. These two don\'t share a recipe.',
    locked: () => `<span class="lcn-note">${e?.blurb}</span>${missing ? `You need a ${name(missing)} on your team first.` : `Raise both to their final form (Lv ${EVOLVE_2}) to reveal it and breed it.`}`,
    ready: () => `Both parents are at their final form. The reaction is ready! Parents stay on your team.`,
    bred: () => `You already raised this one: ${raisedAs(k)}.`,
  }[r.state]();
  const btn = r.state === 'ready' ? `<button class="btn gold wide" data-a="sheet" data-s="fuse" data-el="${k}">${ic('dna')} Fuse into a ${e.stages[0]}</button>`
    : r.state === 'bred' ? `<button class="btn ghost wide" data-a="sheet" data-s="dex" data-el="${k}">${ic('book')} Open in the Pagedex</button>`
    : missing ? `<button class="btn primary wide el-${missing}" data-a="sheet" data-s="egg" data-el="${missing}">${ic('egg')} Adopt a ${name(missing)} egg · 300 ${COIN}</button>` : '';
  return `<div class="lab-console lcn-${r.state}">
      <div class="lcn-formula"><span class="lcn-light"></span>${fam(a)}<i>+</i>${fam(b)}<i>=</i><b>${result}</b></div>
      <p class="lcn-msg">${msg}</p>${btn}</div>`;
}
const raisedAs = (k) => { const m = bestOf(k); return `<b>${h(m.name)}</b> the ${stageName(k, levelInfo(m.xp).stage)}`; };

function labTray(a, b) {
  return labFamilies().map((k) => {
    const m = bestOf(k), lv = m ? levelInfo(m.xp).level : 0, slot = k === a ? 1 : k === b ? 2 : 0;
    return `<button class="tray el-${k} ${m ? '' : 'missing'} ${slot ? 'on' : ''}" data-a="labPick" data-el="${k}" aria-pressed="${!!slot}">
      ${slot ? `<span class="tray-slot">${slot}</span>` : ''}
      <span class="tray-orb">${m ? monImg(m) : `<img src="${monsterImg(k, 0)}" alt="">`}</span>
      <b>${ic(ELEMENTS[k].icon)} ${m ? h(m.name) : ELEMENTS[k].name}</b><small>${!m ? 'Not owned' : lv ? `Lv ${lv}` : 'Egg'}</small></button>`;
  }).join('');
}

function labView() {
  const { a, b } = labPair(), r = labReaction(a, b);
  const fizzle = r.state === 'same' || r.state === 'none';
  const bred = HYBRIDS.filter((k) => bestOf(k)).length;
  const jar = (k) => `<i class="jar el-${k} ${bestOf(k) ? '' : 'empty'}" title="${bestOf(k) ? ELEMENTS[k].name : '???'}"></i>`;
  return `<header class="title shophead labhead">
      <button class="back" data-a="go" data-tab="${S.labFrom || 'me'}" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <h1>Fusion Lab</h1><span class="stat" title="Hybrids bred">${ic('dna')} <b>${bred}</b>/${HYBRIDS.length}</span></header>
    <section class="lab ${r.k ? `el-${r.k}` : ''} lab-${r.state} ${fizzle ? 'fizzle' : ''} ${r.k ? 'flow' : ''}">
      <div class="lab-top">
        <span class="lab-shelf">${STARTERS.map(jar).join('')}</span>
        <span class="lab-lamp"><i></i></span>
        <span class="lab-shelf">${HYBRIDS.map(jar).join('')}</span>
      </div>
      <div class="lab-rig">
        ${labTube(a, 1)}<span class="lab-pipe ${a ? `el-${a}` : ''}"><i></i></span>${labChamber(r)}<span class="lab-pipe rev ${b ? `el-${b}` : ''}"><i></i></span>${labTube(b, 2)}
      </div>
      <div class="lab-bench"></div>
      <div class="lab-plates">${labPlate(a)}<span></span>${labPlate(b)}</div>
      ${labConsole(a, b, r)}
    </section>
    <h3 class="h"><span>${ic('flask')} Specimens</span><small>Tap two to load the tubes</small></h3>
    <section class="lab-tray">${labTray(a, b)}</section>
    ${dexTree()}`;
}

function fusionBanner() {
  const k = fusable(S.monsters)[0];
  if (!k) return '';
  const e = ELEMENTS[k];
  return `<button class="card fzbanner el-${k}" data-a="openLab" data-pa="${e.parents[0]}" data-pb="${e.parents[1]}">
    <span class="fz-orb"><img src="${monsterImg(k, 0)}" alt=""></span>
    <span><small>${ic('lightning')} A STORM IS BREWING</small><b>Your ${e.parents.map((p) => ELEMENTS[p].name).join(' and ')} can breed a new monster!</b></span></button>`;
}
// The way into the lab from the Me tab: a jar for each hybrid, filled once you've bred it.
function labDoor() {
  const ready = fusable(S.monsters).length, fams = Object.keys(ELEMENTS);
  const found = fams.reduce((n, el) => n + bestStage(el) + 1, 0);
  return `<button class="card labdoor ${ready ? 'ready' : ''}" data-a="openLab">
    <span class="ld-jars">${HYBRIDS.map((k) => `<i class="jar el-${k} ${bestOf(k) ? '' : 'empty'}"></i>`).join('')}</span>
    <span class="ld-txt"><b>${ic('dna')} Fusion Lab</b><small>${ready ? `${ic('lightning')} A fusion is ready!` : 'Breed hybrids · family tree'}</small></span>
    <span class="ld-count"><b>${found}</b><small>/ ${fams.length * 4} forms</small></span></button>`;
}
function fuseSheet(s) {
  const e = ELEMENTS[s.el];
  return `<div class="fz-ritual el-${s.el}">
      ${e.parents.map((p, i) => `<img class="fz-p p${i}" src="${monsterImg(p, 3)}" alt="">`).join('')}
      <span class="fz-vortex"></span><img class="fz-egg" src="${monsterImg(s.el, 0)}" alt=""></div>
    <h2>${ic(e.icon)} ${e.name} egg</h2>
    <p class="muted">${e.blurb} ${e.perk.name}: ${perkText(s.el)} Strong against ${e.beats.map((b) => ELEMENTS[b].name).join(' & ')}.</p>
    <form data-form="fuse" class="stack"><input id="fz-name" placeholder="Name your new monster" maxlength="20" required>
      <button class="btn gold big wide">${ic('dna')} Fuse ${e.parents.map((p) => ELEMENTS[p].name).join(' + ')}</button></form>`;
}

// ---------- pagedex: the family tree ----------
// Every family on one chart: the book they all hatch from, then one row per generation (starters, then the
// hybrids bred from them), with a line from each parent to its child. Lines light up once you've raised that
// child; families you haven't found are silhouettes. Tap a monster for its evolution line.
const STAGE_REQ = ['Egg', 'Lv 1', `Lv ${EVOLVE_1}`, `Lv ${EVOLVE_2}`];
const bestStage = (el) => Math.max(-1, ...S.monsters.filter((m) => m.element === el).map((m) => levelInfo(m.xp).stage));
const genOf = (el) => (ELEMENTS[el].parents ? 1 + Math.max(...ELEMENTS[el].parents.map(genOf)) : 0);
const GEN_NAMES = ['Starters', 'Hybrids'];
const TREE = { root: 64, top: 100, row: 112, gap: 66 }; // px: root block, first row, node height, space between rows

/** Rows of families by generation, and each family's x (0-100). Children sit under their parents. */
function treeLayout() {
  const rows = [], x = {};
  for (const k of Object.keys(ELEMENTS)) (rows[genOf(k)] ||= []).push(k);
  const under = (k) => ELEMENTS[k].parents.reduce((n, p) => n + x[p], 0) / ELEMENTS[k].parents.length;
  rows.forEach((row, g) => {
    if (g) row.sort((p, q) => under(p) - under(q));
    row.forEach((k, i) => { x[k] = ((i + 0.5) / row.length) * 100; });
  });
  return { rows, x };
}

function dexTree() {
  const fams = Object.keys(ELEMENTS), { rows, x } = treeLayout();
  const found = fams.reduce((n, el) => n + bestStage(el) + 1, 0), total = fams.length * 4;
  const top = (g) => TREE.top + g * (TREE.row + TREE.gap), H = top(rows.length - 1) + TREE.row + 6;
  const curve = (x1, y1, x2, y2) => `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;
  const edge = (d, cls) => `<path class="${cls}" d="${d}"/><path class="${cls} dt-flow" d="${d}"/>`;
  const lines = [], knots = [];
  for (const k of rows[0]) lines.push(edge(curve(50, TREE.root, x[k], top(0) - 2), `dt-root ${bestStage(k) >= 0 ? 'lit' : ''}`));
  rows.slice(1).forEach((row, i) => row.forEach((k) => {
    const yk = top(i + 1) - 16, lit = bestStage(k) >= 0 ? 'lit' : '';
    for (const p of ELEMENTS[k].parents) lines.push(edge(curve(x[p], top(genOf(p)) + TREE.row, x[k], yk), `el-${p} ${lit}`));
    lines.push(`<path class="dt-stem el-${k} ${lit}" d="M${x[k]} ${yk}L${x[k]} ${top(i + 1) + 4}"/>`);
    knots.push(`<span class="dt-knot el-${k} ${lit}" style="left:${x[k]}%;top:${yk}px">${ic('dna')}</span>`);
  }));
  const node = (k, g) => {
    const e = ELEMENTS[k], best = bestStage(k), got = best >= 0, done = best >= 3;
    return `<button class="tn el-${k} ${isHybrid(k) ? 'hy' : ''} ${got ? 'got' : ''} ${done ? 'done' : ''}" style="left:${x[k]}%;top:${top(g)}px" data-a="sheet" data-s="dex" data-el="${k}" aria-label="${got ? e.name : 'Undiscovered'} family">
      <span class="tn-orb">${done ? `<span class="tn-crown">${ic('crown')}</span>` : ''}<img src="${monsterImg(k, got ? best : 3)}" alt="" loading="lazy"></span>
      <b>${got ? `${ic(e.icon)} ${e.name}` : '???'}</b><small>${got ? stageName(k, best) : 'Not found'}</small>
      <span class="dx-pips">${[0, 1, 2, 3].map((st) => `<i class="${st <= best ? 'on' : ''}"></i>`).join('')}</span></button>`;
  };
  return `<h3 class="h"><span>${ic('book')} Pagedex</span><small>${found} / ${total} forms found</small></h3>
    <section class="card dextree">
      ${bar(found, total, 'dexbar')}
      <div class="dt-map" style="height:${H}px">
        ${rows.map((row, g) => `<span class="dt-tier" style="top:${top(g) - 8}px;height:${TREE.row + 16}px">${GEN_NAMES[g] || `Gen ${g + 1}`}</span>`).join('')}
        <div class="dt-plot">
          <svg class="dt-lines" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>
          <span class="dt-book">${ic('book-open')}<small>Every monster hatches from a book</small></span>
          ${knots.join('')}${rows.map((row, g) => row.map((k) => node(k, g)).join('')).join('')}
        </div>
      </div>
      <p class="dt-legend"><span><i class="lg-lit"></i> Bloodline found</span><span><i class="lg-dim"></i> Still a mystery</span><span>Tap a monster to see how it evolves</span></p>
    </section>`;
}

function dexSheet(s) {
  const el = s.el, e = ELEMENTS[el], best = bestStage(el), got = best >= 0;
  const line = [0, 1, 2, 3].map((st) => `${st ? `<span class="dx-arrow">›</span>` : ''}
    <div class="dx-stage ${st <= best ? 'got' : ''}"><span class="dx-orb"><img src="${monsterImg(el, st)}" alt=""></span>
      <b>${st <= best ? stageName(el, st) : '???'}</b><small>${STAGE_REQ[st]}</small></div>`).join('');
  const hint = isHybrid(el)
    ? (got ? '' : 'A rare hybrid. Raise two of its parent families to their final form to breed it.')
    : (got ? '' : 'Adopt this egg from the shop to start raising it.');
  return `<div class="dx-head el-${el} ${got ? '' : 'locked'}">
      <span class="dx-orb big"><img src="${monsterImg(el, got ? best : 3)}" alt=""></span>
      <h2>${got ? `${ic(e.icon)} ${e.name} family` : '??? family'}</h2>
      ${isHybrid(el) ? `<span class="tc-title" style="--tc:var(--el-soft)">${ic('dna')} Hybrid</span>` : ''}
    </div>
    <div class="dx-line el-${el}">${line}</div>
    ${got ? `<p class="muted center">${e.blurb}</p>
      <div class="dx-facts">
        <div><small>Strong against</small><b>${e.beats.map((b) => `${elIc(b)} ${ELEMENTS[b].name}`).join(' ')}</b></div>
        <div><small>Special move</small><b>${e.blast}</b></div>
        <div><small>Perk · ${e.perk.name}</small><b>${perkText(el)}</b></div>
        ${isHybrid(el) ? `<div><small>Bred from</small><b>${e.parents.map((p) => `${elIc(p)} ${ELEMENTS[p].name}`).join(' + ')}</b></div>` : ''}
      </div>` : `<p class="muted center">${hint}</p>`}`;
}

function meView() {
  const ach = achievements();
  return `<header class="title"><h1>Profile</h1><div class="titlebtns">
      ${S.admin ? `<button class="btn ghost sm iconbtn" data-a="sheet" data-s="admin" aria-label="Admin" title="Admin">${ic('shield-check')}</button>` : ''}
      <button class="btn ghost sm" data-a="sheet" data-s="info">${ic('info')} Info</button>
      <button class="btn ghost sm" data-a="sheet" data-s="settings">${ic('gear')} Settings</button></div></header>
    ${trainerCard(S.me)}
    <button class="btn gold wide" data-a="go" data-tab="shop">${ic('shopping-cart')} Shop · ${fmt(S.me.coins)} ${COIN}</button>
    ${labDoor()}
    <h3 class="h">Badges <small>${ach.filter((a) => a.got).length} / ${ach.length}</small></h3>
    <section class="badges">${ach.map((a) => `<div class="${a.got ? 'got' : ''}"><span>${ic(a.icon)}</span><b>${a.name}</b><small>${a.desc}</small></div>`).join('')}</section>`;
}

// ---------- sheets ----------
function logSheet(s) {
  const reading = S.books.filter((b) => b.status === 'reading');
  const b = S.books.find((x) => x.id === s.id) || reading[0];
  if (!b) return `<h2>Log reading</h2><p class="muted">Add a book first, then log the pages you read.</p>
    <button class="btn primary wide" data-a="sheet" data-s="addbook">＋ Add a book</button>`;
  const mon = active(), left = pagesLeftToday();
  if (!left) return `<h2>Log reading</h2><p class="muted">You already read ${DAILY_PAGE_LIMIT} pages today, the daily limit. Come back tomorrow!</p>`;
  const max = Math.min(b.total_pages, b.current_page + left);
  return `<h2>Log reading</h2>
    ${reading.length > 1 ? `<div class="chips">${reading.map((x) => `<button class="${x.id === b.id ? 'on' : ''}" data-a="sheet" data-s="log" data-id="${x.id}">${h(x.title)}</button>`).join('')}</div>` : ''}
    <div class="row">${cover(b, 'sm')}<div><b>${h(b.title)}</b><small>You were on page ${b.current_page} of ${b.total_pages}</small></div></div>
    <label for="lg-page">What page are you on now?</label>
    <div class="stepper"><button data-a="bump" data-n="-1" aria-label="Minus one">−</button>
      <input id="lg-page" type="number" inputmode="numeric" min="${b.current_page}" max="${max}" value="${b.current_page}" data-from="${b.current_page}" data-max="${max}">
      <button data-a="bump" data-n="1" aria-label="Plus one">＋</button></div>
    <div class="chips center">${[5, 10, 25, 50].map((n) => `<button data-a="bump" data-n="${n}">+${n}</button>`).join('')}
      ${max === b.total_pages ? '<button data-a="bump" data-n="99999">Finished!</button>' : ''}</div>
    <p class="gain" id="lg-gain">Tap + to add the pages you read</p>
    <p class="hint">Daily limit: ${DAILY_PAGE_LIMIT} pages · ${plural(left, 'page')} left today</p>
    <button class="btn primary big wide" data-a="saveLog" data-id="${b.id}">Feed ${h(mon.name)}</button>`;
}

function addBookSheet(s) {
  const d = s.draft || {};
  return `<h2>Add a book</h2>
    <form data-form="searchBook" class="addfriend"><input id="bk-q" type="search" placeholder="Search title or author" value="${h(s.q || '')}">
      <button class="btn primary">${s.searching ? '…' : 'Search'}</button></form>
    ${s.results ? (s.results.length ? `<div class="results">${s.results.map((r, i) => `
      <button class="row" data-a="pickResult" data-i="${i}">${cover(r, 'sm')}<div><b>${h(r.title)}</b><small>${h(r.author)}${r.total_pages ? ` · ${r.total_pages} p.` : ''}</small></div></button>`).join('')}</div>`
      : '<p class="muted">Nothing found. Type the details in below.</p>') : ''}
    <form data-form="addBook" class="stack">
      <label for="bk-title">Title</label><input id="bk-title" value="${h(d.title || '')}" maxlength="200" required>
      <label for="bk-author">Author</label><input id="bk-author" value="${h(d.author || '')}" maxlength="120">
      <label for="bk-pages">Number of pages</label><input id="bk-pages" type="number" inputmode="numeric" min="1" max="20000" value="${d.total_pages || ''}" required>
      <label for="bk-start">Already started? Page you are on <small>(optional)</small></label><input id="bk-start" type="number" inputmode="numeric" min="0" placeholder="0">
      <div class="btns"><button class="btn primary" name="shelf" value="reading">Start reading</button>
      <button class="btn ghost" name="shelf" value="wishlist">Add to wishlist</button></div>
    </form>`;
}

function bookSheet(s) {
  const b = S.books.find((x) => x.id === s.id);
  if (!b) return '';
  return `<div class="bookhead">${cover(b)}<div><h2>${h(b.title)}</h2><p class="muted">${h(b.author)}</p>
      <p>${b.status === 'finished' ? `Finished · ${b.total_pages} pages` : `Page ${b.current_page} of ${b.total_pages}`}</p>${bar(b.current_page, b.total_pages)}</div></div>
    ${b.status === 'reading' ? `<button class="btn primary wide" data-a="sheet" data-s="log" data-id="${b.id}">${ic('book-open')} Log reading</button>` : ''}
    ${b.status === 'wishlist' ? `<button class="btn primary wide" data-a="startBook" data-id="${b.id}">Start reading</button>` : ''}
    ${b.status === 'finished' ? `<p class="center">Your rating</p><div class="rate">${[1, 2, 3, 4, 5].map((n) =>
      `<button data-a="rate" data-id="${b.id}" data-n="${n}" class="${n <= (b.rating || 0) ? 'on' : ''}" aria-label="${n} stars">${ic('star')}</button>`).join('')}</div>` : ''}
    <button class="btn danger wide" data-a="deleteBook" data-id="${b.id}">${s.confirm ? 'Tap again to delete' : 'Remove book'}</button>`;
}

// A player's profile, shown as its own page (with a back arrow) on top of the current tab.
function profileView(s) {
  const f = S.people[s.id];
  if (!f) return '';
  const m = monsterOf(f), i = m && levelInfo(m.xp);
  const ship = S.ships.find((x) => x.requester === f.id || x.addressee === f.id);
  const isFriend = S.friends.some((x) => x.id === f.id);
  return `<div class="profilepage">
    <header class="title pagehead"><button class="back" data-a="back" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${h(f.username)}</h1></header>
    ${trainerCard(f)}
    <p class="hint">This week: <b>${fmt(weekPages(f.id))}</b> pages (you: ${fmt(weekPages(S.me.id))})</p>
    ${s.books?.length ? `<h3 class="h">Reading now</h3>${s.books.map((b) => `<div class="row">${cover(b, 'sm')}<div><b>${h(b.title)}</b><small>${h(b.author)} · ${Math.round(pct(b.current_page, b.total_pages))}%</small></div></div>`).join('')}` : ''}
    ${isFriend ? `<div class="btns"><button class="btn primary" data-a="fight" data-id="${f.id}" ${i?.level && S.me.energy > 0 && levelInfo(active().xp).level && !foughtToday(f.id) ? '' : 'disabled'}>${ic('sword')} ${foughtToday(f.id) ? 'Battled today' : 'Battle'}</button>
      <button class="btn gold" data-a="sheet" data-s="newduel" data-id="${f.id}">${ic('flag-checkered')} Duel</button></div>
    <button class="btn danger wide" data-a="friendRemove" data-id="${ship?.id}" data-confirm="1">${s.confirm ? 'Tap again to remove' : 'Remove friend'}</button>` : ''}
  </div>`;
}

function newDuelSheet(s) {
  const fid = s.id || S.friends[0]?.id, days = s.days || 3;
  return `<h2>Reading duel</h2><p class="muted">Most pages read before the deadline wins the prize.</p>
    <label>Opponent</label><div class="chips">${S.friends.map((f) => `<button class="${f.id === fid ? 'on' : ''}" data-a="duelPick" data-id="${f.id}">${h(f.username)}</button>`).join('')}</div>
    <label>Length</label><div class="options">${Object.values(DUEL_TYPES).map((t) => `
      <button class="${t.days === days ? 'on' : ''}" data-a="duelPick" data-days="${t.days}"><b>${t.name}</b><small>${plural(t.days, 'day')}</small><span>${t.prize} ${COIN}</span></button>`).join('')}</div>
    <button class="btn primary big wide" data-a="duelSend" data-id="${fid}" data-days="${days}">Send challenge</button>`;
}

// ---------- shop ----------
// The catalog. To add an item, add an entry to a category's items(); to add a
// category, add an object here. Each item: { name, desc, art, price, action, attrs, status }
// plus optional artCls, cls (extra classes on the card) and card (attributes on the card, e.g. a tap action).
// status: '' (buyable), 'full', 'owned', 'on' (owned and in use), 'done' (daily limit reached). Buying is handled by A.buy in app.js.
const SHOP = [
  {
    id: 'boosts', name: 'Boosts', icon: 'lightning', blurb: 'A helping hand for busy reading days.',
    items: () => [
      { name: 'Streak freeze', desc: `Saves your streak if you miss a day. You have ${S.me.freezes}/2.`, art: `<img src="assets/streak-freeze.webp" alt="">`,
        price: 60, action: 'buy', attrs: 'data-item="freeze"', status: S.me.freezes >= 2 ? 'full' : '' },
      { name: 'Energy drink', desc: `Refills battle energy to full (${S.me.energy}/${MAX_ENERGY} now). One per day.`, art: `<img src="assets/energy-potion.webp" alt="">`,
        price: 40, action: 'buy', attrs: 'data-item="energy"', status: daily().refills >= 1 ? 'done' : S.me.energy >= MAX_ENERGY ? 'full' : '' },
      { name: 'Double XP', desc: boostEnd() ? `Active until ${until(boostEnd())}. Every page counts twice!` : `x2 XP from reading for the next ${XP_BOOST_MINUTES} minutes.`,
        art: `<img src="assets/xp-potion.webp" alt="">`,
        price: XP_BOOST_PRICE, action: 'buy', attrs: 'data-item="xpboost"', status: boostEnd() ? 'on' : '' },
    ],
  },
  {
    id: 'monsters', name: 'Monsters', icon: 'egg', blurb: 'Hatch a new partner. Switch between them any time.', empty: 'You have every monster. Nice collection!',
    items: () => STARTERS.filter((e) => !S.monsters.some((m) => m.element === e)).map((e) => (
      { name: `${ELEMENTS[e].name} egg`, desc: `${ELEMENTS[e].perk.name}: ${perkText(e)}`, art: `<img src="${monsterImg(e, 0)}" alt="">`, artCls: `el-${e}`,
        price: 300, action: 'sheet', attrs: `data-s="egg" data-el="${e}"`, status: '' }))
      .concat(fusable(S.monsters).map((k) => {
        const e = ELEMENTS[k];
        return { name: `${e.name} egg`, desc: `Can't be bought. Breed it from your ${e.parents.map((p) => ELEMENTS[p].name).join(' + ')}.`,
          art: `<img src="${monsterImg(k, 0)}" alt="">`, artCls: `el-${k}`, action: 'sheet', attrs: `data-s="fuse" data-el="${k}"`, status: 'fuse' };
      })),
  },
  {
    id: 'habitats', name: 'Habitats', icon: 'tree-evergreen', blurb: 'Backdrops for your monster at home and in battle.',
    items: () => Object.entries(HABITATS).map(([k, hb]) => {
      const owned = k === 'default' || (S.me.state.habitats || []).includes(k);
      return { name: hb.name, desc: hb.desc,
        art: '', artCls: `hab hab-${k}`, // just the painting, so the whole backdrop shows
        price: hb.price, action: owned ? 'setHabitat' : 'buy', attrs: `data-item="habitat" data-id="${k}"`,
        status: S.me.habitat === k ? 'on' : owned ? 'owned' : '' };
    }),
  },
  {
    id: 'music', name: 'Music', icon: 'music-notes', blurb: 'Tap a record to hear a 6-second sample. The song you pick plays in the background.',
    items: () => {
      const p = previewing();
      return Object.entries(MUSIC).map(([k, t]) => {
        const owned = ownsMusic(k), on = p?.id === k;
        return { name: t.name, desc: t.desc, art: discArt(t, on), artCls: 'disc-art',
          price: t.price, action: owned ? 'setMusic' : 'buy', attrs: `data-item="music" data-id="${k}"`,
          status: bgm() === k ? 'on' : owned ? 'owned' : '',
          cls: `music ${on ? (p.elapsed == null ? 'loading' : 'playing') : ''}`,
          card: `data-a="preview" data-id="${k}" style="--disc:${t.color};--t:${on && p.elapsed ? -p.elapsed : 0}s"` };
      });
    },
  },
];

// A vinyl record in the song's colour. Tapping anywhere on the card plays the sample (A.preview in app.js);
// the button is there so it can also be reached with the keyboard.
const discArt = (t, on) => `<button type="button" class="disc-btn" aria-label="Play a 6-second sample of ${h(t.name)}" aria-pressed="${on}">
    <span class="disc"><i><b></b></i></span><span class="disc-len">${t.len}</span>
    <span class="disc-play">${ic('play', 'i-play')}${ic('stop', 'i-stop')}</span></button><i class="disc-bar"></i>`;

function shopItem(it) {
  const label = { full: 'Full', on: 'In use', owned: 'Use', fuse: `${ic('dna')} Fuse`, locked: `${ic('lock')} Locked`, done: 'Tomorrow' }[it.status] || `${it.price} ${COIN}`;
  const off = ['full', 'on', 'locked', 'done'].includes(it.status) || (!it.status && it.price > S.me.coins);
  return `<div class="sitem ${it.status} ${it.cls || ''}" ${it.card || ''}>
    <div class="sitem-art ${it.artCls || ''}">${it.art}</div>
    <b>${h(it.name)}</b><small>${h(it.desc)}</small>
    <button class="btn ${it.status === 'owned' ? 'primary' : 'gold'} sm" data-a="${it.action}" ${it.attrs} ${off ? 'disabled' : ''}>${label}</button>
  </div>`;
}

function shopView() {
  const cur = S.sub.shop || 'all';
  const tabs = [{ id: 'all', name: 'All', icon: 'shopping-bag' }, ...SHOP].map((c) =>
    `<button class="${cur === c.id ? 'on' : ''}" data-a="sub" data-tab="shop" data-sub="${c.id}">${ic(c.icon)} ${c.name}</button>`).join('');
  const cats = SHOP.filter((c) => cur === 'all' || c.id === cur).map((c) => {
    const items = c.items();
    return `<section class="scat"><h3 class="h">${ic(c.icon)} ${c.name}</h3><p class="muted scat-blurb">${c.blurb}</p>
      ${items.length ? `<div class="sgrid">${items.map(shopItem).join('')}</div>` : `<p class="card empty"><small>${c.empty || 'Nothing here yet.'}</small></p>`}</section>`;
  }).join('');
  return `<header class="title shophead">
      <button class="back" data-a="go" data-tab="home" aria-label="Back to home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
      <h1>Shop</h1><span class="stat">${COIN} <b>${fmt(S.me.coins)}</b></span></header>
    <nav class="shoptabs" aria-label="Shop categories">${tabs}</nav>${cats}`;
}

function eggSheet(s) {
  const e = ELEMENTS[s.el];
  return `<div class="friendhead el-${s.el}"><img src="${monsterImg(s.el, 0)}" alt=""><h2>${e.name} egg</h2><p>${e.blurb}</p></div>
    <form data-form="buyEgg" class="stack"><input id="egg-name" placeholder="Name your new monster" maxlength="20" required>
    <button class="btn gold big wide">Adopt for 300 ${COIN}</button></form>`;
}

// "How Pagelings works": the rules in plain words. Numbers come from js/game.js so this stays true when they change.
function infoSheet() {
  const mon = active(), lv = levelInfo(mon.xp), st = streak(), bonus = streakBonus(st), boost = boostEnd();
  const sec = (icon, color, title, items, now = '') => `<section class="info-sec" style="--c:${color}">
      <h3><span class="ib">${anyIc(icon)}</span>${title}</h3><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>${now ? `<p class="info-now">${now}</p>` : ''}</section>`;
  const loop = ['fire', 'plant', 'water', 'fire'].map((k) => `${elIc(k)} ${ELEMENTS[k].name}`).join(' <span class="muted">beats</span> ');
  return `<h2>How Pagelings works</h2><p class="muted info-lead">Read real pages, log them here, and your monster grows.</p>
    <div class="infosheet">
    ${sec('sparkle', 'var(--el-soft)', 'Earning XP', [
      `Every page you log gives <b>1 XP</b> to your active monster (switch it on Home).`,
      `Streak bonus: <b>+10% XP</b> from a 7-day streak, <b>+20%</b> from 30 days.`,
      `Finish a book: <b>+${FINISH_BONUS} XP</b> bonus and <b>+${FINISH_BONUS} coins</b>.`,
      `<b>Double XP</b> makes page XP count twice: buy a potion in the Shop (${XP_BOOST_PRICE} coins, ${XP_BOOST_MINUTES} min) or finish a book over ${FINISH_BOOST_MIN_PAGES} pages (${FINISH_BOOST_HOURS} hours). The finish bonus is never doubled.`,
    ], `${boost ? `${ic('lightning')} Double XP is on until <b>${until(boost)}</b>. ` : ''}${bonus > 1 ? `${STREAK} Your ${st}-day streak gives <b>+${Math.round((bonus - 1) * 100)}% XP</b>.` : `${STREAK} Read ${7 - Math.min(st, 6)} more day${7 - Math.min(st, 6) === 1 ? '' : 's'} in a row for the first streak bonus.`}`)}
    ${sec('egg-crack', 'var(--c-violet)', 'Levels and evolution', [
      `Eggs hatch after <b>${HATCH_PAGES} pages</b>.`,
      `Each level takes a few more pages than the last.`,
      `Monsters evolve at <b>level ${EVOLVE_1}</b> (about ${fmt(xpForLevel(EVOLVE_1))} XP) and <b>level ${EVOLVE_2}</b> (about ${fmt(xpForLevel(EVOLVE_2))} XP). Max level is ${MAX_LEVEL}.`,
      `Your <b>trainer level</b> adds up the XP of all your monsters and earns you titles.`,
    ], lv.level >= MAX_LEVEL ? `${h(mon.name)} is at the max level, ${MAX_LEVEL}!` : lv.level ? `${h(mon.name)} is level ${lv.level}: <b>${fmt(lv.need - lv.cur)} XP</b> to level ${lv.level + 1}.` : `${h(mon.name)} hatches in <b>${fmt(lv.need - lv.cur)} pages</b>.`)}
    ${sec('coins', 'var(--gold)', 'Coins', [
      `<b>1 coin</b> for every 2 pages, plus <b>${FINISH_BONUS}</b> for each finished book.`,
      `More from daily quests, won battles, duels with friends and the weekly raid.`,
      `Spend them in the Shop on boosts, eggs, habitats and music.`,
    ])}
    ${sec(STREAK, 'var(--c-orange)', 'Streaks', [
      `Log at least one page every day to grow your streak.`,
      `A <b>streak freeze</b> from the Shop saves it if you miss a day (you can hold 2).`,
    ])}
    ${sec('sword', 'var(--bad)', 'Battles', [
      `Every <b>${PAGES_PER_ENERGY} pages</b> you read charge 1 energy (max ${MAX_ENERGY}); a battle costs 1.`,
      `<span class="info-loop">${loop}</span>: a strong match hits <b>1.5×</b> harder. Hybrids from the Fusion Lab beat more.`,
      `Wins earn coins and trophies that move you up the leagues.`,
    ])}
    ${sec('shield-check', 'var(--good)', 'Fair play', [
      `You can log up to <b>${DAILY_PAGE_LIMIT} pages a day</b>.`,
      `Log only what you really read: it's your monster, your streak and your friends' trust.`,
    ])}
    </div>`;
}

function settingsSheet(s) {
  const mon = active();
  return `<h2>Settings</h2>
    <label>Daily page goal</label>
    <div class="chips">${[10, 20, 30, 50, 75].map((n) => `<button class="${S.me.daily_goal === n ? 'on' : ''}" data-a="setGoal" data-n="${n}">${n}</button>`).join('')}</div>
    ${['music', 'sfx'].map((k) => `<label>${k === 'music' ? 'Music' : 'Sound effects'}</label>
    <div class="chips">${[['1', 'On'], ['0', 'Off']].map(([v, n]) => `<button class="${prefs[k] === (v === '1') ? 'on' : ''}" data-a="sound" data-k="${k}" data-on="${v}">${n}</button>`).join('')}</div>`).join('')}
    <form data-form="rename" class="stack"><label for="rn">Rename ${h(mon.name)}</label>
      <div class="addfriend"><input id="rn" value="${h(mon.name)}" maxlength="20" required><button class="btn primary">Save</button></div></form>
    <p class="hint">${db.online ? `Signed in as <b>${h(S.me.username)}</b>.` : 'Demo mode: progress is saved on this device only.'}</p>
    <button class="btn ghost wide" data-a="logout">Log out</button>`;
}

const FLAG_TEXT = {
  over_50: (f) => `read <b>${f.pages}</b> pages`,
  over_limit: (f) => `tried to log <b>${f.pages}</b> pages (blocked)`,
  wrong_day: (f) => `tried to log ${f.pages} pages on another date (blocked)`,
  xp_jump: (f) => `monster XP jumped by <b>${fmt(f.pages)}</b> at once (edited by hand?)`,
  pages_jump: (f) => `page count jumped by <b>${fmt(f.pages)}</b> at once (edited by hand?)`,
  banned: () => 'was banned',
};
const when = (f) => new Date(f.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function banButton(s, id, name) {
  if (!id || id === S.me.id) return '';
  return s.confirm === id
    ? `<button class="btn ban sm" data-a="ban" data-id="${id}">Delete ${h(name)}?</button>`
    : `<button class="btn ghost sm" data-a="ban" data-id="${id}">Ban</button>`;
}

function adminSheet(s) {
  if (!s.flags) return `<h2>${ic('shield-check')} Admin</h2><p class="muted">Loading…</p>`;
  const flagRows = s.flags.map((f) => `<div class="row"><div><b>${h(f.username)}</b>
      <small>${(FLAG_TEXT[f.kind] || (() => h(f.kind)))(f)}${f.times > 1 ? ` · ${f.times}×` : ''} · ${f.day ? h(f.day) : when(f)}</small></div>
      ${f.kind === 'banned' ? '' : banButton(s, f.user_id, f.username)}
      <button class="btn ghost sm" data-a="dismissFlag" data-id="${f.id}" aria-label="Dismiss">${ic('x')}</button></div>`).join('');
  const players = s.players.map((p) => `<div class="row">${avatar(p)}<div><b>${h(p.username)}</b>
      <small>today ${fmt(s.today[p.id] || 0)} · this week ${fmt(s.week[p.id] || 0)} · total ${fmt(p.total_pages)} pages</small></div>
      ${banButton(s, p.id, p.username)}</div>`).join('');
  return `<h2>${ic('shield-check')} Admin</h2>
    <p class="muted">Banning deletes the account and everything in it. It can’t be undone.</p>
    <h3 class="h">Suspicious activity</h3>
    ${s.flags.length ? `<section class="card list">${flagRows}</section>` : `<p class="emptynote">Nothing suspicious. ${ic('thumbs-up')}</p>`}
    <h3 class="h">All trainers <small>${s.players.length}</small></h3>
    <section class="card list">${players}</section>`;
}

const SHEETS = { log: logSheet, addbook: addBookSheet, book: bookSheet, info: infoSheet, newduel: newDuelSheet, egg: eggSheet, settings: settingsSheet, fuse: fuseSheet, admin: adminSheet, dex: dexSheet };

// ---------- overlays ----------
function partyView(p) {
  const el = p.element && ELEMENTS[p.element];
  let art = '', title = '', text = '';
  if (p.type === 'hatch') {
    art = `<div class="morph"><img class="from" src="${monsterImg(p.element, 0)}" alt=""><img class="to" src="${monsterImg(p.element, 1)}" alt=""></div>`;
    title = 'It hatched!'; text = `Say hi to <b>${h(p.name)}</b> the ${el.stages[1]}.`;
  } else if (p.type === 'evolve') {
    art = `<div class="morph"><img class="from" src="${monsterImg(p.element, p.stage - 1)}" alt=""><img class="to" src="${monsterImg(p.element, p.stage)}" alt=""></div>`;
    title = 'Evolution!'; text = `<b>${h(p.name)}</b> evolved into <b>${el.stages[p.stage]}</b>.`;
  } else if (p.type === 'level') {
    art = `<div class="burst"><img src="${monsterImg(p.element, p.stage)}" alt=""><span>Lv ${p.level}</span></div>`;
    title = 'Level up!'; text = `<b>${h(p.name)}</b> is now level ${p.level}. Stronger in battle.`;
  } else if (p.type === 'fuse') {
    art = `<div class="fz-ritual big el-${p.element}">${p.parents.map((x, i) => `<img class="fz-p p${i}" src="${monsterImg(x, 3)}" alt="">`).join('')}
      <span class="fz-vortex"></span><img class="fz-egg" src="${monsterImg(p.element, 0)}" alt=""></div>`;
    title = 'Fusion!'; text = `${p.parents.map((x) => ELEMENTS[x].name).join(' and ')} made a <b>${el.stages[0]}</b>. Read ${HATCH_PAGES} pages to hatch <b>${h(p.name)}</b>!`;
  } else if (p.type === 'finish') return finishParty(p);
  return `<div class="party el-${p.element || 'fire'}">${confetti()}
    ${art}<h1>${title}</h1><p>${text}</p><button class="btn primary big" data-a="partyNext">Continue</button></div>`;
}

const confetti = (n = 26) => `<div class="confetti">${Array.from({ length: n }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${(i % 7) * 0.12}s;--c:${i % 5}"></i>`).join('')}</div>`;

// Finishing a book: its cover flips in over a slow golden sunburst, pages flutter out, your monster cheers,
// then the rewards land one by one (timings in css/app.css, "book finished celebration").
function finishParty(p) {
  const b = p.book;
  const pages = [[-100, -120, -40], [-130, -30, 25], [-80, 80, -60], [100, -118, 35], [132, -24, -25], [88, 84, 50]];
  const sparks = [[-96, -78, 0], [96, -96, 0.6], [-112, 36, 1.1], [104, 30, 1.6], [-8, -136, 0.9]];
  return `<div class="party finishparty el-${p.element}">${confetti(34)}
    <div class="fp-stage" aria-hidden="true">
      <i class="fp-rays"></i><i class="fp-glow"></i>
      ${pages.map(([x, y, r], i) => `<i class="fp-page" style="--x:${x}px;--y:${y}px;--r:${r}deg;--d:${(0.6 + i * 0.17).toFixed(2)}s"></i>`).join('')}
      <div class="fp-book">${cover(b, 'fp-cover')}</div>
      ${sparks.map(([x, y, d]) => `<span class="fp-spark" style="--x:${x}px;--y:${y}px;--d:${d}s">${ic('sparkle')}</span>`).join('')}
      <img class="fp-mon" src="${monsterImg(p.element, p.stage)}" alt="">
    </div>
    <h1>Book finished!</h1>
    <p><i>${h(b.title)}</i>${b.author ? ` by ${h(b.author)}` : ''}<small class="fp-pages">${fmt(b.total_pages)} pages read, cover to cover</small></p>
    <div class="fp-rewards">
      <span class="fp-chip xp" style="--d:1.3s">${ic('sparkle')} +${p.xp} XP <small>bonus</small></span>
      <span class="fp-chip coin" style="--d:1.45s">+${p.coins} ${COIN}</span>
      ${p.boostUntil
        ? `<span class="fp-chip boost" style="--d:1.65s"><img src="assets/xp-potion.webp" alt=""><span><b>Double XP for ${FINISH_BOOST_HOURS} hours</b><small>Every page counts twice until ${until(p.boostUntil)}</small></span></span>`
        : `<small class="fp-note">Books over ${FINISH_BOOST_MIN_PAGES} pages also give ${FINISH_BOOST_HOURS} hours of Double XP.</small>`}
    </div>
    <button class="btn primary big" data-a="partyNext">Continue</button></div>`;
}

function battleView(b) {
  const side = (f, who) => `<div class="b-side ${who} ${b.anim?.[who] || ''}">
      <div class="b-card"><b>${h(f.name)}</b> <small>Lv ${f.level} ${elIc(f.element)}</small>${f.burn ? `<span class="burnbadge" title="Burning">${ic('fire')} ${f.burn.turns}</span>` : ''}${f.shock ? `<span class="burnbadge shockbadge" title="Electrocuted">${ic('lightning')} shocked</span>` : ''}${f.poison ? `<span class="burnbadge poisonbadge" title="Poisoned">${ic('flask')} ${f.poison.turns}</span>` : ''}${f.guard && f.immune ? `<span class="burnbadge stonebadge" title="Stoneskin">${ic('mountains')} stone</span>` : ''}${bar(f.hp, f.maxHp, 'hp')}<small>${f.hp} / ${f.maxHp}</small></div>
      <div class="b-mon"><img src="${monsterImg(f.element, f.stage)}" alt="">${b.pop?.[who] ? `<span class="pop ${b.pop[who].cls}">${b.pop[who].text}</span>` : ''}</div></div>`;
  const moves = Object.entries(MOVES).map(([k, m]) => {
    const cd = k === 'blast' ? b.me.cd : 0;
    const label = k === 'blast' ? ELEMENTS[b.me.element].blast : m.name;
    const p = ELEMENTS[b.me.element].perk;
    const desc = k === 'blast' ? (p.burnTurns ? 'Big hit + burn' : p.cooldown ? 'Big hit, fast recharge' : p.shockTurns ? 'Big hit + shock' : p.poisonTurns ? 'Big hit + poison' : m.desc)
      : k === 'guard' && b.me.guardRun ? `Heal ${Math.round(guardFactor(b.me) * 100)}% (tired)`
      : k === 'guard' && p.immuneGuard ? 'Block ALL + big heal'
      : k === 'guard' && p.healMult ? 'Block + big heal' : m.desc;
    return `<button class="move ${k}" data-a="move" data-m="${k}" ${b.busy || cd ? 'disabled' : ''}><span>${ic(m.icon)}</span><b>${label}</b><small>${cd ? `Ready in ${cd}` : desc}</small></button>`;
  }).join('');
  const over = b.over && `<div class="b-over ${b.over.won ? 'won' : ''}"><h1>${b.over.won ? 'Victory!' : 'Defeated'}</h1>
      <p>${b.over.won ? `+${b.over.coins} ${COIN} · +${b.over.trophies} ${ic('trophy', 'i-gold')}` : `${b.over.coins ? `+${b.over.coins} ${COIN} · ` : ''}${b.over.trophies ? `${b.over.trophies} ${ic('trophy', 'i-gold')} · ` : ''}Read more pages to grow stronger.`}</p>
      <button class="btn primary big" data-a="battleEnd">Continue</button></div>`;
  return `<div class="battle hab-${S.me.habitat} el-${b.me.element}">
    <button class="b-flee" data-a="battleFlee" ${b.over ? 'hidden' : ''}>Flee</button>
    ${side(b.foe, 'foe')}${side(b.me, 'me')}
    <p class="b-log">${h(b.log)}</p>
    ${over || `<div class="b-moves">${moves}</div>`}</div>`;
}

// ---------- root ----------
export function view() {
  if (!S.ready) return '<main class="splash"><img src="assets/icons/icon-192.png" alt=""><p>Waking the monsters…</p></main>';
  if (!S.me) return authView();
  if (!S.monsters.length) return starterView();
  if (active()) document.body.dataset.el = active().element;
  const b = badges();
  const screen = { home: homeView, library: libraryView, arena: arenaView, friends: friendsView, stats: statsView, me: meView, shop: shopView, lab: labView }[S.tab]();
  const page = S.profile && S.people[S.profile.id] ? profileView(S.profile) : screen;
  const nav = [['home', 'Home'], ['library', 'Library'], ['arena', 'Arena'], ['friends', 'Friends'], ['stats', 'Stats'], ['me', 'Me']].map(([k, n]) =>
    `<button data-a="go" data-tab="${k}" class="${S.tab === k ? 'on' : ''}" ${S.tab === k ? 'aria-current="page"' : ''}>${ic(NAV_ICONS[k])}<span>${n}</span>${b[k] ? `<em>${b[k]}</em>` : ''}</button>`).join('');
  return `<main class="screen" id="screen">${page}</main><nav class="nav">${nav}</nav>
    ${S.sheet ? `<div class="scrim" data-a="closeSheet"></div><section class="sheet" role="dialog"><button class="grab" data-a="closeSheet" aria-label="Close"></button>${SHEETS[S.sheet.s](S.sheet)}</section>` : ''}
    ${S.battle ? battleView(S.battle) : ''}${S.party.length && !S.battle ? partyView(S.party[0]) : ''}`;
}
