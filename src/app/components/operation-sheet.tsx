import React, { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { Button } from "./home-harbor-ui";

const settle = {type: "spring", stiffness: 540, damping: 44} as const;

export function OperationSheet({title, close, busy = false, children}: {
  title: string; close: () => void; busy?: boolean; children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const controls = useDragControls();
  const y = useMotionValue(0);
  const dirty = useRef(false);
  const origin = useRef(document.activeElement);
  const panel = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState(false);
  const desktop = window.matchMedia("(min-width: 640px)").matches;
  const rest = () => animate(y, 0, reduced ? {duration: 0} : settle);
  function dismiss() {
    if (busy || confirm) return;
    if (!dirty.current) return close();
    rest();
    setConfirm(true);
  }
  const hidden = reduced ? {opacity: 0} : desktop ? {opacity: 0, scale: 0.97} : {y: "100%"};
  return <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
    <Dialog.Portal>
      <Dialog.Overlay asChild>
        <motion.div className="hh-scrim fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced ? 0 : .16}}>
          <Dialog.Content asChild aria-describedby={undefined}
            onOpenAutoFocus={event => { event.preventDefault(); panel.current?.focus({preventScroll:true}); }}
            onCloseAutoFocus={event => {
              event.preventDefault();
              if (origin.current instanceof HTMLElement && origin.current.isConnected) origin.current.focus({preventScroll:true});
            }}
            onEscapeKeyDown={event => { if (confirm) { event.preventDefault(); setConfirm(false); } }}>
            <motion.div ref={panel} tabIndex={-1} className="hh-sheet relative flex w-full flex-col overflow-hidden bg-popover shadow-[var(--hh-shadow-md)] sm:max-w-lg"
              onKeyDown={event => {
                // Focus can reach the panel before the dialog's document listener is attached.
                if (event.key === "Escape" && !event.defaultPrevented && event.target === panel.current) {
                  event.preventDefault();
                  dismiss();
                }
              }}
              initial={hidden} animate={{opacity:1, scale:1, y:0}} exit={hidden}
              transition={reduced ? {duration:0} : {...settle, opacity:{duration:.16}}}
              style={{y}} drag="y" dragListener={false} dragControls={controls} dragMomentum={false}
              dragConstraints={{top:0}} dragElastic={{top:.08,bottom:1}}
              onDragEnd={(_, info) => {
                const height = panel.current?.offsetHeight || 400;
                if (!busy && !confirm && info.offset.y > 12 && y.get() + info.velocity.y * .16 > height * .32) dismiss();
                else rest();
              }}>
              <Dialog.Title className="sr-only">{title}</Dialog.Title>
              <div className="flex min-h-12 items-center justify-end px-3 sm:hidden">
                <div aria-hidden="true" className="absolute inset-x-14 top-0 flex h-12 touch-none select-none items-center justify-center"
                  onPointerDown={event => { if (!busy && !confirm) controls.start(event); }}>
                  <span className="h-1.5 w-10 rounded-full bg-muted-foreground/40" />
                </div>
              </div>
              <button type="button" aria-label="Close" disabled={busy || confirm} onClick={dismiss}
                className="absolute right-2 top-0.5 z-10 grid size-11 place-items-center rounded-full text-muted-foreground sm:top-2">
                <span className="rounded-full bg-muted p-1.5"><X size={16}/></span>
              </button>
              <div className="hh-sheet-body min-h-0 overflow-y-auto overscroll-contain px-4 sm:pt-5"
                onChangeCapture={() => {dirty.current=true;}}>
                {children}
              </div>
              {confirm && <Dialog.Root open onOpenChange={setConfirm}>
                <Dialog.Portal>
                  <Dialog.Overlay className="hh-scrim fixed inset-0 z-[70] grid place-items-center p-5">
                    <Dialog.Content aria-describedby={undefined} className="w-full max-w-sm space-y-4 rounded-2xl bg-popover p-5 shadow-[var(--hh-shadow-md)]">
                      <Dialog.Title className="text-lg font-semibold">Discard unsaved changes?</Dialog.Title>
                      <Button className="w-full" onClick={() => setConfirm(false)}>Keep editing</Button>
                      <Button className="w-full" variant="danger" onClick={close}>Discard changes</Button>
                    </Dialog.Content>
                  </Dialog.Overlay>
                </Dialog.Portal>
              </Dialog.Root>}
            </motion.div>
          </Dialog.Content>
        </motion.div>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>;
}
