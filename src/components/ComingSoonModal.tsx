import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Rocket, Timer } from 'lucide-react';

interface ComingSoonModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  featureName?: string;
}

export default function ComingSoonModal({ 
  isOpen, 
  onClose, 
  title = "Coming Soon", 
  message = "We're working hard to bring this feature to life. Stay tuned!",
  featureName = "Creator Mode"
}: ComingSoonModalProps) {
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
            className="relative w-full max-w-md bg-[#0A0A0A] border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
          >
            {/* Glow Effect */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-orange-500/20 blur-[100px]" />
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-purple-500/20 blur-[100px]" />

            <div className="p-8 text-center space-y-6">
              <div className="flex justify-center">
                <div className="w-20 h-20 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 relative">
                  <Rocket size={40} />
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                    className="absolute -top-2 -right-2 text-yellow-500"
                  >
                    <Sparkles size={20} />
                  </motion.div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl font-black tracking-tighter uppercase italic text-white">
                  {featureName} {title}
                </h3>
                <p className="text-white/60 text-sm leading-relaxed">
                  {message}
                </p>
              </div>

              <div className="flex items-center justify-center gap-4 py-4">
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 mb-1">
                    <Timer size={20} />
                  </div>
                  <span className="text-[8px] uppercase tracking-widest font-bold text-white/20">In Progress</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full h-14 bg-white text-black font-black uppercase tracking-widest text-xs rounded-2xl hover:bg-orange-500 hover:text-white transition-all shadow-xl shadow-white/5"
              >
                Understood
              </button>
            </div>

            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-white/20 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
