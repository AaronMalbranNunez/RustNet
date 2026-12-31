import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { LangCode } from '../types/rustnet';
import { getDesktopBridge } from '../utils/desktopBridge';
import { DARK_PALETTES, getDarkPalette, type DarkPaletteId } from '../utils/darkPalettes';

type StepIndex = 0 | 1 | 2 | 3;

interface ComponentOption {
  id: string;
  sizeMb: number;
  required?: boolean;
  labels: Record<LangCode, { name: string; desc: string }>;
}

const LANG_OPTIONS: Array<{ code: LangCode; label: string; locale: string }> = [
  { code: 'es', label: 'Español', locale: 'es-ES' },
  { code: 'en', label: 'English', locale: 'en-US' },
  { code: 'pt', label: 'Português', locale: 'pt-BR' },
  { code: 'fr', label: 'Français', locale: 'fr-FR' },
];

const INSTALL_COMPONENTS: ComponentOption[] = [
  {
    id: 'core',
    sizeMb: 96,
    required: true,
    labels: {
      es: { name: 'Núcleo RustNet & Escudos', desc: 'Motor Chromium endurecido con bloqueo de rastreadores y huella.' },
      en: { name: 'RustNet Core & Shields', desc: 'Hardened Chromium engine with tracker and fingerprint blocking.' },
      pt: { name: 'Núcleo RustNet & Escudos', desc: 'Motor Chromium endurecido com bloqueio de rastreadores.' },
      fr: { name: 'Cœur RustNet & Boucliers', desc: 'Moteur Chromium renforcé avec blocage de traqueurs.' },
    },
  },
  {
    id: 'turbo',
    sizeMb: 18,
    labels: {
      es: { name: 'Descargas Turbo 4x & Media', desc: 'Segmentación paralela y selector de calidad para video.' },
      en: { name: 'Turbo Downloads 4x & Media', desc: 'Parallel chunking and video stream quality selector.' },
      pt: { name: 'Downloads Turbo 4x & Mídia', desc: 'Segmentação paralela e seletor de qualidade de vídeo.' },
      fr: { name: 'Téléchargements Turbo 4x', desc: 'Segmentation parallèle et sélecteur de qualité vidéo.' },
    },
  },
  {
    id: 'doh',
    sizeMb: 14,
    labels: {
      es: { name: 'DNS-over-HTTPS & Consola Pro', desc: 'Resolución cifrada Cloudflare/Quad9, monitor de red y DevTools.' },
      en: { name: 'DNS-over-HTTPS & Pro Console', desc: 'Encrypted Cloudflare/Quad9 DNS, network monitor, and DevTools.' },
      pt: { name: 'DNS-over-HTTPS & Console Pro', desc: 'Resolução cifrada Cloudflare/Quad9 e monitor de rede.' },
      fr: { name: 'DNS-over-HTTPS & Console Pro', desc: 'DNS chiffré Cloudflare/Quad9 et moniteur réseau.' },
    },
  },
  {
    id: 'drm',
    sizeMb: 14,
    labels: {
      es: { name: 'Módulo Widevine CDM', desc: 'Compatibilidad de reproducción cifrada para streaming oficial.' },
      en: { name: 'Widevine CDM Module', desc: 'Encrypted media playback support for official streaming.' },
      pt: { name: 'Módulo Widevine CDM', desc: 'Compatibilidade de reprodução cifrada para streaming.' },
      fr: { name: 'Module Widevine CDM', desc: 'Lecture chiffrée pour les plateformes de streaming.' },
    },
  },
];

const COPY: Record<
  LangCode,
  {
    productDesc: string;
    techStatus: string;
    minimize: string;
    close: string;
    steps: [string, string, string, string];
    destLabel: string;
    spaceFree: string;
    requiredLabel: string;
    welcomeTitle: string;
    welcomeSub: string;
    compTitle: string;
    compSub: string;
    requiredTag: string;
    themeTitle: string;
    themeSub: string;
    activeTag: string;
    installTitle: string;
    installSub: string;
    installingLine: string;
    readyLine: string;
    backBtn: string;
    nextBtn: string;
    installBtn: string;
    launchBtn: string;
  }
