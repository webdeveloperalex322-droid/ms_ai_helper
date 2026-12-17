export interface HedgeOptions {
  /** Start a second attempt if the first has not answered by then. */
  hedgeAfterMs: number;
  /** Give up on both after this long. */
  timeoutMs: number;
}

/**
 * Runs `attempt`, and once more if it is slow or fails; the first success wins. Meant for short
 * idempotent requests, where an occasional duplicate costs less than a guest waiting 20 seconds.
 */
export function hedged<T>(
  attempt: (isSecond: boolean) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let launched = 0;
    let failed = 0;

    const settle = (finish: () => void) => {
      clearTimeout(hedgeTimer);
      clearTimeout(deadline);
      finish();
    };
    const launch = () => {
      launched += 1;
      attempt(launched === 2).then(
        (value) => settle(() => resolve(value)),
        (error) => {
          failed += 1;
          if (launched === 1) {
            clearTimeout(hedgeTimer);
            launch();
          } else if (failed === 2) {
            settle(() => reject(error));
          }
        },
      );
    };

    const hedgeTimer = setTimeout(() => {
      if (launched === 1) launch();
    }, options.hedgeAfterMs);
    const deadline = setTimeout(
      () => settle(() => reject(new Error('LLM timeout'))),
      options.timeoutMs,
    );
    launch();
  });
}
