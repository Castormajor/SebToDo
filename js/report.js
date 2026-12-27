// Rapports et export, construits à partir de l'état de l'appli.
import * as M from './model.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (s) => M.parse(s).toLocaleDateString('fr-FR');
const euros = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const cat = (id) => M.CATEGORIES.find((c) => c.id === id)?.label || '';
const table = (head, rows, none) => (rows.length
  ? `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  : `<p>${none}</p>`);
const name = (state, i) => state.vehicles.find((v) => v.id === i.vehicleId)?.name || '';
const when = (i) => (i.limit ? 'avant le ' + day(i.limit) : i.start ? 'semaine ' + M.weekNumber(i.start) + ', ' + day(i.start) : i.dueKm ? 'au compteur ' + i.dueKm : 'sans date');
const note = (c) => (c.missing ? `<p>${c.missing} intervention(s) sans coût saisi, non comptée(s) dans le total.</p>` : '');
const doneTable = (state, rows, withName) => table(['Date', 'Intervention', ...(withName ? ['Équipement'] : []), 'Compteur', 'Coût', 'Remarque / contrôles'],
  rows.map(({ i, h }) => [day(h.date), i.title, ...(withName ? [name(state, i)] : []), h.km ?? '', M.amount(h.cost) === null ? '' : euros(M.amount(h.cost)), [h.remark, h.checks?.join(', ')].filter(Boolean).join(' · ')]), 'Aucune intervention.');

export function equipmentReport(state, id) {
  const v = state.vehicles.find((x) => x.id === id);
  if (!v) return '<p>Équipement introuvable.</p>';
  const type = M.typeOf(v, state.types);
  const mine = state.items.filter((i) => i.vehicleId === v.id);
  const rows = M.doneBetween(mine, '0000-00-00', '9999-99-99');
  const sum = M.costs(rows, () => v.name);
  const info = [['Type', type.name], ['Marque', v.brand], ['Modèle', v.model], ['Immatriculation / N° de série', v.registration], ['Acheté le', v.purchaseDate && day(v.purchaseDate)],
    ['Garantie jusqu’au', v.warrantyEnd && day(v.warrantyEnd)], ['Compteur', type.meter && `${v.mileage} ${type.meter}`], ...v.fields.map((f) => [f.name, f.value])].filter(([, x]) => x);
  return `<h1>Rapport d’entretien : ${esc(v.name)}</h1><p>Établi le ${day(M.today())}</p>
    ${table(['Information', 'Valeur'], info, 'Fiche vide.')}
    <h2>Historique des interventions</h2>${doneTable(state, rows, false)}
    <p><b>Total : ${euros(sum.total)}</b></p>${note(sum)}
    <h2>À venir</h2>${table(['Intervention', 'Quand'], mine.filter((i) => !M.isDone(i)).sort(M.byPriority).map((i) => [i.title, when(i)]), 'Rien de prévu.')}`;
}

export function globalReport(state, from, to) {
  const rows = M.doneBetween(state.items, from, to);
  const { late } = M.toHandle(state.items, state.vehicles, M.today(), state.types, state.prefs);
  const horizon = M.addMonths(M.today(), 3);
  const next = state.items.filter((i) => i.nature !== 'note' && !M.isDone(i) && !late.includes(i) && ((i.start && i.start <= horizon) || (i.limit && i.limit <= horizon))).sort(M.byPriority);
  const byVehicle = M.costs(rows, ({ i }) => name(state, i) || 'Hors équipement');
  const byCategory = M.costs(rows, ({ i }) => cat(i.category));
  const line = (i) => [i.title, name(state, i) || cat(i.category), when(i)];
  return `<h1>Rapport global</h1><p>Période du ${day(from)} au ${day(to)}, établi le ${day(M.today())}</p>
    <h2>En retard aujourd’hui</h2>${table(['Action', 'Équipement ou catégorie', 'Quand'], late.map(line), 'Rien en retard.')}
    <h2>Prévu dans les 3 prochains mois</h2>${table(['Action', 'Équipement ou catégorie', 'Quand'], next.map(line), 'Rien de prévu.')}
    <h2>Fait sur la période</h2>${doneTable(state, rows, true)}
    <h2>Coûts : ${euros(byCategory.total)}</h2>
    ${table(['Équipement', 'Coût'], byVehicle.by.map(([k, n]) => [k, euros(n)]), 'Aucun coût saisi.')}
    ${table(['Catégorie', 'Coût'], byCategory.by.map(([k, n]) => [k, euros(n)]), '')}${note(byCategory)}`;
}

export function historyCsv(state, from, to) {
  const head = ['Date', 'Action', 'Catégorie', 'Équipement', 'Compteur', 'Coût (€)', 'Remarque', 'Points contrôlés'];
  return M.csv([head, ...M.doneBetween(state.items, from, to).map(({ i, h }) => [day(h.date), i.title, cat(i.category), name(state, i), h.km ?? '',
    M.amount(h.cost) === null ? '' : String(M.amount(h.cost)).replace('.', ','), h.remark, (h.checks || []).join(', ')])]);
}
