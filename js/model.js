// Logique pure : dates en semaines, récurrence, tri. Aucune dépendance au navigateur.
export const CATEGORIES = [
  { id: 'plomberie', label: 'Plomberie' },
  { id: 'electricite', label: 'Électricité' },
  { id: 'bricolage', label: 'Petit bricolage' },
  { id: 'jardinage', label: 'Jardinage' },
  { id: 'amenagement', label: 'Aménagement' },
  { id: 'vehicules', label: 'Équipements' },
  { id: 'divers', label: 'Divers' },
];
export const NATURES = { todo: 'À faire', buy: 'À acheter', note: 'Note' };
export const STATES = { todo: 'À faire', doing: 'En cours', waiting: 'En attente', done: 'Fait' };
export const SHOPS = ['Magasin de bricolage', 'Supermarché', 'Site marchand'];
// Une liste de lieux enregistrée avant la 1.21 reçoit « Site marchand » après les autres magasins.
export function withOnlineShop(list) {
  if (list.includes(SHOPS[2])) return list;
  const after = Math.max(list.indexOf(SHOPS[0]), list.indexOf(SHOPS[1])) + 1;
  return [...list.slice(0, after), SHOPS[2], ...list.slice(after)];
}
// meter : unité du compteur, ou '' quand l'équipement n'en a pas.
// Interventions proposées par type : every + unit ('w' semaines, 'm' mois) préremplissent le délai, km le compteur.
const job = (name, every = 0, unit = 'm', more = {}) => ({ name, every, unit, km: 0, ...more });
const yearly = (...names) => names.map((n) => job(n, 12));
export const DEFAULT_TYPES = [
  { id: 'voiture', name: 'Voiture', emoji: '🚗', meter: 'km', fields: ['Type d’huile', 'Dimension des pneus', 'Assurance'], points: ['Pression et usure des pneus', 'Niveau d’huile', 'Lave-glace', 'Éclairage'], jobs: [job('Contrôle technique', 24), job('Révision', 12, 'm', { km: 20000 }), job('Courroie de distribution', 60), job('Visite mensuelle', 1, 'm', { template: 'Contrôle mensuel', add: ['Liquide de refroidissement'] })] },
  { id: 'deuxroues', name: 'Scooter / Deux-roues', emoji: '🛵', meter: 'km', fields: ['Type d’huile', 'Dimension des pneus', 'Assurance'], points: ['Pneus', 'Niveau d’huile', 'Freins', 'Éclairage'], jobs: yearly('Vidange', 'Pneus', 'Freins', 'Courroie', 'Bougie') },
  { id: 'tondeuse', name: 'Tondeuse', emoji: '🌱', meter: 'heures', fields: ['Type d’huile', 'Bougie', 'Référence de lame'], points: ['Lame', 'Filtre à air', 'Bougie', 'Niveau d’huile'], jobs: yearly('Vidange', 'Bougie', 'Filtre à air', 'Lame') },
  { id: 'tronconneuse', name: 'Tronçonneuse', emoji: '🪚', meter: 'heures', fields: ['Mélange carburant', 'Référence de chaîne', 'Bougie'], points: ['Tension et affûtage de la chaîne', 'Huile de chaîne', 'Filtre à air', 'Frein de chaîne'], jobs: yearly('Chaîne', 'Guide', 'Filtre à air', 'Bougie') },
  { id: 'maison', name: 'Équipement de la maison', emoji: '🏠', meter: '', fields: ['Pièce de la maison'], points: [], jobs: [] },
  { id: 'lavelinge', name: 'Lave-linge', emoji: '🧺', meter: '', fields: [], points: [], jobs: [job('Filtre de vidange', 1)] },
  { id: 'sechelinge', name: 'Sèche-linge', emoji: '🌀', meter: '', fields: [], points: [], jobs: [job('Filtre à peluches', 1, 'w')] },
  { id: 'lavevaisselle', name: 'Lave-vaisselle', emoji: '🍽️', meter: '', fields: [], points: [], jobs: [job('Sel et liquide de rinçage', 1), job('Filtre', 2, 'w'), job('Bras de lavage', 2, 'w')] },
  { id: 'four', name: 'Four', emoji: '🔥', meter: '', fields: [], points: [], jobs: [job('Entretien à préciser')] },
  { id: 'frigo', name: 'Frigo / Congélateur', emoji: '❄️', meter: '', fields: [], points: [], jobs: yearly('Dégivrage', 'Grille arrière') },
  { id: 'vmc', name: 'VMC', emoji: '💨', meter: '', fields: [], points: [], jobs: [job('Bouches d’aération', 3)] },
  { id: 'taillehaie', name: 'Taille-haie', emoji: '✂️', meter: '', fields: [], points: [], jobs: yearly('Affûtage des lames') },
  { id: 'cheminee', name: 'Cheminée', emoji: '🪵', meter: '', fields: [], points: [], jobs: yearly('Ramonage début de saison', 'Ramonage mi-saison', 'Vitre', 'Joints') },
];
// Type des fiches « matériel » créées avec la version 2.
export const OLD_TYPE = { id: 'materiel', name: 'Matériel / Engin / Remorque', emoji: '⚙️', meter: 'heures', fields: [], points: [], jobs: [] };
// Des types enregistrés avant la 1.7 n'ont pas d'interventions : on les complète et on ajoute les nouveaux types.
function fillJobs(list) {
  if (list.every((t) => Array.isArray(t.jobs))) return list;
  // Un type créé à la main sous le même nom qu'un nouveau type par défaut le remplace, sans doublon.
  const same = (t, d) => t.id === d.id || String(t.name).trim().toLowerCase() === d.name.toLowerCase();
  const mine = list.map((t) => (Array.isArray(t.jobs) ? t : { ...t, jobs: DEFAULT_TYPES.find((d) => same(t, d))?.jobs || [] }));
  return [...mine, ...DEFAULT_TYPES.filter((d) => !list.some((t) => same(t, d)))];
}
// « catalog » marque les types déjà complétés : un type par défaut supprimé ensuite ne revient pas.
export function upgradeTypes(list) {
  let out = fillJobs(list);
  if (out.some((t) => t.catalog >= 2)) return out;
  const chimney = DEFAULT_TYPES.find((d) => d.id === 'cheminee');
  const same = (t) => t.id === chimney.id || ['cheminée', 'cheminee'].includes(String(t.name).trim().toLowerCase());
  out = out.some(same) ? out.map((t) => (same(t) && !t.jobs.length ? { ...t, jobs: chimney.jobs } : t)) : [...out, chimney];
  return out.map((t) => ({ ...t, catalog: 2 }));
}
// Véhicules (voiture, deux-roues ou compteur en km) en tête, puis le reste ; par nom dans chaque groupe.
export function sortEquipment(list, types = DEFAULT_TYPES) {
  const rank = (v) => { const t = typeOf(v, types); return t.id === 'voiture' || t.id === 'deuxroues' || t.meter === 'km' ? 0 : 1; };
  return [...list].sort((a, b) => rank(a) - rank(b) || String(a.name).localeCompare(String(b.name), 'fr', { sensitivity: 'base', numeric: true }));
}
export function withUsedTypes(list, vehicles) {
  const types = upgradeTypes(list);
  const missing = vehicles.some((v) => v.type === 'materiel') && !types.some((t) => t.id === 'materiel');
  return missing ? [...types, OLD_TYPE] : types;
}
export const typeOf = (v, types = DEFAULT_TYPES) => types.find((t) => t.id === v?.type) || (v?.type === 'materiel' ? OLD_TYPE : DEFAULT_TYPES[0]);
// driveEvery : jours entre deux sauvegardes proposées (0 = jamais) ; driveLast : dernière sauvegarde (millisecondes).
export const DEFAULT_PREFS = { days: 14, km: 1000, hours: 25, driveEvery: 7, driveLast: 0 };
export const backupDue = (prefs, now = Date.now()) => prefs.driveEvery > 0 && now - prefs.driveLast >= prefs.driveEvery * 86400000;
export const JOBS = {
  ct: 'Contrôle technique', vgp: 'Contrôle sécurité / VGP', revision: 'Révision / Vidange', distribution: 'Courroie de distribution',
  pneus: 'Pneumatiques', piece: 'Remplacement de pièce', garantie: 'Fin de garantie', pollution: 'Contrôle pollution / tachy', autre: 'Autre entretien',
};
export const DEFAULT_TEMPLATES = [
  { name: 'Contrôle mensuel', points: ['Pression et usure des pneus', 'Niveau d’huile moteur', 'Lave-glace et gicleurs', 'Éclairage, clignotants et klaxon', 'Balais d’essuie-glace', 'Liquide de refroidissement', 'Assurance et certificat d’immatriculation'] },
  { name: 'Grand départ / Sécurité', points: ['Pression des pneus, roue de secours', 'Liquide de frein', 'Liquide de refroidissement', 'Gilet et triangle', 'Trousse de secours', 'Frein de stationnement', 'Feux de détresse et antibrouillards'] },
  { name: 'Révision annuelle', points: ['Vidange et filtre à huile', 'Filtres à air et d’habitacle', 'Plaquettes et disques', 'Batterie et alternateur', 'Diagnostic électronique', 'Trains roulants et soufflets', 'Charnières et serrures'] },
];
export function newVehicle(fields = {}) {
  return { id: uid(), type: 'voiture', name: '', brand: '', model: '', registration: '', energy: '', firstDate: '', mileage: 0, mileageDate: '', notes: '', fields: [], photos: [], purchaseDate: '', warrantyEnd: '', invoice: [], ...fields };
}
// Un relevé de compteur plus vieux que le délai de la fiche (3 mois par défaut), ou sans date, est à refaire.
export const meterMonths = (v) => Number(v.meterMonths) || 3;
export const staleReading = (v, now = today()) => (v.mileageDate ? addMonths(v.mileageDate, meterMonths(v)) < now : v.mileage > 0);
export const addDelay = (date, recur) => {
  const n = Number(recur.months) || 1;
  return recur.unit === 'w' ? addWeeks(date, n) : addMonths(date, n);
};
// Semaine prévue d'après la date de dernière réalisation saisie à la main.
export const planFrom = (recur, lastDone) => monday(recur.type === 'yearly' ? addMonths(lastDone, 12) : addDelay(lastDone, recur));
export const unitOf = (v, types) => typeOf(v, types).meter;
// Reste à parcourir avant l'échéance au compteur, ou null.
export const remaining = (item, vehicle) => (item.dueKm && vehicle ? item.dueKm - vehicle.mileage : null);
export function meterDue(items, vehicles, types = DEFAULT_TYPES, prefs = DEFAULT_PREFS) {
  return new Set(items.filter((i) => {
    const v = vehicles.find((x) => x.id === i.vehicleId);
    const r = remaining(i, v);
    return !isDone(i) && r !== null && r <= (unitOf(v, types) === 'heures' ? prefs.hours : prefs.km);
  }).map((i) => i.id));
}

