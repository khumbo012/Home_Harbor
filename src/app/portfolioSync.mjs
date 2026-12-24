import { validatePortfolio } from "./portfolioBoundary.mjs";
export function portfolioSync(userId, save, report) {
  const key = 'hh-pending:' + userId;
  let revision, current, pending, running, stopped, conflict, stored;
  let previous = localStorage.getItem(key);
  const draft = previous && JSON.parse(previous);
  if (previous !== null) validatePortfolio(draft?.snapshot?.data);
  if (draft && (
    !draft.snapshot.profile || typeof draft.snapshot.profile !== 'object' ||
    Array.isArray(draft.snapshot.profile) || typeof draft.snapshot.onboarded !== 'boolean' ||
    (draft.revision !== null && (typeof draft.revision !== 'string' || !draft.revision.trim()))
  )) {
    throw new Error('Cannot read pending changes');
  }

  function status(state) {
    if (!stopped) report(state, stored !== false);
  }

  function persist() {
    try {
      // A second tab may have saved its own copy since this screen loaded.
      if (localStorage.getItem(key) !== previous) {
        conflict = true;
        stored = false;
        return;
      }
      const next = pending ? JSON.stringify({ revision, snapshot: pending }) : null;
      if (next) localStorage.setItem(key, next);
      else localStorage.removeItem(key);
      previous = next;
      stored = true;
    } catch {
      stored = false;
    }
  }

  async function flush() {
    if (stopped || running) return;
    if (conflict) return status('conflict');
    if (!pending) return status(navigator.onLine ? 'saved' : 'offline');
    if (!navigator.onLine) return status('pending');
    running = true;
    status('saving');
    const sent = pending;
    try {
      const updated = await save(userId, sent, revision);
      if (stopped) return;
      if (!updated) {
        conflict = true;
        return status('conflict');
      }
      revision = updated;
      if (pending === sent) pending = null;
      persist();
    } catch {
      return status(navigator.onLine ? 'failed' : 'pending');
    } finally {
      running = false;
    }
    return flush();
  }

  return {
    draft,
    start(snapshot, version) {
      revision = draft ? draft.revision : version;
      pending = draft?.snapshot;
      current = pending || snapshot;
      conflict = Boolean(draft && version !== undefined && revision !== version);
      window.addEventListener('online', flush);
      window.addEventListener('offline', flush);
      flush();
      return current;
    },
    change(snapshot) {
      if (stopped || (current.data === snapshot.data && current.profile === snapshot.profile && current.onboarded === snapshot.onboarded)) return;
      current = pending = snapshot;
      persist();
      flush();
    },
    dirty: () => Boolean(pending || running || conflict),
    retry: flush,
    discard() {
      if (localStorage.getItem(key) === previous) localStorage.removeItem(key);
    },
    stop() {
      stopped = true;
      window.removeEventListener('online', flush);
      window.removeEventListener('offline', flush);
    }
  };
}
