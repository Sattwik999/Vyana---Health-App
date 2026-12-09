/**
 * Saves in the background, one write at a time and in order, so the UI can update straight
 * away and quick changes (like saving and unsaving a plan) reach SQLite in the right order.
 */
export function createWriteQueue(label: string) {
  let pending: Promise<void> = Promise.resolve();
  return {
    run(write: () => Promise<void>) {
      pending = pending.then(write).catch((error) => {
        console.warn(`Could not save ${label}`, error);
      });
    },
    /** Resolves once every write queued so far has finished. */
    settled: () => pending,
  };
}
