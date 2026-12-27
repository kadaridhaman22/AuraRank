/**
 * Races a promise against a deadline so hung network or OAuth calls fail with
 * an actionable message instead of leaving spinners stuck indefinitely.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMessage: string,
  timeoutMs: number = 15000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(timeoutMessage));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}
