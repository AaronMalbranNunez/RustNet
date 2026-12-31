import type { WorkspacePurpose } from '../types/powerTools';
import type { LangCode } from '../types/rustnet';

export interface WorkspacePurposePreset {
  id: WorkspacePurpose;
  icon: string;
  color: string;
  labels: Record<LangCode, string>;
  defaultName: Record<LangCode, string>;
  defaultDesc: Record<LangCode, string>;
}

export const WORKSPACE_PURPOSE_PRESETS: WorkspacePurposePreset[] = [
  {
    id: 'work',
    icon: 'work',
    color: '#3B82F6',
    labels: { en: 'Work', es: 'Trabajo', pt: 'Trabalho', fr: 'Travail' },
    defaultName: { en: 'Work', es: 'Trabajo', pt: 'Trabalho', fr: 'Travail' },
    defaultDesc: {
      en: 'Productivity, docs & email',
      es: 'Productividad, docs y correo',
      pt: 'Produtividade, docs e e-mail',
      fr: 'Productivité, docs et e-mail',
    },
  },
  {
    id: 'chill',
    icon: 'weekend',
    color: '#A855F7',
    labels: { en: 'Chill', es: 'Chill', pt: 'Chill', fr: 'Détente' },
    defaultName: { en: 'Chill', es: 'Chill', pt: 'Chill', fr: 'Détente' },
    defaultDesc: {
      en: 'Streaming, music & leisure',
      es: 'Streaming, música y ocio',
      pt: 'Streaming, música e lazer',
      fr: 'Streaming, musique et loisirs',
    },
  },
  {
    id: 'study',
    icon: 'school',
    color: '#10B981',
    labels: { en: 'Study', es: 'Estudio', pt: 'Estudo', fr: 'Études' },
    defaultName: { en: 'Study', es: 'Estudio', pt: 'Estudo', fr: 'Études' },
    defaultDesc: {
      en: 'Research, courses & notes',
      es: 'Investigación, cursos y notas',
      pt: 'Pesquisa, cursos e notas',
      fr: 'Recherche, cours et notes',
    },
  },
  {
    id: 'dev',
    icon: 'code',
    color: '#06B6D4',
    labels: { en: 'Dev', es: 'Dev', pt: 'Dev', fr: 'Dev' },
    defaultName: { en: 'Dev', es: 'Dev', pt: 'Dev', fr: 'Dev' },
    defaultDesc: {
      en: 'Repos, docs & localhost',
      es: 'Repos, docs y localhost',
      pt: 'Repos, docs e localhost',
      fr: 'Dépôts, docs et localhost',
    },
  },
  {
    id: 'gaming',
    icon: 'sports_esports',
    color: '#EF4444',
    labels: { en: 'Gaming', es: 'Gaming', pt: 'Gaming', fr: 'Gaming' },
    defaultName: { en: 'Gaming', es: 'Gaming', pt: 'Gaming', fr: 'Gaming' },
    defaultDesc: {
      en: 'Streams, guides & stores',
      es: 'Streams, guías y tiendas',
      pt: 'Streams, guias e lojas',
      fr: 'Streams, guides et boutiques',
    },
  },
  {
    id: 'personal',
    icon: 'home',
    color: '#F59E0B',
    labels: { en: 'Personal', es: 'Personal', pt: 'Pessoal', fr: 'Personnel' },
    defaultName: { en: 'Personal', es: 'Personal', pt: 'Pessoal', fr: 'Personnel' },
    defaultDesc: {
      en: 'Banking, shopping & daily',
      es: 'Compras, banco y uso diario',
      pt: 'Compras, banco e dia a dia',
      fr: 'Banque, achats et quotidien',
    },
  },
  {
    id: 'custom',
    icon: 'star',
    color: '#EC4899',
    labels: { en: 'Custom', es: 'Otro', pt: 'Outro', fr: 'Autre' },
    defaultName: { en: 'Space', es: 'Espacio', pt: 'Espaço', fr: 'Espace' },
    defaultDesc: {
      en: 'Custom workflow window',
      es: 'Ventana personalizada',
      pt: 'Janela personalizada',
      fr: 'Fenêtre personnalisée',
    },
  },
];

export const WORKSPACE_ICONS = [
  'work',
  'weekend',
  'school',
  'code',
  'sports_esports',
  'home',
  'rocket_launch',
  'music_note',
  'movie',
  'shopping_bag',
  'menu_book',
  'star',
];

export const WORKSPACE_COLORS = [
  '#3B82F6',
  '#A855F7',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
];

export function getPurposeLabel(purpose: WorkspacePurpose | undefined, lang: LangCode): string {
  const found = WORKSPACE_PURPOSE_PRESETS.find((p) => p.id === purpose) || WORKSPACE_PURPOSE_PRESETS[6];
  return found.labels[lang] || found.labels.en;
}