// Écran « À traiter », vu depuis une date de référence.
export function toHandle(items, vehicles, ref, types = DEFAULT_TYPES, prefs = DEFAULT_PREFS) {
  const horizon = addDays(ref, prefs.days);
  const due = meterDue(items, vehicles, types, prefs);
  const late = [], soon = [];
  for (const i of items) {
    if (i.nature === 'note' || isDone(i)) continue;
    const r = remaining(i, vehicles.find((x) => x.id === i.vehicleId));
    if (isLate(i, ref) || (r !== null && r < 0)) late.push(i);
    else if ((i.start && i.start <= horizon) || (i.limit && i.limit <= horizon) || due.has(i.id) || (i.star && !i.start)) soon.push(i);
  }
  return { late: late.sort(byPriority), soon: soon.sort(byPriority) };
}

// Report groupé : seulement les périodes dépassées. Une date limite ou un compteur dépassé reste en rouge.
// Une date d'équipement (contrôle obligatoire) ne se reporte pas ; une date butoir ordinaire, si.
export const postponable = (items, now = today()) => items.filter((i) => i.nature !== 'note' && !isDone(i) && !(i.vehicleId && i.limit && i.limit < now) && ((!!i.end && i.end < monday(now)) || (!!i.limit && i.limit < now)));

