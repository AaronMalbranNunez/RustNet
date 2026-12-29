export type AuditViewportPreset = 'auto' | 375 | 768 | 1280;

export interface AuditElementIssue {
  selector: string;
  label: string;
  detail: string;
}

export interface AuditOverflowIssue extends AuditElementIssue {
  rightPx: number;
  overflowPx: number;
  viewportWidth: number;
}

export interface AuditContrastIssue extends AuditElementIssue {
  ratio: number;
  required: number;
  fg: string;
  bg: string;
}

export interface AuditRuntimeError {
  kind: 'error' | 'unhandledrejection' | 'fetch' | 'xhr';
  message: string;
  source?: string;
  status?: number;
  timestamp: string;
}

export interface AuditNetworkEntry {
  kind: 'fetch' | 'xhr';
  url: string;
  method: string;
  status: number;
  ok: boolean;
  durationMs: number;
  payloadBytes: number;
  error?: string;
  timestamp: string;
}

export interface AuditHeavyResource {
  name: string;
  initiatorType: string;
  sizeBytes: number;
  durationMs: number;
}

export interface AuditStorageEntry {
  key: string;
  sizeBytes: number;
  preview: string;
}

export interface AuditWipMatch {
  token: string;
  snippet: string;
  selector: string;
}

export interface AuditMediaItem {
  kind: 'video' | 'image';
  url: string;
  filename: string;
  format: string;
  source: 'dom' | 'network' | 'performance' | 'iframe' | 'embed' | 'youtube';
  dimensions?: string;
  sizeBytes?: number;
  referer?: string;
  isEmbed?: boolean;
  note?: string;
}

export interface SiteAuditReport {
  url: string;
  title: string;
  timestamp: string;
  viewportPreset: AuditViewportPreset;
  innerWidth: number;
  scrollWidth: number;
  score: number;
  sourceTabId: string;
  isDesktopWeb: boolean;
  broken: {
    buttons: AuditElementIssue[];
    links: AuditElementIssue[];
    images: AuditElementIssue[];
    forms: AuditElementIssue[];
  };
  modals: AuditElementIssue[];
  runtimeErrors: AuditRuntimeError[];
  accessibility: {
    unlabeledInputs: AuditElementIssue[];
    overflow: AuditOverflowIssue[];
    smallText: AuditElementIssue[];
    lowContrast: AuditContrastIssue[];
  };
  network: AuditNetworkEntry[];
  performance: {
    domContentLoadedMs: number;
    loadMs: number;
    domNodes: number;
    blockingHeadScripts: AuditElementIssue[];
    heavyResources: AuditHeavyResource[];
  };
  storage: {
    localStorage: { count: number; totalBytes: number; items: AuditStorageEntry[] };
    sessionStorage: { count: number; totalBytes: number; items: AuditStorageEntry[] };
    cookies: { count: number; totalBytes: number; items: AuditStorageEntry[] };
  };
  seo: {
    title: string;
    titleLength: number;
    titleOk: boolean;
    metaDescription: string;
    hasMetaDescription: boolean;
    h1Count: number;
    h1Texts: string[];
    imagesWithoutAlt: AuditElementIssue[];
    openGraph: {
      title: string;
      description: string;
      image: string;
    };
  };
  wipText: AuditWipMatch[];
  media: {
    videos: AuditMediaItem[];
    images: AuditMediaItem[];
  };
}

export interface OverflowCheckResult {
  ok: boolean;
  width: AuditViewportPreset;
  innerWidth: number;
  scrollWidth: number;
  overflow: AuditOverflowIssue[];
}
