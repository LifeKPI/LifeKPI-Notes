import React from 'react';
import { useLanguage } from '../../i18n';
import { createPortal } from 'react-dom';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  confirmButtonStyle?: 'danger' | 'primary' | 'default';
  disabled?: boolean;
}

/**
 * Универсальный компонент модального окна подтверждения
 * Использует единый стиль дизайна во всем приложении
 */
export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Подтвердить',
  cancelText = 'Отмена',
  confirmButtonStyle = 'primary',
  disabled = false,
}: ConfirmationModalProps) {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const confirmButtonClass = 
    confirmButtonStyle === 'danger'
      ? 'bg-red-500 hover:bg-red-600'
      : confirmButtonStyle === 'primary'
      ? 'bg-[#4169FF] hover:bg-blue-700'
      : 'bg-gray-600 hover:bg-gray-700';

  const content = (
    <div 
      className="fixed inset-0 bg-black/50 z-[10000] flex items-center justify-center p-4" 
      style={{ top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh', zoom: 1 / (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1) }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      <div 
        role="alertdialog"
        className="relative z-50 grid w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-3 p-6 text-left">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            {description}
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:justify-end">
          <button
            onClick={onClose}
            disabled={disabled}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-100 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50 dark:bg-slate-700 dark:text-slate-200"
            type="button"
          >
            {t(cancelText)}
          </button>
          <button
            onClick={onConfirm}
            disabled={disabled}
            className={`relative inline-flex min-h-11 items-center justify-center overflow-hidden rounded-lg px-4 text-sm font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50 ${confirmButtonClass}`}
            type="button"
          >
            <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
            <span className="relative z-10">
              {t(confirmText)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
}

export default ConfirmationModal;
