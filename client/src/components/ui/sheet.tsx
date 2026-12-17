import { useRef, useState, type ComponentProps, type PointerEvent } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'

// A bottom sheet on Radix Dialog (the phone's room menu): it slides up from the bottom edge with a
// grab bar on top; focus trap, Escape and a tap outside close it, and so does pulling the grab bar
// down. Controlled: the caller owns `open`, and closes it when told it was pulled.
const Sheet = DialogPrimitive.Root
const SheetTitle = DialogPrimitive.Title
const SheetDescription = DialogPrimitive.Description

// how far the sheet must be pulled down to close (px)
const PULL = 80

function SheetContent({
  className,
  children,
  onPulled,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { onPulled: () => void }) {
  const [pull, setPull] = useState(0)
  const start = useRef<number | null>(null)
  const down = (e: PointerEvent) => {
    start.current = e.clientY
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {} // a pointer the browser does not know (a synthetic one): the drag still works without
  }
  const move = (e: PointerEvent) => start.current !== null && setPull(Math.max(0, e.clientY - start.current))
  const up = () => {
    if (start.current === null) return
    start.current = null
    if (pull > PULL) onPulled()
    setPull(0)
  }
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[1400] animate-fade bg-black/50" />
      <DialogPrimitive.Content
        className={cn(
          'fixed inset-x-0 bottom-0 z-[1400] mx-auto flex max-h-[85dvh] w-full max-w-[560px] animate-sheet flex-col rounded-t-2xl bg-background-secondary pb-3 shadow-elevation-high outline-hidden',
          className,
        )}
        style={pull ? { transform: `translateY(${pull}px)`, transition: 'none' } : undefined}
        {...props}
      >
        <div
          className="flex shrink-0 touch-none justify-center pt-2 pb-1"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-hidden
        >
          <span className="h-1.5 w-10 rounded-full bg-background-accent" />
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export { Sheet, SheetContent, SheetTitle, SheetDescription }
