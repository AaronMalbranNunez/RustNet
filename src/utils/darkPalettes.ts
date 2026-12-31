import type { LangCode } from '../types/rustnet';

export type DarkPaletteId =
  | 'obsidian-cyan'
  | 'rust-terracotta'
  | 'graphite-emerald'
  | 'phonk-purple';

export interface DarkPaletteSpec {
  id: DarkPaletteId;
  name: Record<LangCode, string>;
  styleLabel: Record<LangCode, string>;
  description: Record<LangCode, string>;
  swatches: [string, string, string, string];
  tokens: {
    backdrop: string;
    windowBg: string;
    sidebarBg: string;
    titlebarBg: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    borderStrong: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentHover: string;
    accentSoft: string;
    onAccent: string;
    success: string;
  };
}

export const DARK_PALETTES: DarkPaletteSpec[] = [
  {
    id: 'obsidian-cyan',
    name: {
      es: 'Obsidiana & Cian Estudio',
      en: 'Obsidian & Studio Cyan',
      pt: 'Obsidiana & Ciano Estúdio',
      fr: 'Obsidienne & Cyan Studio',
    },
    styleLabel: {
      es: 'Cine · Edición · OLED',
      en: 'Cinema · Editing · OLED',
      pt: 'Cinema · Edição · OLED',
      fr: 'Cinéma · Montage · OLED',
    },
    description: {
      es: 'Carbón azulado muy oscuro con pizarra neutra y cian eléctrico.',
      en: 'Deep blue-charcoal canvas, slate surfaces, and electric cyan.',
      pt: 'Carvão azulado profundo com ardósia e ciano elétrico.',
      fr: 'Charbon bleuté très sombre, ardoise et cyan électrique.',
    },
    swatches: ['#090D16', '#131B2B', '#22D3EE', '#7DD3FC'],
    tokens: {
      backdrop: '#05070D',
      windowBg: '#090D16',
      sidebarBg: '#0C111C',
      titlebarBg: '#070A12',
      surface: '#131B2B',
      surfaceElevated: '#1A2438',
      border: '#1F2B40',
      borderStrong: '#2D3E5C',
      textPrimary: '#F1F5F9',
      textSecondary: '#CBD5E1',
      textMuted: '#7E8FA8',
      accent: '#22D3EE',
      accentHover: '#38BDF8',
      accentSoft: '#7DD3FC',
      onAccent: '#041419',
      success: '#34D399',
    },
  },
  {
    id: 'rust-terracotta',
    name: {
      es: 'Óxido Rust & Terracota',
      en: 'Rust Oxide & Terracotta',
      pt: 'Óxido Rust & Terracota',
      fr: 'Oxyde Rust & Terre Cuite',
    },
    styleLabel: {
      es: 'Sobria · Herramienta Nativa',
      en: 'Sober · Native Toolchain',
      pt: 'Sóbria · Ferramenta Nativa',
      fr: 'Sobre · Outil Natif',
    },
    description: {
      es: 'Marrón carbón cálido con tierra oscura, terracota y salmón claro.',
      en: 'Warm coal-brown canvas, dark earth panels, and terracotta.',
      pt: 'Marrom carvão quente, tons terrosos e laranja terracota.',
      fr: 'Brun charbon chaud, surfaces terre et terre cuite.',
    },
    swatches: ['#120D0A', '#201713', '#EA7847', '#FDA481'],
    tokens: {
      backdrop: '#0A0705',
      windowBg: '#120D0A',
      sidebarBg: '#17110D',
      titlebarBg: '#0E0A08',
      surface: '#201713',
      surfaceElevated: '#2B1F19',
      border: '#362720',
      borderStrong: '#4D372E',
      textPrimary: '#F7EFEA',
      textSecondary: '#DFCFC6',
      textMuted: '#A58E82',
      accent: '#EA7847',
      accentHover: '#F08A5D',
      accentSoft: '#FDA481',
      onAccent: '#1C0A03',
      success: '#4ADE80',
    },
  },
  {
    id: 'graphite-emerald',
    name: {
      es: 'Grafito & Esmeralda Pro',
      en: 'Graphite & Pro Emerald',
      pt: 'Grafite & Esmeralda Pro',
      fr: 'Graphite & Émeraude Pro',
    },
    styleLabel: {
      es: 'Consola · Audio · Ingeniería',
      en: 'Console · Audio · Engineering',
      pt: 'Console · Áudio · Engenharia',
      fr: 'Console · Audio · Ingénierie',
    },
    description: {
      es: 'Grafito verdoso profundo con paneles neutros, esmeralda y menta.',
      en: 'Deep green-graphite, neutral dark panels, emerald and mint.',
      pt: 'Grafite esverdeado profundo com esmeralda e menta luminoso.',
      fr: 'Graphite verdâtre profond, émeraude et menthe lumineuse.',
    },
    swatches: ['#0B120F', '#141F1A', '#10B981', '#6EE7B7'],
    tokens: {
      backdrop: '#060A08',
      windowBg: '#0B120F',
      sidebarBg: '#0F1814',
      titlebarBg: '#080E0B',
      surface: '#141F1A',
      surfaceElevated: '#1B2A23',
      border: '#23362D',
      borderStrong: '#324E41',
      textPrimary: '#ECF6F1',
      textSecondary: '#C8DDD3',
      textMuted: '#839E91',
      accent: '#10B981',
      accentHover: '#34D399',
      accentSoft: '#6EE7B7',
      onAccent: '#031A11',
      success: '#6EE7B7',
    },
  },
  {
    id: 'phonk-purple',
    name: {
      es: 'Morado Phonk',
      en: 'Phonk Purple',
      pt: 'Roxo Phonk',
      fr: 'Violet Phonk',
    },
    styleLabel: {
      es: 'Phonk · Dark · Alto Contraste',
      en: 'Phonk · Dark · High Contrast',
      pt: 'Phonk · Dark · Alto Contraste',
      fr: 'Phonk · Dark · Haut Contraste',
    },
    description: {
      es: 'Violeta nocturno profundo, púrpura oscuro, lila neón y magenta.',
      en: 'Deep night violet, dark purple panels, neon lilac and magenta.',
      pt: 'Violeta noturno profundo, roxo escuro, lilás neon e magenta.',
      fr: 'Violet nocturne profond, pourpre sombre, lilas néon et magenta.',
    },
    swatches: ['#0F0A1A', '#1A122C', '#C084FC', '#F472B6'],
    tokens: {
      backdrop: '#07040D',
      windowBg: '#0F0A1A',
      sidebarBg: '#130D21',
      titlebarBg: '#0B0714',
      surface: '#1A122C',
      surfaceElevated: '#23183A',
      border: '#2E204D',
      borderStrong: '#432F6E',
      textPrimary: '#F5F0FF',
      textSecondary: '#D8CCEF',
      textMuted: '#9987BD',
      accent: '#C084FC',
      accentHover: '#D09EFF',
      accentSoft: '#F472B6',
      onAccent: '#18062B',
      success: '#34D399',
    },
  },
];

