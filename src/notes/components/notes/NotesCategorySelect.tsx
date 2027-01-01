import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

type Props = {
  value: string;
  options: string[];
  onChange: (value: string) => void;
  label: string;
  translate: (value: string) => string;
};

export default function NotesCategorySelect({ value, options, onChange, label, translate }: Props) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listId = useId();
  const positioned = position !== null;

  useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const desiredHeight = Math.min(240, options.length * 36 + 8);
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const openAbove = below < desiredHeight && above > below;
      const maxHeight = Math.max(0, Math.min(desiredHeight, openAbove ? above : below));
      setPosition({ left: rect.left, top: openAbove ? rect.top - maxHeight - 4 : rect.bottom + 4, width: rect.width, maxHeight });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.visualViewport?.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.visualViewport?.removeEventListener('resize', updatePosition);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (open && positioned) optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex, positioned]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  const close = () => {
    setOpen(false);
    setPosition(null);
    triggerRef.current?.focus();
  };
  const openList = () => {
    if (!options.length) return;
    setActiveIndex(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };
  const editor = triggerRef.current?.closest('[data-note-editor]');

  return (
    <div ref={rootRef} className="relative w-full" onBlur={(event) => {
      const next = event.relatedTarget as Node | null;
      if (!rootRef.current?.contains(next) && !listRef.current?.contains(next)) setOpen(false);
    }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => open ? close() : openList()}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            openList();
          }
        }}
        className="flex min-h-8 w-full items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-2.5 text-left text-xs font-medium text-gray-700 transition-colors hover:border-gray-300 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600 sm:text-sm"
      >
        <span className="min-w-0 truncate">{translate(value)}</span>
        <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && position && editor && createPortal(
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          className="fixed z-[80] overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-600 dark:bg-gray-800"
          style={{ left: position.left, top: position.top, width: position.width, maxHeight: position.maxHeight }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              close();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setActiveIndex(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
            } else if (event.key === 'Home' || event.key === 'End') {
              event.preventDefault();
              setActiveIndex(event.key === 'Home' ? 0 : options.length - 1);
            }
          }}
        >
          {options.map((option, index) => (
            <button
              key={option}
              ref={element => { optionRefs.current[index] = element; }}
              type="button"
              role="option"
              aria-selected={value === option}
              tabIndex={-1}
              onClick={() => { onChange(option); close(); }}
              className={`block w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors focus:outline-none sm:text-sm ${value === option ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : 'text-gray-700 hover:bg-gray-100 focus:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700 dark:focus:bg-gray-700'}`}
            >
              {translate(option)}
            </button>
          ))}
        </div>, editor,
      )}
    </div>
  );
}
