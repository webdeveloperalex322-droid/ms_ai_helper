import { describe, it, expect, vi } from 'vitest';
import { runTrackedJob, type JobOutcome } from '../job-tracking';

function makeJobs() {
  return {
    create: vi.fn().mockResolvedValue({ id: 'job-1' }),
    markSuccess: vi.fn().mockResolvedValue(undefined),
    markFailed: vi.fn().mockResolvedValue(undefined),
    markPartialFailed: vi.fn().mockResolvedValue(undefined),
  };
}

const info = { jobType: 'rag_index', rn: 'rn-1', br: 'br-1' };

describe('runTrackedJob', () => {
  it('creates a running row and marks success with stats', async () => {
    const jobs = makeJobs();
    const result = await runTrackedJob(
      jobs as any,
      info,
      async () => 42,
      (n) => ({
        status: 'success',
        stats: { n },
      }),
    );

    expect(result).toBe(42);
    expect(jobs.create).toHaveBeenCalledWith({
      jobType: 'rag_index',
      rn: 'rn-1',
      br: 'br-1',
      target: null,
      status: 'running',
    });
    expect(jobs.markSuccess).toHaveBeenCalledWith('job-1', { n: 42 });
  });

  it('maps partial_failed and failed outcomes', async () => {
    const jobs = makeJobs();
    const partial: JobOutcome = { status: 'partial_failed', stats: { a: 1 }, error: 'some' };
    await runTrackedJob(
      jobs as any,
      info,
      async () => 0,
      () => partial,
    );
    expect(jobs.markPartialFailed).toHaveBeenCalledWith('job-1', 'some', { a: 1 });

    const failed: JobOutcome = { status: 'failed', stats: {}, error: 'none' };
    await runTrackedJob(
      jobs as any,
      info,
      async () => 0,
      () => failed,
    );
    expect(jobs.markFailed).toHaveBeenCalledWith('job-1', 'none', {});
  });

  it('marks failed and rethrows when the work throws', async () => {
    const jobs = makeJobs();
    await expect(
      runTrackedJob(
        jobs as any,
        info,
        async () => {
          throw new Error('boom');
        },
        () => ({ status: 'success', stats: {} }),
      ),
    ).rejects.toThrow('boom');
    expect(jobs.markFailed).toHaveBeenCalledWith('job-1', 'boom');
  });

  it('still runs the work when the jobs table is unavailable', async () => {
    const jobs = makeJobs();
    jobs.create.mockRejectedValue(new Error('db down'));
    const warn = vi.fn();
    const work = vi.fn().mockResolvedValue('ok');

    const result = await runTrackedJob(
      jobs as any,
      info,
      work,
      () => ({
        status: 'success',
        stats: {},
      }),
      warn,
    );

    expect(result).toBe('ok');
    expect(work).toHaveBeenCalled();
    expect(jobs.markSuccess).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('db down'));
  });

  it('does not throw when the final update fails', async () => {
    const jobs = makeJobs();
    jobs.markSuccess.mockRejectedValue(new Error('lost'));
    const warn = vi.fn();
    await expect(
      runTrackedJob(
        jobs as any,
        info,
        async () => 1,
        () => ({ status: 'success', stats: {} }),
        warn,
      ),
    ).resolves.toBe(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('lost'));
  });
});
