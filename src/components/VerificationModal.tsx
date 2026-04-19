import { motion } from 'motion/react';
import { Crown, Check, X } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { cn } from '../lib/utils';
import { useState } from 'react';

interface VerificationModalProps {
  onClose: () => void;
}

export default function VerificationModal({ onClose }: VerificationModalProps) {
  const [loading, setLoading] = useState(false);

  const plans = [
    { id: 'trial', label: 'Trial Plan', duration: '3 Days', price: '₹51', color: 'bg-white/5' },
    { id: '1month', label: '1 Month', duration: '30 Days', price: '₹199', color: 'bg-white/5' },
    { id: '3months', label: '3 Months', duration: '90 Days', price: '₹299', color: 'bg-white/5' },
    { id: '6months', label: '6 Months', duration: '180 Days', price: '₹499', color: 'bg-white/5' },
    { id: '1year', label: '1 Year', duration: '365 Days', price: '₹699', color: 'bg-orange-500/10 border-orange-500/50', bestValue: true },
  ];

  const handleVerify = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        isVerified: true
      });
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[200] flex items-center justify-center p-6">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl max-w-md w-full relative overflow-hidden"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-white/5 rounded-full transition-all"
        >
          <X size={20} className="text-white/40" />
        </button>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-orange-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Crown className="text-orange-500" size={32} />
          </div>
          <h2 className="text-2xl font-black tracking-tighter uppercase italic mb-2">Get Verified</h2>
          <p className="text-white/40 text-xs font-medium px-4">
            Verified badge = Trust & authenticity only. Confirms your credibility and serious commitment to the community.
          </p>
        </div>

        <div className="space-y-3 mb-8">
          {plans.map((plan) => (
            <button
              key={plan.id}
              onClick={handleVerify}
              disabled={loading}
              className={cn(
                "w-full p-4 rounded-2xl border transition-all flex items-center justify-between group",
                plan.color,
                plan.bestValue ? "border-orange-500/50" : "border-white/5 hover:border-white/20"
              )}
            >
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-tight">{plan.label}</span>
                  {plan.bestValue && (
                    <span className="px-2 py-0.5 bg-orange-500 text-[8px] font-black uppercase tracking-widest rounded-full">Best Value</span>
                  )}
                </div>
                <p className="text-[10px] text-white/40">{plan.duration}</p>
              </div>
              <span className="text-sm font-black text-orange-500">{plan.price}</span>
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl">
            <Check size={14} className="text-green-500 mt-0.5" />
            <p className="text-[10px] text-white/60 leading-relaxed">Verified badge on profile & community posts.</p>
          </div>
          <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl">
            <Check size={14} className="text-green-500 mt-0.5" />
            <p className="text-[10px] text-white/60 leading-relaxed">Higher trust among users & future brand collaboration access.</p>
          </div>
          <div className="flex items-start gap-3 p-3 bg-orange-500/10 rounded-xl">
            <X size={14} className="text-orange-500 mt-0.5" />
            <p className="text-[10px] text-orange-400 leading-relaxed font-bold">No algorithm boost. Distribution remains 100% fair.</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
