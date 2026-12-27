// Sauvegarde dans le Drive de l'utilisateur. L'accès « drive.file » ne voit que les fichiers créés par l'appli.
const API = 'https://www.googleapis.com/drive/v3/files';
const FOLDER = 'Seb To Do - sauvegardes';

export async function uploadBackup(token, name, text) {
  const call = async (url, options = {}) => {
    const r = await fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` } });
    if (!r.ok) {
      const detail = await r.json().then((j) => j.error?.message).catch(() => '');
      throw Object.assign(new Error(detail || `Erreur ${r.status}`), { status: r.status });
    }
    return r;
  };
  const json = { 'Content-Type': 'application/json; charset=UTF-8' };
  const q = encodeURIComponent(`name='${FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  let folder = (await (await call(`${API}?q=${q}&fields=files(id)`)).json()).files?.[0]?.id;
  if (!folder) folder = (await (await call(API, { method: 'POST', headers: json, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json()).id;
  // Envoi « reprenable » : accepte les grosses sauvegardes avec photos.
  const start = await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', { method: 'POST', headers: json, body: JSON.stringify({ name, parents: [folder] }) });
  await call(start.headers.get('Location'), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text });
}

// Message lisible à partir d'un refus de Google.
export function driveError(e) {
  if (/popup-blocked/.test(e.code)) return 'La fenêtre Google a été bloquée : réessaie.';
  if (/popup-closed|cancelled-popup|user-cancelled/.test(e.code)) return 'Connexion à Google annulée.';
  if (/has not been used|is disabled|accessNotConfigured/i.test(e.message)) return 'Google Drive n’est pas encore activé pour l’appli (réglage chez Google).';
  if (e.status === 403 || /insufficient/i.test(e.message)) return 'Accès à Drive refusé : accepte la demande de Google.';
  return 'Sauvegarde sur Drive impossible : ' + e.message;
}
