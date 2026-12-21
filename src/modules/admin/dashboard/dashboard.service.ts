import { Inject, Injectable } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import { buildDashboard } from './dashboard.builder';
import type { DashboardData, DashboardFilters, JobRow, RawDashboard } from './dashboard.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGET = /^[A-Z_]{1,16}$/;
const HISTORY_LIMIT = 50;

/** Drops query values that are not a uuid / target code, so junk never reaches SQL. */
export function sanitizeFilters(query: Record<string, unknown> | undefined): DashboardFilters {
  const br = typeof query?.br === 'string' && UUID.test(query.br) ? query.br : undefined;
  const target =
    typeof query?.target === 'string' && TARGET.test(query.target) ? query.target : undefined;
  return { br, target };
}

/**
 * Timestamps are `timestamp without time zone` holding UTC wall time (drizzle
 * writes them that way and reads them back with a +00 suffix). node-pg would
 * parse them as server-local time, so every column is read `AT TIME ZONE 'UTC'`
 * and every "since" bound is compared against UTC now.
 */
const utc = (column: string) => sql.raw(`(${column} AT TIME ZONE 'UTC')`);
const UTC_NOW = sql.raw(`(now() AT TIME ZONE 'UTC')`);
const JOB_COLUMNS = sql.raw(
  `id, job_type, br, target, status, stats, error,
   (started_at AT TIME ZONE 'UTC') AS started_at, (finished_at AT TIME ZONE 'UTC') AS finished_at`,
);

const n = (v: unknown) => Number(v ?? 0);
const d = (v: unknown) => (v ? new Date(v as string) : null);

/**
 * Aggregates for the admin home page. A handful of grouped queries — the
 * dashboard is opened by a few operators, so it is computed on each request
 * rather than cached.
 */
@Injectable()
export class AdminDashboardService {
  constructor(@Inject(DATABASE_TOKEN) private readonly db: DrizzleDB) {}

  async getDashboard(filters: DashboardFilters): Promise<DashboardData> {
    return buildDashboard(await this.load(filters));
  }

  private async rows(query: SQL): Promise<Record<string, unknown>[]> {
    const result = await this.db.execute(query);
    return result.rows as Record<string, unknown>[];
  }

