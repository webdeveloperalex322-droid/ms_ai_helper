/** Shapes shared by the dashboard SQL layer, the builder and the React component. */

export interface DashboardFilters {
  br?: string;
  target?: string;
}

export interface JobRow {
  id: string;
  jobType: string;
  br: string | null;
  target: string | null;
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  stats: Record<string, unknown> | null;
  error: string | null;
}

/** What the SQL layer hands to `buildDashboard`, already narrowed by `target` and `br`. */
export interface RawDashboard {
  now: Date;
  filters: DashboardFilters;
  products: { total: number; active: number };
  positionsByBr: {
    br: string;
    total: number;
    invalid: number;
    unavailable: number;
    indexed: number;
    lastImported: Date | null;
  }[];
  cities: { br: string; name: string; isActive: boolean }[];
  categories: number;
  attributes: { total: number; active: number };
  siteByBr: { br: string; pages: number; chunks: number; fetchedAt: Date | null }[];
  requests24h: { total: number; fallback: number };
  /** Most recent runs, newest first. */
  jobs: JobRow[];
  jobsTotal: number;
  /** Newest run of every job type, whatever its status. */
  lastByType: JobRow[];
  /** Newest successful finish per job type. */
  lastSuccessByType: { jobType: string; finishedAt: Date }[];
  /** All runs of the last 14 days, for the chart. */
  recentRuns: { startedAt: Date; status: string }[];
}

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'muted';

export interface Kpi {
  key: string;
  label: string;
  value: string;
  note: string;
  tone?: Tone;
  bar?: { pct: number; tone: Tone }[];
}

export interface DashboardData {
  generatedAt: string;
  filters: DashboardFilters;
  headline: string;
  alerts: {
    jobId: string;
    jobType: string;
    label: string;
    status: string;
    startedAt: string;
    error: string;
  }[];
  kpis: Kpi[];
  cities: {
    br: string;
    name: string;
    isActive: boolean;
    positions: number;
    invalid: number;
    unavailable: number;
    ragPct: number | null;
    sitePages: number;
    lastImported: string | null;
  }[];
  freshness: {
    jobType: string;
    label: string;
    lastRunAt: string | null;
    lastStatus: string | null;
    lastSuccessAt: string | null;
    tone: Tone;
  }[];
  chart: {
    day: string;
    label: string;
    success: number;
    partial: number;
    failed: number;
    running: number;
  }[];
  history: {
    id: string;
    jobType: string;
    label: string;
    city: string;
    target: string;
    status: string;
    stale: boolean;
    startedAt: string;
    durationMs: number | null;
    summary: string;
    error: string | null;
  }[];
  historyTotal: number;
  cityOptions: { br: string; name: string }[];
  jobTypes: { value: string; label: string }[];
}