// Tableau de bord d'une semaine : favoris, retards, puis la semaine. Aucun élément en double.
export function dashboard(items, vehicles, week, types = DEFAULT_TYPES, prefs = DEFAULT_PREFS, now = today()) {
  const current = week === monday(now);
  const end = addDays(week, 6);
  const due = meterDue(items, vehicles, types, prefs);
  const out = { star: [], late: [], week: [], free: [], unplanned: 0 };
  for (const i of items) {
    if (i.nature === 'note' || isDone(i)) continue;
    const r = remaining(i, vehicles.find((x) => x.id === i.vehicleId));
    if (i.star) out.star.push(i);
    else if (current && (isLate(i, now) || (r !== null && r < 0))) out.late.push(i);
    else if ((i.start && i.start <= week && i.end >= week) || (i.limit && i.limit >= week && i.limit <= end) || (current && due.has(i.id))) out.week.push(i);
    else if (!i.start && i.nature === 'todo') out.free.push(i);
  }
  for (const k of ['star', 'late', 'week', 'free']) out[k].sort(byPriority);
  out.unplanned = out.free.length;
  return out;
}

// Onglet Tâches : tout ce qui est ouvert, par mois, puis le non programmé.
export function taskGroups(items, category = '') {
  const open = items.filter((i) => i.nature !== 'note' && !isDone(i) && (!category || i.category === category));
  const key = (i) => i.limit || i.start;
  const months = new Map();
  for (const i of open.filter(key).sort((a, b) => key(a).localeCompare(key(b)) || byPriority(a, b))) {
    const month = key(i).slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(i);
  }
  return { months: [...months], unplanned: open.filter((i) => !key(i) && i.nature === 'todo').sort(byPriority) };
}

