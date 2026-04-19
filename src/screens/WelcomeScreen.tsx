import { useState } from 'react';
import { motion } from 'motion/react';
import { auth } from '../firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { LogIn, Zap, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function WelcomeScreen() {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (isLoading) return;
    setIsLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
        toast.error("Login failed. Please try again.");
      }
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center relative z-10"
      >
        <div className="mb-12">
          <h1 className="text-6xl font-black tracking-tighter uppercase italic mb-4 leading-none">
            Nexora <span className="text-orange-500">AI</span>
          </h1>
          <p className="text-lg text-white/60 font-medium tracking-tight">
            Train your mind with real-world scenarios and AI feedback.
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={handleLogin}
            className="w-full h-16 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-orange-500 hover:text-white transition-all duration-500 group"
          >
            <Zap className="fill-current group-hover:animate-pulse" size={20} />
            <span className="text-lg uppercase tracking-tight">Start Now</span>
          </button>

          <button
            onClick={handleLogin}
            className="w-full h-16 bg-white/5 border border-white/10 text-white font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-white/10 transition-all duration-300"
          >
            <LogIn size={20} />
            <span className="text-lg uppercase tracking-tight">Login</span>
          </button>
        </div>

        <p className="mt-12 text-[10px] uppercase tracking-widest text-white/30 font-mono">
          Powered by Gemini 3.1 Pro
        </p>
      </motion.div>
    </div>
  );
}
