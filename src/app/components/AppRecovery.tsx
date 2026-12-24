import React, { Component, useEffect, useState } from 'react';

export class AppRecovery extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground"><section className="max-w-sm space-y-4"><h1 className="text-xl font-semibold">Home Harbor couldn’t open this screen.</h1><p className="text-sm text-muted-foreground">Reload to try again. Your saved account data will not be deleted.</p><button className="min-h-11 rounded-lg bg-primary px-5 text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring" onClick={() => window.location.reload()}>Reload Home Harbor</button></section></main>;
  }
}
export function ConnectionNotice() {
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return offline ? <div role="status" className="sticky top-0 z-[60] border-b border-border bg-background px-4 py-3 text-sm text-foreground">Your device is offline. Cloud updates and uploads require a connection.</div> : null;
}
