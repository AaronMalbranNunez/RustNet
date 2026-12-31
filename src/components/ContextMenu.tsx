import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import { getDesktopBridge } from '../utils/desktopBridge';

interface InspectedElementInfo {
  tag: string;
  id: string;
  classes: string;
  dims: string;
  color: string;
  bg: string;
  font: string;
  text: string;
}

interface MenuState {
  x: number;
  y: number;
  selectionText: string;
  isEditable: boolean;
  linkHref: string | null;
  imageSrc: string | null;
  targetEl: HTMLElement | null;
  inspected: InspectedElementInfo;
}

export const ContextMenu: React.FC = () => {
  const {
    activeTab,
    goBack,
    goForward,
    reloadTab,
    addNewTab,
    openWebUrl,
    isDesktop,
    isCurrentBookmarked,
    toggleCurrentBookmark,
    toggleReaderMode,
    runSiteAudit,
    closeSiteAudit,
    closeDevTools,
    openSettingsTab,
    setCommandPaletteOpen,
    toggleSplitView,
    triggerPip,
    captureScreenshot,
    exportPdf,
    clearCurrentSiteData,
    lang,
    setLang,
    setContextMenuOpen,
    showToast,
    t,
  } = useBrowser();

  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [inspectorModal, setInspectorModal] = useState<InspectedElementInfo | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isEs = lang === 'es';
  const canGoBack = activeTab.route === 'web' ? true : activeTab.historyIndex > 0;
  const canGoForward =
    activeTab.route === 'web'
      ? Boolean(activeTab.canWebGoForward)
      : activeTab.historyIndex < activeTab.history.length - 1;

  useEffect(() => {
    setContextMenuOpen(Boolean(menu || inspectorModal));
  }, [menu, inspectorModal, setContextMenuOpen]);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      e.preventDefault();

      const tag = target.tagName.toLowerCase();
      const isInput = tag === 'input' || tag === 'textarea';
      const isEditable = isInput ? !(target as HTMLInputElement).readOnly && !(target as HTMLInputElement).disabled : target.isContentEditable;

      let selectionText = '';
      if (isInput) {
        const inp = target as HTMLInputElement | HTMLTextAreaElement;
        const start = inp.selectionStart ?? 0;
        const end = inp.selectionEnd ?? 0;
        if (end > start) selectionText = inp.value.slice(start, end);
      } else {
        selectionText = window.getSelection()?.toString() || '';
      }

      const anchor = target.closest('a[href]') as HTMLAnchorElement | null;
      const img = target.closest('img[src]') as HTMLImageElement | null;
      const rect = target.getBoundingClientRect();
      const cs = window.getComputedStyle(target);

      setMenu({
        x: e.clientX,
        y: e.clientY,
        selectionText: selectionText.trim(),
        isEditable,
        linkHref: anchor?.href || null,
        imageSrc: img?.src || null,
        targetEl: target,
        inspected: {
          tag,
          id: target.id || '',
          classes: typeof target.className === 'string' ? target.className.trim().slice(0, 140) : '',
          dims: `${Math.round(rect.width)} × ${Math.round(rect.height)} px`,
          color: cs.color,
          bg: cs.backgroundColor,
          font: cs.fontFamily.split(',')[0].replace(/['"]/g, ''),
          text: (target.innerText || '').trim().slice(0, 120),
        },
      });
      setPos({ left: e.clientX, top: e.clientY });
    };

    const close = () => setMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null);
        setInspectorModal(null);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenu(null);
      }
    };

    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, []);

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const left = Math.max(pad, Math.min(menu.x, window.innerWidth - rect.width - pad));
    const top = Math.max(pad, Math.min(menu.y, window.innerHeight - rect.height - pad));
    setPos({ left, top });
  }, [menu]);

  const copyText = async (val: string, msg?: string) => {
    try {
      await navigator.clipboard.writeText(val);
      if (msg) showToast(msg);
    } catch {
      showToast(isEs ? 'No se pudo copiar al portapapeles' : 'Could not copy to clipboard');
    }
  };

  const handlePaste = async (target: HTMLElement | null) => {
    if (!target) return;
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;
      const tag = target.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        const inp = target as HTMLInputElement | HTMLTextAreaElement;
        const start = inp.selectionStart ?? inp.value.length;
        const end = inp.selectionEnd ?? inp.value.length;
        const nextVal = inp.value.slice(0, start) + text + inp.value.slice(end);
        const proto = tag === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) {
          setter.call(inp, nextVal);
        } else {
          inp.value = nextVal;
        }
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
      } else {
        document.execCommand('insertText', false, text);
      }
    } catch {
      showToast(isEs ? 'Usá Ctrl+V para pegar aquí' : 'Use Ctrl+V to paste here');
    }
  };

  const handleCut = async (target: HTMLElement | null, sel: string) => {
    if (!sel) return;
    await copyText(sel);
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      const inp = target as HTMLInputElement | HTMLTextAreaElement;
      const start = inp.selectionStart ?? 0;
      const end = inp.selectionEnd ?? 0;
      if (end > start) {
        const nextVal = inp.value.slice(0, start) + inp.value.slice(end);
        const proto = target.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        setter?.call(inp, nextVal);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  };

  const handleSavePage = () => {
    try {
      const titleSlug = (activeTab.title || 'rustnet-page')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-|-$/g, '') || 'rustnet-page';
      const html = `<!DOCTYPE html>\n${document.documentElement.outerHTML}`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${titleSlug}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(isEs ? `Página guardada como ${titleSlug}.html` : `Saved page as ${titleSlug}.html`);
    } catch {
      showToast(isEs ? 'No se pudo guardar la página' : 'Could not save page');
    }
  };

  const handleTranslate = () => {
    if (activeTab.route === 'web' && activeTab.url.startsWith('http')) {
      openWebUrl(`https://translate.google.com/translate?sl=auto&tl=${encodeURIComponent(lang)}&u=${encodeURIComponent(activeTab.url)}`);
      return;
    }
    const nextLang = lang === 'es' ? 'en' : 'es';
    setLang(nextLang);
    showToast(nextLang === 'es' ? 'Traducido al Español' : 'Translated to English');
  };

  const handleInspect = (snapshot: MenuState) => {
    const bridge = getDesktopBridge();
    if (bridge?.inspectAt) {
      bridge.inspectAt(snapshot.x, snapshot.y);
      return;
    }
    setInspectorModal(snapshot.inspected);
  };

  const closeAndRun = (fn: () => void) => {
    setMenu(null);
    fn();
  };

  const itemCls =
    'w-full px-3 py-1.5 rounded-lg flex items-center justify-between gap-4 text-[12.5px] text-light-on-surface dark:text-dark-on-surface hover:bg-light-primary/12 dark:hover:bg-electric-blue/18 hover:text-light-primary dark:hover:text-electric-blue transition-colors text-left cursor-pointer disabled:opacity-35 disabled:pointer-events-none';
  const divider = <div className="my-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60" />;

  return (
    <>
      {menu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={isEs ? 'Menú contextual' : 'Context menu'}
          style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
          className="fixed z-[90] w-[252px] p-1.5 rounded-xl bg-light-surface-container-lowest/98 dark:bg-dark-surface-container/98 backdrop-blur-xl border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] select-none"
        >
          {/* Compact Top Navigation Icons Row */}
          <div className="grid grid-cols-4 gap-1 pb-1">
            <button
              type="button"
              role="menuitem"
              disabled={!canGoBack}
              onClick={() => closeAndRun(goBack)}
              title={t('back')}
              aria-label={t('back')}
              className="h-8 rounded-lg flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!canGoForward}
              onClick={() => closeAndRun(goForward)}
              title={t('forward')}
              aria-label={t('forward')}
              className="h-8 rounded-lg flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => closeAndRun(reloadTab)}
              title={t('reload')}
              aria-label={t('reload')}
              className="h-8 rounded-lg flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => closeAndRun(toggleCurrentBookmark)}
              title={isCurrentBookmarked ? (isEs ? 'En Favoritos' : 'In Favorites') : (isEs ? 'Añadir a Favoritos' : 'Bookmark')}
              aria-label={isEs ? 'Favoritos' : 'Bookmark'}
              className={`h-8 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer ${
                isCurrentBookmarked ? 'text-amber-500' : 'text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              <span className={`material-symbols-outlined text-[18px] ${isCurrentBookmarked ? 'icon-filled' : ''}`} aria-hidden="true">star</span>
            </button>
          </div>

          {divider}

          {/* Editable / Selection Actions */}
          {(menu.isEditable || menu.selectionText) && (
            <>
              {menu.isEditable && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={!menu.selectionText}
                  onClick={() => closeAndRun(() => handleCut(menu.targetEl, menu.selectionText))}
                  className={itemCls}
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">content_cut</span>
                    {isEs ? 'Cortar' : 'Cut'}
                  </span>
                  <span className="text-[10px] font-mono opacity-55">Ctrl+X</span>
                </button>
              )}
              {menu.selectionText && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => closeAndRun(() => copyText(menu.selectionText, isEs ? 'Texto copiado' : 'Text copied'))}
                  className={itemCls}
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">content_copy</span>
                    {isEs ? 'Copiar' : 'Copy'}
                  </span>
                  <span className="text-[10px] font-mono opacity-55">Ctrl+C</span>
                </button>
              )}
              {menu.isEditable && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => closeAndRun(() => handlePaste(menu.targetEl))}
                  className={itemCls}
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">content_paste</span>
                    {isEs ? 'Pegar' : 'Paste'}
                  </span>
                  <span className="text-[10px] font-mono opacity-55">Ctrl+V</span>
                </button>
              )}
              {menu.selectionText && !menu.isEditable && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    closeAndRun(() => {
                      if (isDesktop) openWebUrl(`https://www.google.com/search?q=${encodeURIComponent(menu.selectionText)}`, { newTab: true });
                      else addNewTab({ route: 'search', query: menu.selectionText });
                    })
                  }
                  className={itemCls}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">search</span>
                    <span className="truncate">
                      {isEs ? `Buscar "${menu.selectionText}"` : `Search "${menu.selectionText}"`}
                    </span>
                  </span>
                </button>
              )}
              {divider}
            </>
          )}

          {/* Link Actions */}
          {menu.linkHref && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  closeAndRun(() => {
                    if (isDesktop && menu.linkHref?.startsWith('http')) openWebUrl(menu.linkHref, { newTab: true });
                    else addNewTab({ route: 'search', query: menu.linkHref || '' });
                  })
                }
                className={itemCls}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">open_in_new</span>
                  {isEs ? 'Abrir en pestaña nueva' : 'Open in new tab'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  closeAndRun(() => {
                    if (isDesktop && menu.linkHref?.startsWith('http')) openWebUrl(menu.linkHref, { newTab: true, isPrivate: true });
                    else addNewTab({ isPrivate: true, route: 'private' });
                  })
                }
                className={itemCls}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility_off</span>
                  {isEs ? 'Abrir en pestaña privada' : 'Open in private tab'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => closeAndRun(() => copyText(menu.linkHref!, isEs ? 'Enlace copiado' : 'Link copied'))}
                className={itemCls}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">link</span>
                  {isEs ? 'Copiar dirección del enlace' : 'Copy link address'}
                </span>
              </button>
              {divider}
            </>
          )}

          {/* Image Actions */}
          {menu.imageSrc && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() =>
                  closeAndRun(() => {
                    const a = document.createElement('a');
                    a.href = menu.imageSrc!;
                    a.download = 'imagen';
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    a.click();
                  })
                }
                className={itemCls}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
                  {isEs ? 'Guardar imagen como...' : 'Save image as...'}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => closeAndRun(() => copyText(menu.imageSrc!, isEs ? 'Enlace de imagen copiado' : 'Image URL copied'))}
                className={itemCls}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">image</span>
                  {isEs ? 'Copiar dirección de imagen' : 'Copy image address'}
                </span>
              </button>
              {divider}
            </>
          )}

          {/* Classic Page Actions: Save, Translate, Reader, Print */}
          <button type="button" role="menuitem" onClick={() => closeAndRun(handleSavePage)} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
              {isEs ? 'Guardar página como...' : 'Save page as...'}
            </span>
            <span className="text-[10px] font-mono opacity-55">Ctrl+S</span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(handleTranslate)} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">translate</span>
              {lang === 'es' ? 'Traducir al Inglés' : 'Traducir al Español'}
            </span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(toggleReaderMode)} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_stories</span>
              {t('readerMode')}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(() => window.print())}
            className={itemCls}
          >
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">print</span>
              {isEs ? 'Imprimir...' : 'Print...'}
            </span>
            <span className="text-[10px] font-mono opacity-55">Ctrl+P</span>
          </button>

          {divider}

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => setCommandPaletteOpen(true))} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">terminal</span>
              {isEs ? 'Paleta de comandos' : 'Command Palette'}
            </span>
            <span className="text-[10px] font-mono opacity-55">Ctrl+K</span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => toggleSplitView())} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">splitscreen</span>
              {isEs ? 'Vista dividida' : 'Split View'}
            </span>
          </button>

          {activeTab.route === 'web' && (
            <button type="button" role="menuitem" onClick={() => closeAndRun(() => triggerPip(activeTab.id))} className={itemCls}>
              <span className="inline-flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">picture_in_picture_alt</span>
                Picture-in-Picture
              </span>
            </button>
          )}

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => captureScreenshot(activeTab.id))} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">screenshot</span>
              {isEs ? 'Capturar pantalla (PNG)' : 'Screenshot (PNG)'}
            </span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => exportPdf(activeTab.id))} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">picture_as_pdf</span>
              {isEs ? 'Exportar a PDF' : 'Export PDF'}
            </span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => openSettingsTab('advanced'))} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">developer_mode</span>
              {isEs ? 'Consola Avanzada' : 'Advanced Console'}
            </span>
          </button>

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => { clearCurrentSiteData(activeTab.id).catch(() => {}); })} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete_sweep</span>
              {isEs ? 'Limpiar cookies/caché' : 'Clear site cookies/cache'}
            </span>
          </button>

          {divider}

          <button type="button" role="menuitem" onClick={() => closeAndRun(() => runSiteAudit())} className={itemCls}>
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">troubleshoot</span>
              {isEs ? 'Analizar página' : 'Analyze page'}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const snap = menu;
              setMenu(null);
              handleInspect(snap);
            }}
            className={itemCls}
          >
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">code</span>
              {isEs ? 'Inspeccionar' : 'Inspect'}
            </span>
            <span className="text-[10px] font-mono opacity-55">F12</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() =>
              closeAndRun(() => {
                closeDevTools();
                if (activeTab.route === 'audit') closeSiteAudit();
              })
            }
            className={itemCls}
          >
            <span className="inline-flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              {isEs ? 'Cerrar Inspección / DevTools' : 'Close Inspect / DevTools'}
            </span>
          </button>
        </div>
      )}

      {/* Web-Preview Element Inspector Modal (fallback when running outside Electron) */}
      {inspectorModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Inspector de Elemento' : 'Element Inspector'}
          className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setInspectorModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-bold text-light-on-surface dark:text-dark-on-surface">
                <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-electric-blue" aria-hidden="true">
                  code
                </span>
                {isEs ? 'Inspector de Elemento' : 'Element Inspector'}
              </div>
              <button
                type="button"
                onClick={() => setInspectorModal(null)}
                aria-label={t('close')}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-[12px]">
              <div className="p-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-light-primary dark:text-electric-blue break-all">
                &lt;{inspectorModal.tag}
                {inspectorModal.id ? ` id="${inspectorModal.id}"` : ''}
                {inspectorModal.classes ? ` class="${inspectorModal.classes}"` : ''}&gt;
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 rounded-lg bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70">
                  <div className="text-[10.5px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isEs ? 'Tamaño' : 'Size'}
                  </div>
                  <div className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface mt-0.5">
                    {inspectorModal.dims}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70">
                  <div className="text-[10.5px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isEs ? 'Fuente' : 'Font'}
                  </div>
                  <div className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface truncate mt-0.5">
                    {inspectorModal.font}
                  </div>
                </div>
              </div>
              {inspectorModal.text && (
                <div className="p-2 rounded-lg bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70">
                  <div className="text-[10.5px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isEs ? 'Contenido' : 'Content'}
                  </div>
                  <div className="text-light-on-surface dark:text-dark-on-surface mt-0.5 break-words">
                    {inspectorModal.text}
                  </div>
                </div>
              )}
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setInspectorModal(null);
                    runSiteAudit();
                  }}
                  className="h-8 px-3.5 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold cursor-pointer"
                >
                  {isEs ? 'Abrir Auditoría Completa' : 'Open Full Audit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
