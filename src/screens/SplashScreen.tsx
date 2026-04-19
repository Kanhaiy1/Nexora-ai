import { motion } from 'motion/react';

export default function SplashScreen() {
  return (
    <div className="fixed inset-0 bg-[#050505] flex flex-col items-center justify-center z-[9999]">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, ease: "easeOut" }}
        className="flex flex-col items-center"
      >
        <div className="relative w-24 h-24 mb-6">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 border-2 border-orange-500/20 rounded-full"
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
            className="absolute inset-2 border border-blue-500/30 rounded-full border-dashed"
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-4xl font-black text-white italic tracking-tighter">N</span>
          </div>
        </div>
        <h1 className="text-3xl font-black tracking-tighter uppercase italic text-white mb-2">
          Nexora <span className="text-orange-500">AI</span>
        </h1>
        <p className="text-[10px] uppercase tracking-[0.5em] text-white/40 font-mono">
          Upgrade Your Thinking
        </p>
      </motion.div>
    </div>
  );
}