> = {
  es: {
    productDesc: 'Navegador privado de escritorio sin telemetría, escudos nativos y consola técnica integrada.',
    techStatus: 'SHA-256 verificado · x64',
    minimize: 'Minimizar',
    close: 'Cerrar',
    steps: ['Bienvenida', 'Componentes', 'Tema Visual', 'Instalación'],
    destLabel: 'Carpeta de destino',
    spaceFree: '84.6 GB disponibles',
    requiredLabel: 'requeridos',
    welcomeTitle: 'Bienvenida e idioma de interfaz',
    welcomeSub: 'Configura el idioma inicial de RustNet antes de preparar los módulos de estudio.',
    compTitle: 'Componentes de instalación',
    compSub: 'Selecciona los módulos locales incluidos en el paquete de escritorio.',
    requiredTag: 'Requerido',
    themeTitle: 'Elige tu tema oscuro de estudio',
    themeSub: 'Selecciona una paleta para personalizar la interfaz. Todo el instalador se adapta en tiempo real.',
    activeTag: 'Seleccionado',
    installTitle: 'Instalando RustNet Browser',
    installSub: 'Aplicando la paleta visual y verificando módulos locales sin telemetría.',
    installingLine: 'Desplegando binarios y perfil visual...',
    readyLine: 'Instalación completada. Listo para iniciar.',
    backBtn: 'Atrás',
    nextBtn: 'Continuar',
    installBtn: 'Instalar',
    launchBtn: 'Abrir RustNet',
  },
  en: {
    productDesc: 'Zero-telemetry desktop private browser with native shields and an integrated studio console.',
    techStatus: 'SHA-256 verified · x64',
    minimize: 'Minimize',
    close: 'Close',
    steps: ['Welcome', 'Components', 'Visual Theme', 'Installation'],
    destLabel: 'Destination folder',
    spaceFree: '84.6 GB available',
    requiredLabel: 'required',
    welcomeTitle: 'Welcome & interface language',
    welcomeSub: 'Choose the display language for RustNet before deploying local studio modules.',
    compTitle: 'Installation components',
    compSub: 'Review the local modules bundled with your desktop installation.',
    requiredTag: 'Required',
    themeTitle: 'Choose your studio dark theme',
    themeSub: 'Select a palette to configure the workspace. The installer updates live as you preview.',
    activeTag: 'Selected',
    installTitle: 'Installing RustNet Browser',
    installSub: 'Applying your selected color palette and verifying zero-telemetry modules.',
    installingLine: 'Deploying binaries and visual tokens...',
    readyLine: 'Installation complete. Ready to launch.',
    backBtn: 'Back',
    nextBtn: 'Continue',
    installBtn: 'Install',
    launchBtn: 'Launch RustNet',
  },
  pt: {
    productDesc: 'Navegador privado de desktop sem telemetria, escudos nativos e console técnico integrado.',
    techStatus: 'SHA-256 verificado · x64',
    minimize: 'Minimizar',
    close: 'Fechar',
    steps: ['Boas-vindas', 'Componentes', 'Tema Visual', 'Instalação'],
    destLabel: 'Pasta de destino',
    spaceFree: '84.6 GB disponíveis',
    requiredLabel: 'necessários',
    welcomeTitle: 'Boas-vindas e idioma',
    welcomeSub: 'Escolha o idioma inicial do RustNet antes de preparar os módulos locais.',
    compTitle: 'Componentes da instalação',
    compSub: 'Selecione os módulos locais incluídos no pacote de desktop.',
    requiredTag: 'Obrigatório',
    themeTitle: 'Escolha seu tema escuro de estúdio',
    themeSub: 'Selecione uma paleta para personalizar a interface. O instalador muda em tempo real.',
    activeTag: 'Selecionado',
    installTitle: 'Instalando o RustNet Browser',
    installSub: 'Aplicando a paleta selecionada e verificando os módulos sem telemetria.',
    installingLine: 'Implantando binários e tema visual...',
    readyLine: 'Instalação concluída. Pronto para iniciar.',
    backBtn: 'Voltar',
    nextBtn: 'Continuar',
    installBtn: 'Instalar',
    launchBtn: 'Abrir RustNet',
  },
  fr: {
    productDesc: 'Navigateur privé de bureau sans télémétrie avec boucliers natifs et console studio intégrée.',
    techStatus: 'SHA-256 vérifié · x64',
    minimize: 'Réduire',
    close: 'Fermer',
    steps: ['Bienvenue', 'Composants', 'Thème Visuel', 'Installation'],
    destLabel: 'Dossier de destination',
    spaceFree: '84.6 Go disponibles',
    requiredLabel: 'requis',
    welcomeTitle: 'Bienvenue et langue',
    welcomeSub: 'Choisissez la langue d’affichage de RustNet avant de préparer les modules.',
    compTitle: 'Composants d’installation',
    compSub: 'Sélectionnez les modules locaux inclus dans l’installation bureau.',
    requiredTag: 'Requis',
    themeTitle: 'Choisissez votre thème sombre studio',
    themeSub: 'Sélectionnez une palette de couleurs. L’installateur s’adapte en temps réel.',
    activeTag: 'Sélectionné',
    installTitle: 'Installation de RustNet Browser',
    installSub: 'Application du thème et vérification des modules locaux sans télémétrie.',
    installingLine: 'Déploiement des binaires et du thème...',
    readyLine: 'Installation terminée. Prêt à démarrer.',
    backBtn: 'Retour',
    nextBtn: 'Continuer',
    installBtn: 'Installer',
    launchBtn: 'Lancer RustNet',
  },
};

