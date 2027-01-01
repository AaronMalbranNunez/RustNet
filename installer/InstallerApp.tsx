import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Check,
  Download,
  FolderOpen,
  Globe,
  HardDrive,
  Laptop,
  Minus,
  Palette,
  ShieldCheck,
  Sparkles,
  X,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { DARK_PALETTES, getDarkPalette, type DarkPaletteId } from '../src/utils/darkPalettes';
import { getClickOrigin, runThemeRevealTransition } from '../src/utils/themeTransition';
import type { LangCode } from '../src/types/rustnet';

type StepId = 0 | 1 | 2 | 3;

interface InstallInfo {
  defaultPath: string;
  freeGb: number;
  version: string;
  payloadMb: number;
}

interface ProgressPayload {
  percent: number;
  stage: string;
  done?: boolean;
  error?: string;
}

const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const LANG_OPTIONS: Array<{ code: LangCode; label: string; region: string }> = [
  { code: 'es', label: 'Español', region: 'Latinoamérica / España' },
  { code: 'en', label: 'English', region: 'United States / Global' },
  { code: 'pt', label: 'Português', region: 'Brasil / Portugal' },
  { code: 'fr', label: 'Français', region: 'France / Canada' },
];

const COPY: Record<
  LangCode,
  {
    appTitle: string;
    subtitle: string;
    desc: string;
    badge: string;
    steps: [string, string, string, string];
    stepSubs: [string, string, string, string];
    destLabel: string;
    freeSpace: string;
    required: string;
    back: string;
    next: string;
    install: string;
    launch: string;
    close: string;
    active: string;
    included: string;
    applyNote: string;
    welcomeTitle: string;
    welcomeSub: string;
    compTitle: string;
    compSub: string;
    themeTitle: string;
    themeSub: string;
    installTitle: string;
    installSub: string;
    doneTitle: string;
    doneSub: string;
    cCore: string;
    cCoreDesc: string;
    cRegion: string;
    cRegionDesc: string;
    cDesktop: string;
    cDesktopDesc: string;
    cStart: string;
    cStartDesc: string;
    cLaunch: string;
    cLaunchDesc: string;
    cClean: string;
    cCleanDesc: string;
  }
