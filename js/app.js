import * as M from './model.js';
import { createStore } from './store.js';
import { uploadBackup, driveError } from './drive.js';
import { equipmentReport, globalReport, historyCsv } from './report.js';

const $ = (s, el = document) => el.querySelector(s);
const store = createStore();
const state = { items: [], vehicles: [], templates: M.DEFAULT_TEMPLATES, vehicle: '', types: M.DEFAULT_TYPES, prefs: M.DEFAULT_PREFS, cat: '', places: M.DEFAULT_PLACES, view: 'dash', week: M.monday(M.today()), month: M.today().slice(0, 7), here: '', query: '', searching: false, free: false, status: { signedIn: false, label: 'Chargement…' } };
const wide = matchMedia('(min-width: 900px)');

// Tout texte saisi passe par esc() avant d'entrer dans le HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cat = (id) => M.CATEGORIES.find((c) => c.id === id) || M.CATEGORIES.at(-1);
const VERSION = '1.23 (29 décembre 2026)';
const ICONS = {
  dash: '<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5" rx="2"/><rect x="13.5" y="11" width="7.5" height="10" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>',
  tasks: '<path d="m3 6 2 2 3-3.5M3 13l2 2 3-3.5M11 6h10M11 13h10M11 20h10"/><circle cx="5" cy="20" r="1.5"/>',
  cart: '<path d="M2 3h3l2.6 11.5h11L21 7H6"/><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/>',
  note: '<path d="M5 3h14v12l-6 6H5zM13 21v-6h6M9 8h6M9 12h3"/>',
  tool: '<path d="M14.5 6.5a5 5 0 0 0-6.7 6.2L3 17.5 6.5 21l4.8-4.8a5 5 0 0 0 6.2-6.7l-3.2 3.2-3-3z"/>',
  shield: '<path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  hist: '<path d="M3.5 9a9 9 0 1 1-.3 4.5M3 4v5h5M12 7.5V12l3.5 2"/>',
  month: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
  todo: '<circle cx="12" cy="12" r="9"/>',
  doing: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  waiting: '<path d="M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="m7.5 12.5 3 3 6-6.5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
  late: '<path d="M12 3.5 22 20H2zM12 10v4.5M12 17.5v.2"/>',
};
const icon = (name, size = 24) => `<svg class="ic ic-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
document.querySelectorAll('#splash [data-ic]').forEach((el) => { el.innerHTML = icon(el.dataset.ic); });
// L'accueil est retiré après son fondu : sinon il se rejoue au retour d'un rapport.
document.querySelector('#splash').addEventListener('animationend', (e) => e.currentTarget.remove());
setTimeout(() => document.querySelector('#splash')?.remove(), 3000);
// Lignes de saisie : une par entrée, avec monter, retirer et ajouter.
const rowHtml = (values, labels, link, price, shop = M.SHOPS[0]) => `<div class="line">${labels.map((label, k) => `<textarea rows="1" aria-label="${esc(label)}" placeholder="${esc(label)}">${esc(values[k] ?? '')}</textarea>`).join('')}<button type="button" data-row="up" aria-label="Monter">↑</button><button type="button" data-row="down" aria-label="Descendre">↓</button><button type="button" data-row="rm" aria-label="Retirer">×</button>${link === undefined ? '' : `<button type="button" data-row="link" aria-label="Magasin, prix et lien d’achat" aria-expanded="${!!(link || price != null || shop !== M.SHOPS[0])}">Détails</button><select class="rowshop" aria-label="Magasin" ${link || price != null || shop !== M.SHOPS[0] ? '' : 'hidden'}>${[...M.SHOPS, ''].map((x) => `<option value="${esc(x)}" ${x === shop ? 'selected' : ''}>${esc(x || 'Sans magasin')}</option>`).join('')}</select><input class="rowprice" inputmode="decimal" aria-label="Prix estimé" placeholder="Prix estimé (€)" value="${esc(price ?? '')}" ${link || price != null || shop !== M.SHOPS[0] ? '' : 'hidden'}><input class="rowlink" inputmode="url" aria-label="Lien d’achat" placeholder="Adresse de la page (https://…)" value="${esc(link)}" ${link || price != null || shop !== M.SHOPS[0] ? '' : 'hidden'}><a class="next openlink" target="_blank" rel="noopener noreferrer" hidden>Ouvrir</a>`}</div>`;
const rows = (name, title, values, labels = [title], links, prices, shops) => `<div class="rows" data-rows="${name}" data-labels="${esc(labels.join('|'))}"${links ? ' data-links="1"' : ''}><span>${esc(title)}</span><div>${values.map((v, k) => rowHtml([].concat(v), labels, links?.[k], prices?.[k], shops?.[k])).join('')}</div><button type="button" data-row="add">+ Ajouter une ligne</button></div>`;
const readPairs = (root, name) => [...root.querySelectorAll(`[data-rows="${name}"] .line`)].map((l) => [...l.querySelectorAll('textarea')].map((t) => t.value.replace(/\s+/g, ' ').trim()));
const readRows = (root, name) => readPairs(root, name).map((r) => r[0]).filter(Boolean);
// Un partage depuis un magasin colle souvent du texte avec l’adresse : on ne garde que l’adresse.
const readLinked = (root, name) => [...root.querySelectorAll(`[data-rows="${name}"] .line`)].map((l) => {
  const typed = l.querySelector('.rowlink').value.trim();
  return { name: l.querySelector('textarea').value.replace(/\s+/g, ' ').trim(), link: M.firstLink(typed) || typed, price: M.amount(l.querySelector('.rowprice').value), shop: l.querySelector('.rowshop').value };
}).filter((r) => r.name);
const fillRows = (root, name, values) => {
  const box = root.querySelector(`[data-rows="${name}"]`);
  box.children[1].innerHTML = values.map((v) => rowHtml([].concat(v), box.dataset.labels.split('|'))).join('');
};
const dateLabel = (i) => {
  const other = (s) => (s.slice(0, 4) === M.today().slice(0, 4) ? dm(s) : dmy(s));
  if (i.limit) return 'avant le ' + other(i.limit);
  return i.start ? `${other(i.start)} au ${other(M.addDays(i.end || i.start, 6))}` : '';
};
const byId = (id) => state.items.find((i) => i.id === id);
const vehicleOf = (id) => state.vehicles.find((v) => v.id === id);
const num = (s) => { const n = Number(String(s).replace(/\s/g, '').replace(',', '.')); return String(s).trim() && Number.isFinite(n) && n >= 0 ? n : null; };
const fmt = (n) => Number(n).toLocaleString('fr-FR');
const typeOf = (v) => M.typeOf(v, state.types);
const unitOf = (v) => (['km', 'heures'].includes(typeOf(v).meter) ? typeOf(v).meter : '');
const finish = (item) => M.complete(item, M.today(), unitOf(vehicleOf(item.vehicleId)) ? vehicleOf(item.vehicleId)?.mileage ?? null : null);
const cap = (s) => s.charAt(0).toLocaleUpperCase('fr-FR') + s.slice(1);
const jobName = (j) => M.JOBS[j] || j;
const save = (item) => store.save({ ...item, updatedAt: new Date().toISOString() }).catch((e) => toast('Enregistrement impossible : ' + e.message));
const dm = (s) => M.parse(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const dmy = (s) => M.parse(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const visible = () => state.items.filter((i) => (!state.here || i.place === state.here) && M.matches(i, state.query));

function toast(text, undo) {
  const el = $('#toast');
  // Une boîte de dialogue ouverte masque le reste de la page : le message doit être dedans.
  (dlg.open ? dlg : document.body).append(el);
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Annuler</button>' : ''}`;
  el.hidden = false;
  if (undo) $('button', el).onclick = () => { el.hidden = true; undo(); };
  clearTimeout(el.t);
  el.t = setTimeout(() => { el.hidden = true; }, 6000);
}

/* ---------- Vues ---------- */
function vehicleInfo(i) {
  const v = vehicleOf(i.vehicleId);
  if (!v) return [];
  const r = M.remaining(i, v);
  const meter = r === null ? '' : r < 0 ? `<b class="late">dépassé de ${fmt(-r)} ${unitOf(v)}</b>` : `dans ${fmt(r)} ${unitOf(v)}`;
  const boxes = i.checklist?.length ? `☑ ${i.checklist.filter((c) => c.done).length}/${i.checklist.length}` : '';
  return [meter, boxes];
}

// Rattachée à un équipement, la tâche affiche l'appareil à la place de la catégorie.
function chip(i) {
  const v = vehicleOf(i.vehicleId);
  if (!v) return `<span class="chip c-${esc(cat(i.category).id)}">${esc(cat(i.category).label)}</span>`;
  return `<span class="chip gear">${esc(typeOf(v).emoji)} ${esc(v.name)}</span>`;
}

function card(i, { postpone = true, ref = M.today() } = {}) {
  const late = M.isLate(i, ref);
  const when = dateLabel(i);
  const info = [when ? (late ? `<b class="late">${esc(when)}</b>` : esc(when)) : '', i.place ? esc(i.place) : '', ...vehicleInfo(i), i.lastDone ? 'fait le ' + esc(dmy(i.lastDone)) : '', i.photos.length ? '📷' : ''].filter(Boolean).join(' · ');
  const st = M.STATES[i.state] ? i.state : 'todo';
  return `<article class="card edge c-${esc(cat(i.category).id)}">
    <button class="state st-${st}" data-act="done" data-id="${esc(i.id)}" aria-label="${esc(M.STATES[st])} : marquer « ${esc(i.title)} » comme fait">${icon(st)}</button>
    <button class="body" data-act="edit" data-id="${esc(i.id)}">
      <span class="title">${esc(i.title)}${i.star ? icon('star', 16) : ''}${M.waitingBuy(i) ? icon('cart', 16) + '<span class="sr">attend un achat</span>' : ''}</span>
      <span class="meta">${chip(i)}<span>${info}</span></span>
    </button>
    ${postpone && i.start ? `<button class="next" data-act="postpone" data-id="${esc(i.id)}" aria-label="Reporter d’une semaine">+1 sem.</button>` : ''}
  </article>`;
}

const band = (kind, name, text, count) => `<h2 class="band ${kind}">${icon(name, 16)}${esc(text)}${count === undefined ? '' : ` (${count})`}</h2>`;

const empty = (t) => `<p class="empty">${t}</p>`;

