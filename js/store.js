// Deux stockages avec la même interface : local (essai) et Firebase (synchronisé).
import { firebaseConfig, allowedEmail, FIREBASE_VERSION } from './config.js';
import { DEFAULT_PLACES, DEFAULT_TEMPLATES, DEFAULT_TYPES, DEFAULT_PREFS } from './model.js';

function localStore() {
  let db = null;
  const mem = { items: new Map(), vehicles: new Map(), photos: new Map(), settings: new Map() };
  const req = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const os = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name);
  const get = async (n, k) => (db ? req(os(n).get(k)) : mem[n].get(k));
  const all = async (n) => (db ? req(os(n).getAll()) : [...mem[n].values()]);
  const put = async (n, v) => (db ? req(os(n, 'readwrite').put(v)) : mem[n].set(v.id, v));
  const del = async (n, k) => (db ? req(os(n, 'readwrite').delete(k)) : mem[n].delete(k));
  const clear = async (n) => (db ? req(os(n, 'readwrite').clear()) : mem[n].clear());
  let emit = () => {};
  const places = async () => (await get('settings', 'places'))?.list || DEFAULT_PLACES;
  const templates = async () => (await get('settings', 'templates'))?.list || DEFAULT_TEMPLATES;
  const types = async () => (await get('settings', 'types'))?.list || DEFAULT_TYPES;
  const prefs = async () => ({ ...DEFAULT_PREFS, ...(await get('settings', 'prefs'))?.value });
  const refresh = async () => emit({ items: await all('items'), vehicles: await all('vehicles'), places: await places(), templates: await templates(), types: await types(), prefs: await prefs() });

  return {
    mode: 'local',
    persistent: () => !!db,
    async start(onData, onStatus) {
      emit = onData;
      try {
        // Version 2 : ajoute les véhicules sans toucher aux données de la version 1.
        const open = indexedDB.open('seb-todo', 2);
        open.onupgradeneeded = () => ['items', 'vehicles', 'photos', 'settings'].forEach((n) => {
          if (!open.result.objectStoreNames.contains(n)) open.result.createObjectStore(n, { keyPath: 'id' });
        });
        open.onblocked = () => onStatus({ signedIn: false, label: 'Ferme les autres onglets de Seb To Do' });
        db = await req(open);
      } catch { db = null; }
      onStatus({ signedIn: true, label: db ? 'Mode essai : données sur cet appareil' : 'Mode essai : rien n’est conservé' });
      await refresh();
    },
    async save(item) { await put('items', item); await refresh(); },
    async remove(id) { await del('items', id); await refresh(); },
    async savePlaces(list) { await put('settings', { id: 'places', list }); await refresh(); },
    async saveVehicle(v) { await put('vehicles', v); await refresh(); },
    async removeVehicle(id) { await del('vehicles', id); await refresh(); },
    async saveTemplates(list) { await put('settings', { id: 'templates', list }); await refresh(); },
    async saveTypes(list) { await put('settings', { id: 'types', list }); await refresh(); },
    async savePrefs(value) { await put('settings', { id: 'prefs', value }); await refresh(); },
    async savePhoto(id, data) { await put('photos', { id, data }); },
    async getPhoto(id) { return (await get('photos', id))?.data || null; },
    async removePhoto(id) { await del('photos', id); },
    async exportAll() {
      const photos = Object.fromEntries((await all('photos')).map((p) => [p.id, p.data]));
      return { items: await all('items'), vehicles: await all('vehicles'), places: await places(), templates: await templates(), types: await types(), prefs: await prefs(), photos };
    },
    async importAll(data) {
      for (const n of ['items', 'vehicles', 'photos', 'settings']) await clear(n);
      for (const v of data.vehicles || []) await put('vehicles', v);
      await put('settings', { id: 'templates', list: data.templates || DEFAULT_TEMPLATES });
      await put('settings', { id: 'types', list: data.types || DEFAULT_TYPES });
      await put('settings', { id: 'prefs', value: data.prefs || DEFAULT_PREFS });
      for (const i of data.items) await put('items', i);
      for (const [id, d] of Object.entries(data.photos)) await put('photos', { id, data: d });
      await put('settings', { id: 'places', list: data.places || DEFAULT_PLACES });
      await refresh();
    },
  };
}

