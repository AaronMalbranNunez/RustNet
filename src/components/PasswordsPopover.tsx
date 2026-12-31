import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { getDesktopBridge } from '../utils/desktopBridge';
import { extractHostname, matchPasswordsForUrl } from '../utils/passwordMatch';

export const PasswordsPopover: React.FC = () => {
  const {
    passwordsOpen,
    setPasswordsOpen,
    vaultPasswords,
    addVaultPassword,
    activeTab,
    openSettingsTab,
    showToast,
    lang,
  } = useBrowser();

  const panelRef = useRef<HTMLDivElement | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [adding, setAdding] = useState(false);
  const [newUser, setNewUser] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const isEs = lang === 'es';
  const currentUrl = activeTab.webUrl || activeTab.url || '';
  const currentHost = useMemo(() => extractHostname(currentUrl), [currentUrl]);
  const matches = useMemo(
    () => matchPasswordsForUrl(currentUrl, vaultPasswords),
    [currentUrl, vaultPasswords]
  );

  useEffect(() => {
    if (!passwordsOpen) {
      setAdding(false);
      setNewUser('');
      setNewSecret('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPasswordsOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-passwords-trigger="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        setPasswordsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [passwordsOpen, setPasswordsOpen]);

  if (!passwordsOpen) return null;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyText = (value: string, label: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => showToast(label))
      .catch(() => {});
  };

  const handleAutofill = async (id: string, username: string, secret: string) => {
    const bridge = getDesktopBridge();
    if (!bridge?.autofillCredentials || activeTab.route !== 'web') {
      copyText(secret, isEs ? 'Contraseña copiada al portapapeles' : 'Password copied');
      return;
    }
    setBusyId(id);
    try {
      const res = await bridge.autofillCredentials(activeTab.id, username, secret);
      if (res?.ok) {
        showToast(
          res.filledUser && res.filledPass
            ? isEs
              ? 'Usuario y clave rellenados'
              : 'Username and password filled'
            : res.filledPass
            ? isEs
              ? 'Contraseña rellenada'
              : 'Password filled'
            : isEs
            ? 'Usuario rellenado'
            : 'Username filled'
        );
        setPasswordsOpen(false);
      } else {
        copyText(
          secret,
          isEs
            ? 'No se detectó formulario; clave copiada'
            : 'No login form found; password copied'
        );
      }
    } catch {
      copyText(secret, isEs ? 'Clave copiada al portapapeles' : 'Password copied');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentHost || !newSecret.trim()) return;
    await addVaultPassword({
      domain: currentHost,
      username: newUser.trim() || '(sin usuario)',
      secret: newSecret,
      sourceBrowser: 'RustNet',
    });
    setNewUser('');
    setNewSecret('');
    setAdding(false);
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={isEs ? 'Claves sugeridas para este sitio' : 'Suggested passwords'}
      className="fixed top-[calc(env(safe-area-inset-top)+62px)] sm:top-[92px] right-4 sm:right-28 z-50 w-[348px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-80px)] sm:max-h-[calc(100vh-110px)] overflow-y-auto bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-xl rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-[0_24px_56px_-12px_rgba(0,0,0,0.45)]"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue" aria-hidden="true">
            vpn_key
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              {isEs ? 'Claves para este sitio' : 'Passwords for this site'}
            </div>
            <div className="text-[10.5px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {currentHost || (isEs ? 'Abre una web para detectar claves' : 'Open a website to match')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPasswordsOpen(false)}
          aria-label={isEs ? 'Cerrar' : 'Close'}
          className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
        </button>
      </div>

      {/* Matches */}
      <div className="divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/50 max-h-[280px] overflow-y-auto">
        {matches.length === 0 ? (
          <div className="px-4 py-5 text-center space-y-1.5">
            <div className="text-[12.5px] font-medium text-light-on-surface dark:text-dark-on-surface">
              {currentHost
                ? isEs
                  ? `No hay claves guardadas para ${currentHost}`
                  : `No saved passwords for ${currentHost}`
                : isEs
                ? 'Navega a una página para ver tus claves sugeridas'
                : 'Visit a site to see matching passwords'}
            </div>
            <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isEs
                ? `Tienes ${vaultPasswords.length} clave${vaultPasswords.length === 1 ? '' : 's'} en tu bóveda.`
                : `${vaultPasswords.length} saved in your vault.`}
            </div>
          </div>
        ) : (
          matches.map((entry) => {
            const revealed = revealedIds.has(entry.id);
            const canAutofill = Boolean(getDesktopBridge()?.autofillCredentials) && activeTab.route === 'web';
            return (
              <div
                key={entry.id}
                className="px-4 py-3 space-y-2 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container-high/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {entry.username}
                    </div>
                    <div className="text-[10.5px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {entry.domain}
                      {entry.sourceBrowser ? ` · ${entry.sourceBrowser}` : ''}
                    </div>
                    <div className="text-[11.5px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 truncate">
                      {revealed ? entry.secret : '••••••••••••'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleReveal(entry.id)}
                    title={revealed ? (isEs ? 'Ocultar' : 'Hide') : isEs ? 'Mostrar' : 'Show'}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {revealed ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {canAutofill && (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => handleAutofill(entry.id, entry.username, entry.secret)}
                      className="h-7 px-2.5 rounded-lg bg-light-primary dark:bg-electric-blue text-light-on-primary dark:text-dark-on-primary text-[11.5px] font-semibold inline-flex items-center gap-1 hover:brightness-105 cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">login</span>
                      <span>{isEs ? 'Rellenar' : 'Autofill'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      copyText(entry.username, isEs ? 'Usuario copiado' : 'Username copied')
                    }
                    className="h-7 px-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">person</span>
                    <span>{isEs ? 'Usuario' : 'User'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(entry.secret, isEs ? 'Contraseña copiada' : 'Password copied')
                    }
                    className="h-7 px-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">content_copy</span>
                    <span>{isEs ? 'Clave' : 'Key'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick save password for current site */}
      {currentHost && (
        <div className="px-4 py-2.5 border-t border-light-outline-variant/35 dark:border-dark-outline-variant/55">
          {adding ? (
            <form onSubmit={handleSaveQuick} className="space-y-2">
              <input
                type="text"
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                placeholder={isEs ? 'Usuario o correo' : 'Username or email'}
                className="w-full h-8 px-2.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
              />
              <input
                type="password"
                required
                value={newSecret}
                onChange={(e) => setNewSecret(e.target.value)}
                placeholder={isEs ? 'Contraseña' : 'Password'}
                className="w-full h-8 px-2.5 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="h-7 px-2.5 rounded-lg text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  {isEs ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="h-7 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-light-on-primary dark:text-dark-on-primary text-[11.5px] font-semibold cursor-pointer"
                >
                  {isEs ? 'Guardar' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="w-full h-8 rounded-lg border border-dashed border-light-outline-variant/80 dark:border-dark-outline-variant text-[11.5px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-electric-blue inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add</span>
              <span>
                {isEs ? `Guardar clave para ${currentHost}` : `Save password for ${currentHost}`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Footer link to Account & Import */}
      <button
        type="button"
        onClick={() => {
          setPasswordsOpen(false);
          openSettingsTab('settings-account');
        }}
        className="w-full px-4 py-2.5 text-[12px] font-semibold text-light-primary dark:text-electric-blue border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high/50 transition-colors cursor-pointer"
      >
        {isEs ? 'Administrar / importar contraseñas' : 'Manage / import passwords'}
      </button>
    </div>
  );
};