export const waitingBuy = (i) => i.nature === 'todo' && !isDone(i) && (i.materials || []).some((x) => !x.bought);

// La fin de garantie d'une fiche devient une ligne du planning.
export function warrantyItem(vehicle, existing, now = today()) {
  const end = vehicle.warrantyEnd;
  if (!end) return { remove: !!existing };
  if (existing?.limit === end) return {};
  if (end < now) return { remove: !!existing };
  return { item: schedule(newItem({ id: 'gar-' + vehicle.id, title: 'Fin de garantie', category: 'vehicules', vehicleId: vehicle.id, job: 'garantie', limit: end }), end) };
}

export const amount = (s) => { const n = Number(String(s ?? '').replace(/[\s€]/g, '').replace(',', '.')); return String(s ?? '').trim() && Number.isFinite(n) ? n : null; };
export function doneBetween(items, from, to) {
  return items.flatMap((i) => i.history.map((h) => ({ i, h }))).filter(({ h }) => h.date >= from && h.date <= to).sort((a, b) => a.h.date.localeCompare(b.h.date));
}
export function costs(rows, keyOf) {
  const by = new Map();
  let total = 0, missing = 0;
  for (const row of rows) {
    const n = amount(row.h.cost);
    if (n === null) { missing++; continue; }
    total += n; by.set(keyOf(row), (by.get(keyOf(row)) || 0) + n);
  }
  return { total, missing, by: [...by].sort((a, b) => b[1] - a[1]) };
}
export function csv(rows) {
  // Un texte qui commence par = + - @ serait lu comme une formule par Excel.
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

export const DEFAULT_PLACES = [...SHOPS, 'Cuisine', 'Salle de bain', 'Salon', 'Chambres', 'Jardin', 'Garage', 'Extérieur'];

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
export const today = () => iso(new Date());
export const addWeeks = (s, n) => addDays(s, 7 * n);
export const weeksBetween = (a, b) => Math.round((parse(b) - parse(a)) / 604800000);

export function addMonths(s, n) {
  const d = parse(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
}

export function weekNumber(s) {
  const thu = parse(addDays(monday(s), 3));
  const jan1 = new Date(thu.getFullYear(), 0, 1, 12);
  return Math.floor(Math.round((thu - jan1) / 86400000) / 7) + 1;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function newItem(fields = {}) {
  return {
    id: uid(), title: '', nature: 'todo', category: 'divers', place: '', state: 'todo', star: false,
    start: null, end: null, recur: { type: 'none', months: 12 }, lastDone: null,
    materials: [], photos: [], history: [], vehicleId: '', job: '', limit: null, dueKm: null, everyKm: null, checklist: [], note: '', estimate: null, ref: '', link: '', undecided: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    ...fields,
  };
}

export const isDone = (i) => i.state === 'done';
export const isLate = (i, now = today()) => !isDone(i) && ((!!i.end && i.end < monday(now)) || (!!i.limit && i.limit < now));

export function schedule(item, start, weeks = 1) {
  if (!start) return { ...item, start: null, end: null };
  const s = monday(start);
  return { ...item, start: s, end: addWeeks(s, Math.max(1, weeks) - 1) };
}
export const duration = (i) => (i.start && i.end ? weeksBetween(i.start, i.end) + 1 : 1);

// « +1 sem. » : une action en retard passe à la semaine après la semaine courante.
function shiftWeek(item, now = today()) {
  if (!item.start) return item;
  const base = isLate(item, now) ? monday(now) : item.start;
  return schedule(item, addWeeks(base, 1), duration(item));
}
export function postpone(item, now = today()) {
  const next = shiftWeek(item, now);
  if (!item.limit || item.vehicleId || !item.start || next.start === item.start) return next;
  let limit = addDays(item.limit, Math.round((parse(next.start) - parse(item.start)) / 864e5));
  if (limit < next.start) limit = addDays(next.start, 6);
  return { ...next, limit };
}

export function nextStart(item, doneOn) {
  const { type } = item.recur;
  if (type === 'interval') return monday(addDelay(doneOn, item.recur));
  if (type === 'yearly') {
    // Date fixe : même semaine l'année suivante, toujours après la réalisation.
    let s = item.start || monday(doneOn);
    do { s = monday(addMonths(s, 12)); } while (s <= monday(doneOn));
    return s;
  }
  return null;
}

// Une coche défaite à la main disparaît de l'historique, sauf si on y a ajouté un coût, une remarque ou une photo.
export function reopen(item) {
  const last = item.history[item.history.length - 1];
  if (!last || last.date !== item.lastDone || last.cost || last.remark || last.photo) return item;
  const history = item.history.slice(0, -1);
  return { ...item, history, lastDone: history[history.length - 1]?.date || null };
}
// Réalisation saisie avec sa date. Plus ancienne que la dernière connue, elle rejoint
// l'historique sans déplacer la prochaine échéance.
export function completeAt(item, doneOn, mileage = null) {
  const done = complete(item, doneOn, mileage);
  const latest = item.history.map((h) => h.date).sort().at(-1);
  if (!latest || doneOn >= latest) return done;
  const history = [...done.history].sort((a, b) => a.date.localeCompare(b.date));
  return { ...item, history, state: item.state === 'done' ? 'done' : 'todo' };
}
// Historique corrigé : si la dernière réalisation change (date ou compteur), l'échéance suit.
// « Chaque année à la même période » garde sa date.
export function correctHistory(item, history) {
  const last = (list) => [...list].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const before = last(item.history), after = last(history);
  let next = { ...item, history, lastDone: after.date };
  if (after.date !== before.date && item.recur.type === 'interval') {
    next = schedule(next, monday(addDelay(after.date, item.recur)), duration(item));
    if (item.limit) next.limit = addDelay(after.date, item.recur);
  }
  const everyKm = Number(item.everyKm) || 0;
  const km = (h) => h.km ?? null;
  if (everyKm && km(after) !== null && (km(after) !== km(before) || after.date !== before.date)) next.dueKm = km(after) + everyKm;
  return next;
}
// Retire une seule ligne de l'historique. La programmation reste ; son échéance se recale
// sur la réalisation précédente quand on retire la dernière.
export function removeHistory(item, id) {
  const gone = item.history.find((h) => h.id === id);
  const history = item.history.filter((h) => h.id !== id);
  if (!gone) return item;
  if (!history.length) return { ...item, history, lastDone: null, state: item.state === 'done' ? 'todo' : item.state };
  const next = correctHistory(item, history);
  // Le compteur dû venait de la ligne retirée et la précédente n'en a pas : on l'efface.
  const everyKm = Number(item.everyKm) || 0;
  if (everyKm && gone.km != null && item.dueKm === gone.km + everyKm && next.dueKm === item.dueKm) next.dueKm = null;
  return next;
}
export function complete(item, doneOn = today(), mileage = null) {
  const checks = (item.checklist || []).filter((c) => c.done).map((c) => c.label);
  const history = [...item.history, { id: uid(), date: doneOn, cost: '', remark: '', photo: null, km: mileage, checks }];
  const byDate = item.recur.type !== 'none';
  const everyKm = Number(item.everyKm) || 0;
  if (!byDate && !everyKm) return { ...item, history, state: 'done', lastDone: doneOn };
  const start = byDate ? nextStart(item, doneOn) : null;
  // La date limite suit le même rythme que la programmation.
  let limit = null;
  if (item.limit && byDate) limit = item.recur.type === 'yearly' ? addMonths(item.limit, 12) : addDelay(doneOn, item.recur);
  return {
    ...schedule(item, start, duration(item)),
    history, state: 'todo', star: false, lastDone: doneOn, limit,
    dueKm: everyKm && mileage !== null ? mileage + everyKm : null,
    materials: item.materials.map((m) => ({ ...m, bought: false })),
    checklist: (item.checklist || []).map((c) => ({ ...c, done: false })),
  };
}

export const byPriority = (a, b) =>
  (b.star - a.star) || (a.start || '9999').localeCompare(b.start || '9999') || a.title.localeCompare(b.title, 'fr');

// Semaine affichée : ce qui couvre cette semaine, plus les retards sur la semaine courante.
export function inWeek(items, week, now = today(), due = new Set()) {
  const current = week === monday(now);
  return items.filter((i) => i.nature !== 'note' && !isDone(i) &&
    ((i.start && i.start <= week && i.end >= week) || (current && (isLate(i, now) || due.has(i.id))))).sort(byPriority);
}
export const unscheduled = (items, due = new Set()) => items.filter((i) => i.nature === 'todo' && !isDone(i) && !i.start && !due.has(i.id)).sort(byPriority);

// Seuls les liens web sont cliquables.
export function safeLink(s) {
  const t = String(s || '').trim();
  if (!t) return '';
  const found = firstLink(t);
  if (found) return found;
  return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? 'https://' + t : '';
}
// Ce qu'un achat reprend des lignes de matériel encore à acheter.
export function fromMaterials(materials = []) {
  const left = materials.filter((m) => !m.bought);
  const main = left.find((m) => m.link) || left[0];
  const priced = left.filter((m) => Number.isFinite(m.price));
  return { link: main?.link || '', estimate: priced.length ? priced.reduce((n, m) => n + m.price, 0) : null, shop: main ? main.shop ?? SHOPS[0] : '' };
}
export const firstLink = (s) => String(s || '').match(/https?:\/\/\S+/i)?.[0] || '';
export function estimated(rows) {
  return { total: rows.reduce((n, r) => n + (r.estimate || 0), 0), missing: rows.filter((r) => r.estimate === null || r.estimate === undefined).length };
}
export function shopping(items) {
  const out = [];
  for (const i of items) {
    if (i.nature === 'buy' && !isDone(i)) out.push({ itemId: i.id, material: null, label: i.title, shop: SHOPS.includes(i.place) ? i.place : '', from: '', star: i.star, category: i.category, estimate: Number.isFinite(i.estimate) ? i.estimate : fromMaterials(i.materials).estimate, ref: i.ref || '', link: safeLink(i.link || fromMaterials(i.materials).link), undecided: !!i.undecided });
    if (i.nature === 'todo' && !isDone(i)) i.materials.forEach((m, k) => {
      if (!m.bought) out.push({ itemId: i.id, material: k, label: m.name, shop: m.shop ?? SHOPS[0], from: i.title, star: i.star, category: i.category, estimate: Number.isFinite(m.price) ? m.price : null, link: safeLink(m.link) });
    });
  }
  return out.sort((a, b) => (b.star - a.star) || a.label.localeCompare(b.label, 'fr'));
}

const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function matches(item, q) {
  if (!q) return true;
  const hay = [item.title, item.note, item.place, item.ref, CATEGORIES.find((c) => c.id === item.category)?.label,
    ...item.materials.map((m) => m.name), ...item.history.map((h) => h.remark)].join(' ');
  return norm(hay).includes(norm(q));
}

export function validBackup(data) {
  return !!data && data.app === 'seb-todo' && Array.isArray(data.items) &&
    data.items.every((i) => i && typeof i.id === 'string' && /^[\w-]+$/.test(i.id) && typeof i.title === 'string') &&
    (data.vehicles || []).every((v) => v && typeof v.id === 'string' && /^[\w-]+$/.test(v.id)) &&
    (data.types || []).every((t) => t && typeof t.id === 'string' && /^[\w-]+$/.test(t.id) && ['', 'km', 'heures'].includes(t.meter) && Array.isArray(t.fields) && Array.isArray(t.points) && (t.jobs === undefined || (Array.isArray(t.jobs) && t.jobs.every((j) => j && typeof j.name === 'string')))) &&
    Object.values(data.prefs || {}).every((n) => typeof n === 'number') &&
    // Les photos doivent être des images contenues dans le fichier, jamais des adresses web.
    !!data.photos && typeof data.photos === 'object' && Object.values(data.photos).every((p) => typeof p === 'string' && p.startsWith('data:image/'));
}