> = {
  es: {
    appTitle: 'Instalador de RustNet',
    subtitle: 'v1.0.0 · Rust',
    desc: 'Navegador privado nativo en Rust + WebView2 sin telemetría.',
    badge: 'WebView2 · Shields',
    steps: ['Bienvenida', 'Componentes', 'Tema Visual', 'Instalación'],
    stepSubs: ['Idioma y licencia', 'Accesos y módulos', '', ''],
    destLabel: 'Carpeta de destino',
    freeSpace: 'Espacio libre',
    required: 'requeridos',
    back: 'Atrás',
    next: 'Continuar',
    install: 'Instalar RustNet',
    launch: 'Abrir RustNet Browser',
    close: 'Cerrar',
    active: 'Activo',
    included: 'Incluido',
    applyNote: 'Aplicar el tema seleccionado también al navegador y a la pantalla de inicio',
    welcomeTitle: 'Bienvenido a RustNet Browser',
    welcomeSub: 'Elige tu idioma inicial. El instalador guardará tus preferencias para abrir el navegador listo para usar.',
    compTitle: 'Componentes y accesos',
    compSub: 'Personaliza los módulos y accesos directos que se crearán en tu PC.',
    themeTitle: 'Elige tu paleta de color',
    themeSub: 'Haz clic en cualquier tema para previsualizarlo al instante en el instalador. Podrás cambiarlo luego en Configuración.',
    installTitle: 'Instalando RustNet Browser',
    installSub: 'Copiando archivos nativos, configurando tu paleta y creando accesos directos...',
    doneTitle: '¡RustNet Browser está listo!',
    doneSub: 'La instalación finalizó correctamente con tu tema e idioma configurados.',
    cCore: 'Núcleo RustNet + Shields nativos',
    cCoreDesc: 'Motor Tauri v2 (WebView2), Widevine DRM, importador SQLite + DPAPI y descargas Turbo 4x.',
    cRegion: 'Detección automática de región por IP',
    cRegionDesc: 'Evita redirecciones como google.ru y abre Google/Gmail en tu idioma.',
    cDesktop: 'Acceso directo en el Escritorio',
    cDesktopDesc: 'Crea un icono de RustNet Browser en tu escritorio.',
    cStart: 'Acceso directo en el Menú Inicio',
    cStartDesc: 'Registra RustNet en el menú Inicio y en Aplicaciones de Windows.',
    cLaunch: 'Abrir RustNet Browser al finalizar',
    cLaunchDesc: 'Inicia el navegador automáticamente con la paleta elegida.',
    cClean: 'Instalación limpia (borrar datos anteriores)',
    cCleanDesc: 'Elimina también tus datos locales previos para empezar de cero. La caché antigua siempre se limpia al reinstalar.',
  },
  en: {
    appTitle: 'RustNet Installer',
    subtitle: 'v1.0.0 · Rust',
    desc: 'Private native browser built on Rust + WebView2 with zero telemetry.',
    badge: 'WebView2 · Shields',
    steps: ['Welcome', 'Components', 'Visual Theme', 'Install'],
    stepSubs: ['Language & license', 'Shortcuts & modules', '', ''],
    destLabel: 'Destination folder',
    freeSpace: 'Free space',
    required: 'required',
    back: 'Back',
    next: 'Continue',
    install: 'Install RustNet',
    launch: 'Launch RustNet Browser',
    close: 'Close',
    active: 'Active',
    included: 'Included',
    applyNote: 'Apply the selected theme to the browser and start screen automatically',
    welcomeTitle: 'Welcome to RustNet Browser',
    welcomeSub: 'Pick your initial language. Your preferences are saved so RustNet opens ready to browse.',
    compTitle: 'Components & shortcuts',
    compSub: 'Choose which shortcuts and options to configure on your PC.',
    themeTitle: 'Choose your color palette',
    themeSub: 'Click any theme to preview it live inside the installer. You can switch anytime in Settings.',
    installTitle: 'Installing RustNet Browser',
    installSub: 'Extracting native binaries, saving your palette, and creating shortcuts...',
    doneTitle: 'RustNet Browser is ready!',
    doneSub: 'Installation finished with your selected language and studio theme.',
    cCore: 'RustNet Core + Native Shields',
    cCoreDesc: 'Tauri v2 (WebView2), Widevine DRM, SQLite + DPAPI importer, and 4x Turbo downloads.',
    cRegion: 'Automatic IP region detection',
    cRegionDesc: 'Prevents foreign redirects like google.ru and opens Google/Gmail in your language.',
    cDesktop: 'Desktop shortcut',
    cDesktopDesc: 'Places a RustNet Browser icon on your desktop.',
    cStart: 'Start Menu shortcut',
    cStartDesc: 'Registers RustNet in Windows Start Menu and Apps list.',
    cLaunch: 'Launch RustNet Browser when done',
    cLaunchDesc: 'Opens the browser automatically using your chosen palette.',
    cClean: 'Clean reinstall (wipe previous user data)',
    cCleanDesc: 'Also deletes local profile data to start fresh. Old UI cache is always cleared on reinstall.',
  },
  pt: {
    appTitle: 'Instalador do RustNet',
    subtitle: 'v1.0.0 · Rust',
    desc: 'Navegador privado nativo em Rust + WebView2 sem telemetria.',
    badge: 'WebView2 · Shields',
    steps: ['Boas-vindas', 'Componentes', 'Tema Visual', 'Instalação'],
    stepSubs: ['Idioma e licença', 'Atalhos e módulos', '', ''],
    destLabel: 'Pasta de destino',
    freeSpace: 'Espaço livre',
    required: 'necessários',
    back: 'Voltar',
    next: 'Continuar',
    install: 'Instalar RustNet',
    launch: 'Abrir RustNet Browser',
    close: 'Fechar',
    active: 'Ativo',
    included: 'Incluído',
    applyNote: 'Aplicar o tema selecionado também ao navegador e à tela inicial',
    welcomeTitle: 'Bem-vindo ao RustNet Browser',
    welcomeSub: 'Escolha seu idioma inicial. Suas preferências ficam salvas para abrir pronto.',
    compTitle: 'Componentes e atalhos',
    compSub: 'Escolha os módulos e atalhos para configurar no seu PC.',
    themeTitle: 'Escolha sua paleta de cores',
    themeSub: 'Clique em qualquer tema para visualizar ao vivo no instalador.',
    installTitle: 'Instalando o RustNet Browser',
    installSub: 'Extraindo arquivos nativos e aplicando sua paleta...',
    doneTitle: 'RustNet Browser pronto!',
    doneSub: 'Instalação concluída com sucesso.',
    cCore: 'Núcleo RustNet + Shields nativos',
    cCoreDesc: 'Motor Tauri v2 (WebView2), Widevine DRM e downloads Turbo 4x.',
    cRegion: 'Detecção automática de região por IP',
    cRegionDesc: 'Abre Google e Gmail no seu idioma sem redirecionamentos indevidos.',
    cDesktop: 'Atalho na Área de Trabalho',
    cDesktopDesc: 'Cria um ícone do RustNet na sua área de trabalho.',
    cStart: 'Atalho no Menu Iniciar',
    cStartDesc: 'Registra o RustNet no Windows.',
    cLaunch: 'Abrir o RustNet ao concluir',
    cLaunchDesc: 'Inicia automaticamente com o tema escolhido.',
    cClean: 'Instalação limpa (apagar dados anteriores)',
    cCleanDesc: 'Remove também os dados locais antigos para começar do zero. O cache antigo sempre é limpo.',
  },
  fr: {
    appTitle: 'Installateur RustNet',
    subtitle: 'v1.0.0 · Rust',
    desc: 'Navigateur privé natif en Rust + WebView2 sans télémétrie.',
    badge: 'WebView2 · Shields',
    steps: ['Bienvenue', 'Composants', 'Thème Visuel', 'Installation'],
    stepSubs: ['Langue et licence', 'Raccourcis et modules', '', ''],
    destLabel: 'Dossier de destination',
    freeSpace: 'Espace libre',
    required: 'requis',
    back: 'Retour',
    next: 'Continuer',
    install: 'Installer RustNet',
    launch: 'Ouvrir RustNet Browser',
    close: 'Fermer',
    active: 'Actif',
    included: 'Inclus',
    applyNote: 'Appliquer le thème sélectionné au navigateur et à l’écran d’accueil',
    welcomeTitle: 'Bienvenue dans RustNet Browser',
    welcomeSub: 'Choisissez votre langue de départ avant l’installation.',
    compTitle: 'Composants et raccourcis',
    compSub: 'Personnalisez les options d’installation.',
    themeTitle: 'Choisissez votre palette de couleurs',
    themeSub: 'Cliquez sur un thème pour l’aperçu en direct dans l’installateur.',
    installTitle: 'Installation de RustNet Browser',
    installSub: 'Copie des fichiers natifs et configuration du thème...',
    doneTitle: 'RustNet Browser est prêt !',
    doneSub: 'Installation terminée avec succès.',
    cCore: 'Cœur RustNet + Shields natifs',
    cCoreDesc: 'Moteur Tauri v2 (WebView2), Widevine DRM et téléchargements Turbo 4x.',
    cRegion: 'Détection automatique de région IP',
    cRegionDesc: 'Ouvre Google et Gmail dans votre langue.',
    cDesktop: 'Raccourci sur le Bureau',
    cDesktopDesc: 'Crée une icône RustNet sur le bureau.',
    cStart: 'Raccourci dans le Menu Démarrer',
    cStartDesc: 'Enregistre RustNet dans Windows.',
    cLaunch: 'Lancer RustNet à la fin',
    cLaunchDesc: 'Ouvre automatiquement avec la palette choisie.',
    cClean: 'Installation propre (effacer les données)',
    cCleanDesc: 'Supprime aussi les données locales précédentes. L’ancien cache est toujours vidé.',
  },
};