function dashView() {
  const items = visible();
  const d = M.dashboard(items, state.vehicles, state.week, state.types, state.prefs);
  const now = state.week === M.monday(M.today());
  const list = (l) => l.map((i) => card(i, { postpone: state.week >= M.monday(M.today()) })).join('');
  const moving = now ? M.postponable(items) : [];
  return `<div id="swipe">
    ${d.star.length ? band('fav', 'star', 'Favoris') + list(d.star) : ''}
    ${d.late.length ? band('red', 'late', 'En retard', d.late.length) + list(d.late) : ''}
    ${moving.length ? `<button class="wide" data-act="postponeall">Tout reporter à la semaine prochaine (${moving.length})</button>` : ''}
    ${band('navy', 'dash', now ? 'Cette semaine' : 'Semaine ' + M.weekNumber(state.week))}
    ${list(d.week) || empty('Rien d’autre de programmé.')}
    <button class="unplanned" data-act="free" aria-expanded="${state.free}">Non programmé · ${d.unplanned} ${state.free ? '▴' : '▾'}</button>
    ${state.free ? d.free.map((i) => card(i, { postpone: false })).join('') : ''}
  </div>`;
}

function tasksView() {
  const items = visible();
  const { months, unplanned } = M.taskGroups(items, state.cat);
  const used = M.CATEGORIES.filter((c) => c.id === state.cat || state.items.some((i) => i.category === c.id && i.nature !== 'note' && !M.isDone(i)));
  const name = (m) => M.parse(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<div class="filters">${[{ id: '', label: 'Tout' }, ...used].map((c) => `<button data-act="cat" data-id="${c.id}" class="${c.id === state.cat ? 'on' : ''}" aria-pressed="${c.id === state.cat}">${esc(c.label)}</button>`).join('')}</div>
    ${months.map(([m, l]) => band('navy month', 'month', name(m)) + l.map((i) => card(i)).join('')).join('')}
    ${unplanned.length ? band('grey', 'tasks', 'Non programmé', unplanned.length) + unplanned.map((i) => card(i, { postpone: false })).join('') : ''}
    ${months.length || unplanned.length ? '' : empty('Aucune tâche.')}`;
}

function monthWeeks() {
  const first = state.month + '-01';
  const last = M.addDays(M.addMonths(first, 1), -1);
  const weeks = [];
  for (let w = M.monday(first); w <= last; w = M.addWeeks(w, 1)) weeks.push(w);
  return weeks;
}

function monthView() {
  const weeks = monthWeeks();
  const items = visible().filter((i) => i.nature !== 'note' && !M.isDone(i));
  const planned = items.filter((i) => i.start).sort((a, b) => a.start.localeCompare(b.start) || M.byPriority(a, b));
  const free = items.filter((i) => !i.start && i.nature === 'todo').sort(M.byPriority);
  const name = M.parse(state.month + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const row = (i) => {
    const from = weeks.findIndex((w) => i.end && i.start <= w && i.end >= w);
    const count = weeks.filter((w) => i.end && i.start <= w && i.end >= w).length;
    const bar = from >= 0 ? `<div class="bar c-${esc(cat(i.category).id)}" data-bar="${esc(i.id)}" style="grid-column:${from + 2}/span ${count}" title="Glisser pour déplacer">${M.duration(i)} sem.</div>` : '';
    const out = !bar && i.start ? `<small class="out" style="grid-column:2/-1">${M.isLate(i) ? 'En retard, prévu' : 'Prévu'} semaine ${M.weekNumber(i.start)}</small>` : '';
    const gear = vehicleOf(i.vehicleId);
    return `<div class="grow"><button class="gname${gear ? ' gear2' : ''}" style="grid-column:1" data-act="edit" data-id="${esc(i.id)}">${i.star ? '★ ' : ''}${gear ? `<b>${esc(gear.name)}</b> : ` : ''}${esc(i.title)}${M.isLate(i) ? ' <b class="late">retard</b>' : ''}</button>${bar}${out}</div>`;
  };
  return `<div class="period">
      <button data-act="month" data-n="-1" aria-label="Mois précédent">‹</button>
      <button class="label" data-act="thismonth"><strong>${esc(name)}</strong><small>Glisse une barre pour la déplacer</small></button>
      <button data-act="month" data-n="1" aria-label="Mois suivant">›</button>
    </div>
    <div class="gantt" style="--weeks:${weeks.length}">
      <div class="grow ghead"><span></span>${weeks.map((w) => `<span data-week="${w}" class="${w === M.monday(M.today()) ? 'now' : ''}">S${M.weekNumber(w)}<small>${dm(w)}</small></span>`).join('')}</div>
      ${planned.map(row).join('') || empty('Rien de programmé.')}
      <h2>Non programmé (${free.length})</h2>
      ${free.map(row).join('')}
    </div>`;
}

function buyView() {
  // Au magasin, on montre ses articles et ceux sans magasin ; ailleurs, les achats liés au lieu.
  const atShop = M.SHOPS.includes(state.here);
  const source = state.items.filter((i) => M.matches(i, state.query) && (!state.here || atShop || i.place === state.here));
  const rows = M.shopping(source).filter((a) => !atShop || !a.shop || a.shop === state.here);
  const euro = (n) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const line = (a) => `<article class="card edge c-${esc(cat(a.category).id)}">
      ${a.undecided ? '' : `<button class="check" data-act="bought" data-id="${esc(a.itemId)}" data-m="${a.material ?? ''}" aria-label="Marquer « ${esc(a.label)} » comme acheté"></button>`}
      <button class="body" data-act="edit" data-id="${esc(a.itemId)}"><span class="title">${a.star ? '★ ' : ''}${esc(a.label)}</span>
      <span class="meta">${a.from ? 'Pour : ' + esc(a.from) : chip(a)}<span>${[a.estimate != null ? euro(a.estimate) : '', a.undecided && a.shop ? esc(a.shop) : '', a.ref ? 'Réf. ' + esc(a.ref) : ''].filter(Boolean).join(' · ')}</span></span></button>
      ${a.link ? `<a class="next" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Voir</a>` : ''}
      ${a.undecided ? `<button class="next" data-act="decide" data-id="${esc(a.itemId)}">J’achète</button>` : ''}</article>`;
  const block = (name, r) => {
    if (!r.length) return '';
    const sum = M.estimated(r);
    return `<h2>${esc(name)}${sum.total ? ` · ${euro(sum.total)}${sum.missing ? ` (+ ${sum.missing} sans prix)` : ''}` : ''}</h2>${r.map(line).join('')}`;
  };
  const sure = rows.filter((r) => !r.undecided);
  return ([...M.SHOPS, ''].map((s) => block(s || 'Sans magasin', sure.filter((r) => r.shop === s))).join('')
    + block('À décider', rows.filter((r) => r.undecided))) || empty('Rien à acheter.');
}

function notesView() {
  const notes = visible().filter((i) => i.nature === 'note' && !M.isDone(i)).sort(M.byPriority);
  return notes.map((i) => card(i, { postpone: false })).join('') || empty('Aucune note.');
}

function historyView() {
  const rows = visible().flatMap((i) => i.history.map((h) => ({ i, h }))).sort((a, b) => b.h.date.localeCompare(a.h.date));
  return rows.map(histRow).join('') || empty('Ce que tu coches apparaîtra ici.');
}

function vehiclesView() {
  const v = vehicleOf(state.vehicle);
  if (!v) {
    const list = M.sortEquipment(state.vehicles, state.types).filter((x) => M.matches({ ...M.newItem(), title: `${x.name} ${x.brand} ${x.model} ${x.registration}` }, state.query));
    return list.map((x) => {
      const open = state.items.filter((i) => i.vehicleId === x.id && !M.isDone(i));
      const late = open.filter((i) => M.isLate(i) || (M.remaining(i, x) ?? 0) < 0).length;
      return `<article class="card"><button class="body" data-act="vehicle" data-id="${esc(x.id)}">
        <span class="title">${esc(typeOf(x).emoji)} ${esc(x.name)}</span>
        <span class="meta"><span>${[esc(x.registration), unitOf(x) ? `${fmt(x.mileage)} ${unitOf(x)}${x.mileageDate ? ' (relevé le ' + esc(dm(x.mileageDate)) + ')' : ''}${M.staleReading(x) ? ' <b class="late">relevé à refaire</b>' : ''}` : esc(typeOf(x).name), `${open.length} intervention(s) à venir`, late ? `<b class="late">${late} en retard</b>` : ''].filter(Boolean).join(' · ')}</span></span>
      </button></article>`;
    }).join('') || empty('Aucun équipement. Ajoute le premier avec « + ».');
  }
  const jobs = state.items.filter((i) => i.vehicleId === v.id && !M.isDone(i)).sort(M.byPriority);
  const done = state.items.filter((i) => i.vehicleId === v.id).flatMap((i) => i.history.map((h) => ({ i, h }))).sort((a, b) => b.h.date.localeCompare(a.h.date));
  const type = typeOf(v);
  const value = (name) => v.fields.find((f) => f.name === name)?.value || '—';
  const info = [['Type', type.name], ['Marque', v.brand], ['Modèle', v.model], [type.meter ? 'Immatriculation / Réf.' : 'N° de série', v.registration], ['Énergie', v.energy],
    ['Mise en circulation', v.firstDate && dmy(v.firstDate)], ['Acheté le', v.purchaseDate && dmy(v.purchaseDate)], ['Garantie jusqu’au', v.warrantyEnd && dmy(v.warrantyEnd)],
    ...type.fields.map((n) => [n, value(n)]), ...v.fields.filter((f) => !type.fields.includes(f.name)).map((f) => [f.name, f.value]), ['Notes', v.notes]].filter(([, x]) => x);
  return `<div class="period"><button data-act="vehicle" data-id="" aria-label="Retour à la liste">‹</button><div class="label"><strong>${esc(v.name)}</strong></div>
      <button data-act="editvehicle" data-id="${esc(v.id)}" aria-label="Modifier la fiche">✎</button></div>
    ${type.meter ? `<form id="meter" class="card"><label class="field">Compteur (${esc(type.meter)})<input name="km" inputmode="decimal" value="${esc(v.mileage)}"></label><label class="field">Relevé le<input type="date" name="date" value="${M.today()}" max="${M.today()}"></label><button>Relever</button></form><p class="hint${M.staleReading(v) ? ' late' : ''}">${v.mileageDate ? 'Dernier relevé le ' + esc(dmy(v.mileageDate)) : 'Date du dernier relevé inconnue'}${M.staleReading(v) ? ' : à mettre à jour.' : '.'}</p>` : ''}
    <dl class="info card">${info.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>
    <button class="wide" data-act="report" data-id="${esc(v.id)}">Rapport d’entretien</button>
    <div id="vphotos" class="photos"></div>
    <h2>Interventions</h2>${jobs.map((i) => card(i)).join('') || empty('Aucune intervention prévue.')}
    <button class="wide" data-act="addjob">Ajouter une intervention</button>
    <h2>Historique</h2>${done.map(histRow).join('') || empty('Rien encore.')}`;
}

const histRow = ({ i, h }) => `<article class="card"><button class="body" data-act="hist" data-id="${esc(i.id)}" data-h="${esc(h.id)}">
      <span class="title">${esc(i.title)}</span>
      <span class="meta">${chip(i)}<span>${[esc(dmy(h.date)), h.km != null ? fmt(h.km) + ' ' + unitOf(vehicleOf(i.vehicleId)) : '',
    h.cost ? esc(h.cost) + ' €' : '', h.checks?.length ? '☑ ' + h.checks.length : '', esc(h.remark), h.photo ? '📷' : ''].filter(Boolean).join(' · ')}</span></span>
    </button></article>`;

const VIEWS = { dash: ['Tableau de bord', dashView, 'dash'], tasks: ['Tâches', tasksView, 'tasks'], buy: ['Achats', buyView, 'cart'], notes: ['Notes', notesView, 'note'], vehicles: ['Équipements', vehiclesView, 'shield'], history: ['Historique', historyView, 'hist'], month: ['Mois', monthView, 'month'] };

async function showPhotos(box, ids) {
  const urls = await Promise.all(ids.map((p) => store.getPhoto(p)));
  if (box) box.innerHTML = urls.filter(Boolean).map((u) => `<figure><img src="${esc(u)}" alt="Photo jointe"></figure>`).join('');
}

let shownView = state.view;
function render() {
  if (state.view === 'month' && !wide.matches) state.view = 'dash';
  if (state.view !== shownView) {
    shownView = state.view;
    state.searching = false;
    state.query = $('#q').value = '';
  }
  const s = state.status;
  const dash = state.view === 'dash';
  $('#heading').textContent = dash ? 'Semaine ' + M.weekNumber(state.week) : VIEWS[state.view][0];
  $('#sub').textContent = dash ? `du ${dm(state.week)} au ${dm(M.addDays(state.week, 6))}` : '';
  document.querySelectorAll('#top .arrow').forEach((b) => { b.hidden = !dash; });
  $('#herename').textContent = state.here;
  $('#here').classList.toggle('on', !!state.here);
  $('#searchbar').hidden = !state.searching;
  const gate = store.mode === 'firebase' && !s.signedIn;
  $('#tools').hidden = $('#nav').hidden = $('#add').hidden = gate;
  $('#view').innerHTML = gate ? `<div class="gate"><p>Tes données sont privées.</p><p class="hint">${esc(s.label)}</p><button class="primary" data-act="signin">Se connecter avec Google</button></div>` : VIEWS[state.view][1]();
  if (state.view === 'vehicles' && vehicleOf(state.vehicle)) showPhotos($('#vphotos'), [...vehicleOf(state.vehicle).photos, ...(vehicleOf(state.vehicle).invoice || [])]);
  const meter = $('#meter');
  if (meter) meter.onsubmit = (e) => {
    e.preventDefault();
    const v = vehicleOf(state.vehicle), km = num(meter.elements.km.value);
    if (km === null) return toast('Saisis un nombre.');
    const date = meter.elements.date.value || M.today();
    if (date > M.today()) return toast('La date du relevé ne peut pas être dans le futur.');
    store.saveVehicle({ ...v, mileage: km, mileageDate: date }); toast('Compteur relevé.', () => store.saveVehicle(v));
  };
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, [label, , glyph]]) => `<button data-act="view" data-v="${k}" class="${k === 'month' ? 'pc' : ''}" aria-label="${label}" title="${label}" ${state.view === k ? 'aria-current="page"' : ''}><span class="tab t-${k}">${icon(glyph)}</span></button>`).join('');
}

/* ---------- Feuilles (ajout, modification, réglages) ---------- */
const dlg = $('#sheet');
function sheet(html) {
  $('#sheet-body').innerHTML = html;
  syncLinks();
  addDateClear();
  if (!dlg.open) dlg.showModal();
}
// Bouton « Ouvrir » à côté de chaque lien d'achat, seulement quand l'adresse est utilisable.
function syncLinks() {
  $('#sheet-body').querySelectorAll('.openlink').forEach((a) => {
    const url = M.safeLink((a.closest('.linkfield') || a.parentElement).querySelector('[name=link], .rowlink').value);
    a.hidden = !url;
    if (url) a.href = url; else a.removeAttribute('href');
  });
}
$('#sheet-body').addEventListener('input', syncLinks);
// Le sélecteur de date d'Android ne permet pas toujours de vider : bouton « Effacer » sous les dates facultatives.
function addDateClear() {
  $('#sheet-body').querySelectorAll('input[type=date]:not([required]):not([name=doneOn])').forEach((input) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cleardate'; b.textContent = 'Effacer';
    b.setAttribute('aria-label', 'Effacer la date');
    const sync = () => { b.hidden = !input.value; };
    input.addEventListener('input', sync); input.addEventListener('change', sync);
    b.onclick = (e) => {
      e.preventDefault(); input.value = ''; sync();
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    input.after(b); sync();
  });
}
const closeSheet = () => { dlg.close(); document.body.append($('#toast')); };
const choice = (name, options, value) => `<div class="choices">${options.map(([v, label]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === value ? 'checked' : ''}><span>${esc(label)}</span></label>`).join('')}</div>`;

// Chaque photo est ramenée sous 300 Ko : on baisse d'abord la qualité, puis la taille.
const PHOTO_MAX = 300000;
async function shrink(file) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  let d = '';
  for (const side of [1600, 1280, 1024, 800, 640]) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.7, 0.6, 0.5]) { d = c.toDataURL('image/jpeg', q); if (d.length <= PHOTO_MAX) return d; }
  }
  return d;
}

// Sur écran tactile, chaque bouton d'image demande d'abord : appareil photo ou galerie.
document.addEventListener('click', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const input = e.target.closest('label.btn')?.querySelector('input[type=file][accept="image/*"]');
  if (!input || !matchMedia('(pointer: coarse)').matches) return;
  e.preventDefault();
  const pick = $('#pick');
  pick.onclick = (ev) => {
    const choice = ev.target.closest('button')?.dataset.from;
    if (!choice && ev.target !== pick) return;
    pick.close();
    if (!choice) return;
    if (choice === 'camera') input.setAttribute('capture', 'environment'); else input.removeAttribute('capture');
    input.click();
  };
  pick.showModal();
});