export const SetupInstaller: React.FC = () => {
  const { lang, setLang, darkPalette, setDarkPalette, completeSetup, showToast } = useBrowser();
  const [selectedLang, setSelectedLang] = useState<LangCode>(lang);
  const [activeStep, setActiveStep] = useState<StepIndex>(2); // Starts on "Tema Visual"
  const [enabledComponents, setEnabledComponents] = useState<Record<string, boolean>>({
    core: true,
    turbo: true,
    doh: true,
    drm: true,
  });
  const [installProgress, setInstallProgress] = useState<number>(0);

  const palette = getDarkPalette(darkPalette);
  const tk = palette.tokens;
  const copy = COPY[selectedLang] || COPY.es;

  const totalSizeMb = INSTALL_COMPONENTS.reduce(
    (sum, item) => sum + (item.required || enabledComponents[item.id] ? item.sizeMb : 0),
    0
  );

  const isDesktopEnv = Boolean(getDesktopBridge());
  const installPath = isDesktopEnv ? 'C:\\Program Files\\RustNet' : '~/Applications/RustNet';

  // Run quick deterministic progress bar when entering step 3 (Instalación)
  useEffect(() => {
    if (activeStep !== 3) {
      setInstallProgress(0);
      return;
    }
    setInstallProgress(18);
    const t1 = window.setTimeout(() => setInstallProgress(58), 220);
    const t2 = window.setTimeout(() => setInstallProgress(88), 480);
    const t3 = window.setTimeout(() => setInstallProgress(100), 760);
    const t4 = window.setTimeout(() => {
      completeSetup(selectedLang, darkPalette);
    }, 1050);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [activeStep, completeSetup, darkPalette, selectedLang]);

  const handlePaletteSelect = (id: DarkPaletteId, ev?: React.MouseEvent) => {
    setDarkPalette(id, ev);
  };

  const handleLangSelect = (code: LangCode) => {
    setSelectedLang(code);
    setLang(code);
  };

  const handleBack = () => {
    if (activeStep === 3) {
      setActiveStep(2);
      return;
    }
    if (activeStep > 0) {
      setActiveStep((prev) => (prev - 1) as StepIndex);
    } else {
      completeSetup(selectedLang, darkPalette);
    }
  };

  const handlePrimaryAction = () => {
    if (activeStep < 2) {
      setActiveStep((prev) => (prev + 1) as StepIndex);
      return;
    }
    if (activeStep === 2) {
      setActiveStep(3);
      return;
    }
    completeSetup(selectedLang, darkPalette);
  };

  const handleMinimize = () => {
    const bridge = getDesktopBridge();
    if (bridge) bridge.minimizeWindow();
    else showToast(copy.minimize);
  };

  const handleClose = () => {
    const bridge = getDesktopBridge();
    if (bridge) {
      bridge.closeWindow();
    } else {
      completeSetup(selectedLang, darkPalette);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`RustNet Setup — ${copy.steps[activeStep]}`}
      style={{ backgroundColor: tk.backdrop, color: tk.textPrimary }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 overflow-y-auto transition-colors duration-200"
    >
      {/* Studio Desktop Installer Window */}
      <div
        style={{
          backgroundColor: tk.windowBg,
          borderColor: tk.border,
          boxShadow: '0 32px 90px -24px rgba(0, 0, 0, 0.9)',
        }}
        className="w-full max-w-[1000px] rounded-[16px] border overflow-hidden flex flex-col transition-colors duration-200 my-auto"
      >
        {/* TITLE BAR */}
        <div
          style={{
            backgroundColor: tk.titlebarBg,
            borderColor: tk.border,
          }}
          className="h-[46px] px-4 flex items-center justify-between gap-4 border-b transition-colors duration-200 shrink-0"
        >
          {/* Left: Logo + App Name + Version Tag */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              style={{
                backgroundColor: `${tk.accent}1A`,
                borderColor: `${tk.accent}45`,
                color: tk.accent,
              }}
              className="w-7 h-7 rounded-[7px] border flex items-center justify-center shrink-0 transition-colors duration-200"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2.5L20 6.5V12.5C20 17.2 16.6 20.8 12 22C7.4 20.8 4 17.2 4 12.5V6.5L12 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="2.7" fill="currentColor" />
              </svg>
            </div>
            <span
              style={{ color: tk.textPrimary }}
              className="text-[13.5px] font-semibold tracking-tight whitespace-nowrap"
            >
              RustNet
            </span>
            <span style={{ color: tk.textMuted }} aria-hidden="true">
              ·
            </span>
            <span
              style={{ color: tk.textMuted }}
              className="text-[11.5px] font-mono tabular-nums whitespace-nowrap"
            >
              v2.4.0-x64
            </span>
          </div>

          {/* Right: Technical status indicator + Native Minimize & Close buttons */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              style={{ color: tk.textMuted }}
              className="hidden sm:flex items-center gap-1.5 text-[11.5px] font-mono tabular-nums whitespace-nowrap"
            >
              <span
                className="material-symbols-outlined text-[14px]"
                style={{ color: tk.success }}
                aria-hidden="true"
              >
                verified_user
              </span>
              <span>{copy.techStatus}</span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleMinimize}
                aria-label={copy.minimize}
                title={copy.minimize}
                style={{ color: tk.textMuted }}
                className="w-7 h-7 rounded-[7px] flex items-center justify-center hover:bg-white/[0.06] hover:text-white transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  remove
                </span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                aria-label={copy.close}
                title={copy.close}
                style={{ color: tk.textMuted }}
                className="w-7 h-7 rounded-[7px] flex items-center justify-center hover:bg-red-500/20 hover:text-red-400 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* BODY: Left Sidebar + Main Content */}
        <div className="flex flex-col md:flex-row min-h-[540px]">
          {/* LEFT SIDEBAR */}
          <aside
            style={{
              backgroundColor: tk.sidebarBg,
              borderColor: tk.border,
            }}
            className="w-full md:w-[272px] shrink-0 border-b md:border-b-0 md:border-r p-5 flex flex-col justify-between gap-6 transition-colors duration-200"
          >
            <div className="space-y-6">
              {/* Product brief description */}
              <div className="space-y-1.5">
                <div
                  style={{ color: tk.textPrimary }}
                  className="text-[13px] font-semibold tracking-tight"
                >
                  RustNet Desktop Studio
                </div>
                <p
                  style={{ color: tk.textMuted }}
                  className="text-[12px] leading-[1.55]"
                >
                  {copy.productDesc}
                </p>
              </div>

              {/* Vertical Assistant Step List */}
              <nav aria-label="Pasos de instalación" className="space-y-1">
                {copy.steps.map((label, idx) => {
                  const stepIdx = idx as StepIndex;
                  const isCompleted = idx < activeStep;
                  const isCurrent = idx === activeStep;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        if (activeStep !== 3 || idx < 3) setActiveStep(stepIdx);
                      }}
                      aria-current={isCurrent ? 'step' : undefined}
                      style={{
                        backgroundColor: isCurrent ? tk.surface : 'transparent',
                        borderColor: isCurrent ? tk.borderStrong : 'transparent',
                      }}
                      className="w-full px-3 py-2.5 rounded-[10px] border flex items-center gap-3 text-left transition-colors duration-150 cursor-pointer hover:bg-white/[0.03]"
                    >
                      <span
                        style={{
                          backgroundColor: isCompleted
                            ? `${tk.success}1F`
                            : isCurrent
                            ? tk.accent
                            : 'transparent',
                          borderColor: isCompleted
                            ? `${tk.success}66`
                            : isCurrent
                            ? tk.accent
                            : tk.borderStrong,
                          color: isCompleted
                            ? tk.success
                            : isCurrent
                            ? tk.onAccent
                            : tk.textMuted,
                        }}
                        className="w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-mono font-semibold tabular-nums shrink-0 transition-colors"
                      >
                        {isCompleted ? (
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            check
                          </span>
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          style={{
                            color: isCurrent
                              ? tk.textPrimary
                              : isCompleted
                              ? tk.textSecondary
                              : tk.textMuted,
                          }}
                          className="block text-[13px] font-medium truncate"
                        >
                          {label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Target Folder & Disk Space Card */}
            <div
              style={{
                backgroundColor: tk.surface,
                borderColor: tk.border,
              }}
              className="p-3.5 rounded-[11px] border space-y-2 transition-colors duration-200"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{ color: tk.textMuted }}
                  className="text-[11px] font-medium"
                >
                  {copy.destLabel}
                </span>
                <span
                  className="material-symbols-outlined text-[15px]"
                  style={{ color: tk.accentSoft }}
                  aria-hidden="true"
                >
                  folder
                </span>
              </div>
              <div
                style={{ color: tk.textPrimary }}
                className="text-[12px] font-mono truncate"
                title={installPath}
              >
                {installPath}
              </div>
              <div
                style={{ color: tk.textMuted, borderColor: tk.border }}
                className="pt-2 border-t flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums"
              >
                <span>
                  {totalSizeMb} MB {copy.requiredLabel}
                </span>
                <span style={{ color: tk.textSecondary }}>{copy.spaceFree}</span>
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT AREA */}
          <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col justify-between">
            {/* STEP 0: Bienvenida (Language Selection) */}
            {activeStep === 0 && (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <h1
                    style={{ color: tk.textPrimary }}
                    className="text-[22px] font-semibold tracking-tight text-balance"
                  >
                    {copy.welcomeTitle}
                  </h1>
                  <p style={{ color: tk.textMuted }} className="text-[13.5px] leading-relaxed max-w-2xl">
                    {copy.welcomeSub}
                  </p>
                </div>

                <div
                  role="radiogroup"
                  aria-label={copy.welcomeTitle}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {LANG_OPTIONS.map((opt) => {
                    const active = selectedLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleLangSelect(opt.code)}
                        style={{
                          backgroundColor: active ? tk.surfaceElevated : tk.surface,
                          borderColor: active ? tk.accent : tk.border,
                        }}
                        className="h-[68px] px-4 rounded-[12px] border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div style={{ color: tk.textPrimary }} className="text-[14px] font-semibold">
                            {opt.label}
                          </div>
                          <div style={{ color: tk.textMuted }} className="text-[11.5px] font-mono mt-0.5">
                            {opt.locale}
                          </div>
                        </div>
                        <span
                          style={{
                            borderColor: active ? tk.accent : tk.borderStrong,
                            backgroundColor: active ? tk.accent : 'transparent',
                          }}
                          className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          {active && (
                            <span
                              style={{ backgroundColor: tk.onAccent }}
                              className="w-1.5 h-1.5 rounded-full"
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 1: Componentes */}
            {activeStep === 1 && (
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <h1
                    style={{ color: tk.textPrimary }}
                    className="text-[22px] font-semibold tracking-tight text-balance"
                  >
                    {copy.compTitle}
                  </h1>
                  <p style={{ color: tk.textMuted }} className="text-[13.5px] leading-relaxed max-w-2xl">
                    {copy.compSub}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {INSTALL_COMPONENTS.map((comp) => {
                    const checked = comp.required || Boolean(enabledComponents[comp.id]);
                    const txt = comp.labels[selectedLang] || comp.labels.es;
                    return (
                      <label
                        key={comp.id}
                        style={{
                          backgroundColor: tk.surface,
                          borderColor: checked ? tk.borderStrong : tk.border,
                        }}
                        className={`p-3.5 rounded-[12px] border flex items-center justify-between gap-4 transition-colors ${
                          comp.required ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={comp.required}
                            onChange={(e) =>
                              setEnabledComponents((prev) => ({
                                ...prev,
                                [comp.id]: e.target.checked,
                              }))
                            }
                            style={{ accentColor: tk.accent }}
                            className="mt-1 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span style={{ color: tk.textPrimary }} className="text-[13.5px] font-semibold">
                                {txt.name}
                              </span>
                              {comp.required && (
                                <span style={{ color: tk.accentSoft }} className="text-[11px] font-mono">
                                  · {copy.requiredTag}
                                </span>
                              )}
                            </div>
                            <p style={{ color: tk.textMuted }} className="text-[12px] mt-0.5 leading-snug">
                              {txt.desc}
                            </p>
                          </div>
                        </div>
                        <span
                          style={{ color: tk.textSecondary }}
                          className="text-[12px] font-mono tabular-nums shrink-0"
                        >
                          {comp.sizeMb} MB
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2 (ACTIVE DEFAULT): Tema Visual */}
            {activeStep === 2 && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <h1
                    style={{ color: tk.textPrimary }}
                    className="text-[22px] font-semibold tracking-tight text-balance"
                  >
                    {copy.themeTitle}
                  </h1>
                  <p style={{ color: tk.textMuted }} className="text-[13.5px] leading-relaxed max-w-2xl">
                    {copy.themeSub}
                  </p>
                </div>

                {/* Parallel Selectable Dark Palette Cards */}
                <div
                  role="radiogroup"
                  aria-label={copy.themeTitle}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                >
                  {DARK_PALETTES.map((item) => {
                    const isSelected = darkPalette === item.id;
                    const p = item.tokens;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={(e) => handlePaletteSelect(item.id, e)}
                        style={{
                          backgroundColor: isSelected ? tk.surfaceElevated : tk.surface,
                          borderColor: isSelected ? p.accent : tk.border,
                          boxShadow: isSelected ? `0 0 0 1px ${p.accent}44` : 'none',
                        }}
                        className="p-4 rounded-[12px] border text-left flex flex-col gap-3 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.985] cursor-pointer group"
                      >
                        {/* Header: Title + Style label */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div
                              style={{ color: tk.textPrimary }}
                              className="text-[14px] font-semibold leading-snug truncate"
                            >
                              {item.name[selectedLang]}
                            </div>
                            <div
                              style={{ color: isSelected ? p.accentSoft : tk.textMuted }}
                              className="text-[11.5px] font-medium mt-0.5 truncate"
                            >
                              {item.styleLabel[selectedLang]}
                            </div>
                          </div>

                          <span
                            style={{
                              borderColor: isSelected ? p.accent : tk.borderStrong,
                              backgroundColor: isSelected ? p.accent : 'transparent',
                              color: p.onAccent,
                            }}
                            className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors"
                            aria-hidden="true"
                          >
                            {isSelected && (
                              <span className="material-symbols-outlined text-[13px] font-bold">
                                check
                              </span>
                            )}
                          </span>
                        </div>

                        {/* Mini UI Preview */}
                        <div
                          style={{
                            backgroundColor: p.windowBg,
                            borderColor: p.border,
                          }}
                          className="h-[78px] rounded-[8px] border overflow-hidden flex flex-col shrink-0"
                          aria-hidden="true"
                        >
                          {/* Mini Titlebar */}
                          <div
                            style={{
                              backgroundColor: p.titlebarBg,
                              borderColor: p.border,
                            }}
                            className="h-[18px] px-2 border-b flex items-center justify-between"
                          >
                            <div className="flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.borderStrong }} />
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.borderStrong }} />
                              <span className="w-8 h-1.5 rounded-sm ml-1" style={{ backgroundColor: p.surfaceElevated }} />
                            </div>
                            <span className="w-5 h-1.5 rounded-sm" style={{ backgroundColor: p.accentSoft, opacity: 0.7 }} />
                          </div>

                          {/* Mini Body: Mini Sidebar + Mini Workspace */}
                          <div className="flex-1 flex min-h-0">
                            <div
                              style={{
                                backgroundColor: p.sidebarBg,
                                borderColor: p.border,
                              }}
                              className="w-[30%] border-r p-1.5 flex flex-col justify-between"
                            >
                              <div className="space-y-1">
                                <div className="h-1.5 w-full rounded-sm" style={{ backgroundColor: p.accent, opacity: 0.85 }} />
                                <div className="h-1.5 w-3/4 rounded-sm" style={{ backgroundColor: p.surfaceElevated }} />
                                <div className="h-1.5 w-5/6 rounded-sm" style={{ backgroundColor: p.surfaceElevated }} />
                              </div>
                              <div className="h-1.5 w-2/3 rounded-sm" style={{ backgroundColor: p.borderStrong }} />
                            </div>
                            <div className="flex-1 p-2 flex flex-col justify-between">
                              <div className="flex items-center gap-1.5">
                                <div className="h-3 flex-1 rounded-sm" style={{ backgroundColor: p.surface }} />
                                <div className="h-3 w-7 rounded-sm" style={{ backgroundColor: p.accent }} />
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                <div className="h-5 rounded-sm" style={{ backgroundColor: p.surface }} />
                                <div className="h-5 rounded-sm" style={{ backgroundColor: p.surfaceElevated }} />
                                <div className="h-5 rounded-sm" style={{ backgroundColor: p.surface }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Short Description + 4 Color Swatches */}
                        <div className="flex flex-col gap-2.5 mt-auto">
                          <p
                            style={{ color: tk.textMuted }}
                            className="text-[12px] leading-[1.4] line-clamp-2"
                          >
                            {item.description[selectedLang]}
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5" aria-hidden="true">
                              {item.swatches.map((hex) => (
                                <span
                                  key={hex}
                                  title={hex}
                                  style={{
                                    backgroundColor: hex,
                                    borderColor: 'rgba(255,255,255,0.14)',
                                  }}
                                  className="w-5 h-5 rounded-[5px] border"
                                />
                              ))}
                            </div>
                            <span
                              style={{ color: isSelected ? p.accent : tk.textMuted }}
                              className="text-[11px] font-mono tabular-nums"
                            >
                              {isSelected ? copy.activeTag : item.swatches[2]}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 3: Instalación */}
            {activeStep === 3 && (
              <div className="my-auto py-8 max-w-lg space-y-5">
                <div className="space-y-1.5">
                  <h1
                    style={{ color: tk.textPrimary }}
                    className="text-[22px] font-semibold tracking-tight"
                  >
                    {copy.installTitle}
                  </h1>
                  <p style={{ color: tk.textMuted }} className="text-[13.5px] leading-relaxed">
                    {copy.installSub}
                  </p>
                </div>

                <div
                  style={{
                    backgroundColor: tk.surface,
                    borderColor: tk.border,
                  }}
                  className="p-4 rounded-[12px] border space-y-3"
                >
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span style={{ color: tk.textSecondary }}>
                      {installProgress >= 100 ? copy.readyLine : copy.installingLine}
                    </span>
                    <span
                      style={{ color: tk.accent }}
                      className="font-mono font-semibold tabular-nums"
                    >
                      {installProgress}%
                    </span>
                  </div>
                  <div
                    style={{ backgroundColor: tk.windowBg }}
                    className="h-2 w-full rounded-full overflow-hidden"
                  >
                    <div
                      style={{
                        width: `${installProgress}%`,
                        backgroundColor: tk.accent,
                      }}
                      className="h-full rounded-full transition-all duration-200"
                    />
                  </div>
                  <div
                    style={{ color: tk.textMuted }}
                    className="flex items-center justify-between text-[11.5px] font-mono"
                  >
                    <span>{palette.name[selectedLang]}</span>
                    <span>{totalSizeMb} MB</span>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* WINDOW FOOTER */}
        <footer
          style={{
            backgroundColor: tk.titlebarBg,
            borderColor: tk.border,
          }}
          className="h-[62px] px-5 sm:px-6 border-t flex items-center justify-between gap-4 transition-colors duration-200 shrink-0"
        >
          <button
            type="button"
            onClick={handleBack}
            style={{
              backgroundColor: tk.surface,
              borderColor: tk.borderStrong,
              color: tk.textPrimary,
            }}
            className="h-9 px-4 rounded-[9px] border text-[13px] font-medium hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {copy.backBtn}
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <span
              style={{ color: tk.textMuted }}
              className="hidden sm:inline text-[12px] font-mono whitespace-nowrap"
            >
              {palette.name[selectedLang]}
            </span>
            <button
              type="button"
              onClick={handlePrimaryAction}
              style={{
                backgroundColor: tk.accent,
                color: tk.onAccent,
              }}
              className="h-9 px-5 rounded-[9px] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {activeStep < 2
                  ? copy.nextBtn
                  : activeStep === 2
                  ? copy.installBtn
                  : copy.launchBtn}
              </span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
