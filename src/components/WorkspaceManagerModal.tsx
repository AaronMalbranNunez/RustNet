import React, { useEffect, useState } from 'react';
import { useBrowser } from '../context/BrowserContext';
import type { WorkspaceItem, WorkspacePurpose } from '../types/powerTools';
import {
  WORKSPACE_COLORS,
  WORKSPACE_ICONS,
  WORKSPACE_PURPOSE_PRESETS,
  getPurposeLabel,
} from '../utils/workspacePresets';

export const WorkspaceManagerModal: React.FC = () => {
  const {
    lang,
    tabs,
    activeTab,
    workspaces,
    activeWorkspaceId,
    workspaceManagerOpen,
    setWorkspaceManagerOpen,
    switchWorkspace,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    moveTabToWorkspace,
  } = useBrowser();

  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState<WorkspacePurpose>('work');
  const [icon, setIcon] = useState('work');
  const [color, setColor] = useState('#3B82F6');
  const [pinnedDefault, setPinnedDefault] = useState(true);
  const [isStartup, setIsStartup] = useState(false);

  const L = {
    en: {
      title: 'Workspaces',
      subtitle: 'Separate windows with independent tabs, just like Zen.',
      newBtn: 'New window',
      active: 'Active',
      open: 'Open',
      startup: 'Startup',
      pinned: 'Pinned',
      tabsCount: (n: number) => `${n} ${n === 1 ? 'tab' : 'tabs'}`,
      moveHere: 'Move tab here',
      pinToggle: 'Pin on launch',
      setStartup: 'Set as startup',
      edit: 'Edit',
      delete: 'Delete',
      createTitle: 'Create workspace',
      editTitle: 'Edit workspace',
      nameLabel: 'Window name',
      namePh: 'e.g. Work, Chill, University...',
      descLabel: 'Usage note (optional)',
      descPh: 'Docs, email, YouTube...',
      purposeLabel: 'Usage preset',
      iconLabel: 'Icon',
      colorLabel: 'Accent color',
      keepPinned: 'Keep open as default (restores tabs on restart)',
      openOnStart: 'Open this window first when RustNet starts',
      cancel: 'Cancel',
      save: 'Save changes',
      create: 'Create & open',
      done: 'Done',
      movingHint: 'Current tab:',
    },
    es: {
      title: 'Ventanas de Trabajo',
      subtitle: 'Espacios separados con sus propias pestañas, al estilo Zen.',
      newBtn: 'Nueva ventana',
      active: 'Activa',
      open: 'Abrir',
      startup: 'Inicio',
      pinned: 'Fijada',
      tabsCount: (n: number) => `${n} ${n === 1 ? 'pestaña' : 'pestañas'}`,
      moveHere: 'Mover pestaña aquí',
      pinToggle: 'Fijar al iniciar',
      setStartup: 'Hacer inicio',
      edit: 'Editar',
      delete: 'Eliminar',
      createTitle: 'Crear ventana de trabajo',
      editTitle: 'Editar ventana',
      nameLabel: 'Nombre de la ventana',
      namePh: 'Ej: Trabajo, Chill, Estudio...',
      descLabel: 'Nota de uso (opcional)',
      descPh: 'Docs, correo, YouTube...',
      purposeLabel: 'Uso predeterminado',
      iconLabel: 'Icono',
      colorLabel: 'Color distintivo',
      keepPinned: 'Mantener abierta como predeterminada (guarda sus pestañas al reiniciar)',
      openOnStart: 'Abrir esta ventana al iniciar RustNet',
      cancel: 'Cancelar',
      save: 'Guardar cambios',
      create: 'Crear y abrir',
      done: 'Listo',
      movingHint: 'Pestaña actual:',
    },
    pt: {
      title: 'Janelas de Trabalho',
      subtitle: 'Espaços separados com suas próprias abas, estilo Zen.',
      newBtn: 'Nova janela',
      active: 'Ativa',
      open: 'Abrir',
      startup: 'Início',
      pinned: 'Fixada',
      tabsCount: (n: number) => `${n} ${n === 1 ? 'aba' : 'abas'}`,
      moveHere: 'Mover aba para cá',
      pinToggle: 'Fixar ao iniciar',
      setStartup: 'Definir início',
      edit: 'Editar',
      delete: 'Excluir',
      createTitle: 'Criar janela de trabalho',
      editTitle: 'Editar janela',
      nameLabel: 'Nome da janela',
      namePh: 'Ex: Trabalho, Chill, Estudo...',
      descLabel: 'Nota de uso (opcional)',
      descPh: 'Docs, e-mail, YouTube...',
      purposeLabel: 'Preset de uso',
      iconLabel: 'Ícone',
      colorLabel: 'Cor de destaque',
      keepPinned: 'Manter aberta como padrão (restaura abas ao reiniciar)',
      openOnStart: 'Abrir esta janela ao iniciar o RustNet',
      cancel: 'Cancelar',
      save: 'Salvar',
      create: 'Criar e abrir',
      done: 'Concluir',
      movingHint: 'Aba atual:',
    },
    fr: {
      title: 'Espaces de travail',
      subtitle: 'Fenêtres séparées avec onglets indépendants, style Zen.',
      newBtn: 'Nouvelle fenêtre',
      active: 'Active',
      open: 'Ouvrir',
      startup: 'Démarrage',
      pinned: 'Épinglée',
      tabsCount: (n: number) => `${n} ${n === 1 ? 'onglet' : 'onglets'}`,
      moveHere: 'Déplacer ici',
      pinToggle: 'Épingler au démarrage',
      setStartup: 'Au démarrage',
      edit: 'Modifier',
      delete: 'Supprimer',
      createTitle: 'Créer un espace',
      editTitle: 'Modifier l’espace',
      nameLabel: 'Nom de la fenêtre',
      namePh: 'Ex: Travail, Détente, Études...',
      descLabel: 'Note d’usage (optionnel)',
      descPh: 'Docs, e-mail, YouTube...',
      purposeLabel: 'Profil d’usage',
      iconLabel: 'Icône',
      colorLabel: 'Couleur',
      keepPinned: 'Garder ouverte par défaut (restaure les onglets au redémarrage)',
      openOnStart: 'Ouvrir cette fenêtre au lancement de RustNet',
      cancel: 'Annuler',
      save: 'Enregistrer',
      create: 'Créer et ouvrir',
      done: 'Terminé',
      movingHint: 'Onglet actif :',
    },
  }[lang];

  useEffect(() => {
    if (!workspaceManagerOpen) return;
    setMode('list');
    setEditingId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWorkspaceManagerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [workspaceManagerOpen, setWorkspaceManagerOpen]);

  if (!workspaceManagerOpen) return null;

  const startCreate = () => {
    const preset = WORKSPACE_PURPOSE_PRESETS[2]; // Study by default for new
    setMode('create');
    setEditingId(null);
    setPurpose(preset.id);
    setName('');
    setDescription('');
    setIcon(preset.icon);
    setColor(preset.color);
    setPinnedDefault(true);
    setIsStartup(false);
  };

  const startEdit = (ws: WorkspaceItem) => {
    setMode('edit');
    setEditingId(ws.id);
    setPurpose(ws.purpose || 'custom');
    setName(ws.name);
    setDescription(ws.description || '');
    setIcon(ws.icon || 'workspaces');
    setColor(ws.color || '#3B82F6');
    setPinnedDefault(ws.pinnedDefault !== false);
    setIsStartup(Boolean(ws.isStartup));
  };

  const handleSelectPreset = (presetId: WorkspacePurpose) => {
    const preset = WORKSPACE_PURPOSE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPurpose(presetId);
    setIcon(preset.icon);
    setColor(preset.color);
    if (mode === 'create' && !name.trim()) {
      setName(preset.defaultName[lang]);
      setDescription(preset.defaultDesc[lang]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fallbackName =
      WORKSPACE_PURPOSE_PRESETS.find((p) => p.id === purpose)?.defaultName[lang] || 'Space';
    const finalName = name.trim() || fallbackName;
    if (mode === 'create') {
      createWorkspace({
        name: finalName,
        purpose,
        description: description.trim() || undefined,
        icon,
        color,
        pinnedDefault: isStartup ? true : pinnedDefault,
        isStartup,
        switchTo: true,
      });
    } else if (mode === 'edit' && editingId) {
      updateWorkspace(editingId, {
        name: finalName,
        purpose,
        description: description.trim() || undefined,
        icon,
        color,
        pinnedDefault: isStartup ? true : pinnedDefault,
        isStartup,
      });
    }
    setMode('list');
    setEditingId(null);
  };

  const defaultWsId = workspaces[0]?.id || 'ws-work';
  const getLiveTabCount = (wsId: string) =>
    tabs.filter((t) => (t.workspaceId || defaultWsId) === wsId).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L.title}
      className="fixed inset-0 z-[72] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) setWorkspaceManagerOpen(false);
      }}
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-light-outline-variant/45 dark:border-dark-outline-variant/70 bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[21px] text-light-primary dark:text-electric-blue"
                aria-hidden="true"
              >
                workspaces
              </span>
              <h2 className="text-[16px] sm:text-[17px] font-bold font-display text-light-on-surface dark:text-dark-on-surface truncate">
                {mode === 'create' ? L.createTitle : mode === 'edit' ? L.editTitle : L.title}
              </h2>
            </div>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {L.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {mode === 'list' && (
              <button
                type="button"
                onClick={startCreate}
                className="h-8 px-3 rounded-lg bg-light-primary dark:bg-electric-blue text-white dark:text-dark-on-primary text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:brightness-105"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                <span>{L.newBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setWorkspaceManagerOpen(false)}
              aria-label={L.done}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {mode === 'list' ? (
            <div className="space-y-3">
              {/* Active tab quick context */}
              {activeTab && workspaces.length > 1 && (
                <div className="px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 flex items-center gap-2 text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">
                    drive_file_move
                  </span>
                  <span className="shrink-0 font-semibold">{L.movingHint}</span>
                  <span className="truncate text-light-on-surface dark:text-dark-on-surface font-medium">
                    {activeTab.title}
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                {workspaces.map((ws) => {
                  const isActive = ws.id === activeWorkspaceId;
                  const count = getLiveTabCount(ws.id);
                  const pinned = ws.pinnedDefault !== false;

                  return (
                    <div
                      key={ws.id}
                      style={{
                        borderColor: isActive ? `${ws.color}99` : undefined,
                      }}
                      className={`p-3.5 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-light-surface-container-low dark:bg-dark-surface-container-high/55 shadow-sm'
                          : 'border-light-outline-variant/50 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container-low/50 hover:border-light-outline-variant dark:hover:border-dark-outline'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                            style={{
                              backgroundColor: `${ws.color}20`,
                              borderColor: `${ws.color}55`,
                              color: ws.color,
                            }}
                          >
                            <span className="material-symbols-outlined text-[21px]" aria-hidden="true">
                              {ws.icon || 'workspaces'}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[14px] font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                                {ws.name}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                style={{
                                  backgroundColor: `${ws.color}18`,
                                  color: ws.color,
                                }}
                              >
                                {getPurposeLabel(ws.purpose, lang)}
                              </span>
                              {ws.isStartup && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                  {L.startup}
                                </span>
                              )}
                              {pinned && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-0.5">
                                  <span className="material-symbols-outlined text-[11px]" aria-hidden="true">push_pin</span>
                                  {L.pinned}
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-0.5">
                              <span className="font-mono font-semibold">{L.tabsCount(count)}</span>
                              {ws.description ? ` · ${ws.description}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isActive ? (
                            <span
                              className="h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                              style={{ backgroundColor: `${ws.color}22`, color: ws.color }}
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check_circle</span>
                              {L.active}
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  switchWorkspace(ws.id);
                                  setWorkspaceManagerOpen(false);
                                }}
                                style={{ backgroundColor: ws.color }}
                                className="h-7 px-2.5 rounded-lg text-white text-[11px] font-semibold cursor-pointer hover:brightness-110"
                              >
                                {L.open}
                              </button>
                              <button
                                type="button"
                                onClick={() => moveTabToWorkspace(activeTab.id, ws.id)}
                                title={L.moveHere}
                                className="h-7 px-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[11px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">drive_file_move</span>
                                <span className="hidden md:inline">{L.moveHere}</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              updateWorkspace(ws.id, {
                                pinnedDefault: !pinned,
                                ...(pinned && ws.isStartup ? { isStartup: false } : {}),
                              })
                            }
                            title={L.pinToggle}
                            aria-label={L.pinToggle}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                              pinned
                                ? 'border-light-primary/40 dark:border-electric-blue/40 bg-light-primary/10 dark:bg-electric-blue/15 text-light-primary dark:text-electric-blue'
                                : 'border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/5 dark:hover:bg-white/10'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">push_pin</span>
                          </button>

                          {!ws.isStartup && (
                            <button
                              type="button"
                              onClick={() => updateWorkspace(ws.id, { isStartup: true, pinnedDefault: true })}
                              title={L.setStartup}
                              aria-label={L.setStartup}
                              className="w-7 h-7 rounded-lg flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">home</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => startEdit(ws)}
                            title={L.edit}
                            aria-label={L.edit}
                            className="w-7 h-7 rounded-lg flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={workspaces.length <= 1}
                            onClick={() => deleteWorkspace(ws.id)}
                            title={L.delete}
                            aria-label={L.delete}
                            className="w-7 h-7 rounded-lg flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500 hover:border-red-500/40 hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Purpose Preset Chips */}
              <div className="space-y-1.5">
                <label className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {L.purposeLabel}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WORKSPACE_PURPOSE_PRESETS.map((p) => {
                    const selected = purpose === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.id)}
                        style={
                          selected
                            ? { backgroundColor: `${p.color}22`, borderColor: p.color, color: p.color }
                            : undefined
                        }
                        className={`h-8 px-2.5 rounded-lg border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? ''
                            : 'border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">{p.icon}</span>
                        <span>{p.labels[lang]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name & Description */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {L.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={L.namePh}
                    maxLength={28}
                    autoFocus
                    className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {L.descLabel}
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={L.descPh}
                    maxLength={48}
                    className="w-full h-9 px-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-electric-blue"
                  />
                </div>
              </div>

              {/* Icon & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {L.iconLabel}
                  </label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {WORKSPACE_ICONS.map((ic) => {
                      const active = icon === ic;
                      return (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setIcon(ic)}
                          style={
                            active
                              ? { backgroundColor: `${color}22`, borderColor: color, color }
                              : undefined
                          }
                          className={`h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                            active
                              ? ''
                              : 'border-light-outline-variant/50 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{ic}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {L.colorLabel}
                  </label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {WORKSPACE_COLORS.map((c) => {
                      const selected = color === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColor(c)}
                          aria-label={c}
                          style={{ backgroundColor: c }}
                          className={`w-8 h-8 rounded-full cursor-pointer transition-transform ${
                            selected ? 'ring-2 ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-surface-container ring-white/80 scale-110' : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Startup / Pinned toggles */}
              <div className="space-y-2 pt-1">
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isStartup ? true : pinnedDefault}
                    disabled={isStartup}
                    onChange={(e) => setPinnedDefault(e.target.checked)}
                    className="mt-0.5 accent-light-primary dark:accent-electric-blue"
                  />
                  <span className="text-[12.5px] text-light-on-surface dark:text-dark-on-surface">
                    {L.keepPinned}
                  </span>
                </label>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isStartup}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsStartup(checked);
                      if (checked) setPinnedDefault(true);
                    }}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <span className="text-[12.5px] text-light-on-surface dark:text-dark-on-surface">
                    {L.openOnStart}
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/60">
                <button
                  type="button"
                  onClick={() => {
                    setMode('list');
                    setEditingId(null);
                  }}
                  className="h-9 px-3.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant text-[12.5px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  {L.cancel}
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: color }}
                  className="h-9 px-4 rounded-lg text-white text-[12.5px] font-semibold cursor-pointer hover:brightness-110"
                >
                  {mode === 'create' ? L.create : L.save}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer (list mode only) */}
        {mode === 'list' && (
          <div className="px-5 py-3 border-t border-light-outline-variant/45 dark:border-dark-outline-variant/70 flex items-center justify-end bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/50">
            <button
              type="button"
              onClick={() => setWorkspaceManagerOpen(false)}
              className="h-8 px-4 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              {L.done}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
