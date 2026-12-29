import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast, t } = useSchool();

  const iconMap = {
    success: (
      <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 text-green-500 bg-green-100 rounded-lg dark:bg-green-800 dark:text-green-200">
        <CheckCircle2 className="w-4 h-4" />
      </span>
    ),
    info: (
      <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 text-blue-500 bg-blue-100 rounded-lg dark:bg-blue-800 dark:text-blue-200">
        <Info className="w-4 h-4" />
      </span>
    ),
    warning: (
      <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 text-yellow-500 bg-yellow-100 rounded-lg dark:bg-yellow-800 dark:text-yellow-200">
        <AlertTriangle className="w-4 h-4" />
      </span>
    ),
    error: (
      <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 text-red-500 bg-red-100 rounded-lg dark:bg-red-800 dark:text-red-200">
        <XCircle className="w-4 h-4" />
      </span>
    ),
  };

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex items-center w-full p-3.5 text-gray-600 bg-white rounded-lg shadow-sm border border-[#E8ECF5] dark:text-gray-300 dark:bg-[#1E273B] dark:border-[#28324A]"
            role="alert"
          >
            {iconMap[toast.type]}
            <div className="ms-3 text-sm font-normal truncate flex-1">{toast.title}</div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="ms-2 -mx-1 -my-1 bg-white text-gray-400 hover:text-gray-900 rounded-lg focus:ring-2 focus:ring-gray-300 p-1.5 hover:bg-gray-100 inline-flex items-center justify-center h-8 w-8 dark:text-gray-500 dark:hover:text-white dark:bg-[#1E273B] dark:hover:bg-gray-700"
              aria-label={t('dismissLabel')}
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