// Ouvre la saisie avec ce qui vient d'une autre appli.
async function takeShared() {
  if (!new URLSearchParams(location.search).has('shared') || !window.caches) return;
  history.replaceState(null, '', './');
  const box = await caches.open('partage');
  const text = await box.match('texte').then((r) => r?.json()) || [];
  const photo = await box.match('photo').then((r) => r?.blob());
  await box.delete('texte'); await box.delete('photo');
  if (!text.length && !photo) return;
  const unique = [...new Set(text)];
  let data = null;
  if (photo) { try { data = await shrink(photo); } catch { toast('Cette image ne peut pas être lue.'); } }
  editSheet(null, { title: (unique.map((x) => x.replace(M.firstLink(x), '').trim()).find(Boolean) || '').slice(0, 200), note: unique.join('\n'), nature: M.firstLink(unique.join(' ')) ? 'buy' : 'todo', link: M.firstLink(unique.join(' ')) }, data);
}

function editSheet(id, preset = {}, sharedPhoto = null) {
  const isNew = !id;
  const item = isNew ? M.newItem({ place: state.here, nature: state.view === 'notes' ? 'note' : state.view === 'buy' ? 'buy' : 'todo', ...preset }) : structuredClone({ ...M.newItem(), ...byId(id) });
  if (!item) return;
  const added = [];
  const removed = [];
  if (sharedPhoto) { const p = { id: M.uid(), data: sharedPhoto }; added.push(p); item.photos = [p.id]; }
  const drawPhotos = async () => {
    const box = $('#photos');
    const urls = await Promise.all(item.photos.map(async (p) => [p, added.find((a) => a.id === p)?.data || await store.getPhoto(p)]));
    if (box) box.innerHTML = urls.map(([p, u]) => `<figure>${u ? `<img src="${esc(u)}" alt="Photo jointe">` : '<span>Photo indisponible hors ligne</span>'}<button type="button" data-rm="${esc(p)}" aria-label="Retirer la photo">×</button></figure>`).join('');
  };
  sheet(`<form id="f" autocomplete="off">
    <header><h2>${isNew ? 'Ajouter' : 'Modifier'}</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    <label class="field">Quoi ?<input name="title" value="${esc(item.title)}" maxlength="200" enterkeyhint="done"></label>
    <div class="row"><button type="button" id="dictate">🎤 Dicter</button><label class="btn">📷 Photo<input type="file" accept="image/*" id="file" hidden></label></div>
    <div id="photos" class="photos"></div>
    <div class="kind" role="group" aria-label="Type d’ajout"><span class="group">Type d’ajout</span>${choice('nature', Object.entries(M.NATURES), item.nature)}</div>
    <button type="button" id="moreb" class="wide" aria-expanded="false">Plus de détails ▾</button>
    <div id="rest">
    <hr>
    <span class="group">Catégorie</span>
    ${choice('category', M.CATEGORIES.map((c) => [c.id, c.label]), item.category)}
    <label class="field" id="deadline">Date butoir (facultative)<input type="date" name="limit" value="${esc(item.limit || '')}"></label>
    <fieldset id="bfields">
      <label class="field">Coût estimé (€)<input name="estimate" inputmode="decimal" value="${esc(item.estimate ?? '')}"></label>
      <label class="field">Référence (modèle, code article)<input name="ref" value="${esc(item.ref)}" maxlength="200"></label>
      <div class="linkfield"><label class="field">Lien site<input name="link" inputmode="url" value="${esc(item.link)}"></label><a class="next openlink" target="_blank" rel="noopener noreferrer" hidden>Ouvrir</a></div>
      <label class="check-line"><input type="checkbox" name="undecided" ${item.undecided ? 'checked' : ''}> À décider (pas sûr de l’acheter)</label>
    </fieldset>
    <fieldset id="vfields">
      <label class="field">Équipement<select name="vehicleId"><option value="">Aucun</option>${M.sortEquipment(state.vehicles, state.types).map((v) => `<option value="${esc(v.id)}" ${v.id === item.vehicleId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label class="field">Intervention<select name="job"></select></label>
      <label class="field">Modèle de checklist<select name="template"><option value="">Aucun</option>${item.checklist.length ? '<option value="keep">Checklist actuelle</option>' : ''}<option value="type">Points du type d’équipement</option>${state.templates.map((t, k) => `<option value="${k}">${esc(t.name)}</option>`).join('')}</select></label>
      <div id="checks"></div>
    </fieldset>
    <details ${isNew && item.category !== 'vehicules' ? '' : 'open'}><summary>Programmer et préciser</summary>
      <span class="group">Quand ?</span>
      <div class="row">
        <label class="field">Semaine du<input type="date" name="start" value="${esc(item.start || '')}"></label>
        <label class="field">Nombre de semaines<input type="number" name="weeks" min="1" max="52" value="${M.duration(item)}"></label>
      </div>
      <label class="field km"><span data-unit="Ou au compteur">Ou au compteur</span><input name="dueKm" inputmode="numeric" value="${esc(item.dueKm ?? '')}"></label>
      <label class="field">Revient<select name="rtype">
        <option value="none">Non</option>
        <option value="interval" ${item.recur.type === 'interval' ? 'selected' : ''}>Un délai après la dernière fois</option>
        <option value="yearly" ${item.recur.type === 'yearly' ? 'selected' : ''}>Chaque année à la même période</option>
      </select></label>
      <div class="row" id="months"><label class="field">Délai<input type="number" name="months" min="1" max="120" value="${esc(item.recur.months)}"></label>
        <label class="field">Unité<select name="unit"><option value="m">mois</option><option value="w" ${item.recur.unit === 'w' ? 'selected' : ''}>semaines</option></select></label></div>
      <label class="field km"><span data-unit="Ou tous les">Ou tous les</span><input name="everyKm" inputmode="numeric" value="${esc(item.everyKm ?? '')}"></label>
      <hr>
      <label class="field">Lieu<select name="place"><option value="">Aucun</option>${state.places.map((p) => `<option ${p === item.place ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
      <label class="check-line"><input type="checkbox" name="star" ${item.star ? 'checked' : ''}> ★ À faire bientôt</label>
      <label class="field">Suivi<select name="state">${Object.entries(M.STATES).map(([v, l]) => `<option value="${v}" ${v === item.state ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="row" id="donebox" hidden><label class="field">Réalisé le<input type="date" name="doneOn" max="${M.today()}"></label>
        <label class="field" id="donekm"><span data-unit="Compteur ce jour-là">Compteur ce jour-là</span><input name="doneKm" inputmode="decimal"></label></div>
      ${rows('materials', 'Matériel à acheter', item.materials.map((m) => m.name), undefined, item.materials.map((m) => m.link || ''), item.materials.map((m) => m.price), item.materials.map((m) => m.shop))}
      <label class="field">Remarque<textarea name="note" rows="2">${esc(item.note)}</textarea></label>
    </details>
    </div>
    <div class="actions">${isNew ? '' : '<button type="button" class="danger" id="del">Supprimer</button>'}<button class="primary">Enregistrer</button></div>
  </form>`);
  const f = $('#f');
  const toggleMonths = () => { $('#months').hidden = f.rtype.value !== 'interval'; };
  f.rtype.onchange = toggleMonths; toggleMonths();
  const toggleBuy = () => { $('#bfields').hidden = f.elements.nature.value !== 'buy'; $('#deadline').hidden = f.elements.nature.value === 'note'; };
  // Une note se saisit en deux gestes : le reste est replié, et revient dès qu'elle devient une tâche ou un achat.
  let unfolded = false;
  const toggleRest = () => {
    const note = f.elements.nature.value === 'note';
    $('#moreb').hidden = !note;
    $('#rest').hidden = note && !unfolded;
    $('#moreb').textContent = unfolded ? 'Moins de détails ▴' : 'Plus de détails ▾';
    $('#moreb').setAttribute('aria-expanded', unfolded);
  };
  $('#moreb').onclick = () => { unfolded = !unfolded; toggleRest(); };
  // Une tâche qui devient un achat garde le lien, le prix et le magasin de son matériel.
  const carry = (withShop) => {
    if (f.elements.nature.value !== 'buy') return;
    const from = M.fromMaterials(readLinked(f, 'materials').map((m) => ({ ...m, bought: !!item.materials.find((o) => o.name === m.name)?.bought })));
    if (!f.elements.link.value.trim()) f.elements.link.value = from.link;
    if (!f.elements.estimate.value.trim() && from.estimate !== null) f.elements.estimate.value = from.estimate;
    if (withShop && !f.elements.place.value && from.shop) f.elements.place.value = from.shop;
    syncLinks();
  };
  f.querySelectorAll('[name=nature]').forEach((r) => r.addEventListener('change', () => { toggleBuy(); toggleRest(); carry(true); }));
  toggleBuy(); toggleRest(); carry(false);
  drawPhotos();
  // Les kilomètres ne s’affichent que pour un équipement qui a un compteur.
  const toggleKm = () => {
    const car = f.elements.category.value === 'vehicules';
    const meter = car && unitOf(vehicleOf(f.elements.vehicleId.value));
    f.querySelectorAll('.km').forEach((el) => { el.hidden = !car || (!meter && !el.querySelector('input').value); });
  };
  const toggleVehicle = () => {
    const car = f.elements.category.value === 'vehicules';
    $('#vfields').hidden = !car;
    if (car) f.querySelector('details').open = true;
    toggleKm();
  };
  f.querySelectorAll('[name=category]').forEach((r) => r.addEventListener('change', toggleVehicle)); toggleVehicle();
  const drawChecks = () => {
    $('#checks').innerHTML = item.checklist.map((c, k) => `<label class="check-line"><input type="checkbox" data-k="${k}" ${c.done ? 'checked' : ''}> ${esc(c.label)}</label>`).join('');
  };
  // Le modèle choisi remplace la liste ; les cases déjà cochées le restent.
  const kept = item.checklist.map((c) => ({ ...c }));
  const setChecks = (labels) => {
    const done = new Set([...kept, ...item.checklist].filter((c) => c.done).map((c) => c.label));
    item.checklist = [...new Set(labels)].map((label) => ({ label, done: done.has(label) }));
    drawChecks();
  };
  $('#checks').onchange = (e) => { item.checklist[e.target.dataset.k].done = e.target.checked; };
  f.elements.template.onchange = () => {
    const chosen = f.elements.template.value;
    if (chosen === 'keep') return setChecks(kept.map((c) => c.label));
    const t = chosen === 'type' ? (vehicleOf(f.elements.vehicleId.value) && typeOf(vehicleOf(f.elements.vehicleId.value))) : state.templates[chosen];
    setChecks(t?.points || []);
  };
  if (kept.length) f.elements.template.value = 'keep';
  drawChecks();
  // La liste des interventions et l'unité du compteur dépendent de l'équipement choisi.
  const jobsOf = () => (vehicleOf(f.elements.vehicleId.value) ? typeOf(vehicleOf(f.elements.vehicleId.value)).jobs || [] : []);
  const drawJobs = (current) => {
    const names = [...new Set([...jobsOf().map((j) => j.name), 'Autre entretien', ...(current ? [current] : [])])];
    f.elements.job.innerHTML = `<option value="">Non précisée</option>${names.map((n) => `<option value="${esc(n)}" ${n === current ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
    const unit = unitOf(vehicleOf(f.elements.vehicleId.value));
    f.querySelectorAll('[data-unit]').forEach((el) => { el.textContent = el.dataset.unit + (unit ? ` (${unit})` : ''); });
  };
  // « Fait » choisi à la main : on demande quand, pour reprendre un historique.
  const toggleDone = () => {
    const asked = f.elements.state.value === 'done' && item.state !== 'done' && f.elements.nature.value !== 'note';
    $('#donebox').hidden = !asked;
    if (asked && !f.elements.doneOn.value) f.elements.doneOn.value = M.today();
    $('#donekm').hidden = f.elements.category.value !== 'vehicules' || !unitOf(vehicleOf(f.elements.vehicleId.value));
  };
  for (const name of ['state', 'vehicleId']) f.elements[name].addEventListener('change', toggleDone);
  f.querySelectorAll('[name=category], [name=nature]').forEach((r) => r.addEventListener('change', toggleDone));
  drawJobs(jobName(item.job));
  toggleDone();
  f.elements.vehicleId.addEventListener('change', () => { drawJobs(f.elements.job.value); toggleKm(); });
  let fromJob = false, autoTitle = '';
  f.elements.job.addEventListener('change', () => {
    const chosen = f.elements.job.value, what = f.elements.title;
    if (!what.value.trim() || what.value === autoTitle) what.value = autoTitle = chosen === 'Autre entretien' ? '' : chosen;
    const preset = jobsOf().find((j) => j.name === f.elements.job.value);
    if (!preset) return;
    f.rtype.value = preset.every ? 'interval' : 'none';
    if (preset.every) { f.elements.months.value = preset.every; f.elements.unit.value = preset.unit; }
    f.elements.everyKm.value = preset.km || '';
    toggleMonths();
    const k = state.templates.findIndex((t) => t.name === preset.template);
    const labels = [...(state.templates[k]?.points || []), ...(preset.add || [])];
    if (labels.length) { f.elements.template.value = k >= 0 ? String(k) : ''; setChecks(labels); fromJob = true; }
    else if (fromJob) { f.elements.template.value = kept.length ? 'keep' : ''; setChecks(kept.map((c) => c.label)); fromJob = false; }
  });
  if (isNew) f.elements.title.focus();
  $('#dictate').onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const fallback = () => { f.elements.title.focus(); toast('Utilise le micro de ton clavier.'); };
    if (!SR) return fallback();
    const rec = new SR();
    rec.lang = 'fr-FR';
    rec.onresult = (e) => { f.elements.title.value = cap(`${f.elements.title.value} ${e.results[0][0].transcript}`.trim()); };
    rec.onerror = fallback;
    rec.start(); toast('Parle…');
  };
  $('#file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const p = { id: M.uid(), data: await shrink(file) };
      added.push(p); item.photos.push(p.id); drawPhotos();
    } catch { toast('Cette image ne peut pas être lue.'); }
  };
  $('#photos').onclick = (e) => {
    const p = e.target.dataset.rm;
    if (p) { item.photos = item.photos.filter((x) => x !== p); removed.push(p); drawPhotos(); }
  };
  $('#del')?.addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; const n = byId(item.id)?.history.length; b.textContent = n ? `Tout supprimer, avec ${n} ligne(s) d’historique ?` : 'Confirmer la suppression'; return; }
    const before = byId(item.id);
    store.remove(item.id); closeSheet();
    toast('Supprimé.', () => save(before));
  });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const title = cap(f.elements.title.value.trim()) || (f.elements.category.value === 'vehicules' && f.elements.job.value) || (item.photos.length ? 'Photo' : '');
    if (!title) { f.elements.title.focus(); return toast('Écris un texte ou ajoute une photo.'); }
    const old = item.materials;
    let next = {
      ...item, title, nature: f.nature.value, category: f.category.value, place: f.place.value, star: f.star.checked,
      recur: { type: f.rtype.value, months: Math.max(1, Math.round(Number(f.months.value)) || 12), unit: f.elements.unit.value },
      materials: readLinked(f, 'materials').map((m) => ({ ...m, bought: !!old.find((o) => o.name === m.name)?.bought })),
      note: f.note.value.trim(), state: item.state,
      estimate: M.amount(f.elements.estimate.value), ref: f.elements.ref.value.trim(), link: M.firstLink(f.elements.link.value) || f.elements.link.value.trim(), undecided: f.nature.value === 'buy' && f.elements.undecided.checked,
    };
    const car = next.category === 'vehicules';
    if (car) {
      Object.assign(next, { vehicleId: f.vehicleId.value, job: f.job.value, dueKm: num(f.dueKm.value), everyKm: num(f.everyKm.value), checklist: item.checklist });
    } else Object.assign(next, { vehicleId: '', job: '', dueKm: null, everyKm: null, checklist: [] });
    // Une date limite sans semaine choisie programme la semaine qui la contient.
    next.limit = next.nature === 'note' ? null : f.elements.limit.value || null;
    // Une nouvelle date butoir déplace la semaine, sauf si la semaine a été choisie à la main.
    const moved = next.limit && next.limit !== item.limit && f.start.value === (item.start || '');
    next = M.schedule(next, (moved ? next.limit : f.start.value) || next.limit || null, Number(f.weeks.value) || 1);
    // Sans semaine choisie à la main, la dernière réalisation et le délai placent la tâche.
    const redo = isNew || !item.start || ['type', 'months', 'unit'].some((k) => next.recur[k] !== (item.recur[k] ?? (k === 'unit' ? 'm' : undefined)));
    if (next.recur.type !== 'none' && next.lastDone && !next.limit && redo && f.start.value === (item.start || '')) next = M.schedule(next, M.planFrom(next.recur, next.lastDone), Number(f.weeks.value) || 1);
    const chosen = f.state.value;
    // Passer à « Fait » depuis la liste déroulante vaut une coche.
    let planned = '';
    if (chosen === 'done' && item.state !== 'done' && next.nature !== 'note') {
      const doneOn = f.elements.doneOn.value || M.today(), past = doneOn < M.today();
      if (doneOn > M.today()) return toast('La date de réalisation ne peut pas être dans le futur.');
      const vehicle = vehicleOf(next.vehicleId);
      // Sans saisie, le compteur de la fiche ne vaut que pour une réalisation du jour.
      const km = unitOf(vehicle) ? num(f.elements.doneKm.value) ?? (past ? null : vehicle.mileage) : null;
      // Pour une reprise d'historique, la semaine prévue ne compte pas dans la suite.
      if (past && isNew) next = M.schedule(next, null);
      next = M.completeAt(next, doneOn, km);
      if (next.state !== 'done' && next.start) planned = 'Enregistré. Prochaine fois : semaine du ' + dmy(next.start) + '.';
    } else {
      if (item.state === 'done' && chosen !== 'done') {
        const back = M.reopen(next);
        next = back;
      }
      next.state = chosen;
    }
    for (const p of added) if (item.photos.includes(p.id)) await store.savePhoto(p.id, p.data);
    for (const p of removed) if (!added.some((a) => a.id === p)) await store.removePhoto(p);
    await save(next);
    closeSheet();
    if (planned) toast(planned);
  };
}

async function historySheet(id, hid) {
  const item = byId(id);
  const h = item?.history.find((x) => x.id === hid);
  if (!h) return;
  let photo = null;
  sheet(`<form id="f"><header><h2>${esc(item.title)}</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    <label class="field">Fait le<input type="date" name="date" value="${esc(h.date)}" max="${M.today()}" required></label>
    ${item.vehicleId && unitOf(vehicleOf(item.vehicleId)) ? `<label class="field">Compteur ce jour-là<input name="km" inputmode="decimal" value="${esc(h.km ?? '')}"></label>` : ''}
    ${h.checks?.length ? `<p class="hint">Contrôlé : ${esc(h.checks.join(', '))}</p>` : ''}
    <label class="field">Coût en euros<input name="cost" inputmode="decimal" value="${esc(h.cost)}"></label>
    <label class="field">Remarque<textarea name="remark" rows="3">${esc(h.remark)}</textarea></label>
    <label class="btn">📷 Photo<input type="file" accept="image/*" id="file" hidden></label>
    <div class="photos" id="photos"></div>
    <div class="actions"><button type="button" data-open>Ouvrir la fiche</button><button class="primary">Enregistrer</button></div>
    <button type="button" class="danger wide" id="delline">Supprimer cette ligne</button></form>`);
  $('#delline').onclick = async (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Confirmer : supprimer cette ligne seulement'; return; }
    const next = M.removeHistory(item, hid);
    await save(next);
    closeSheet();
    toast(next.start && next.start !== item.start ? 'Ligne supprimée. Échéance : semaine du ' + dmy(next.start) + '.' : 'Ligne supprimée.', () => save(item));
  };
  const show = (u) => { if (u && $('#photos')) $('#photos').innerHTML = `<figure><img src="${esc(u)}" alt="Photo jointe"></figure>`; };
  if (h.photo) store.getPhoto(h.photo).then(show);
  $('#file').onchange = async (e) => { if (e.target.files[0]) { photo = await shrink(e.target.files[0]); show(photo); } };
  $('[data-open]').onclick = () => editSheet(id);
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.date.value > M.today()) return toast('La date de réalisation ne peut pas être dans le futur.');
    let ref = h.photo;
    if (photo) { ref = M.uid(); await store.savePhoto(ref, photo); }
    const history = item.history.map((x) => (x.id === hid ? { ...x, date: f.date.value, cost: f.cost.value.trim(), remark: f.remark.value.trim(), photo: ref, ...(f.km ? { km: num(f.km.value) } : {}) } : x));
    const next = M.correctHistory(item, history);
    await save(next);
    closeSheet();
    if (next.start && next.start !== item.start) toast('Échéance recalculée : semaine du ' + dmy(next.start) + '.');
  };
}

function vehicleSheet(id) {
  const v = structuredClone({ ...M.newVehicle({ type: state.types[0].id }), ...vehicleOf(id) });
  const isNew = !vehicleOf(id);
  const added = [], removed = [];
  const text = (name, label, value, extra = '') => `<label class="field" data-f="${name}">${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
  const known = M.withUsedTypes(state.types, [v]);
  sheet(`<form id="f" autocomplete="off"><header><h2>${isNew ? 'Nouvel équipement' : 'Modifier'}</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    ${choice('type', known.map((t) => [t.id, `${t.emoji} ${t.name}`]), v.type)}
    ${text('vname', 'Nom', v.name, 'maxlength="100"')}
    <div class="row">${text('brand', 'Marque', v.brand)}${text('model', 'Modèle', v.model)}</div>
    <div class="row">${text('registration', 'Immatriculation / N° de série', v.registration)}${text('energy', 'Énergie', v.energy)}</div>
    <div class="row">${text('firstDate', 'Mise en circulation', v.firstDate, 'type="date"')}${text('mileage', 'Compteur', v.mileage, 'inputmode="decimal"')}</div>
    <div class="row">${text('purchaseDate', 'Date d’achat', v.purchaseDate, 'type="date"')}${text('warrantyEnd', 'Fin de garantie', v.warrantyEnd, 'type="date"')}</div>
    <label class="field" data-f="meterMonths">Relevé du compteur à refaire tous les<select name="meterMonths">${[1, 2, 3, 6, 12, 24].map((n) => `<option value="${n}" ${n === M.meterMonths(v) ? 'selected' : ''}>${n} mois</option>`).join('')}</select></label>
    <div id="tfields"></div>
    ${rows('extra', 'Autres informations', [], ['Nom', 'Valeur'])}
    <label class="field">Notes<textarea name="notes" rows="2">${esc(v.notes)}</textarea></label>
    <div class="row"><label class="btn">📷 Photo<input type="file" accept="image/*" id="file" hidden></label><label class="btn">🧾 Facture<input type="file" accept="image/*" id="bill" hidden></label></div>
    <div id="photos" class="photos"></div>
    <div class="actions">${isNew ? '' : '<button type="button" class="danger" id="del">Supprimer</button>'}<button class="primary">Enregistrer</button></div></form>`);
  const form = $('#f');
  const typed = new Map(v.fields.map((x) => [x.name, x.value]));
  let extraReady = false;
  const readExtra = () => readPairs(form, 'extra').filter(([n]) => n).map(([name, value]) => ({ name, value }));
  const drawType = () => {
    const t = known.find((x) => x.id === form.elements.type.value) || known[0];
    const extras = extraReady ? readExtra() : v.fields;
    form.querySelectorAll('[data-tf]').forEach((el) => typed.set(el.dataset.tf, el.value));
    $('#tfields').innerHTML = t.fields.map((n) => `<label class="field">${esc(n)}<input data-tf="${esc(n)}" value="${esc(typed.get(n) ?? extras.find((x) => x.name === n)?.value ?? '')}"></label>`).join('');
    fillRows(form, 'extra', extras.filter((x) => !t.fields.includes(x.name)).map((x) => [x.name, x.value]));
    extraReady = true;
    // Sans compteur : ni énergie, ni mise en circulation, ni relevé.
    for (const n of ['energy', 'firstDate', 'mileage']) form.querySelector(`[data-f="${n}"]`).hidden = !t.meter && !v[n];
    form.querySelector('[data-f="meterMonths"]').hidden = !t.meter;
  };
  form.querySelectorAll('[name=type]').forEach((r) => r.addEventListener('change', drawType));
  drawType();
  const draw = async () => {
    const all = [...v.photos.map((p) => [p, 'Photo']), ...v.invoice.map((p) => [p, 'Facture'])];
    const urls = await Promise.all(all.map(async ([p, label]) => [p, label, added.find((a) => a.id === p)?.data || await store.getPhoto(p)]));
    if ($('#photos')) $('#photos').innerHTML = urls.map(([p, label, u]) => `<figure>${u ? `<img src="${esc(u)}" alt="${label}">` : '<span>Photo indisponible</span>'}<button type="button" data-rm="${esc(p)}" aria-label="Retirer">×</button><figcaption>${label}</figcaption></figure>`).join('');
  };
  draw();
  const attach = (list) => async (e) => {
    if (!e.target.files[0]) return;
    try { const p = { id: M.uid(), data: await shrink(e.target.files[0]) }; added.push(p); v[list].push(p.id); draw(); } catch { toast('Cette image ne peut pas être lue.'); }
  };
  $('#file').onchange = attach('photos');
  $('#bill').onchange = attach('invoice');
  $('#photos').onclick = (e) => {
    const p = e.target.dataset.rm;
    if (p) { v.photos = v.photos.filter((x) => x !== p); v.invoice = v.invoice.filter((x) => x !== p); removed.push(p); draw(); }
  };
  $('#del')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const linked = state.items.filter((i) => i.vehicleId === v.id);
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Supprimer aussi ${linked.length} intervention(s) ?`; return; }
    for (const i of linked) await store.remove(i.id);
    await store.removeVehicle(v.id);
    state.vehicle = ''; closeSheet(); render(); toast('Équipement supprimé.');
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = form.elements;
    const name = f.vname.value.trim() || `${f.brand.value} ${f.model.value}`.trim() || f.registration.value.trim();
    if (!name) return toast('Donne au moins un nom.');
    const fields = [...[...form.querySelectorAll('[data-tf]')].map((el) => ({ name: el.dataset.tf, value: el.value.trim() })).filter((x) => x.value), ...readExtra()];
    for (const p of added) if (v.photos.includes(p.id) || v.invoice.includes(p.id)) await store.savePhoto(p.id, p.data);
    for (const p of removed) if (!added.some((a) => a.id === p)) await store.removePhoto(p);
    const next = { ...v, name, type: f.type.value, brand: f.brand.value.trim(), model: f.model.value.trim(), registration: f.registration.value.trim(), energy: f.energy.value.trim(),
      firstDate: f.firstDate.value, mileage: num(f.mileage.value) ?? 0,
      mileageDate: !num(f.mileage.value) ? '' : isNew || num(f.mileage.value) !== v.mileage ? M.today() : v.mileageDate || '', meterMonths: Number(f.meterMonths.value), purchaseDate: f.purchaseDate.value, warrantyEnd: f.warrantyEnd.value, fields, notes: f.notes.value.trim() };
    await store.saveVehicle(next);
    const w = M.warrantyItem(next, byId('gar-' + next.id));
    if (w.item) await store.save(w.item);
    else if (w.remove) await store.remove('gar-' + next.id);
    state.vehicle = next.id; closeSheet(); render();
  };
}

const jobRow = (j) => `<div class="job"><input data-j="name" aria-label="Intervention" placeholder="Intervention" value="${esc(j.name)}"><span><button type="button" data-row="up" aria-label="Monter">↑</button><button type="button" data-row="down" aria-label="Descendre">↓</button><button type="button" data-row="rm" aria-label="Retirer">×</button></span>
  <label>Tous les<input data-j="every" inputmode="numeric" value="${esc(j.every || '')}"></label><label>Unité<select data-j="unit"><option value="m">mois</option><option value="w" ${j.unit === 'w' ? 'selected' : ''}>semaines</option></select></label><label>ou km / h<input data-j="km" inputmode="numeric" value="${esc(j.km || '')}"></label></div>`;

function typeSheet(id) {
  const t = state.types.find((x) => x.id === id) || { id: '', name: '', emoji: '🔧', meter: '', fields: [], points: [], jobs: [] };
  const used = state.vehicles.filter((v) => v.type === t.id);
  sheet(`<form id="f" autocomplete="off">${subHead('Types d’équipement')}
    <label class="field">Type<select id="which">${state.types.map((x) => `<option value="${esc(x.id)}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="" ${t.id ? '' : 'selected'}>Nouveau type…</option></select></label>
    <label class="field">Nom<input name="tname" value="${esc(t.name)}" required></label>
    <label class="field">Compteur<select name="meter">${[['', 'Aucun'], ['km', 'Kilomètres'], ['heures', 'Heures']].map(([k, l]) => `<option value="${k}" ${k === t.meter ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${rows('fields', 'Champs de la fiche', t.fields)}
    ${rows('points', 'Points à contrôler', t.points)}
    <div class="rows jobs"><span>Interventions proposées, avec leur rythme</span><div id="jobs">${(t.jobs || []).map(jobRow).join('')}</div><button type="button" id="addrow">+ Ajouter une intervention</button></div>
    <p class="hint">${used.length} fiche(s) de ce type.</p>
    ${t.id && !used.length && state.types.length > 1 ? '<button type="button" class="danger" id="del">Supprimer ce type</button>' : ''}
    ${saveBar}</form>`);
  $('#which').onchange = (e) => typeSheet(e.target.value);
  $('#addrow').onclick = () => $('#jobs').insertAdjacentHTML('beforeend', jobRow({ name: '', every: 0, unit: 'm', km: 0 }));
  $('#del')?.addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Confirmer la suppression'; return; }
    store.saveTypes(state.types.filter((x) => x.id !== t.id)); settingsSheet(); toast('Type supprimé.');
  });
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const next = { ...t, id: t.id || M.uid(), name: f.tname.value.trim(), meter: f.meter.value, fields: [...new Set(readRows(e.target, 'fields'))], points: readRows(e.target, 'points'),
      jobs: [...e.target.querySelectorAll('.job')].map((row) => {
        const name = row.querySelector('[data-j=name]').value.trim();
        return { ...(t.jobs || []).find((j) => j.name === name), name, every: Math.round(num(row.querySelector('[data-j=every]').value) || 0), unit: row.querySelector('[data-j=unit]').value, km: num(row.querySelector('[data-j=km]').value) || 0 };
      }).filter((j) => j.name) };
    if (!next.name) return toast('Donne un nom au type.');
    // Retirer ou renommer un champ efface ses valeurs : on demande d'abord.
    const gone = t.fields.filter((n) => !next.fields.includes(n));
    const hit = used.filter((v) => v.fields.some((x) => gone.includes(x.name) && x.value));
    const b = e.target.querySelector('.primary');
    if (hit.length && b.dataset.sure !== gone.join()) { b.dataset.sure = gone.join(); b.textContent = `Effacer « ${gone.join(', ')} » sur ${hit.length} fiche(s) ?`; return; }
    for (const v of hit) await store.saveVehicle({ ...v, fields: v.fields.filter((x) => !gone.includes(x.name)) });
    await store.saveTypes(t.id ? state.types.map((x) => (x.id === t.id ? next : x)) : [...state.types, next]);
    settingsSheet(); toast('Type enregistré.');
  };
}

function reportSheet() {
  const y = M.today().slice(0, 4);
  sheet(`<form id="f">${subHead('Rapport global')}
    <div class="row"><label class="field">Du<input type="date" name="from" value="${y}-01-01" required></label><label class="field">Au<input type="date" name="to" value="${y}-12-31" required></label></div>
    <div class="actions"><button type="button" id="csv">Tableau Excel</button><button class="primary">Voir le rapport</button></div></form>`);
  const f = $('#f').elements;
  $('#csv').onclick = () => download(new Blob([historyCsv(state, f.from.value, f.to.value)], { type: 'text/csv' }), `seb-todo-historique-${M.today()}.csv`);
  $('#f').onsubmit = (e) => { e.preventDefault(); const html = globalReport(state, f.from.value, f.to.value); closeSheet(); showReport(html); };
}

function showReport(html) {
  $('#report').innerHTML = `<div class="rbar"><button data-act="closereport">‹ Retour</button><button class="primary" data-act="print">Imprimer / PDF</button></div>${html}`;
  document.body.classList.add('reporting');
  scrollTo(0, 0);
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function templateSheet(k) {
  const t = state.templates[k] || { name: '', points: [] };
  sheet(`<form id="f">${subHead('Modèles de checklist')}
    <label class="field">Modèle de checklist<select id="which">${state.templates.map((x, n) => `<option value="${n}" ${n === k ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="-1" ${k < 0 ? 'selected' : ''}>Nouveau modèle…</option></select></label>
    <label class="field">Nom<input name="tname" value="${esc(t.name)}" required></label>
    ${rows('points', 'Points de la checklist', t.points)}
    ${k >= 0 ? '<p class="hint" id="delhint">Pour supprimer ce modèle, retire d’abord tous ses points.</p><button type="button" class="danger" id="del" hidden>Supprimer ce modèle</button>' : ''}
    ${saveBar}</form>`);
  $('#which').onchange = (e) => templateSheet(Number(e.target.value));
  // Garde-fou : on ne peut supprimer qu'un modèle sans aucun point.
  const guard = () => {
    if (k < 0) return;
    const full = readRows($('#f'), 'points').length > 0;
    $('#del').hidden = full; $('#delhint').hidden = !full;
    if (full) { delete $('#del').dataset.sure; $('#del').textContent = 'Supprimer ce modèle'; }
  };
  $('#f').addEventListener('input', guard); $('#f').addEventListener('change', guard); guard();
  $('#del')?.addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (readRows($('#f'), 'points').length) return guard();
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Confirmer la suppression'; return; }
    store.saveTemplates(state.templates.filter((_, n) => n !== k)); settingsSheet(); toast('Modèle supprimé.');
  });
  $('#f').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const next = { name: f.tname.value.trim(), points: readRows(e.target, 'points') };
    store.saveTemplates(k >= 0 ? state.templates.map((x, n) => (n === k ? next : x)) : [...state.templates, next]);
    settingsSheet(); toast('Modèle enregistré.');
  };
}

function hereSheet() {
  sheet(`<header><h2>Je suis ici</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    <div class="list">${['', ...state.places].map((p) => `<button data-place="${esc(p)}" class="${p === state.here ? 'on' : ''}">${esc(p || 'Partout')}</button>`).join('')}</div>`);
  $('#sheet-body .list').onclick = (e) => {
    const b = e.target.closest('[data-place]');
    if (!b) return;
    state.here = b.dataset.place;
    if (M.SHOPS.includes(state.here)) state.view = 'buy';
    closeSheet(); render();
  };
}

// En-tête d'un sous-menu des réglages : flèche de retour, titre, fermeture.
const subHead = (title) => `<header class="sub"><button type="button" data-back aria-label="Retour aux réglages">‹</button><h2>${esc(title)}</h2><button type="button" data-x aria-label="Fermer">×</button></header>`;
const saveBar = '<div class="actions"><button type="button" data-back>Annuler</button><button class="primary">Enregistrer</button></div>';

function settingsSheet() {
  const entry = (id, label) => `<button id="${id}"><span>${label}</span><span aria-hidden="true">›</span></button>`;
  sheet(`<header><h2>Réglages</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    <p class="hint">${esc(state.status.label)}${state.status.email ? ' · ' + esc(state.status.email) : ''}</p>
    <div role="group" aria-label="Apparence">${choice('theme', [['', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], document.documentElement.dataset.theme || '')}</div>
    <div class="menu">
      ${entry('m-places', 'Liste des lieux')}
      ${entry('templates', 'Modèles de checklist')}
      ${entry('types', 'Types d’équipement')}
      ${entry('m-prefs', 'Seuils d’alerte')}
      ${entry('global', 'Rapports')}
      ${entry('m-backup', 'Sauvegarde')}
    </div>
    ${store.mode === 'firebase' ? '<button id="signout">Se déconnecter</button>' : ''}
    <p class="hint version">Seb To Do · version ${VERSION}</p>`);
  document.querySelectorAll('#sheet-body [name=theme]').forEach((r) => r.addEventListener('change', () => setTheme(r.value)));
  $('#m-places').onclick = placesSheet;
  $('#templates').onclick = () => templateSheet(state.templates.length ? 0 : -1);
  $('#types').onclick = () => typeSheet(state.types[0].id);
  $('#m-prefs').onclick = prefsSheet;
  $('#global').onclick = reportSheet;
  $('#m-backup').onclick = backupSheet;
  $('#signout')?.addEventListener('click', () => { store.signOut(); closeSheet(); });
}

function placesSheet() {
  sheet(`<form id="f" autocomplete="off">${subHead('Liste des lieux')}${rows('places', 'Lieux', state.places, ['Lieu'])}${saveBar}</form>`);
  $('#f').onsubmit = (e) => {
    e.preventDefault();
    store.savePlaces([...new Set(readRows(e.target, 'places'))]);
    settingsSheet(); toast('Lieux enregistrés.');
  };
}

function prefsSheet() {
  sheet(`<form id="f">${subHead('Seuils d’alerte')}
    <div class="row"><label class="field">Km avant échéance<input name="km" inputmode="numeric" value="${esc(state.prefs.km)}"></label><label class="field">Heures avant échéance<input name="hours" inputmode="numeric" value="${esc(state.prefs.hours)}"></label></div>
    ${saveBar}</form>`);
  $('#f').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target.elements;
    store.savePrefs({ ...state.prefs, ...Object.fromEntries(['days', 'km', 'hours'].map((k) => [k, num(f[k]?.value ?? state.prefs[k]) ?? M.DEFAULT_PREFS[k]])) });
    settingsSheet(); toast('Seuils enregistrés.');
  };
}

const backupData = async () => ({ app: 'seb-todo', version: 3, date: new Date().toISOString(), ...(await store.exportAll()) });
const lastDrive = () => (state.prefs.driveLast ? new Date(state.prefs.driveLast).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'jamais');

// Le jeton est demandé en premier, directement depuis le clic.
async function saveToDrive(button) {
  const label = button.textContent;
  const token = store.driveToken();
  button.disabled = true; button.textContent = 'Sauvegarde en cours…';
  try {
    const t = await token;
    await uploadBackup(t, `seb-todo-${M.today()}.json`, JSON.stringify(await backupData()));
    await store.savePrefs({ ...state.prefs, driveLast: Date.now() });
    toast('Sauvegarde enregistrée dans ton Drive.');
    return true;
  } catch (e) {
    if (e.status === 401) store.forgetDrive();
    toast(driveError(e));
    return false;
  } finally { button.disabled = false; button.textContent = label; }
}

// À l'ouverture, propose la sauvegarde quand elle est due. « Plus tard » : on redemande le lendemain.
function proposeBackup() {
  let later = '';
  try { later = localStorage.getItem('seb-drive-later'); } catch { /* stockage indisponible */ }
  if (dlg.open || !state.status.signedIn || !navigator.onLine || later === M.today() || !M.backupDue(state.prefs)) return;
  sheet(`<header><h2>Sauvegarder maintenant ?</h2><button type="button" data-x aria-label="Fermer">×</button></header>
    <p class="hint">Dernière sauvegarde sur Google Drive : ${esc(lastDrive())}.</p>
    <div class="actions"><button type="button" id="later">Plus tard</button><button type="button" class="primary" id="drivenow">Oui, sauvegarder</button></div>`);
  $('#later').onclick = () => { try { localStorage.setItem('seb-drive-later', M.today()); } catch { /* stockage indisponible */ } closeSheet(); };
  $('#drivenow').onclick = async (e) => { if (await saveToDrive(e.currentTarget)) closeSheet(); };
}

function backupSheet() {
  const cloud = store.mode === 'firebase';
  const drive = cloud ? `<h3>Google Drive</h3>
    <label class="field">Me proposer une sauvegarde<select id="every">${[[1, 'Tous les jours'], [7, 'Toutes les semaines'], [30, 'Tous les mois'], [0, 'Jamais']].map(([v, l]) => `<option value="${v}" ${v === state.prefs.driveEvery ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="hint">Dernière : <span id="drivelast">${esc(lastDrive())}</span></p>
    <button id="drivenow">Sauvegarder sur Drive maintenant</button>
    <h3>Fichier</h3>` : '';
  sheet(`${subHead('Sauvegarde')}
    ${drive}
    <button id="export">Exporter une sauvegarde</button>
    <label class="btn">Réimporter une sauvegarde<input type="file" id="import" accept="application/json,.json" hidden></label>
    <div id="confirm"></div>`);
  $('#every')?.addEventListener('change', (e) => { store.savePrefs({ ...state.prefs, driveEvery: Number(e.target.value) }); toast('Fréquence enregistrée.'); });
  $('#drivenow')?.addEventListener('click', async (e) => { if (await saveToDrive(e.currentTarget) && $('#drivelast')) $('#drivelast').textContent = 'à l’instant'; });
  $('#export').onclick = async () => {
    try {
      const data = await backupData();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = `seb-todo-${M.today()}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { toast('Sauvegarde impossible : il faut une connexion.'); }
  };
  $('#import').onchange = async (e) => {
    let data;
    try { data = JSON.parse(await e.target.files[0].text()); } catch { data = null; }
    e.target.value = '';
    if (!M.validBackup(data)) return toast('Ce fichier n’est pas une sauvegarde Seb To Do.');
    $('#confirm').innerHTML = `<p class="warn">Toutes les données actuelles seront remplacées par ${data.items.length} élément(s) et ${(data.vehicles || []).length} véhicule(s).</p><button class="danger">Tout remplacer</button>`;
    $('#confirm button').onclick = async () => {
      try {
        // Complète les champs absents d'une sauvegarde modifiée à la main.
        await store.importAll({ ...data, items: data.items.map((i) => ({ ...M.newItem(), ...i })), vehicles: (data.vehicles || []).map((v) => ({ ...M.newVehicle(), ...v })) });
        closeSheet(); toast('Sauvegarde réimportée.');
      } catch { toast('Import impossible : vérifie la connexion.'); }
    };
  };
}

function setTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem('seb-theme', t); } catch { /* stockage indisponible */ }
}

/* ---------- Gestes ---------- */
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-x]')) return closeSheet();
  if (e.target.closest('[data-back]')) return settingsSheet();
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, id, n, v, h, m } = b.dataset;
  const item = id && byId(id);
  if (act === 'view') { state.view = v; state.vehicle = ''; }
  else if (act === 'free') state.free = !state.free;
  else if (act === 'week') state.week = M.addWeeks(state.week, Number(n));
  else if (act === 'thisweek') state.week = M.monday(M.today());
  else if (act === 'month') state.month = M.addMonths(state.month + '-01', Number(n)).slice(0, 7);
  else if (act === 'thismonth') state.month = M.today().slice(0, 7);
  else if (act === 'edit') return editSheet(id);
  else if (act === 'add') {
    if (state.view !== 'vehicles') return editSheet();
    return state.vehicle ? editSheet(null, { category: 'vehicules', vehicleId: state.vehicle }) : vehicleSheet();
  } else if (act === 'cat') state.cat = id;
  else if (act === 'postponeall') {
    const before = M.postponable(visible());
    const next = M.addWeeks(M.monday(M.today()), 1);
    before.forEach((i) => {
      let limit = i.limit;
      if (limit && !i.vehicleId && limit < next) limit = M.addDays(next, 6);
      save({ ...M.schedule(i, next, M.duration(i)), limit });
    });
    return toast(`${before.length} action(s) reportée(s).`, () => before.forEach(save));
  } else if (act === 'report') return showReport(equipmentReport(state, id));
  else if (act === 'closereport') { document.body.classList.remove('reporting'); $('#report').innerHTML = ''; }
  else if (act === 'print') return print();
  else if (act === 'addjob') return editSheet(null, { category: 'vehicules', vehicleId: state.vehicle });
  else if (act === 'vehicle') { state.vehicle = id; scrollTo(0, 0); }
  else if (act === 'editvehicle') return vehicleSheet(id);
  else if (act === 'hist') return historySheet(id, h);
  else if (act === 'here') return hereSheet();
  else if (act === 'settings') return settingsSheet();
  else if (act === 'signin') return store.signIn().catch(() => toast('Connexion annulée ou bloquée.'));
  else if (act === 'search') {
    state.searching = !state.searching;
    if (!state.searching) state.query = $('#q').value = '';
    render();
    if (state.searching) $('#q').focus();
    return;
  } else if (act === 'done' && item) {
    save(finish(item));
    toast(item.recur.type === 'none' && !item.everyKm ? 'Fait.' : 'Fait, et reprogrammé.', () => save(item));
    return;
  } else if (act === 'postpone' && item) {
    save(M.postpone(item));
    toast('Reporté d’une semaine.', () => save(item));
    return;
  } else if (act === 'decide' && item) {
    save({ ...item, undecided: false });
    toast('Ajouté aux achats.', () => save(item));
    return;
  } else if (act === 'bought' && item) {
    if (m === '') save(M.complete(item));
    else save({ ...item, materials: item.materials.map((x, k) => (k === Number(m) ? { ...x, bought: true } : x)) });
    toast('Acheté.', () => save(item));
    return;
  }
  render();
});

// Le bouton retour d'Android (ou Échap) remonte d'un niveau dans les réglages.
dlg.addEventListener('cancel', (e) => { if (dlg.querySelector('[data-back]')) { e.preventDefault(); settingsSheet(); } });

// Lignes de saisie : boutons et touche Entrée.
dlg.addEventListener('click', (e) => {
  const b = e.target.closest('[data-row]');
  if (!b) return;
  const box = b.closest('.rows'), line = b.closest('.line, .job');
  if (b.dataset.row === 'add') {
    box.children[1].insertAdjacentHTML('beforeend', rowHtml([], box.dataset.labels.split('|'), box.dataset.links ? '' : undefined));
    return box.children[1].lastElementChild.querySelector('textarea').focus();
  }
  if (b.dataset.row === 'link') {
    const inputs = ['.rowshop', '.rowprice', '.rowlink'].map((c) => line.querySelector(c));
    const show = inputs[0].hidden;
    inputs.forEach((x) => { x.hidden = !show; }); b.setAttribute('aria-expanded', show);
    if (show) inputs[0].focus();
    return;
  }
  if (b.dataset.row === 'rm') line.remove();
  else if (b.dataset.row === 'down') line.nextElementSibling?.after(line);
  else line.previousElementSibling?.before(line);
  box.dispatchEvent(new Event('change', { bubbles: true }));
});
dlg.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('.line textarea')) return;
  e.preventDefault();
  e.target.closest('.rows').querySelector('[data-row=add]').click();
});

