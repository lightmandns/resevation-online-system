import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  noPadding?: boolean;
}

const SIZE_MAP = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  noPadding = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-sage-900/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl border border-cream-300 bg-cream-50 shadow-2xl ${SIZE_MAP[size]}`}
          >
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 border-b border-cream-200 bg-cream-50/90 px-6 py-4">
                <div>
                  {title && (
                    <h3 className="font-serif text-2xl text-sage-900 leading-tight">{title}</h3>
                  )}
                  {subtitle && <p className="mt-1 text-xs text-sage-600">{subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full p-2 text-sage-600 transition-colors hover:bg-cream-200 hover:text-sage-900"
                  aria-label="Tutup dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}
            <div className={`overflow-y-auto ${noPadding ? '' : 'p-6'}`}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
