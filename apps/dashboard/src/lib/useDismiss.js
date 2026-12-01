import { useEffect } from 'react'

// Closes an open popover when the viewer clicks outside it or presses Escape.
export function useDismiss(open, ref, close) {
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => { if (ref.current && !ref.current.contains(event.target)) close() }
    const onKey = (event) => { if (event.key === 'Escape') close() }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, ref, close])
}