$('#q').addEventListener('input', (e) => { state.query = e.target.value; render(); });

// Glisser latéralement change de semaine.
let touch = null;
$('#view').addEventListener('touchstart', (e) => { touch = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
$('#view').addEventListener('touchend', (e) => {
  if (!touch || state.view !== 'dash' || dlg.open) return;
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
  touch = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) { state.week = M.addWeeks(state.week, dx < 0 ? 1 : -1); render(); }
}, { passive: true });

// Glisser une barre du mois.
$('#view').addEventListener('pointerdown', (e) => {
  const bar = e.target.closest('[data-bar]');
  if (!bar) return;
  e.preventDefault();
  const item = byId(bar.dataset.bar);
  const step = $('.ghead [data-week]').getBoundingClientRect().width;
  const x0 = e.clientX;
  let shift = 0;
  const move = (ev) => { shift = Math.round((ev.clientX - x0) / step); bar.style.transform = `translateX(${shift * step}px)`; };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    bar.style.transform = '';
    if (!shift) return editSheet(item.id);
    save(M.schedule(item, M.addWeeks(item.start, shift), M.duration(item)));
    toast('Déplacé.', () => save(item));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

wide.addEventListener('change', render);

/* ---------- Démarrage ---------- */
try { setTheme(localStorage.getItem('seb-theme') || ''); } catch { /* stockage indisponible */ }

function examples() {
  const w = M.monday(M.today());
  const mk = (title, category, extra = {}, weekShift = null, weeks = 1) => {
    const i = M.newItem({ title, category, ...extra });
    return weekShift === null ? i : M.schedule(i, M.addWeeks(w, weekShift), weeks);
  };
  return [
    mk('Purger le robinet extérieur', 'plomberie', { star: true, place: 'Extérieur' }, -1),
    mk('Remplacer la lampe du garage', 'electricite', { place: 'Garage', materials: [{ name: 'Ampoule E27', bought: false }] }, 0),
    mk('Tailler les rosiers', 'jardinage', { place: 'Jardin', state: 'doing', recur: { type: 'yearly', months: 12 } }, 0, 6),
    mk('Refixer l’étagère', 'bricolage', { place: 'Salon', state: 'waiting', materials: [{ name: 'Chevilles 8 mm', bought: false }] }, 1),
    mk('Nettoyer les gouttières', 'bricolage', { place: 'Extérieur', recur: { type: 'interval', months: 6 }, lastDone: M.addWeeks(w, -22) }, 4, 2),
    mk('Repeindre le portail', 'amenagement', { place: 'Extérieur' }),
    mk('Liquide vaisselle', 'divers', { nature: 'buy', place: 'Supermarché' }),
    mk('Idée : un composteur', 'jardinage', { nature: 'note' }),
  ];
}

let seeded = false;
render();
let backupAsked = false;
store.start(
  ({ items, vehicles, places, templates, types, prefs }) => {
    Object.assign(state, { items: items.map((i) => ({ ...M.newItem(), ...i })), vehicles: vehicles.map((v) => ({ ...M.newVehicle(), ...v })), places: M.withOnlineShop(places), templates, types: M.withUsedTypes(types, vehicles), prefs });
    // Ne pas redessiner la fiche pendant qu'on tape le compteur.
    if (document.activeElement?.name !== 'km' || dlg.open) render();
  },
  (status) => {
    state.status = status; render();
    if (status.signedIn) takeShared();
    // Une fois par ouverture, après la page d'accueil et le temps de recevoir les réglages.
    if (status.signedIn && store.mode === 'firebase' && !backupAsked) { backupAsked = true; setTimeout(proposeBackup, 4000); }
  },
  (message) => toast(message),
).then(async () => {
  let done = false;
  try { done = !!localStorage.getItem('seb-seeded'); } catch { /* stockage indisponible */ }
  // Exemples au premier lancement du mode essai seulement.
  if (store.mode === 'local' && !seeded && !state.items.length && !done) {
    seeded = true;
    for (const i of examples()) await store.save(i);
    try { localStorage.setItem('seb-seeded', '1'); } catch { /* stockage indisponible */ }
  }
  let cars = false;
  try { cars = !!localStorage.getItem('seb-seeded-v2'); } catch { /* stockage indisponible */ }
  if (store.mode === 'local' && !cars && !state.vehicles.length) {
    const w = M.monday(M.today());
    const car = M.newVehicle({ name: 'Voiture (exemple)', registration: 'AA-123-BB', energy: 'Diesel', mileage: 119400 });
    const mower = M.newVehicle({ name: 'Tondeuse (exemple)', type: 'tondeuse', energy: 'Essence', mileage: 42 });
    await store.saveVehicle(car); await store.saveVehicle(mower);
    const job = (title, vehicleId, jobId, extra) => M.newItem({ title, vehicleId, job: jobId, category: 'vehicules', ...extra });
    await store.save(M.schedule(job('Contrôle technique', car.id, 'ct', { limit: M.addWeeks(w, 7), recur: { type: 'interval', months: 24 } }), M.addWeeks(w, 5), 2));
    await store.save(job('Vidange', car.id, 'revision', { dueKm: 120000, everyKm: 15000 }));
    await store.save(M.schedule(job('Révision de printemps', mower.id, 'revision', { recur: { type: 'yearly', months: 12 }, checklist: ['Bougie', 'Filtre à air', 'Lame'].map((label) => ({ label, done: false })) }), M.addWeeks(w, 11), 3));
    try { localStorage.setItem('seb-seeded-v2', '1'); } catch { /* stockage indisponible */ }
  }
}).catch(() => { toast('Démarrage impossible : ouvre l’appli une première fois avec du réseau.'); });

// Toucher « Semaine N » ramène à la semaine en cours.
$('#heading').addEventListener('click', () => {
  if (state.view !== 'dash') return;
  state.week = M.monday(M.today()); render();
});

// Bouton retour : remonte d'un cran à la fois ; sur le tableau de bord, il faut appuyer deux fois pour quitter.
const isOpen = (id) => !!document.querySelector(id)?.open;
const level = () => Number(isOpen('#viewer')) + Number(isOpen('#pick')) + (dlg.open ? (dlg.querySelector('[data-back]') ? 2 : 1) : 0)
  + Number(document.body.classList.contains('reporting')) + Number(state.view === 'vehicles' && !!state.vehicle) + Number(state.view !== 'dash');
function goUp() {
  if (isOpen('#viewer')) $('#viewer').close();
  else if (isOpen('#pick')) $('#pick').close();
  else if (dlg.open) { if (dlg.querySelector('[data-back]')) settingsSheet(); else closeSheet(); }
  else if (document.body.classList.contains('reporting')) { document.body.classList.remove('reporting'); $('#report').innerHTML = ''; }
  else if (state.view === 'vehicles' && state.vehicle) { state.vehicle = ''; render(); }
  else if (state.view !== 'dash') { state.view = 'dash'; render(); }
  else return false;
  return true;
}
// Android n'accepte une entrée d'historique que juste après un geste de l'utilisateur.
document.addEventListener('click', () => setTimeout(() => {
  for (let i = history.state?.i || 0; i < level() + 1;) history.pushState({ i: ++i }, '');
}), true);
let rewinding = false;
addEventListener('popstate', () => {
  if (rewinding) { rewinding = false; return; }
  const i = history.state?.i || 0;
  if (goUp()) { if (!i) history.pushState({ i: 1 }, ''); return; }
  if (i) { rewinding = true; history.go(-i); }
  toast('Appuie encore pour quitter.');
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