function firebaseStore() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
  let drive = null;
  let fs, au, db, auth, user = null, places = DEFAULT_PLACES, templates = DEFAULT_TEMPLATES, vehicles = [], items = [], types = DEFAULT_TYPES, prefs = DEFAULT_PREFS, stops = [], report = () => {};
  const col = (n) => fs.collection(db, 'users', user.uid, n);
  const ref = (n, id) => fs.doc(db, 'users', user.uid, n, id);
  // Hors ligne, la promesse d'écriture n'aboutit qu'au retour du réseau : on ne l'attend pas.
  const write = (p) => { p.catch((e) => report('Enregistrement refusé : ' + e.code)); };

  return {
    mode: 'firebase',
    persistent: () => true,
    async start(onData, onStatus, onError) {
      report = onError;
      const [app, a, f] = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(`${base}firebase-${m}.js`)));
      au = a; fs = f;
      const fb = app.initializeApp(firebaseConfig);
      auth = au.getAuth(fb);
      db = fs.initializeFirestore(fb, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
      au.onAuthStateChanged(auth, (u) => {
        stops.forEach((s) => s()); stops = []; items = []; vehicles = []; user = null;
        if (u && allowedEmail && u.email !== allowedEmail) { report('Ce compte Google n’est pas autorisé.'); au.signOut(auth); return; }
        user = u;
        if (!u) { onData({ items: [], vehicles: [], places, templates, types, prefs }); onStatus({ signedIn: false, label: '' }); return; }
        const emit = () => onData({ items, vehicles, places, templates, types, prefs });
        stops.push(fs.onSnapshot(ref('settings', 'types'), (d) => { types = d.data()?.list || DEFAULT_TYPES; emit(); }));
        stops.push(fs.onSnapshot(ref('settings', 'prefs'), (d) => { prefs = { ...DEFAULT_PREFS, ...d.data()?.value }; emit(); }));
        stops.push(fs.onSnapshot(col('vehicles'), (snap) => { vehicles = snap.docs.map((d) => d.data()); emit(); }, (e) => report('Lecture refusée : ' + e.code)));
        stops.push(fs.onSnapshot(ref('settings', 'templates'), (d) => { templates = d.data()?.list || DEFAULT_TEMPLATES; emit(); }));
        stops.push(fs.onSnapshot(col('items'), { includeMetadataChanges: true }, (snap) => {
          items = snap.docs.map((d) => d.data()); emit();
          const pending = snap.metadata.hasPendingWrites, cache = snap.metadata.fromCache;
          onStatus({ signedIn: true, email: u.email, label: pending ? 'Envoi en attente' : cache ? 'Hors ligne' : 'Synchronisé' });
        }, (e) => report('Lecture refusée : ' + e.code)));
        stops.push(fs.onSnapshot(ref('settings', 'places'), (d) => { places = d.data()?.list || DEFAULT_PLACES; emit(); }));
        // Garde les photos sur l'appareil pour les revoir sans réseau.
        stops.push(fs.onSnapshot(col('photos'), () => {}));
      });
    },
    signIn: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()),
    signOut: () => { drive = null; return au.signOut(auth); },
    // À appeler directement depuis un clic, sinon le navigateur bloque la fenêtre Google.
    driveToken() {
      if (drive && drive.until > Date.now()) return Promise.resolve(drive.token);
      const provider = new au.GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.setCustomParameters({ login_hint: user.email });
      return au.reauthenticateWithPopup(user, provider).then((r) => {
        drive = { token: au.GoogleAuthProvider.credentialFromResult(r).accessToken, until: Date.now() + 50 * 60000 };
        return drive.token;
      });
    },
    forgetDrive() { drive = null; },
    async save(item) { write(fs.setDoc(ref('items', item.id), item)); },
    async remove(id) { write(fs.deleteDoc(ref('items', id))); },
    async savePlaces(list) { write(fs.setDoc(ref('settings', 'places'), { list })); },
    async saveVehicle(v) { write(fs.setDoc(ref('vehicles', v.id), v)); },
    async removeVehicle(id) { write(fs.deleteDoc(ref('vehicles', id))); },
    async saveTemplates(list) { write(fs.setDoc(ref('settings', 'templates'), { list })); },
    async saveTypes(list) { write(fs.setDoc(ref('settings', 'types'), { list })); },
    async savePrefs(value) { write(fs.setDoc(ref('settings', 'prefs'), { value })); },
    async savePhoto(id, data) { write(fs.setDoc(ref('photos', id), { id, data })); },
    async getPhoto(id) {
      try { return (await fs.getDoc(ref('photos', id))).data()?.data || null; } catch { return null; }
    },
    async removePhoto(id) { write(fs.deleteDoc(ref('photos', id))); },
    async exportAll() {
      // Une sauvegarde doit être complète : on lit sur le serveur, pas dans la copie locale.
      const [i, p, v] = await Promise.all([fs.getDocsFromServer(col('items')), fs.getDocsFromServer(col('photos')), fs.getDocsFromServer(col('vehicles'))]);
      return { items: i.docs.map((d) => d.data()), vehicles: v.docs.map((d) => d.data()), places, templates, types, prefs, photos: Object.fromEntries(p.docs.map((d) => [d.id, d.data().data])) };
    },
    async importAll(data) {
      // On écrit d'abord, on supprime ensuite : une coupure au milieu ne perd rien.
      const [i, p] = await Promise.all([fs.getDocsFromServer(col('items')), fs.getDocsFromServer(col('photos'))]);
      const old = await fs.getDocsFromServer(col('vehicles'));
      for (const [id, d] of Object.entries(data.photos)) await fs.setDoc(ref('photos', id), { id, data: d });
      for (const v of data.vehicles || []) await fs.setDoc(ref('vehicles', v.id), v);
      await fs.setDoc(ref('settings', 'templates'), { list: data.templates || DEFAULT_TEMPLATES });
      await fs.setDoc(ref('settings', 'types'), { list: data.types || DEFAULT_TYPES });
      await fs.setDoc(ref('settings', 'prefs'), { value: data.prefs || DEFAULT_PREFS });
      for (const d of old.docs) if (!(data.vehicles || []).some((v) => v.id === d.id)) await fs.deleteDoc(d.ref);
      for (const item of data.items) await fs.setDoc(ref('items', item.id), item);
      await fs.setDoc(ref('settings', 'places'), { list: data.places || DEFAULT_PLACES });
      const keep = new Set(data.items.map((x) => x.id));
      for (const d of i.docs) if (!keep.has(d.id)) await fs.deleteDoc(d.ref);
      for (const d of p.docs) if (!(d.id in data.photos)) await fs.deleteDoc(d.ref);
    },
  };
}

export const createStore = () => (firebaseConfig ? firebaseStore() : localStore());