export const InstallerApp: React.FC = () => {
  const [step, setStep] = useState<StepId>(0);
  const [lang, setLang] = useState<LangCode>('es');
  const [paletteId, setPaletteId] = useState<DarkPaletteId>('rust-terracotta');
  const [installPath, setInstallPath] = useState('C:\\Users\\Usuario\\AppData\\Local\\Programs\\RustNet Browser');
  const [freeGb, setFreeGb] = useState(84.2);
  const [payloadMb, setPayloadMb] = useState(14);
  const [desktopShortcut, setDesktopShortcut] = useState(true);
  const [startMenuShortcut, setStartMenuShortcut] = useState(true);
  const [launchAfter, setLaunchAfter] = useState(true);
  const [autoRegion, setAutoRegion] = useState(true);
  const [cleanData, setCleanData] = useState(false);

  const [installing, setInstalling] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState('');
  const [installError, setInstallError] = useState<string | null>(null);

  const palette = useMemo(() => getDarkPalette(paletteId), [paletteId]);
  const t = palette.tokens;
  const c = COPY[lang];

  useEffect(() => {
    if (!isTauri()) return;
    invoke<InstallInfo>('get_default_install_info')
      .then((info) => {
        if (info.defaultPath) setInstallPath(info.defaultPath);
        if (typeof info.freeGb === 'number') setFreeGb(info.freeGb);
        if (typeof info.payloadMb === 'number') setPayloadMb(info.payloadMb);
      })
      .catch(() => {});

    let unlisten: (() => void) | undefined;
    listen<ProgressPayload>('installer:progress', (ev) => {
      const p = ev.payload;
      setProgress(Math.max(0, Math.min(100, p.percent)));
      setStageText(p.stage || '');
      if (p.error) {
        setInstallError(p.error);
        setInstalling(false);
      }
      if (p.done) {
        setInstalling(false);
        setInstalled(true);
      }
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleSelectPalette = (id: DarkPaletteId, ev: React.MouseEvent) => {
    if (id === paletteId) return;
    const next = getDarkPalette(id);
    const origin = getClickOrigin(ev);
    runThemeRevealTransition(
      {
        origin,
        accent: next.tokens.accent,
        accentSoft: next.tokens.accentSoft,
      },
      () => {
        flushSync(() => {
          setPaletteId(id);
        });
      }
    );
  };

  const handlePickFolder = async () => {
    if (!isTauri()) return;
    try {
      const res = await invoke<{ canceled?: boolean; path?: string; freeGb?: number }>('pick_install_folder');
      if (!res.canceled && res.path) {
        setInstallPath(res.path);
        if (typeof res.freeGb === 'number') setFreeGb(res.freeGb);
      }
    } catch {
      // ignore cancel
    }
  };

  const handleDragStart = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest('button, input, select')) return;
    if (isTauri()) {
      invoke('installer_start_drag').catch(() => {});
    }
  };

  const handleStartInstall = async () => {
    setStep(3);
    setInstalling(true);
    setInstalled(false);
    setInstallError(null);
    setProgress(8);
    setStageText(c.installSub);

    if (!isTauri()) {
      const stages = [
        [25, 'Preparando carpeta de destino...'],
        [52, 'Extrayendo binarios de RustNet Browser...'],
        [78, `Aplicando paleta ${palette.name[lang]}...`],
        [94, 'Creando accesos directos de Windows...'],
        [100, c.doneTitle],
      ] as const;
      for (const [pct, txt] of stages) {
        await new Promise((r) => setTimeout(r, 420));
        setProgress(pct);
        setStageText(txt);
      }
      setInstalling(false);
      setInstalled(true);
      return;
    }

    try {
      await invoke('run_install', {
        installDir: installPath,
        lang,
        paletteId,
        desktopShortcut,
        startMenuShortcut,
        autoRegion,
        cleanData,
      });
      if (launchAfter) {
        await new Promise((r) => setTimeout(r, 650));
        await invoke('launch_installed_app', { installDir: installPath });
      }
    } catch (err) {
      setInstallError(String(err));
      setInstalling(false);
    }
  };

  const handleLaunch = () => {
    if (isTauri()) {
      invoke('launch_installed_app', { installDir: installPath }).catch(() => {});
    }
  };

  const stepActiveSub = (i: number) => {
    if (i === 0) return c.stepSubs[0];
    if (i === 1) return c.stepSubs[1];
    if (i === 2) return palette.name[lang];
    return `${payloadMb} MB ${c.required}`;
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden rounded-[18px] border shadow-[0_24px_80px_rgba(0,0,0,0.65)] transition-colors duration-300"
      style={{
        backgroundColor: t.windowBg,
        borderColor: t.borderStrong,
        color: t.textPrimary,
      }}
    >
      {/* Top frameless titlebar */}
      <header
        data-tauri-drag-region
        onMouseDown={handleDragStart}
        className="h-[46px] px-4 flex items-center justify-between border-b shrink-0"
        style={{ backgroundColor: t.titlebarBg, borderColor: t.border }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center border"
            style={{
              backgroundColor: `${t.accent}1A`,
              borderColor: `${t.accent}55`,
              color: t.accent,
            }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13.5px] font-semibold tracking-tight">{c.appTitle}</span>
          <span
            className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border"
            style={{ borderColor: t.borderStrong, color: t.textSecondary, backgroundColor: t.surface }}
          >
            {c.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full border"
            style={{ borderColor: t.borderStrong, color: t.textSecondary, backgroundColor: t.surface }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.success }} />
            <span>{c.badge}</span>
          </div>
          <div className="h-4 w-px" style={{ backgroundColor: t.borderStrong }} />
          <button
            type="button"
            onClick={() => isTauri() && invoke('installer_minimize').catch(() => {})}
            aria-label="Minimizar"
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: t.textSecondary }}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => isTauri() && invoke('installer_close').catch(() => {})}
            aria-label="Cerrar"
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-red-500/20 hover:text-red-400 transition-colors cursor-pointer"
            style={{ color: t.textSecondary }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main split body */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Sidebar Stepper */}
        <aside
          className="w-[248px] shrink-0 p-5 flex flex-col justify-between border-r"
          style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
        >
          <div>
            <h1 className="text-[22px] font-bold tracking-tight leading-tight">RustNet</h1>
            <p className="text-[12.5px] leading-relaxed mt-1.5" style={{ color: t.textMuted }}>
              {c.desc}
            </p>

            <nav className="mt-7 space-y-1.5">
              {c.steps.map((label, idx) => {
                const isDone = idx < step || (idx === 3 && installed);
                const isCurrent = idx === step && !(idx === 3 && installed);
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={installing}
                    onClick={() => {
                      if (idx < 3 || installed) setStep(idx as StepId);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 border transition-all cursor-pointer disabled:cursor-default"
                    style={{
                      backgroundColor: isCurrent ? `${t.accent}18` : 'transparent',
                      borderColor: isCurrent ? `${t.accent}88` : 'transparent',
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 border"
                      style={{
                        backgroundColor: isCurrent ? t.accent : isDone ? `${t.accent}22` : t.surface,
                        borderColor: isCurrent ? t.accent : isDone ? `${t.accent}66` : t.borderStrong,
                        color: isCurrent ? t.onAccent : isDone ? t.accent : t.textMuted,
                      }}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.6]" /> : idx + 1}
                    </span>
                    <span className="min-w-0">
                      <span
                        className="block text-[13px] font-semibold leading-tight"
                        style={{ color: isCurrent || isDone ? t.textPrimary : t.textSecondary }}
                      >
                        {label}
                      </span>
                      <span className="block text-[11px] mt-0.5 truncate" style={{ color: t.textMuted }}>
                        {stepActiveSub(idx)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Destination folder card */}
          <button
            type="button"
            disabled={installing || installed}
            onClick={handlePickFolder}
            className="w-full text-left p-3.5 rounded-xl border transition-colors hover:brightness-110 cursor-pointer disabled:cursor-default"
            style={{ backgroundColor: t.surface, borderColor: t.borderStrong }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium" style={{ color: t.textMuted }}>
                {c.destLabel}
              </span>
              <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: t.accent }} />
            </div>
            <div className="text-[11.5px] font-mono font-semibold mt-1 break-all leading-snug line-clamp-2">
              {installPath}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 text-[11px]" style={{ color: t.textMuted }}>
              <HardDrive className="w-3 h-3" />
              <span>
                {c.freeSpace}: {freeGb.toFixed(1)} GB
              </span>
            </div>
          </button>
        </aside>

        {/* Right content panel */}
        <main className="flex-1 min-w-0 p-6 flex flex-col justify-between overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto rn-installer-scroll pr-1">
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-[24px] font-bold tracking-tight">{c.welcomeTitle}</h2>
                  <p className="text-[13px] mt-1.5 max-w-xl" style={{ color: t.textMuted }}>
                    {c.welcomeSub}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {LANG_OPTIONS.map((opt) => {
                    const active = lang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setLang(opt.code)}
                        className="text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: active ? `${t.accent}14` : t.surface,
                          borderColor: active ? t.accent : t.borderStrong,
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center border"
                            style={{
                              backgroundColor: t.surfaceElevated,
                              borderColor: active ? `${t.accent}66` : t.border,
                              color: active ? t.accent : t.textSecondary,
                            }}
                          >
                            <Globe className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-[14px] font-semibold">{opt.label}</div>
                            <div className="text-[11.5px]" style={{ color: t.textMuted }}>
                              {opt.region}
                            </div>
                          </div>
                        </div>
                        <span
                          className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: active ? t.accent : t.borderStrong,
                            backgroundColor: active ? t.accent : 'transparent',
                            color: t.onAccent,
                          }}
                        >
                          {active && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  className="p-4 rounded-xl border flex items-start gap-3"
                  style={{ backgroundColor: t.surface, borderColor: t.border }}
                >
                  <Sparkles className="w-4 h-4 mt-0.5 shrink-0" style={{ color: t.accent }} />
                  <p className="text-[12.5px] leading-relaxed" style={{ color: t.textSecondary }}>
                    {lang === 'es'
                      ? 'Motor ultraligero Tauri v2 (~10 MB) con WebView2 nativo de Windows, bloqueo de anuncios real, DRM Widevine integrado e importación de claves desde Chrome/Brave/Edge.'
                      : 'Ultra-lightweight Tauri v2 engine (~10 MB) with native Windows WebView2, built-in adblocking, native Widevine DRM, and Chrome/Brave/Edge password import.'}
                  </p>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-[24px] font-bold tracking-tight">{c.compTitle}</h2>
                  <p className="text-[13px] mt-1.5" style={{ color: t.textMuted }}>
                    {c.compSub}
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  {[
                    {
                      key: 'core',
                      title: c.cCore,
                      desc: c.cCoreDesc,
                      checked: true,
                      locked: true,
                      badge: `${payloadMb} MB`,
                      onToggle: () => {},
                    },
                    {
                      key: 'region',
                      title: c.cRegion,
                      desc: c.cRegionDesc,
                      checked: autoRegion,
                      locked: false,
                      badge: 'IP',
                      onToggle: () => setAutoRegion((v) => !v),
                    },
                    {
                      key: 'desktop',
                      title: c.cDesktop,
                      desc: c.cDesktopDesc,
                      checked: desktopShortcut,
                      locked: false,
                      badge: '.lnk',
                      onToggle: () => setDesktopShortcut((v) => !v),
                    },
                    {
                      key: 'start',
                      title: c.cStart,
                      desc: c.cStartDesc,
                      checked: startMenuShortcut,
                      locked: false,
                      badge: 'Win',
                      onToggle: () => setStartMenuShortcut((v) => !v),
                    },
                    {
                      key: 'launch',
                      title: c.cLaunch,
                      desc: c.cLaunchDesc,
                      checked: launchAfter,
                      locked: false,
                      badge: 'Auto',
                      onToggle: () => setLaunchAfter((v) => !v),
                    },
                    {
                      key: 'clean',
                      title: c.cClean,
                      desc: c.cCleanDesc,
                      checked: cleanData,
                      locked: false,
                      badge: 'Reset',
                      onToggle: () => setCleanData((v) => !v),
                    },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => !item.locked && item.onToggle()}
                      className="w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: item.checked ? `${t.accent}10` : t.surface,
                        borderColor: item.checked ? `${t.accent}66` : t.border,
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: item.checked ? t.accent : 'transparent',
                            borderColor: item.checked ? t.accent : t.borderStrong,
                            color: t.onAccent,
                          }}
                        >
                          {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <div>
                          <div className="text-[13.5px] font-semibold leading-tight">{item.title}</div>
                          <div className="text-[11.5px] mt-0.5" style={{ color: t.textMuted }}>
                            {item.desc}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[11px] font-mono px-2 py-0.5 rounded-md border shrink-0"
                        style={{
                          borderColor: t.borderStrong,
                          backgroundColor: t.surfaceElevated,
                          color: item.locked ? t.accent : t.textSecondary,
                        }}
                      >
                        {item.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[24px] font-bold tracking-tight leading-tight">{c.themeTitle}</h2>
                    <p className="text-[12.5px] mt-1" style={{ color: t.textMuted }}>
                      {c.themeSub}
                    </p>
                  </div>
                  <span
                    className="text-[11.5px] font-semibold px-3 py-1 rounded-full border whitespace-nowrap shrink-0 mt-1"
                    style={{
                      backgroundColor: t.surface,
                      borderColor: t.borderStrong,
                      color: t.textSecondary,
                    }}
                  >
                    {c.active}: {palette.name[lang].split('&')[0].trim()}
                  </span>
                </div>

                {/* 2x2 Palette Cards matching the reference mockup */}
                <div className="grid grid-cols-2 gap-3.5">
                  {DARK_PALETTES.map((pal) => {
                    const active = pal.id === paletteId;
                    const pt = pal.tokens;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={(ev) => handleSelectPalette(pal.id, ev)}
                        aria-pressed={active}
                        className="text-left p-3.5 rounded-2xl border transition-all duration-150 hover:-translate-y-0.5 cursor-pointer flex flex-col gap-2"
                        style={{
                          backgroundColor: pt.windowBg,
                          borderColor: active ? pt.accent : pt.borderStrong,
                          boxShadow: active ? `0 0 0 1px ${pt.accent}` : undefined,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[13.5px] font-bold leading-tight" style={{ color: pt.textPrimary }}>
                              {pal.name[lang]}
                            </div>
                            <span
                              className="inline-block mt-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full border"
                              style={{
                                backgroundColor: pt.surface,
                                borderColor: `${pt.accent}44`,
                                color: pt.accentSoft,
                              }}
                            >
                              {pal.styleLabel[lang]}
                            </span>
                          </div>
                          <span
                            className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: active ? pt.accent : 'transparent',
                              borderColor: active ? pt.accent : pt.borderStrong,
                              color: pt.onAccent,
                            }}
                          >
                            {active && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </div>

                        <p className="text-[11px] leading-snug line-clamp-2" style={{ color: pt.textMuted }}>
                          {pal.description[lang]}
                        </p>

                        {/* Mini RustNet browser preview inside card */}
                        <div
                          className="rounded-xl p-2.5 border space-y-2"
                          style={{ backgroundColor: pt.sidebarBg, borderColor: pt.border }}
                        >
                          <div className="flex items-center justify-between text-[10px] font-semibold">
                            <span style={{ color: pt.textPrimary }}>RustNet</span>
                            <span style={{ color: pt.accent }}>Shields ON</span>
                          </div>
                          <div
                            className="h-6 px-2 rounded-md flex items-center text-[10px] font-mono truncate border-l-2"
                            style={{
                              backgroundColor: pt.surfaceElevated,
                              borderLeftColor: pt.accent,
                              color: pt.textSecondary,
                            }}
                          >
                            https://rustnet.browser
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                              style={{ backgroundColor: pt.accent, color: pt.onAccent }}
                            >
                              <ShieldCheck className="w-3 h-3" />
                            </span>
                            <div
                              className="flex-1 h-1 rounded-full overflow-hidden"
                              style={{ backgroundColor: pt.borderStrong }}
                            >
                              <div className="h-full w-3/4 rounded-full" style={{ backgroundColor: pt.accent }} />
                            </div>
                          </div>
                        </div>

                        {/* Swatches bar */}
                        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                          {pal.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="h-2.5 rounded-sm border border-white/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Included theme sync pill bar */}
                <div
                  className="px-4 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-[12px]"
                  style={{ backgroundColor: t.surface, borderColor: t.border }}
                >
                  <div className="flex items-center gap-2" style={{ color: t.textSecondary }}>
                    <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: t.accent }} />
                    <span>{c.applyNote}</span>
                  </div>
                  <span className="font-semibold shrink-0" style={{ color: t.accentSoft }}>
                    {c.included}
                  </span>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="h-full flex flex-col justify-center items-center text-center py-6 space-y-5">
                <div
                  className="w-16 h-16 rounded-2xl border flex items-center justify-center"
                  style={{
                    backgroundColor: installed ? `${t.success}1C` : `${t.accent}1A`,
                    borderColor: installed ? `${t.success}66` : `${t.accent}66`,
                    color: installed ? t.success : t.accent,
                  }}
                >
                  {installed ? (
                    <Check className="w-8 h-8 stroke-[2.5]" />
                  ) : (
                    <Laptop className="w-8 h-8" />
                  )}
                </div>

                <div>
                  <h2 className="text-[24px] font-bold tracking-tight">
                    {installed ? c.doneTitle : c.installTitle}
                  </h2>
                  <p className="text-[13px] mt-1.5 max-w-md mx-auto" style={{ color: t.textMuted }}>
                    {installed ? c.doneSub : stageText || c.installSub}
                  </p>
                </div>

                <div className="w-full max-w-md space-y-2">
                  <div
                    className="h-2.5 rounded-full overflow-hidden border"
                    style={{ backgroundColor: t.surface, borderColor: t.borderStrong }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${progress}%`,
                        backgroundColor: installed ? t.success : t.accent,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] font-mono" style={{ color: t.textMuted }}>
                    <span className="truncate pr-2">{installError ? installError : stageText || '0%'}</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                </div>

                {installError && (
                  <div className="px-4 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 text-[12px] max-w-md">
                    {installError}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer actions */}
          <footer
            className="pt-4 mt-4 border-t flex items-center justify-between gap-3 shrink-0"
            style={{ borderColor: t.border }}
          >
            {step > 0 && !installing && !installed ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 0 ? ((s - 1) as StepId) : 0))}
                className="h-9 px-4 rounded-xl border inline-flex items-center gap-2 text-[13px] font-semibold transition-colors hover:brightness-110 cursor-pointer"
                style={{
                  backgroundColor: t.surface,
                  borderColor: t.borderStrong,
                  color: t.textPrimary,
                }}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {c.back}
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              {installed ? (
                <>
                  <button
                    type="button"
                    onClick={() => isTauri() && invoke('installer_close').catch(() => {})}
                    className="h-9 px-4 rounded-xl border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: t.surface,
                      borderColor: t.borderStrong,
                      color: t.textSecondary,
                    }}
                  >
                    {c.close}
                  </button>
                  <button
                    type="button"
                    onClick={handleLaunch}
                    className="h-9 px-5 rounded-xl inline-flex items-center gap-2 text-[13px] font-bold transition-transform active:scale-[0.98] cursor-pointer"
                    style={{ backgroundColor: t.accent, color: t.onAccent }}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {c.launch}
                  </button>
                </>
              ) : step < 2 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => ((s + 1) as StepId))}
                  className="h-9 px-5 rounded-xl inline-flex items-center gap-2 text-[13px] font-bold transition-transform active:scale-[0.98] cursor-pointer"
                  style={{ backgroundColor: t.accent, color: t.onAccent }}
                >
                  {c.next}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : step === 2 ? (
                <button
                  type="button"
                  onClick={handleStartInstall}
                  className="h-9 px-5 rounded-xl inline-flex items-center gap-2 text-[13px] font-bold transition-transform active:scale-[0.98] cursor-pointer"
                  style={{ backgroundColor: t.accent, color: t.onAccent }}
                >
                  <Download className="w-3.5 h-3.5" />
                  {c.install}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={installing}
                  onClick={installError ? handleStartInstall : undefined}
                  className="h-9 px-5 rounded-xl inline-flex items-center gap-2 text-[13px] font-bold opacity-60 cursor-default"
                  style={{ backgroundColor: t.accent, color: t.onAccent }}
                >
                  {installError ? c.install : `${Math.round(progress)}%`}
                </button>
              )}
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
};
