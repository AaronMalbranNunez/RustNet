import React, { useEffect, useMemo, useState } from 'react';
import { InfoTooltip } from '../components/InfoTooltip';
import { SettingsLayout } from '../components/SettingsLayout';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { useBrowser } from '../context/BrowserContext';
import { STORE_EXTENSIONS } from '../data/seedData';
import type { UnpackedExtensionInfo } from '../types/powerTools';
import type { ExtensionItem } from '../types/rustnet';
import { getDesktopBridge } from '../utils/desktopBridge';

export const ExtensionsView: React.FC = () => {
  const { extensions, toggleExtension, devMode, setDevMode, installExtension, showToast, t } = useBrowser();
  const [search, setSearch] = useState('');
  const [storeOpen, setStoreOpen] = useState(false);
  const [permModalExt, setPermModalExt] = useState<ExtensionItem | null>(null);
  const [unpacked, setUnpacked] = useState<UnpackedExtensionInfo[]>([]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.getUnpackedExtensions) return;
    bridge.getUnpackedExtensions().then((list) => setUnpacked(list || [])).catch(() => {});
  }, []);

  const handleLoadUnpacked = async () => {
    const bridge = getDesktopBridge();
    if (!bridge?.pickUnpackedExtension) {
      showToast('Cargar extensiones descomprimidas requiere la app de escritorio RustNet');
      return;
    }
    const res = await bridge.pickUnpackedExtension();
    if (res?.ok && res.extension) {
      setUnpacked((prev) => [...prev.filter((e) => e.id !== res.extension!.id), res.extension!]);
      showToast(`Extensión cargada: ${res.extension.name}`);
    } else if (!res?.canceled && res?.error) {
      showToast(res.error);
    }
  };

  const handleRemoveUnpacked = async (id: string) => {
    const bridge = getDesktopBridge();
    if (!bridge?.removeUnpackedExtension) return;
    await bridge.removeUnpackedExtension(id);
    setUnpacked((prev) => prev.filter((e) => e.id !== id));
    showToast('Extensión eliminada');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return extensions;
    return extensions.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.accessLabel.toLowerCase().includes(q)
    );
  }, [extensions, search]);

  return (
    <SettingsLayout
      activeRoute="settings-extensions"
      title={t('extensionsTitle')}
      subtitle={t('extensionsSubtitle')}
      headerRight={
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
            <span className="inline-flex items-center">
              {t('developerMode')}
              <InfoTooltip text={t('tipDevMode')} align="right" />
            </span>
            <ToggleSwitch
              checked={devMode}
              onChange={() => setDevMode(!devMode)}
              ariaLabel={t('developerMode')}
              size="sm"
            />
          </div>
          <button
            type="button"
            onClick={handleLoadUnpacked}
            className="h-9 px-3.5 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">folder_open</span>
            <span>Cargar descomprimida</span>
          </button>
          <button
            type="button"
            onClick={() => setStoreOpen(true)}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
          >
            {t('browseStore')}
          </button>
        </div>
      }
    >
      {/* Search Bar */}
      <div className="relative max-w-md">
        <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">
          search
        </span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('filterExtensions')}
          aria-label={t('filterExtensions')}
          className="w-full h-10 pl-10 pr-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
        />
      </div>

      {/* Real Unpacked Chromium Extensions */}
      {unpacked.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
            Extensiones Chromium cargadas ({unpacked.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unpacked.map((ext) => (
              <div key={ext.id} className="p-4 rounded-xl border border-light-shield-green-border/60 dark:border-shield-green-border/60 bg-light-shield-green-bg/30 dark:bg-shield-green-bg/20 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold truncate">{ext.name} <span className="text-[11px] font-mono opacity-70">v{ext.version}</span></div>
                  <div className="text-[11px] font-mono opacity-70 truncate">{ext.path}</div>
                </div>
                <button type="button" onClick={() => handleRemoveUnpacked(ext.id)} className="text-[12px] font-semibold text-red-500 hover:underline shrink-0 cursor-pointer">
                  Quitar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2-Column Extension Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((ext) => (
          <div
            key={ext.id}
            className="p-5 rounded-2xl bg-light-surface-container-lowest/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/70 flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    ext.enabled
                      ? 'bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue'
                      : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    {ext.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {ext.name}
                  </h2>
                  <p className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {ext.version}
                  </p>
                </div>
              </div>
              <ToggleSwitch
                checked={ext.enabled}
                onChange={() => toggleExtension(ext.id)}
                ariaLabel={`${t('toggleLabel')} ${ext.name}`}
                variant={ext.accentActive ? 'shield' : 'primary'}
                size="sm"
              />
            </div>

            <p className="text-[13px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {ext.description}
            </p>

            <div className="pt-3 border-t border-light-outline-variant/35 dark:border-dark-outline-variant/50 flex items-center justify-between gap-2 text-[12px]">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {ext.accessLabel}
              </span>
              <button
                type="button"
                onClick={() => setPermModalExt(ext)}
                className="font-semibold text-light-primary dark:text-electric-blue hover:underline shrink-0 cursor-pointer"
              >
                {t('permissionsBtn')}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Store Modal */}
      {storeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="RustNet Web Store"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setStoreOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[19px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
                  {t('browseStore')}
                </h3>
                <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {t('storeDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStoreOpen(false)}
                aria-label={t('close')}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="space-y-3">
              {STORE_EXTENSIONS.map((item) => {
                const alreadyInstalled = extensions.some((e) => e.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-light-primary/12 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {item.name}
                        </div>
                        <div className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyInstalled}
                      onClick={() =>
                        installExtension({
                          id: item.id,
                          name: item.name,
                          version: item.version,
                          description: item.description,
                          accessLabel: item.accessLabel,
                          enabled: true,
                          icon: item.icon,
                          permissions: [item.accessLabel, 'Manifest V3'],
                          accentActive: true,
                        })
                      }
                      className="h-8 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold disabled:opacity-50 shrink-0 cursor-pointer disabled:cursor-default"
                    >
                      {alreadyInstalled ? t('installedBtn') : t('installExtBtn')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Permissions Modal */}
      {permModalExt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${permModalExt.name} ${t('permissionsBtn')}`}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPermModalExt(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[18px] font-bold font-headline text-light-on-surface dark:text-dark-on-surface">
              {permModalExt.name}
            </h3>
            <p className="text-[12px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {permModalExt.version} · {permModalExt.accessLabel}
            </p>
            <ul className="space-y-2 pt-1">
              {permModalExt.permissions.map((perm) => (
                <li key={perm} className="flex items-start gap-2 text-[13px] text-light-on-surface dark:text-dark-on-surface">
                  <span className="material-symbols-outlined text-[16px] text-light-shield-green dark:text-shield-green mt-0.5 shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  {perm}
                </li>
              ))}
            </ul>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPermModalExt(null)}
                className="h-9 px-4 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[13px] font-semibold cursor-pointer"
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </SettingsLayout>
  );
};
