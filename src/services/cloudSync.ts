import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testFirestoreConnection } from '../lib/firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { getDesktopBridge } from '../utils/desktopBridge';
import type {
  BookmarkItem,
  CloudDeviceInfo,
  HistoryItem,
  PasswordEntry,
  ReadingListItem,
  RouteId,
  SyncSettings,
} from '../types/rustnet';
import { decryptVaultObject, encryptVaultObject } from '../utils/vaultCrypto';

export interface CloudUserDoc {
  uid: string;
  email: string;
  displayName: string;
  syncPrefs: SyncSettings;
  vaultSalt?: string;
  vaultVerifier?: string;
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function clampStr(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = String(val ?? fallback).trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem('rustnet_device_id');
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
    const next = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('rustnet_device_id', next);
    return next;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function detectCurrentDeviceMeta(): {
  deviceName: string;
  platform: 'windows' | 'android' | 'macos' | 'linux' | 'web';
} {
  const bridge = getDesktopBridge();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (bridge?.isAndroid || /Android/i.test(ua)) {
    return { deviceName: 'RustNet Android', platform: 'android' };
  }
  if (bridge?.isDesktop) {
    if (/Windows/i.test(ua)) return { deviceName: 'RustNet PC (Windows)', platform: 'windows' };
    if (/Mac/i.test(ua)) return { deviceName: 'RustNet Mac', platform: 'macos' };
    return { deviceName: 'RustNet Linux', platform: 'linux' };
  }
  if (/Windows/i.test(ua)) return { deviceName: 'RustNet Web (Windows)', platform: 'windows' };
  if (/Mac/i.test(ua)) return { deviceName: 'RustNet Web (macOS)', platform: 'macos' };
  return { deviceName: 'RustNet Web', platform: 'web' };
}

export function initCloudConnectionProbe(): void {
  testFirestoreConnection().catch(() => {});
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signUpWithEmail(email: string, password: string, displayName: string): Promise<User> {
  try {
    auth.languageCode = 'es';
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = clampStr(displayName, 100, email.split('@')[0] || 'Usuario RustNet');
    await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    try {
      await sendEmailVerification(cred.user);
    } catch (verifyErr) {
      console.warn('sendEmailVerification error:', verifyErr);
    }
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  if (code === 'auth/popup-blocked') {
    return 'Ventana emergente bloqueada. En PC se usa el navegador del sistema para iniciar sesión con Google.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Se cerró la ventana de inicio de sesión antes de completar.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Dominio no autorizado en Firebase Auth (agrega "localhost" en Authorized domains).';
  }
  if (code === 'auth/too-many-requests') {
    return 'Demasiados intentos seguidos. Espera 1 o 2 minutos antes de reenviar el correo.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Correo o contraseña incorrectos.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Ese correo ya está registrado. Usa "Iniciar sesión" o "Continuar con Google".';
  }
  if (code === 'auth/weak-password') {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Sin conexión con Firebase Auth. Revisa tu red e inténtalo de nuevo.';
  }
  return err instanceof Error ? err.message : 'No se pudo completar la autenticación.';
}

export async function signInWithGooglePopup(): Promise<User> {
  const bridge = getDesktopBridge();
  if (bridge?.googleOAuthDesktop) {
    const res = await bridge.googleOAuthDesktop({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      appId: firebaseConfig.appId,
      messagingSenderId: firebaseConfig.messagingSenderId,
      storageBucket: firebaseConfig.storageBucket,
    });
    if (!res?.ok || (!res.idToken && !res.accessToken)) {
      throw new Error(res?.error || 'No se pudo completar el inicio de sesión con Google.');
    }
    const credential = GoogleAuthProvider.credential(res.idToken || null, res.accessToken || null);
    const cred = await signInWithCredential(auth, credential);
    return cred.user;
  }
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function resendVerification(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    auth.languageCode = 'es';
    await sendEmailVerification(auth.currentUser);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function refreshVerifiedUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserAccountDoc(user: User, defaultSyncPrefs: SyncSettings): Promise<CloudUserDoc | null> {
  if (!user.emailVerified) return null;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const d = snap.data() as Partial<CloudUserDoc>;
      return {
        uid: user.uid,
        email: d.email || user.email || '',
        displayName: d.displayName || user.displayName || 'Usuario RustNet',
        syncPrefs: d.syncPrefs || defaultSyncPrefs,
        vaultSalt: d.vaultSalt,
        vaultVerifier: d.vaultVerifier,
      };
    }
    const cleanPrefs: SyncSettings = {
      passwords: Boolean(defaultSyncPrefs.passwords),
      history: Boolean(defaultSyncPrefs.history),
      bookmarks: Boolean(defaultSyncPrefs.bookmarks),
      openTabs: Boolean(defaultSyncPrefs.openTabs),
    };
    const payload = {
      uid: user.uid,
      email: clampStr(user.email || `${user.uid}@rustnet.local`, 256),
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Usuario RustNet', 100),
      syncPrefs: cleanPrefs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, payload);
    return {
      uid: payload.uid,
      email: payload.email,
      displayName: payload.displayName,
      syncPrefs: cleanPrefs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function saveVaultConfigToCloud(
  uid: string,
  vaultSalt: string,
  vaultVerifier: string
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await setDoc(
      userRef,
      {
        vaultSalt: clampStr(vaultSalt, 128),
        vaultVerifier: clampStr(vaultVerifier, 256),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveSyncPrefsToCloud(uid: string, syncPrefs: SyncSettings): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await setDoc(
      userRef,
      {
        syncPrefs: {
          passwords: Boolean(syncPrefs.passwords),
          history: Boolean(syncPrefs.history),
          bookmarks: Boolean(syncPrefs.bookmarks),
          openTabs: Boolean(syncPrefs.openTabs),
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function registerDeviceInCloud(
  uid: string,
  tabsCount: number,
  workspacesCount: number
): Promise<void> {
  const deviceId = getOrCreateDeviceId();
  const meta = detectCurrentDeviceMeta();
  const ref = doc(db, 'users', uid, 'devices', deviceId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await setDoc(
        ref,
        {
          deviceName: clampStr(meta.deviceName, 80, 'RustNet'),
          platform: meta.platform,
          tabsCount: Math.max(0, Math.min(5000, Math.round(tabsCount))),
          workspacesCount: Math.max(0, Math.min(200, Math.round(workspacesCount))),
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        ownerId: uid,
        deviceName: clampStr(meta.deviceName, 80, 'RustNet'),
        platform: meta.platform,
        tabsCount: Math.max(0, Math.min(5000, Math.round(tabsCount))),
        workspacesCount: Math.max(0, Math.min(200, Math.round(workspacesCount))),
        lastSeenAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/devices/${deviceId}`);
  }
}

export async function pushBookmarksBatchToCloud(uid: string, items: BookmarkItem[]): Promise<void> {
  if (!items.length) return;
  const slice = items.slice(0, 120);
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'users', uid, 'bookmarks'), where('ownerId', '==', uid), limit(250))
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    for (const bm of slice) {
      const id = sanitizeFirestoreId(bm.id, 'bm');
      const ref = doc(db, 'users', uid, 'bookmarks', id);
      const fields = {
        title: clampStr(bm.title, 200, 'Favorito'),
        url: clampStr(bm.url, 2048, 'https://rustnet.browser'),
        folder: clampStr(bm.folder, 80, 'Favoritos'),
        icon: clampStr(bm.icon, 64, 'star'),
        updatedAt: serverTimestamp(),
      };
      if (existingIds.has(id)) {
        batch.update(ref, fields);
      } else {
        batch.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp() });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/bookmarks`);
  }
}

export async function upsertBookmarkToCloud(uid: string, bm: BookmarkItem): Promise<void> {
  const id = sanitizeFirestoreId(bm.id, 'bm');
  const ref = doc(db, 'users', uid, 'bookmarks', id);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await setDoc(
        ref,
        {
          title: clampStr(bm.title, 200, 'Favorito'),
          url: clampStr(bm.url, 2048, 'https://rustnet.browser'),
          folder: clampStr(bm.folder, 80, 'Favoritos'),
          icon: clampStr(bm.icon, 64, 'star'),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        ownerId: uid,
        title: clampStr(bm.title, 200, 'Favorito'),
        url: clampStr(bm.url, 2048, 'https://rustnet.browser'),
        folder: clampStr(bm.folder, 80, 'Favoritos'),
        icon: clampStr(bm.icon, 64, 'star'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/bookmarks/${id}`);
  }
}

export async function deleteBookmarkFromCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'bm');
  try {
    await deleteDoc(doc(db, 'users', uid, 'bookmarks', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/bookmarks/${safeId}`);
  }
}

export async function upsertReadingItemToCloud(uid: string, item: ReadingListItem): Promise<void> {
  const id = sanitizeFirestoreId(item.id, 'rl');
  const ref = doc(db, 'users', uid, 'readingList', id);
  try {
    const existing = await getDoc(ref);
    const fields = {
      title: clampStr(item.title, 240, 'Artículo'),
      source: clampStr(item.source, 120, 'web'),
      readTime: clampStr(item.readTime, 40, '3 min'),
      url: clampStr(item.url, 2048, 'https://rustnet.browser'),
      articleId: clampStr(item.articleId, 128, 'memory-safety'),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await setDoc(ref, fields, { merge: true });
    } else {
      await setDoc(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/readingList/${id}`);
  }
}

export async function deleteReadingItemFromCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'rl');
  try {
    await deleteDoc(doc(db, 'users', uid, 'readingList', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/readingList/${safeId}`);
  }
}

export async function pushHistoryBatchToCloud(uid: string, items: HistoryItem[]): Promise<void> {
  if (!items.length) return;
  const slice = items.slice(0, 80);
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), limit(250))
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    slice.forEach((item, idx) => {
      const id = sanitizeFirestoreId(item.id, 'hist');
      const ref = doc(db, 'users', uid, 'history', id);
      const fields = {
        title: clampStr(item.title, 240, 'Página'),
        url: clampStr(item.url, 2048, 'https://rustnet.browser'),
        route: clampStr(item.route, 40, 'web'),
        time: clampStr(item.time, 20, '00:00'),
        visitedAtMs: Math.max(0, Date.now() - idx * 1000),
        updatedAt: serverTimestamp(),
      };
      if (existingIds.has(id)) {
        batch.update(ref, fields);
      } else {
        batch.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp() });
      }
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/history`);
  }
}

export async function deleteHistoryFromCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'hist');
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/history/${safeId}`);
  }
}

export async function pushVaultBatchToCloud(
  uid: string,
  key: CryptoKey,
  entries: PasswordEntry[]
): Promise<void> {
  if (!entries.length) return;
  const slice = entries.slice(0, 150);
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'users', uid, 'vault'), where('ownerId', '==', uid), limit(300))
    );
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    for (const entry of slice) {
      const id = sanitizeFirestoreId(entry.id, 'pw');
      const cipherPayload = await encryptVaultObject(key, {
        domain: entry.domain,
        username: entry.username,
        secret: entry.secret,
        sourceBrowser: entry.sourceBrowser,
      });
      const ref = doc(db, 'users', uid, 'vault', id);
      const fields = {
        domain: clampStr(entry.domain, 256, 'sitio'),
        cipherPayload: clampStr(cipherPayload, 4096),
        updatedAt: serverTimestamp(),
      };
      if (existingIds.has(id)) {
        batch.update(ref, fields);
      } else {
        batch.set(ref, { ownerId: uid, ...fields, createdAt: serverTimestamp() });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/vault`);
  }
}

export async function deleteVaultEntryFromCloud(uid: string, id: string): Promise<void> {
  const safeId = sanitizeFirestoreId(id, 'pw');
  try {
    await deleteDoc(doc(db, 'users', uid, 'vault', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/vault/${safeId}`);
  }
}

export interface RawVaultCloudDoc {
  id: string;
  domain: string;
  cipherPayload: string;
}

export async function decryptCloudVaultDocs(
  key: CryptoKey,
  docs: RawVaultCloudDoc[]
): Promise<PasswordEntry[]> {
  const results: PasswordEntry[] = [];
  for (const d of docs) {
    const plain = await decryptVaultObject(key, d.cipherPayload);
    if (plain) {
      results.push({
        id: d.id,
        domain: plain.domain || d.domain,
        username: plain.username,
        secret: plain.secret,
        sourceBrowser: plain.sourceBrowser,
      });
    }
  }
  return results;
}

export function subscribeUserCloudCollections(
  uid: string,
  callbacks: {
    onBookmarks: (items: BookmarkItem[]) => void;
    onReadingList: (items: ReadingListItem[]) => void;
    onHistory: (items: HistoryItem[]) => void;
    onVaultRaw: (docs: RawVaultCloudDoc[]) => void;
    onDevices: (devices: CloudDeviceInfo[]) => void;
    onError?: (err: unknown) => void;
  }
): () => void {
  const unsubBm = onSnapshot(
    query(collection(db, 'users', uid, 'bookmarks'), where('ownerId', '==', uid), limit(150)),
    (snap) => {
      const items: BookmarkItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          url: String(data.url || ''),
          folder: String(data.folder || 'Favoritos'),
          icon: String(data.icon || 'star'),
        };
      });
      callbacks.onBookmarks(items);
    },
    (err) => callbacks.onError?.(err)
  );

  const unsubRl = onSnapshot(
    query(collection(db, 'users', uid, 'readingList'), where('ownerId', '==', uid), limit(100)),
    (snap) => {
      const items: ReadingListItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          source: String(data.source || ''),
          readTime: String(data.readTime || '3 min'),
          url: String(data.url || ''),
          articleId: String(data.articleId || 'memory-safety'),
        };
      });
      callbacks.onReadingList(items);
    },
    (err) => callbacks.onError?.(err)
  );

  const unsubHist = onSnapshot(
    query(collection(db, 'users', uid, 'history'), where('ownerId', '==', uid), limit(120)),
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            visitedAtMs: Number(data.visitedAtMs || 0),
            item: {
              id: d.id,
              time: String(data.time || ''),
              title: String(data.title || ''),
              url: String(data.url || ''),
              route: (String(data.route || 'web') as RouteId),
            } as HistoryItem,
          };
        })
        .sort((a, b) => b.visitedAtMs - a.visitedAtMs)
        .map((x) => x.item);
      callbacks.onHistory(items);
    },
    (err) => callbacks.onError?.(err)
  );

  const unsubVault = onSnapshot(
    query(collection(db, 'users', uid, 'vault'), where('ownerId', '==', uid), limit(250)),
    (snap) => {
      const docs: RawVaultCloudDoc[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          domain: String(data.domain || ''),
          cipherPayload: String(data.cipherPayload || ''),
        };
      });
      callbacks.onVaultRaw(docs);
    },
    (err) => callbacks.onError?.(err)
  );

  const unsubDev = onSnapshot(
    query(collection(db, 'users', uid, 'devices'), where('ownerId', '==', uid), limit(20)),
    (snap) => {
      const devices: CloudDeviceInfo[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.lastSeenAt && typeof data.lastSeenAt.toMillis === 'function'
          ? data.lastSeenAt.toMillis()
          : Date.now();
        return {
          id: d.id,
          deviceName: String(data.deviceName || 'RustNet'),
          platform: (data.platform || 'web') as CloudDeviceInfo['platform'],
          tabsCount: Number(data.tabsCount || 0),
          workspacesCount: Number(data.workspacesCount || 0),
          lastSeenAtMs: ts,
        };
      });
      callbacks.onDevices(devices);
    },
    (err) => callbacks.onError?.(err)
  );

  return () => {
    unsubBm();
    unsubRl();
    unsubHist();
    unsubVault();
    unsubDev();
  };
}
