/** Runs one change at a time, in the order asked, so an older one can never land after a newer one. A failure does not stop the next. */
export function turns() {
  let queue: Promise<unknown> = Promise.resolve();
  return (work: () => Promise<void>) => {
    const next = queue.then(work);
    queue = next.catch(() => undefined);
    return next;
  };
}
