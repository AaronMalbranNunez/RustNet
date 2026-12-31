import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';

interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  icon: string;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    tabs,
    activeTabId,
    selectTab,
    addNewTab,
    openSettingsTab,
    toggleSplitView,
    toggleTabMute,
    suspendTab,
    triggerPip,
    captureScreenshot,
    exportPdf,
    toggleReaderMode,
    runSiteAudit,
    closeSiteAudit,
    toggleDevTools,
    closeDevTools,
    clearCurrentSiteData,
    toggleTheme,
    workspaces,
    activeWorkspaceId,
    switchWorkspace,
    setWorkspaceManagerOpen,
    moveTabToWorkspace,
    restoreWorkspace,
    saveWorkspace,
  } = useBrowser();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const actions = useMemo<PaletteAction[]>(() => {
    const close = () => setCommandPaletteOpen(false);
    const base: PaletteAction[] = [
      { id: 'new-tab', label: 'Nueva pestaña', hint: 'Ctrl+T', icon: 'add', run: () => { addNewTab(); close(); } },
      { id: 'new-private', label: 'Nueva pestaña privada', hint: 'Incógnito', icon: 'visibility_off', run: () => { addNewTab({ isPrivate: true }); close(); } },
      { id: 'split', label: 'Alternar Vista Dividida (Split View)', hint: '2 páginas', icon: 'splitscreen', run: () => { toggleSplitView(); close(); } },
      { id: 'mute', label: 'Silenciar / Activar audio de esta pestaña', hint: 'Audio', icon: 'volume_off', run: () => { toggleTabMute(activeTabId); close(); } },
      { id: 'pip', label: 'Picture-in-Picture (Video flotante)', hint: 'PiP', icon: 'picture_in_picture_alt', run: () => { triggerPip(activeTabId); close(); } },
      { id: 'shot', label: 'Capturar pantalla (PNG)', hint: 'Guardar', icon: 'screenshot_monitor', run: () => { captureScreenshot(activeTabId); close(); } },
      { id: 'pdf', label: 'Exportar página a PDF', hint: 'Imprimir', icon: 'picture_as_pdf', run: () => { exportPdf(activeTabId); close(); } },
      { id: 'reader', label: 'Alternar Modo Lectura', hint: 'Lector', icon: 'auto_stories', run: () => { toggleReaderMode(); close(); } },
      { id: 'audit', label: 'Analizar página (Media / SEO)', hint: 'Inspección', icon: 'troubleshoot', run: () => { runSiteAudit(activeTabId); close(); } },
      { id: 'close-audit', label: 'Cerrar Inspección y DevTools', hint: 'Cerrar', icon: 'close', run: () => { closeSiteAudit(); closeDevTools(); close(); } },
      { id: 'devtools', label: 'Abrir / Cerrar DevTools', hint: 'F12', icon: 'bug_report', run: () => { toggleDevTools(); close(); } },
      { id: 'clear-site', label: 'Borrar cookies y caché solo de este sitio', hint: 'Limpieza', icon: 'delete_sweep', run: () => { clearCurrentSiteData(activeTabId); close(); } },
      { id: 'suspend', label: 'Suspender esta pestaña (ahorrar RAM)', hint: 'RAM', icon: 'bedtime', run: () => { suspendTab(activeTabId); close(); } },
      { id: 'advanced', label: 'Abrir Consola Avanzada (Red, Storage, Reglas, DoH, DRM)', hint: 'Pro', icon: 'terminal', run: () => { openSettingsTab('advanced'); close(); } },
      { id: 'tools', label: 'Abrir Herramientas (QR, JWT, Regex, Hash, Diff)', hint: 'Toolkit', icon: 'handyman', run: () => { openSettingsTab('tools'); close(); } },
      { id: 'extensions', label: 'Extensiones (cargar descomprimida)', hint: 'Ext', icon: 'extension', run: () => { openSettingsTab('settings-extensions'); close(); } },
      { id: 'downloads', label: 'Descargas e historial', hint: 'Archivos', icon: 'download', run: () => { openSettingsTab('settings-downloads'); close(); } },
      { id: 'privacy', label: 'Privacidad y Escudos / VPN Proxy', hint: 'Ajustes', icon: 'shield', run: () => { openSettingsTab('settings-privacy'); close(); } },
      { id: 'theme', label: 'Cambiar tema Claro / Oscuro', hint: 'Tema', icon: 'contrast', run: () => { toggleTheme(); close(); } },
      { id: 'save-ws', label: 'Guardar pestañas actuales como Workspace', hint: 'Grupo', icon: 'workspaces', run: () => { saveWorkspace(`Sesión ${new Date().toLocaleTimeString().slice(0, 5)}`); close(); } },
      { id: 'manage-ws', label: 'Gestionar ventanas de trabajo (Trabajo, Chill...)', hint: 'Zen', icon: 'tune', run: () => { close(); setWorkspaceManagerOpen(true); } },
    ];

    for (const ws of workspaces) {
      const wsCount = tabs.filter((t) => (t.workspaceId || workspaces[0]?.id) === ws.id).length;
      base.push({
        id: `ws-${ws.id}`,
        label: `Cambiar a ventana: ${ws.name}`,
        hint: ws.id === activeWorkspaceId ? 'Activa' : `${wsCount} tabs`,
        icon: ws.icon || 'folder_open',
        run: () => { switchWorkspace(ws.id); close(); },
      });
      if (ws.id !== activeWorkspaceId) {
        base.push({
          id: `ws-move-${ws.id}`,
          label: `Mover pestaña actual a: ${ws.name}`,
          hint: 'Mover',
          icon: 'drive_file_move',
          run: () => { moveTabToWorkspace(activeTabId, ws.id); close(); },
        });
      }
    }

    for (const tab of tabs) {
      base.push({
        id: `tab-${tab.id}`,
        label: `Ir a pestaña: ${tab.title}`,
        hint: tab.isPrivate ? 'Privada' : tab.route,
        icon: tab.icon || 'tab',
        run: () => { selectTab(tab.id); close(); },
      });
    }

    return base;
  }, [
    activeTabId,
    activeWorkspaceId,
    addNewTab,
    captureScreenshot,
    clearCurrentSiteData,
    closeDevTools,
    closeSiteAudit,
    exportPdf,
    moveTabToWorkspace,
    openSettingsTab,
    restoreWorkspace,
    runSiteAudit,
    saveWorkspace,
    selectTab,
    setCommandPaletteOpen,
    setWorkspaceManagerOpen,
    suspendTab,
    switchWorkspace,
    tabs,
    toggleDevTools,
    toggleReaderMode,
    toggleSplitView,
    toggleTabMute,
    toggleTheme,
    triggerPip,
    workspaces,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos"
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-light-outline-variant/50 dark:border-dark-outline-variant">
          <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-electric-blue" aria-hidden="true">search</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandPaletteOpen(false);
              if (e.key === 'Enter' && filtered[0]) filtered[0].run();
            }}
            placeholder="Buscar comando, pestaña, herramienta o workspace... (Esc para cerrar)"
            className="flex-1 bg-transparent text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-light-outline-variant/60 dark:border-dark-outline-variant opacity-70">ESC</kbd>
        </div>
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/40">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sin resultados para &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.slice(0, 30).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-light-primary/10 dark:hover:bg-electric-blue/10 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="text-[13px] font-medium truncate text-light-on-surface dark:text-dark-on-surface">
                    {item.label}
                  </span>
                </span>
                <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  {item.hint}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
