import { HarborMark } from "./HarborMark";
import { animate, useMotionValue, useReducedMotion, useMotionValueEvent } from "motion/react";
import React from "react";
import { CheckCircle2, CloudOff, LoaderCircle, Building2, CheckSquare, Wrench, Home, Ellipsis } from "lucide-react";
import type { AppProfile, Tab } from "../types";
import { ConfirmationToast, type Notice } from "./home-harbor-ui";

const NAV_ITEMS = [
  { id: "dashboard" as Tab, label: "Today", Icon: Home },
  { id: "properties" as Tab, label: "Properties", Icon: Building2 },
  { id: "repairs" as Tab, label: "Repairs", Icon: Wrench },
  { id: "tasks" as Tab, label: "Tasks", Icon: CheckSquare },
  { id: "more" as Tab, label: "More", Icon: Ellipsis },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "U") + (parts[1]?.[0] || "");
}

function MobileNav({ active, onChange, badge }: { active: Tab; onChange: (tab: Tab) => void; badge: number }) {
  const activeIndex = Math.max(NAV_ITEMS.findIndex(item => item.id === active), 0);
  const position = useMotionValue(activeIndex);
  const indicator = React.useRef<HTMLSpanElement>(null);
  useMotionValueEvent(position, "change", value => {
    if (indicator.current) indicator.current.style.transform = "translateX(" + value * 100 + "%)";
  });
  const reduced = useReducedMotion();
  const gesture = React.useRef<{id:number; start:number; left:number; width:number; dragging:boolean} | null>(null);
  const suppressClick = React.useRef(false);
  function settle(index: number) {
    if (reduced) position.jump(index);
    else animate(position, index, {type:"spring", stiffness:620, damping:46});
  }
  React.useLayoutEffect(() => {
    gesture.current = null;
    settle(activeIndex);
  }, [activeIndex, reduced]);

  function release(event: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    const drag = gesture.current;
    if (!drag || event.pointerId !== drag.id) return;
    gesture.current = null;
    if (!drag.dragging) return;
    suppressClick.current = true;
    const index = cancelled ? activeIndex : Math.round(position.get());
    if (index === activeIndex) settle(index);
    else onChange(NAV_ITEMS[index].id);
  }

  return (
    <nav className="hh-tabs pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:hidden" aria-label="Primary">
      <div className="hh-tab-bar pointer-events-auto mx-auto max-w-md rounded-[1.65rem] border border-border p-1.5 shadow-[var(--hh-shadow-md)]">
        <div className="relative grid touch-pan-y select-none grid-cols-5"
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            suppressClick.current = false;
            const box = event.currentTarget.getBoundingClientRect();
            gesture.current = {id:event.pointerId, start:event.clientX, left:box.left, width:box.width / NAV_ITEMS.length, dragging:false};
          }}
          onPointerMove={event => {
            const drag = gesture.current;
            if (!drag || drag.id !== event.pointerId || !event.buttons) return;
            if (!drag.dragging) {
              if (Math.abs(event.clientX - drag.start) < 5) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.dragging = true;
              position.stop();
            }
            const next = (event.clientX - drag.left) / drag.width - .5;
            position.set(Math.max(0, Math.min(NAV_ITEMS.length - 1, next)));
          }}
          onPointerUp={event => release(event)}
          onPointerCancel={event => release(event, true)}
          onLostPointerCapture={event => { if (event.target === event.currentTarget) release(event,true); }}
          onClickCapture={event => {
            if (event.detail && suppressClick.current) event.stopPropagation();
            suppressClick.current = false;
          }}>
          <span ref={indicator} aria-hidden="true" style={{transform:"translateX(" + position.get() * 100 + "%)"}} className="absolute inset-y-0 left-0 w-1/5 rounded-[1.25rem] bg-secondary"/>
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const activeItem = active === id;
          return (
            <button key={id} onClick={() => onChange(id)} className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[1.2rem] min-w-0 transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hh-primary-border)] ${activeItem ? "text-primary" : "text-muted-foreground hover:text-foreground"}`} aria-current={activeItem ? "page" : undefined}>
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={activeItem ? 2.5 : 1.8} />
                {id === "dashboard" && badge > 0 && <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--hh-urgent)] px-1 text-[9px] font-semibold text-white">{badge > 9 ? "9+" : badge}</span>}
              </span>
              <span className="max-w-full text-[10px] min-[360px]:text-[11px] font-semibold leading-none">{label}</span>
            </button>
          );
        })}
        </div>
      </div>
    </nav>
  );
}

function Sidebar({ active, onChange, badge, profile }: { active: Tab; onChange: (tab: Tab) => void; badge: number; profile: AppProfile }) {
  return (
    <aside className="hidden h-full w-[248px] flex-shrink-0 flex-col border-r border-border bg-[var(--hh-glass)] lg:flex">
      <div className="flex items-center gap-2.5 border-b border-border px-5 py-[18px]">
        <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-[var(--hh-primary)] shadow-[var(--hh-shadow-sm)]"><span className="text-primary-foreground"><HarborMark size={26}/></span></div>
        <span className="text-[15px] font-semibold text-foreground">Home Harbor</span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const activeItem = active === id;
          return (
            <button key={id} onClick={() => onChange(id)} className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-semibold transition-all ${activeItem ? "bg-[var(--hh-primary-soft)] text-[var(--hh-primary)]" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <Icon className="h-4 w-4" />
              <span className="flex-1 text-left">{label}</span>
              {id === "dashboard" && badge > 0 && <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--hh-urgent)] px-1 text-[10px] font-semibold text-white">{badge}</span>}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--hh-primary-soft)] text-[11px] font-semibold uppercase text-[var(--hh-primary)]">{initials(profile.name)}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold leading-tight text-foreground">{profile.name}</p>
            <p className="truncate text-[11px] leading-tight text-muted-foreground">{profile.portfolioName}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function AppShell({ pageKey, active, onChange, badge, profile, cloudStatus, children, beforeContent, overlay, notice }: { pageKey?: string; active: Tab; onChange: (tab: Tab) => void; badge: number; profile: AppProfile; cloudStatus: string; children: React.ReactNode; beforeContent?: React.ReactNode; overlay?: React.ReactNode; notice: Notice | null }) {
  const current = active === "settings" || active === "documents" || active === "tenants" ? "more" : active;
  const scroll = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[pageKey]);
  const previous = React.useRef(active);
  const index = (tab: Tab) => NAV_ITEMS.findIndex(item => item.id === tab);
  const SyncIcon = cloudStatus === "Saving…" ? LoaderCircle : cloudStatus === "Cloud synced" ? CheckCircle2 : CloudOff;
  React.useLayoutEffect(() => {
    const direction = Math.sign(index(active) - index(previous.current));
    previous.current = active;
    if (!scroll.current || !direction) return;
    scroll.current.scrollTop = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const page = scroll.current.lastElementChild;
    const animation = page?.animate?.([
      {opacity:.65, transform: "translateX(" + direction * 10 + "px)"},
      {opacity:1, transform:"translateX(0)"}
    ], {duration:190, easing:"cubic-bezier(.2,0,0,1)"});
    return () => animation?.cancel();
  }, [active]);
  return (
    <div className="hh-shell flex h-[100dvh] overflow-hidden bg-transparent pt-[env(safe-area-inset-top)]">
      <Sidebar active={current} onChange={onChange} badge={badge} profile={profile} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <main ref={scroll} className="hh-scroll flex-1 overflow-x-hidden overflow-y-auto">
          <div role="status" data-synced={cloudStatus==="Cloud synced"} className="border-b border-border bg-[var(--hh-glass)] px-4 py-2 text-center text-[11px] font-semibold text-muted-foreground lg:text-left">
            <span key={cloudStatus} className="hh-sync inline-flex items-center gap-1.5 align-middle"><SyncIcon aria-hidden="true" size={14} className={SyncIcon === LoaderCircle ? "motion-safe:animate-spin" : ""}/>{cloudStatus}</span>
          </div>
          {beforeContent}
          {children}
        </main>
        <MobileNav active={current} onChange={onChange} badge={badge} />
      </div>
      {overlay}
      <ConfirmationToast notice={notice} />
    </div>
  );
}
