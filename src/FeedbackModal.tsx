import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';

const MODAL_ANIMATION = { initial: { opacity: 0, scale: 0.95 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.95 } };
const MODAL_TRANSITION = { duration: 0.2, ease: 'easeOut' as const };
const MODAL_OVERLAY_TRANSITION = { duration: 0.2 };

const FEEDBACK_FORM_ENDPOINT = 'https://formspree.io/f/xljrkqdp';

type FeedbackStatus = 'idle' | 'submitting' | 'success' | 'error';

export const FeedbackModal = ({ open, onClose, language }: { open: boolean; onClose: () => void; language: string }) => {
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<FeedbackStatus>('idle');

  const messageRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) {
      const timer = window.setTimeout(() => { setMessage(''); setEmail(''); setStatus('idle'); }, 250);
      return () => window.clearTimeout(timer);
    }
    messageRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleClose = () => onClose();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim() || status === 'submitting') return;
    setStatus('submitting');
    try {
      const response = await fetch(FEEDBACK_FORM_ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, contact: email.trim() || undefined, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? email.trim() : undefined, source: 'Notes app' }),
      });
      if (!response.ok) throw new Error('Request failed');
      setStatus('success');
    } catch {
      setStatus('error');
    }
  };

  const modalContent = (
    <AnimatePresence mode="wait">
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={MODAL_OVERLAY_TRANSITION}
          className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-900/70 p-3"
          style={{ zoom: 1 / 0.72 }}
          onClick={handleClose}
        >
          <motion.div
            initial={MODAL_ANIMATION.initial}
            animate={MODAL_ANIMATION.animate}
            exit={MODAL_ANIMATION.exit}
            transition={MODAL_TRANSITION}
            className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={language === 'en' ? 'Leave feedback' : 'Оставить отзыв'}
            onClick={(e) => e.stopPropagation()}
          >
            {status === 'success' ? (
              <div className="flex flex-col items-center gap-3 py-4 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
                  <Check className="h-6 w-6 text-emerald-500" />
                </span>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? 'Thank you!' : 'Спасибо!'}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'en' ? "We've received your feedback and will take a look." : 'Мы получили ваш отзыв и обязательно его рассмотрим.'}
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2 rounded-lg bg-[#4169FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  {language === 'en' ? 'Close' : 'Закрыть'}
                </button>
              </div>
            ) : (
              <>
                <h2 className="text-center text-sm font-bold text-slate-900 dark:text-slate-100">{language === 'en' ? 'Leave feedback' : 'Оставить отзыв'}</h2>
                <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                  {language === 'en' ? "Tell us what's working and what isn't." : 'Расскажите, что нравится, а что стоит улучшить.'}
                </p>

                <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                  <textarea
                    ref={messageRef}
                    aria-label={language === 'en' ? 'Your feedback' : 'Ваш отзыв'}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    required
                    rows={4}
                    placeholder={language === 'en' ? 'Your feedback…' : 'Ваш отзыв…'}
                    className="w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition-colors focus:border-[#4169FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  />
                  <input
                    type="text"
                    aria-label={language === 'en' ? 'Email or social profile (optional)' : 'Email или профиль в соцсети (необязательно)'}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder={language === 'en' ? 'Email or a link to your profile on any social network' : 'Email или ссылка на ваш профиль в любой соц.сети'}
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition-colors focus:border-[#4169FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  />

                  {status === 'error' && (
                    <p className="text-xs font-medium text-red-500">
                      {language === 'en' ? 'Something went wrong. Please try again.' : 'Что-то пошло не так. Попробуйте ещё раз.'}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      {language === 'en' ? 'Cancel' : 'Отмена'}
                    </button>
                    <button
                      type="submit"
                      disabled={status === 'submitting' || !message.trim()}
                      className="relative z-0 overflow-hidden rounded-lg bg-[#4169FF] px-4 py-2 text-xs font-semibold text-white shadow-md transition-opacity hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light" />
                      <span className="relative z-10">
                        {status === 'submitting' ? (language === 'en' ? 'Sending…' : 'Отправка…') : language === 'en' ? 'Send' : 'Отправить'}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, typeof document !== 'undefined' ? document.body : ({} as HTMLElement));
};
