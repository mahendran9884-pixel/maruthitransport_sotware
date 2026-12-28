import { useRef, useState } from 'react';
import { ChevronsRight, Check, Loader2 } from 'lucide-react';

/**
 * Interactive tactile "Slide to Complete ₹500" slider for Driver Orders.
 * Supports both mouse drag and mobile touch swipe via Pointer Events.
 */
export default function SlideToComplete({
  label = 'Slide to complete ₹500',
  onComplete,
  disabled = false,
}) {
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const maxOffsetRef = useRef(0);

  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const THUMB_SIZE = 44;

  function getMaxOffset() {
    if (!trackRef.current) return 200;
    return Math.max(0, trackRef.current.clientWidth - THUMB_SIZE - 8);
  }

  function handlePointerDown(e) {
    if (disabled || submitting || done) return;
    draggingRef.current = true;
    setDragging(true);
    startXRef.current = e.clientX - offset;
    maxOffsetRef.current = getMaxOffset();
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!draggingRef.current) return;
    const raw = e.clientX - startXRef.current;
    const clamped = Math.max(0, Math.min(raw, maxOffsetRef.current));
    setOffset(clamped);
  }

  async function handlePointerUp() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    const max = maxOffsetRef.current;

    if (max > 0 && offset >= max * 0.82) {
      setOffset(max);
      setSubmitting(true);
      try {
        await onComplete?.();
        setDone(true);
        setTimeout(() => {
          setDone(false);
          setOffset(0);
        }, 900);
      } catch {
        setOffset(0);
      } finally {
        setSubmitting(false);
      }
    } else {
      setOffset(0);
    }
  }

  const maxWidth = trackRef.current ? Math.max(1, getMaxOffset()) : 200;
  const progress = done ? 100 : Math.min(100, Math.round((offset / maxWidth) * 100));

  return (
    <div
      ref={trackRef}
      className={`relative h-[52px] w-full select-none overflow-hidden rounded-full border p-1 transition ${
        done
          ? 'border-emerald-500 bg-emerald-500'
          : 'border-amber-300 bg-amber-50'
      } ${disabled ? 'opacity-50' : ''}`}
      style={{ touchAction: 'none' }}
    >
      {/* Progress fill */}
      <div
        className={`absolute inset-y-0 left-0 rounded-full ${
          done ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-400 to-emerald-500'
        } ${dragging ? '' : 'transition-all duration-300'}`}
        style={{ width: offset > 4 || done ? `calc(${offset}px + ${THUMB_SIZE + 8}px)` : '0px', opacity: done ? 1 : 0.35 }}
      />

      {/* Centered Label */}
      <div className="pointer-events-none relative z-10 flex h-full items-center justify-center px-12 text-center">
        <span
          className={`text-sm font-bold tracking-wide transition-opacity ${
            done ? 'text-white' : 'text-amber-900'
          }`}
          style={{ opacity: done ? 1 : Math.max(0.15, 1 - progress / 85) }}
        >
          {done ? 'Completed! +₹500 added' : submitting ? 'Completing load...' : label}
        </span>
      </div>

      {/* Draggable Thumb */}
      <button
        type="button"
        disabled={disabled || submitting}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute left-1 top-1 z-20 flex h-[44px] w-[44px] cursor-grab items-center justify-center rounded-full shadow-md active:cursor-grabbing ${
          done
            ? 'bg-white text-emerald-600'
            : 'bg-amber-600 text-white hover:bg-amber-700'
        } ${dragging ? '' : 'transition-transform duration-300'}`}
        style={{ transform: `translateX(${offset}px)` }}
        aria-label={label}
      >
        {submitting ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : done ? (
          <Check className="h-5 w-5 stroke-[3]" />
        ) : (
          <ChevronsRight className="h-5 w-5" />
        )}
      </button>
    </div>
  );
}