  async load(filters: DashboardFilters): Promise<RawDashboard> {
    const cpTarget = filters.target ? sql`AND cp.target = ${filters.target}` : sql``;
    const catTarget = filters.target ? sql`AND target = ${filters.target}` : sql``;
    const catBr = filters.br ? sql`AND br = ${filters.br}` : sql``;
    const logScope = sql`${filters.br ? sql`AND br = ${filters.br}` : sql``} ${
      filters.target ? sql`AND target = ${filters.target}` : sql``
    }`;
    const jobBr = filters.br ? sql`WHERE (br = ${filters.br} OR br IS NULL)` : sql``;

    const [
      products,
      positions,
      cities,
      categories,
      attributes,
      site,
      requests,
      jobs,
      jobsTotal,
      lastByType,
      lastSuccess,
      recent,
    ] = await Promise.all([
      this.rows(sql`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS active
        FROM products`),
      // Coverage is counted the way rag:index-all decides what to index:
      // a 'main' chunk for the same product / br / target with a ready embedding.
      // The ready set is grouped first so Postgres reads product_chunks once and
      // hash-joins; a plain LEFT JOIN made it pick ~20k random index lookups
      // into the wide chunks heap, which took minutes on a cold disk.
      this.rows(sql`
        SELECT cp.br,
               count(*)::int AS total,
               count(*) FILTER (WHERE NOT cp.is_valid)::int AS invalid,
               count(*) FILTER (WHERE NOT cp.is_available)::int AS unavailable,
               count(r.product_id)::int AS indexed,
               max(${utc('cp.imported_at')}) AS last_imported
        FROM city_products cp
        LEFT JOIN (
          SELECT product_id, br, target FROM product_chunks
          WHERE chunk_type = 'main' AND embedding_status = 'ready'
          GROUP BY product_id, br, target
        ) r ON r.product_id = cp.product_id AND r.br = cp.br AND r.target = cp.target
        WHERE TRUE ${cpTarget}
        GROUP BY cp.br`),
      this.rows(sql`SELECT br, name, is_active FROM cities`),
      this.rows(sql`
        SELECT count(DISTINCT category_id)::int AS total
        FROM categories WHERE is_active ${catBr} ${catTarget}`),
      this.rows(sql`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS active
        FROM product_attributes`),
      this.rows(sql`
        SELECT sp.br,
               count(DISTINCT sp.id)::int AS pages,
               count(c.id)::int AS chunks,
               max(${utc('sp.fetched_at')}) AS fetched_at
        FROM site_pages sp
        LEFT JOIN site_page_chunks c ON c.page_id = sp.id
        WHERE sp.is_active
        GROUP BY sp.br`),
      this.rows(sql`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE fallback_used)::int AS fallback
        FROM ai_logs
        WHERE created_at > ${UTC_NOW} - interval '24 hours' ${logScope}`),
      this.rows(sql`
        SELECT ${JOB_COLUMNS} FROM import_jobs ${jobBr}
        ORDER BY started_at DESC LIMIT ${HISTORY_LIMIT}`),
      this.rows(sql`SELECT count(*)::int AS total FROM import_jobs ${jobBr}`),
      this.rows(sql`
        SELECT DISTINCT ON (job_type) ${JOB_COLUMNS} FROM import_jobs
        ORDER BY job_type, started_at DESC`),
      this.rows(sql`
        SELECT job_type, max(${utc('finished_at')}) AS finished_at FROM import_jobs
        WHERE status = 'success' AND finished_at IS NOT NULL
        GROUP BY job_type`),
      this.rows(sql`
        SELECT ${utc('started_at')} AS started_at, status FROM import_jobs
        WHERE started_at > ${UTC_NOW} - interval '15 days'`),
    ]);

    return {
      now: new Date(),
      filters,
      products: { total: n(products[0]?.total), active: n(products[0]?.active) },
      positionsByBr: positions.map((r) => ({
        br: String(r.br),
        total: n(r.total),
        invalid: n(r.invalid),
        unavailable: n(r.unavailable),
        indexed: n(r.indexed),
        lastImported: d(r.last_imported),
      })),
      cities: cities.map((r) => ({
        br: String(r.br),
        name: String(r.name),
        isActive: Boolean(r.is_active),
      })),
      categories: n(categories[0]?.total),
      attributes: { total: n(attributes[0]?.total), active: n(attributes[0]?.active) },
      siteByBr: site.map((r) => ({
        br: String(r.br),
        pages: n(r.pages),
        chunks: n(r.chunks),
        fetchedAt: d(r.fetched_at),
      })),
      requests24h: { total: n(requests[0]?.total), fallback: n(requests[0]?.fallback) },
      jobs: jobs.map(toJob),
      jobsTotal: n(jobsTotal[0]?.total),
      lastByType: lastByType.map(toJob),
      lastSuccessByType: lastSuccess.map((r) => ({
        jobType: String(r.job_type),
        finishedAt: d(r.finished_at)!,
      })),
      recentRuns: recent.map((r) => ({ startedAt: d(r.started_at)!, status: String(r.status) })),
    };
  }
}

function toJob(r: Record<string, unknown>): JobRow {
  return {
    id: String(r.id),
    jobType: String(r.job_type),
    br: (r.br as string) ?? null,
    target: (r.target as string) ?? null,
    status: String(r.status),
    startedAt: d(r.started_at)!,
    finishedAt: d(r.finished_at),
    stats: (r.stats as Record<string, unknown>) ?? null,
    error: (r.error as string) ?? null,
  };
}
