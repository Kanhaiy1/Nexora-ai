import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = 'danger'
}: ConfirmModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-sm bg-[#0A0A0A] border border-white/10 rounded-[2rem] p-8 shadow-2xl overflow-hidden"
          >
            {/* Background Glow */}
            <div className={variant === 'danger' ? "absolute -top-24 -right-24 w-48 h-48 bg-red-500/10 blur-[80px]" : "absolute -top-24 -right-24 w-48 h-48 bg-orange-500/10 blur-[80px]"} />
            
            <div className="relative space-y-6">
              <div className="flex items-center justify-between">
                <div className={variant === 'danger' ? "w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500" : "w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500"}>
                  <AlertCircle size={24} />
                </div>
                <button onClick={onClose} className="text-white/20 hover:text-white transition-all">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-2">
                <h3 className="text-xl font-black uppercase tracking-tighter italic text-white">{title}</h3>
                <p className="text-sm text-white/40 leading-relaxed">{message}</p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={onClose}
                  className="flex-1 h-12 rounded-xl border border-white/10 text-white/60 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-all"
                >
                  {cancelText}
                </button>
                <button
                  onClick={() => {
                    onConfirm();
                    onClose();
                  }}
                  className={variant === 'danger' ? "flex-1 h-12 rounded-xl bg-red-500 text-white text-xs font-bold uppercase tracking-widest hover:bg-red-600 transition-all shadow-lg shadow-red-500/20" : "flex-1 h-12 rounded-xl bg-orange-500 text-white text-xs font-bold uppercase tracking-widest hover:bg-orange-600 transition-all shadow-lg shadow-orange-500/20"}
                >
                  {confirmText}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