export function getDarkPalette(id: DarkPaletteId | string | null | undefined): DarkPaletteSpec {
  return DARK_PALETTES.find((p) => p.id === id) || DARK_PALETTES[0];
}

const OVERRIDE_KEYS = [
  '--color-electric-blue',
  '--color-bg-deep-start',
  '--color-bg-deep-end',
  '--color-brand-purple',
  '--color-brand-pink',
  '--color-dark-primary',
  '--color-dark-on-primary',
  '--color-dark-primary-container',
  '--color-dark-on-primary-container',
  '--color-dark-secondary',
  '--color-dark-on-secondary',
  '--color-dark-secondary-container',
  '--color-dark-on-secondary-container',
  '--color-dark-tertiary',
  '--color-dark-background',
  '--color-dark-on-background',
  '--color-dark-surface',
  '--color-dark-surface-container-lowest',
  '--color-dark-surface-container-low',
  '--color-dark-surface-container',
  '--color-dark-surface-container-high',
  '--color-dark-surface-container-highest',
  '--color-dark-on-surface',
  '--color-dark-on-surface-variant',
  '--color-dark-outline',
  '--color-dark-outline-variant',
];

export function applyDarkPaletteToRoot(paletteId: DarkPaletteId, isDark: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!isDark) {
    OVERRIDE_KEYS.forEach((k) => root.style.removeProperty(k));
    root.style.colorScheme = 'light';
    if (document.body) {
      document.body.style.backgroundColor = '';
    }
    return;
  }
  const p = getDarkPalette(paletteId).tokens;
  root.style.colorScheme = 'dark';
  root.style.setProperty('--color-electric-blue', p.accent);
  root.style.setProperty('--color-bg-deep-start', p.windowBg);
  root.style.setProperty('--color-bg-deep-end', p.surface);
  root.style.setProperty('--color-brand-purple', p.accentSoft);
  root.style.setProperty('--color-brand-pink', p.accentHover);
  root.style.setProperty('--color-dark-primary', p.accent);
  root.style.setProperty('--color-dark-on-primary', p.onAccent);
  root.style.setProperty('--color-dark-primary-container', p.surfaceElevated);
  root.style.setProperty('--color-dark-on-primary-container', p.textPrimary);
  root.style.setProperty('--color-dark-secondary', p.accentSoft);
  root.style.setProperty('--color-dark-on-secondary', p.onAccent);
  root.style.setProperty('--color-dark-secondary-container', p.surfaceElevated);
  root.style.setProperty('--color-dark-on-secondary-container', p.textSecondary);
  root.style.setProperty('--color-dark-tertiary', p.accentSoft);
  root.style.setProperty('--color-dark-background', p.windowBg);
  root.style.setProperty('--color-dark-on-background', p.textPrimary);
  root.style.setProperty('--color-dark-surface', p.sidebarBg);
  root.style.setProperty('--color-dark-surface-container-lowest', p.titlebarBg);
  root.style.setProperty('--color-dark-surface-container-low', p.sidebarBg);
  root.style.setProperty('--color-dark-surface-container', p.surface);
  root.style.setProperty('--color-dark-surface-container-high', p.surfaceElevated);
  root.style.setProperty('--color-dark-surface-container-highest', p.borderStrong);
  root.style.setProperty('--color-dark-on-surface', p.textPrimary);
  root.style.setProperty('--color-dark-on-surface-variant', p.textMuted);
  root.style.setProperty('--color-dark-outline', p.borderStrong);
  root.style.setProperty('--color-dark-outline-variant', p.border);
  if (document.body) {
    document.body.style.backgroundColor = p.windowBg;
  }
}
