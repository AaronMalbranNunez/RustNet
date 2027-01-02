import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InfoTooltip } from '../components/InfoTooltip';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import { parseBookmarksHtml, parsePasswordsCsv } from '../utils/browserFileImport';
import {
  getDesktopBridge,
  type DetectedBrowserProfile,
} from '../utils/desktopBridge';
import type { CloudDeviceInfo, CloudSyncStatus } from '../types/rustnet';

function getInitials(nameOrEmail?: string | null): string {
  const clean = String(nameOrEmail || 'RN').trim();
  if (!clean) return 'RN';
  const words = clean.split(/[\s.@_-]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function getPlatformIcon(platform: CloudDeviceInfo['platform']): string {
  switch (platform) {
    case 'android':
      return 'smartphone';
    case 'windows':
      return 'desktop_windows';
    case 'macos':
      return 'laptop_mac';
    case 'linux':
      return 'terminal';
    default:
      return 'public';
  }
}

function getSyncStatusBadge(status: CloudSyncStatus): {
  label: string;
  tone: string;
  icon: string;
} {
  switch (status) {
    case 'synced':
      return {
        label: 'Sincronizado en la nube',
        tone: 'text-light-shield-green dark:text-shield-green bg-light-shield-green/10 dark:bg-shield-green/10 border-light-shield-green/30 dark:border-shield-green/30',
        icon: 'cloud_done',
      };
    case 'syncing':
      return {
        label: 'Sincronizando…',
        tone: 'text-light-primary dark:text-electric-blue bg-light-primary/10 dark:bg-electric-blue/10 border-light-primary/30 dark:border-electric-blue/30',
        icon: 'sync',
      };
    case 'locked':
      return {
        label: 'Bóveda bloqueada (ingresa tu clave maestra)',
        tone: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
        icon: 'lock',
      };
    case 'unverified':
      return {
        label: 'Verifica tu correo para activar Sync',
        tone: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
        icon: 'mark_email_unread',
      };
    case 'error':
      return {
        label: 'Error de sincronización',
        tone: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/30',
        icon: 'cloud_off',
      };
    default:
      return {
        label: 'Solo almacenamiento local',
        tone: 'text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant/50 dark:border-dark-outline-variant',
        icon: 'cloud_off',
      };
  }
}

export const AccountImportView: React.FC = () => {
  const {
    isDesktop,
    sync,
    toggleSync,
    bookmarks,
    historyItems,
    vaultPasswords,
    addVaultPassword,
    importVaultPasswords,
    deleteVaultPassword,
    importBookmarksBatch,
    importHistoryBatch,
    authUser,
    authReady,
    cloudProfile,
    cloudDevices,
    cloudSyncStatus,
    cloudSyncError,
    vaultUnlocked,
    signUpCloudAccount,
    signInCloudAccount,
    signInWithGoogleAccount,
    resendCloudVerification,
    refreshCloudVerification,
    signOutCloudAccount,
    setupOrUnlockVault,
    lockVault,
    syncNowToCloud,
    showToast,
    t,
  } = useBrowser();

  // Auth form state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  // E2EE Master Passphrase state
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [vaultShowPass, setVaultShowPass] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);

  const generateMasterPassphrase = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
    const generated = `RN-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
    setVaultPassphrase(generated);
    setVaultShowPass(true);
    setVaultError(null);
    navigator.clipboard?.writeText(generated).catch(() => {});
    showToast('Clave maestra generada y copiada. ¡Guárdala para usarla en Android!');
  };

  // Browser scanner & importer state (Desktop)
  const [detectedProfiles, setDetectedProfiles] = useState<DetectedBrowserProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [scanningBrowsers, setScanningBrowsers] = useState(false);
  const [importingBrowsers, setImportingBrowsers] = useState(false);
  const [importChecks, setImportChecks] = useState({
    passwords: true,
    history: true,
    bookmarks: true,
  });
  const [importFeedback, setImportFeedback] = useState<{
    message: string;
    appBoundCount?: number;
    undecryptableCount?: number;
    isError?: boolean;
  } | null>(null);

  // Universal CSV / HTML file importer
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Vault UI state
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [vaultSearch, setVaultSearch] = useState('');
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newSecret, setNewSecret] = useState('');

  const bridge = getDesktopBridge();

  const scanLocalBrowsers = useCallback(async () => {
    if (!bridge?.detectBrowsers) return;
    setScanningBrowsers(true);
    try {
      const list = await bridge.detectBrowsers();
      setDetectedProfiles(list);
      if (list.length > 0) {
        setSelectedProfileId((prev) =>
          prev && list.some((p) => p.id === prev) ? prev : list[0].id
        );
      }
    } catch {
      setDetectedProfiles([]);
    } finally {
      setScanningBrowsers(false);
    }
  }, [bridge]);

  useEffect(() => {
    if (isDesktop && bridge?.detectBrowsers) {
      void scanLocalBrowsers();
    }
  }, [isDesktop, bridge, scanLocalBrowsers]);

  const selectedProfile = useMemo(
    () => detectedProfiles.find((p) => p.id === selectedProfileId) || detectedProfiles[0] || null,
    [detectedProfiles, selectedProfileId]
  );

  const filteredVault = useMemo(() => {
    const q = vaultSearch.trim().toLowerCase();
    if (!q) return vaultPasswords;
    return vaultPasswords.filter(
      (item) =>
        item.domain.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        (item.sourceBrowser || '').toLowerCase().includes(q)
    );
  }, [vaultPasswords, vaultSearch]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!emailInput.trim() || !passwordInput) {
      setAuthError('Ingresa tu correo y contraseña.');
      return;
    }
    setAuthBusy(true);
    try {
      const res =
        authMode === 'signup'
          ? await signUpCloudAccount(emailInput, passwordInput, nameInput)
          : await signInCloudAccount(emailInput, passwordInput);
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo autenticar la cuenta.');
      } else {
        setPasswordInput('');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await signInWithGoogleAccount();
      if (!res.ok) {
        setAuthError(res.error || 'No se pudo iniciar sesión con Google.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    setVaultBusy(true);
    try {
      const res = await setupOrUnlockVault(vaultPassphrase);
      if (!res.ok) {
        setVaultError(res.error || 'Clave maestra incorrecta.');
      } else {
        setVaultPassphrase('');
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleDesktopImport = async () => {
    if (!bridge?.importBrowserData || !selectedProfile) return;
    if (!importChecks.passwords && !importChecks.history && !importChecks.bookmarks) {
      showToast(t('selectCategoryToast'));
      return;
    }
    setImportingBrowsers(true);
    setImportFeedback(null);
    try {
      const res = await bridge.importBrowserData({
        profileId: selectedProfile.id,
        passwords: importChecks.passwords,
        history: importChecks.history,
        bookmarks: importChecks.bookmarks,
      });
      if (!res.ok) {
        setImportFeedback({
          message: res.error || 'No se pudo leer el perfil del navegador.',
          isError: true,
        });
        return;
      }

      const addedBm = res.bookmarks?.length ? importBookmarksBatch(res.bookmarks) : 0;
      const addedHist = res.history?.length ? importHistoryBatch(res.history) : 0;
      const addedPw = res.passwords?.length
        ? await importVaultPasswords(res.passwords, res.browserName || selectedProfile.browserName)
        : 0;

      const summaryParts: string[] = [];
      if (importChecks.passwords) summaryParts.push(`${addedPw} contraseñas`);
      if (importChecks.history) summaryParts.push(`${addedHist} historial`);
      if (importChecks.bookmarks) summaryParts.push(`${addedBm} marcadores`);

      const msg = `Importado desde ${selectedProfile.browserName} (${selectedProfile.profileName}): ${summaryParts.join(', ')}.`;
      setImportFeedback({
        message: msg,
        appBoundCount: res.appBoundCount || 0,
        undecryptableCount: res.undecryptableCount || 0,
      });
      showToast(msg);
    } catch (err) {
      setImportFeedback({
        message: err instanceof Error ? err.message : 'Error importando datos del navegador.',
        isError: true,
      });
    } finally {
      setImportingBrowsers(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.html') || lowerName.endsWith('.htm')) {
        const parsed = parseBookmarksHtml(text);
        if (parsed.length === 0) {
          setImportFeedback({
            message: 'No se encontraron marcadores válidos en el archivo HTML.',
            isError: true,
          });
          return;
        }
        const added = importBookmarksBatch(parsed);
        const msg = `Importados ${added} marcadores nuevos desde ${file.name}.`;
        setImportFeedback({ message: msg });
        showToast(msg);
      } else {
        const parsed = parsePasswordsCsv(text, file.name.replace(/\.csv$/i, '') || 'CSV');
        if (parsed.length === 0) {
          setImportFeedback({
            message: 'El archivo CSV no contiene columnas reconocibles (url, username, password).',
            isError: true,
          });
          return;
        }
        const added = await importVaultPasswords(parsed, 'CSV');
        const msg = `Importadas ${added} contraseñas reales desde ${file.name}.`;
        setImportFeedback({ message: msg });
        showToast(msg);
      }
    } catch {
      setImportFeedback({
        message: 'No se pudo leer el archivo seleccionado.',
        isError: true,
      });
    }
  };

  const handleAddManualPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim() || !newSecret) return;
    await addVaultPassword({
      domain: newDomain.trim(),
      username: newUsername.trim() || '(sin usuario)',
      secret: newSecret,
      sourceBrowser: 'RustNet',
    });
    setNewDomain('');
    setNewUsername('');
    setNewSecret('');
    setAddFormOpen(false);
    showToast('Contraseña guardada en la bóveda.');
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopySecret = (domain: string, secret: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(secret).catch(() => {});
    }
    showToast(`${t('copiedVaultToast')} ${domain}`);
  };

  const syncBadge = getSyncStatusBadge(cloudSyncStatus);
  const hasCloudVault = Boolean(cloudProfile?.vaultSalt && cloudProfile?.vaultVerifier);

  return (
    <SettingsLayout
      activeRoute="settings-account"
      title={t('accountTitle')}
      subtitle={t('accountSubtitle')}
    >
      {/* Hidden file picker for universal CSV/HTML import across PC, Android, and Web */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.html,.htm,text/csv,text/html"
        onChange={handleFileImport}
        className="hidden"
      />

      {/* 1. Cross-Device Account & Real-Time Cloud Sync Card (PC <-> Android) */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
              Cuenta RustNet y Sincronización (PC ↔ Android)
            </h2>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Inicia sesión con la misma cuenta en tu PC y en RustNet Android para compartir favoritos, historial y contraseñas cifradas.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-semibold shrink-0 self-start sm:self-auto ${syncBadge.tone}`}
          >
            <span
              className={`material-symbols-outlined text-[15px] ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              {syncBadge.icon}
            </span>
            {syncBadge.label}
          </span>
        </div>

        {cloudSyncStatus === 'error' && cloudSyncError && (
          <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-[12px] text-red-600 dark:text-red-400 break-words">
            {cloudSyncError}
          </div>
        )}

        {!authReady ? (
          <div className="py-4 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-2">
            <span className="w-4 h-4 rounded-full border-2 border-light-primary dark:border-electric-blue border-t-transparent animate-spin" />
            Conectando servicio de cuenta…
          </div>
        ) : !authUser ? (
          /* Signed-Out State: Login / Create Account + Google */
          <div className="space-y-4">
            <div className="inline-flex p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                  authMode === 'signin'
                    ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Crear cuenta nueva
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {authMode === 'signup' && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Nombre para mostrar (opcional)
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Tu nombre o alias"
                    className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="tu@correo.com"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                  Contraseña de cuenta (mín. 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                />
              </div>

              {authError && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-[12px] text-red-600 dark:text-red-400">
                  {authError}
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={authBusy}
                  className="h-10 px-5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all disabled:opacity-60 cursor-pointer"
                >
                  {authBusy
                    ? 'Procesando…'
                    : authMode === 'signup'
                      ? 'Crear cuenta y enviar verificación'
                      : 'Iniciar sesión'}
                </button>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="h-10 px-4 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue transition-colors inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    account_circle
                  </span>
                  Continuar con Google
                </button>
              </div>
            </form>
          </div>
        ) : !authUser.emailVerified ? (
          /* Signed-in but awaiting Email Verification */
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  Verifica tu correo electrónico ({authUser.email})
                </h3>
                <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Te enviamos un enlace de confirmación a tu bandeja. Revisa también <strong>Spam</strong> o <strong>Promociones</strong> (remitente <span className="font-mono">firebaseapp.com</span>).
                </p>
                <p className="text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Si tu cuenta es Gmail, también puedes pulsar <strong>Cerrar sesión</strong> y entrar con <strong>Continuar con Google</strong> para verificarte al instante.
                </p>
              </div>
            </div>
            {authError && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-[12px] text-red-600 dark:text-red-400">
                {authError}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  setAuthError(null);
                  try {
                    const verified = await refreshCloudVerification();
                    if (!verified) {
                      showToast('Aún no aparece verificado; revisa tu correo e inténtalo de nuevo.');
                    }
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {verifyBusy ? 'Comprobando…' : 'Ya verifiqué mi correo — Continuar'}
              </button>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={async () => {
                  setVerifyBusy(true);
                  setAuthError(null);
                  try {
                    const res = await resendCloudVerification();
                    if (!res.ok) {
                      setAuthError(res.error || 'No se pudo reenviar el correo.');
                    }
                  } finally {
                    setVerifyBusy(false);
                  }
                }}
                className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer disabled:opacity-60"
              >
                Reenviar correo
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  void signOutCloudAccount();
                }}
                className="h-9 px-3.5 rounded-lg text-[12px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        ) : (
          /* Verified Account & Live Sync Controls */
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-electric-blue via-brand-purple to-brand-pink text-white font-bold font-display text-[15px] flex items-center justify-center shrink-0">
                  {getInitials(cloudProfile?.displayName || authUser.displayName || authUser.email)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface truncate">
                    {cloudProfile?.displayName || authUser.displayName || 'Cuenta RustNet'}
                  </h3>
                  <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {authUser.email} · {bookmarks.length} favoritos · {historyItems.length} historial · {vaultPasswords.length} claves
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => void syncNowToCloud()}
                  className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold hover:brightness-110 transition-all inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">sync</span>
                  Sincronizar ahora
                </button>
                <button
                  type="button"
                  onClick={() => setSecurityModalOpen(true)}
                  className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px] text-brand-purple" aria-hidden="true">
                    verified_user
                  </span>
                  Cifrado E2EE
                </button>
                <button
                  type="button"
                  onClick={() => void signOutCloudAccount()}
                  className="h-9 px-3 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                >
                  Salir
                </button>
              </div>
            </div>

            {/* E2EE Vault Unlock / Master Passphrase Setup */}
            <div className="p-4 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      vaultUnlocked
                        ? 'text-light-shield-green dark:text-shield-green'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                    aria-hidden="true"
                  >
                    {vaultUnlocked ? 'lock_open' : 'enhanced_encryption'}
                  </span>
                  <span className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {vaultUnlocked
                      ? 'Bóveda AES-256-GCM desbloqueada (sincronización activa)'
                      : hasCloudVault
                        ? 'Ingresa tu clave maestra para descifrar tus contraseñas en este dispositivo'
                        : 'Crea una clave maestra E2EE para sincronizar tus contraseñas entre PC y Android'}
                  </span>
                </div>
                {vaultUnlocked && (
                  <button
                    type="button"
                    onClick={lockVault}
                    className="h-8 px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                  >
                    Bloquear bóveda
                  </button>
                )}
              </div>

              {!vaultUnlocked && (
                <div className="space-y-2">
                  <form onSubmit={handleVaultSubmit} className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 flex items-center">
                      <input
                        type={vaultShowPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={vaultPassphrase}
                        onChange={(e) => setVaultPassphrase(e.target.value)}
                        placeholder={
                          hasCloudVault
                            ? 'Tu clave maestra de bóveda…'
                            : 'Escribe una clave (mín. 6) o pulsa Generar…'
                        }
                        className="w-full h-9 pl-3 pr-16 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-mono text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                      />
                      <div className="absolute right-1.5 flex items-center gap-0.5">
                        {vaultPassphrase && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(vaultPassphrase).catch(() => {});
                              showToast('Clave maestra copiada al portapapeles');
                            }}
                            title="Copiar clave maestra"
                            className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">content_copy</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setVaultShowPass((v) => !v)}
                          title={vaultShowPass ? 'Ocultar clave' : 'Mostrar clave'}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            {vaultShowPass ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {!hasCloudVault && (
                      <button
                        type="button"
                        onClick={generateMasterPassphrase}
                        className="h-9 px-3 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">casino</span>
                        Generar
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={vaultBusy}
                      className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {vaultBusy
                        ? 'Derivando clave…'
                        : hasCloudVault
                          ? 'Desbloquear bóveda'
                          : 'Activar bóveda E2EE'}
                    </button>
                  </form>
                  {!hasCloudVault && (
                    <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Inventa tu propia clave maestra o pulsa <strong>Generar</strong> (se copia automáticamente). La usarás en PC y Android para descifrar tus contraseñas.
                    </p>
                  )}
                </div>
              )}

              {vaultError && (
                <p className="text-[12px] text-red-600 dark:text-red-400">{vaultError}</p>
              )}
            </div>

            {/* Sync Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {([
                { key: 'passwords', label: t('syncPasswords'), tip: t('tipSyncPasswords'), icon: 'vpn_key' },
                { key: 'history', label: t('syncHistory'), tip: t('tipSyncHistory'), icon: 'history' },
                { key: 'bookmarks', label: t('syncBookmarks'), tip: t('tipSyncBookmarks'), icon: 'bookmarks' },
                { key: 'openTabs', label: t('syncOpenTabs'), tip: t('tipSyncOpenTabs'), icon: 'tab' },
              ] as const).map((item) => (
                <div
                  key={item.key}
                  className="p-3.5 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface inline-flex items-center min-w-0">
                      <span className="truncate">{item.label}</span>
                      <InfoTooltip text={item.tip} />
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={sync[item.key]}
                    onChange={() => toggleSync(item.key)}
                    ariaLabel={`${t('syncPrefix')} ${item.label}`}
                    size="sm"
                  />
                </div>
              ))}
            </div>

            {/* Linked Devices (PC + Android) */}
            {cloudDevices.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-[12px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Dispositivos conectados ({cloudDevices.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {cloudDevices.map((dev) => (
                    <div
                      key={dev.id}
                      className="p-3 rounded-xl bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue shrink-0" aria-hidden="true">
                          {getPlatformIcon(dev.platform)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                            {dev.deviceName}
                          </div>
                          <div className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {dev.tabsCount} pestañas · {dev.workspacesCount} espacios
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-light-shield-green dark:text-shield-green shrink-0">
                        Activo
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Real Browser Detection & Import (Desktop + Universal CSV/HTML) */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface inline-flex items-center">
              {t('importTitle')}
              <InfoTooltip text={t('tipImportBrowser')} />
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Escanea Chrome, Brave, Edge, Opera, Vivaldi y Firefox instalados en este equipo, o importa archivos .CSV y .HTML desde cualquier dispositivo.
            </p>
          </div>

          {isDesktop && bridge?.detectBrowsers && (
            <button
              type="button"
              disabled={scanningBrowsers}
              onClick={() => void scanLocalBrowsers()}
              className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[16px] ${scanningBrowsers ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                refresh
              </span>
              {scanningBrowsers ? 'Buscando perfiles…' : 'Reescanear navegadores'}
            </button>
          )}
        </div>

        {isDesktop && bridge?.detectBrowsers ? (
          detectedProfiles.length > 0 && selectedProfile ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Perfil detectado en tu PC:
                </label>
                <select
                  value={selectedProfile.id}
                  onChange={(e) => {
                    setSelectedProfileId(e.target.value);
                    setImportFeedback(null);
                  }}
                  aria-label={t('sourceBrowserLabel')}
                  className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface cursor-pointer"
                >
                  {detectedProfiles.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.browserName} — {prof.profileName} ({prof.counts.passwords} claves · {prof.counts.history} historial · {prof.counts.bookmarks} marcadores)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {([
                  { key: 'passwords', label: t('importPasswords'), count: `${selectedProfile.counts.passwords} detectadas` },
                  { key: 'history', label: t('importHistory'), count: `${selectedProfile.counts.history} sitios` },
                  { key: 'bookmarks', label: t('importBookmarks'), count: `${selectedProfile.counts.bookmarks} guardados` },
                ] as const).map((item) => (
                  <label
                    key={item.key}
                    className="p-3 rounded-xl bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={importChecks[item.key]}
                        onChange={() =>
                          setImportChecks((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        className="w-4 h-4 accent-light-primary dark:accent-electric-blue rounded shrink-0"
                      />
                      <span className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.label}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">upload_file</span>
                  Importar archivo (.CSV claves / .HTML marcadores)
                </button>

                <button
                  type="button"
                  disabled={importingBrowsers}
                  onClick={() => void handleDesktopImport()}
                  className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all disabled:opacity-60 cursor-pointer"
                >
                  {importingBrowsers ? 'Importando datos reales…' : t('importSelected')}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {scanningBrowsers
                  ? 'Buscando perfiles locales de Chrome, Edge, Brave, Opera y Firefox…'
                  : 'No se encontraron perfiles locales abiertos en este equipo. Puedes importar tus contraseñas exportadas en .CSV o marcadores en .HTML.'}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">upload_file</span>
                Importar .CSV / .HTML
              </button>
            </div>
          )
        ) : (
          /* Android / Web file importer */
          <div className="p-4 rounded-xl bg-light-surface-container-low/70 dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Importa tus contraseñas exportadas en archivo <strong>.CSV</strong> (Chrome, Edge, Brave, Firefox) o tus marcadores en <strong>.HTML</strong> directamente a RustNet y sincronízalos con tu cuenta.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">upload_file</span>
              Importar .CSV / .HTML
            </button>
          </div>
        )}

        {importFeedback && (
          <div
            className={`p-3.5 rounded-xl border text-[12px] space-y-2 ${
              importFeedback.isError
                ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
                : 'bg-light-shield-green/10 dark:bg-shield-green/10 border-light-shield-green/30 dark:border-shield-green/30 text-light-on-surface dark:text-dark-on-surface'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {importFeedback.isError ? 'error' : 'check_circle'}
              </span>
              <span>{importFeedback.message}</span>
            </div>

            {((importFeedback.appBoundCount || 0) > 0 || (importFeedback.undecryptableCount || 0) > 0) && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[12px] text-amber-700 dark:text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  {importFeedback.appBoundCount
                    ? `${importFeedback.appBoundCount} contraseñas usan cifrado App-Bound (v20) exclusivo de Chrome/Edge reciente en Windows. Expórtalas en .CSV desde ese navegador e impórtalas aquí en 1 clic:`
                    : `${importFeedback.undecryptableCount} contraseñas usan cifrado protegido del sistema (NSS/v20). Puedes importarlas con un archivo .CSV:`}
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg bg-amber-500 text-black font-semibold text-[11px] shrink-0 cursor-pointer"
                >
                  Subir archivo .CSV
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Real Password Vault */}
      <div className="p-6 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold font-headline text-light-on-surface dark:text-dark-on-surface">
              {t('vaultPreviewTitle')} ({vaultPasswords.length})
            </h2>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Todas tus contraseñas importadas o guardadas manualmente en este navegador.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={vaultSearch}
              onChange={(e) => setVaultSearch(e.target.value)}
              placeholder="Buscar dominio o usuario…"
              className="h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
            />
            <button
              type="button"
              onClick={() => setAddFormOpen((prev) => !prev)}
              className="h-9 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {addFormOpen ? 'close' : 'add'}
              </span>
              {addFormOpen ? 'Cancelar' : 'Agregar clave'}
            </button>
          </div>
        </div>

        {addFormOpen && (
          <form
            onSubmit={handleAddManualPassword}
            className="p-4 rounded-xl bg-light-surface-container-low/80 dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/60 grid grid-cols-1 sm:grid-cols-4 gap-2.5"
          >
            <input
              type="text"
              required
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="Dominio (ej. github.com)"
              className="h-9 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface"
            />
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="Usuario o correo"
              className="h-9 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface"
            />
            <input
              type="password"
              required
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
              placeholder="Contraseña"
              className="h-9 px-3 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
            >
              Guardar en bóveda
            </button>
          </form>
        )}

        {filteredVault.length === 0 ? (
          <div className="py-8 text-center rounded-xl bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/50 border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-4">
            <span className="material-symbols-outlined text-[28px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1" aria-hidden="true">
              vpn_key_off
            </span>
            <p className="text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface">
              {vaultPasswords.length === 0
                ? 'Tu bóveda está vacía por ahora'
                : 'Ninguna contraseña coincide con tu búsqueda'}
            </p>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              {vaultPasswords.length === 0
                ? 'Importa tus claves desde otro navegador, sube un archivo .CSV o guarda una manualmente.'
                : 'Prueba con otro dominio o usuario.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50">
            {filteredVault.map((entry) => {
              const revealed = Boolean(revealedIds[entry.id]);
              return (
                <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {entry.domain}
                      </span>
                      {entry.sourceBrowser && (
                        <span className="px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-[10px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {entry.sourceBrowser}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {entry.username}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface max-w-[180px] truncate">
                      {revealed ? entry.secret : '••••••••••••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleReveal(entry.id)}
                      aria-label={revealed ? t('hidePassword') : t('revealPassword')}
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        {revealed ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySecret(entry.domain, entry.secret)}
                      aria-label={`${t('copyPassword')} ${entry.domain}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-electric-blue cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">content_copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteVaultPassword(entry.id)}
                      aria-label={`Eliminar ${entry.domain}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* E2EE Encryption Info Modal */}
      {securityModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cifrado de extremo a extremo RustNet"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[18px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                  Cifrado Zero-Knowledge (PBKDF2 + AES-256-GCM)
                </h3>
                <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  Tu clave maestra nunca se sube a la nube ni sale de tu dispositivo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="space-y-2.5 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              <p>
                1. Al activar la bóveda, RustNet deriva una llave criptográfica única mediante <strong>PBKDF2-SHA256 (120,000 iteraciones)</strong> con una sal aleatoria almacenada en tu cuenta.
              </p>
              <p>
                2. Cada usuario y contraseña se cifra localmente con <strong>AES-256-GCM</strong> antes de enviarse a Firebase Firestore.
              </p>
              <p>
                3. Al iniciar sesión con el mismo correo en <strong>RustNet Android</strong>, solo ingresa tu clave maestra para descifrar y sincronizar todas tus contraseñas al instante.
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                {t('done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </SettingsLayout>
  );
};
