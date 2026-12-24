import { useEffect, useRef } from 'react';

// Scope async work to the current property/request/link, including Strict Mode cleanup.
export function useRepairScope(key: string) {
  const ref = useRef({ key, active: true, pending: false, revision: 0 });
  if (ref.current.key !== key) ref.current = { key, active: true, pending: false, revision: 0 };
  const scope = ref.current;
  useEffect(() => {
    scope.active = true;
    return () => { scope.active = false; scope.revision++; };
  }, [scope]);
  return scope;
}
