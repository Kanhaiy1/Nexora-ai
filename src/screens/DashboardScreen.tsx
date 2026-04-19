import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { Play, Zap, Microscope, Users, TrendingUp, Crown, ChevronRight, AlertCircle, Sparkles, Trash2, Trophy } from 'lucide-react';
import { cn } from '../lib/utils';
import { useEffect, useState } from 'react';
import { doc, updateDoc, query, collection, where, orderBy, limit, onSnapshot, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { toast } from 'sonner';
import ConfirmModal from '../components/ConfirmModal';

export default function DashboardScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [motivation, setMotivation] = useState("");
  const [missedDay, setMissedDay] = useState(false);

  const SCENARIO_LIMIT = 5;
  const CHALLENGE_LIMIT = 2;
  const isPremium = profile.planType && profile.planType !== 'free';

  useEffect(() => {
    const checkDailyReset = async () => {
      if (!auth.currentUser) return;
      const today = new Date().toISOString().split('T')[0];
      const lastActive = profile.lastActiveDate;

      if (lastActive !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];

        let newStreak = profile.streak || 0;
        if (lastActive === yesterdayStr) {
          newStreak += 1;
        } else if (lastActive) {
          setMissedDay(true);
          newStreak = 1; // Reset streak but start new one today
        }

        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          dailyScenariosCount: 0,
          dailyChallengesCount: 0,
          lastActiveDate: today,
          streak: newStreak
        });
      }
    };

    checkDailyReset();

    // Motivation logic
    if (profile.dailyScenariosCount >= SCENARIO_LIMIT && !isPremium) {
      setMotivation("Consistency builds mastery. See you tomorrow.");
    } else {
      setMotivation("You're improving fast. One step away from mastery.");
    }
  }, [profile, isPremium]);

  const stats = [
    { label: 'XP', value: profile.xp, icon: Zap, color: 'text-orange-500' },
    { label: 'Level', value: profile.level, icon: TrendingUp, color: 'text-blue-500' },
    { label: 'Streak', value: profile.streak || 0, icon: Sparkles, color: 'text-yellow-500' },
  ];

  const scenarioProgress = Math.min((profile.dailyScenariosCount / SCENARIO_LIMIT) * 100, 100);
  const limitReached = profile.dailyScenariosCount >= SCENARIO_LIMIT && !isPremium;

  return (
    <Layout title="Dashboard">
      <div className="space-y-8 max-w-4xl mx-auto">
        {/* Motivation System */}
        <AnimatePresence>
          {missedDay && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-400 text-sm font-bold"
            >
              <AlertCircle size={18} />
              You missed yesterday’s practice. Let’s get back on track.
            </motion.div>
          )}
        </AnimatePresence>

        {/* User Stats */}
        <div className="grid grid-cols-3 gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white/5 border border-white/10 p-4 rounded-2xl flex flex-col items-center gap-1">
              <stat.icon size={16} className={stat.color} />
              <span className="text-2xl font-black tracking-tighter">{stat.value}</span>
              <span className="text-[10px] uppercase tracking-widest text-white/40 font-mono">{stat.label}</span>
            </div>
          ))}
        </div>

        {/* Daily Usage Progress */}
        <div className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-4">
          <div className="flex justify-between items-end">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-white/40 font-mono mb-1">Daily Practice</p>
              <h3 className="text-lg font-bold uppercase tracking-tight">
                {profile.dailyScenariosCount}/{isPremium ? '∞' : SCENARIO_LIMIT} Scenarios Completed
              </h3>
            </div>
            {limitReached && (
              <span className="text-[10px] text-orange-500 font-black uppercase tracking-widest animate-pulse">Limit Reached</span>
            )}
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${scenarioProgress}%` }}
              className="h-full bg-orange-500"
            />
          </div>
          <p className="text-xs text-white/40 italic">{motivation}</p>
        </div>

        {/* Main Action */}
        <motion.button
          whileHover={!limitReached ? { scale: 1.02 } : {}}
          whileTap={!limitReached ? { scale: 0.98 } : {}}
          onClick={() => {
            if (limitReached) {
              navigate('/growth');
            } else {
              navigate('/scenario');
            }
          }}
          className={cn(
            "w-full p-8 rounded-3xl flex items-center justify-between group shadow-2xl transition-all duration-500",
            limitReached 
              ? "bg-white/5 border border-white/10 grayscale cursor-not-allowed" 
              : "bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-orange-500/20"
          )}
        >
          <div className="text-left">
            <h2 className="text-3xl font-black tracking-tighter uppercase italic mb-1">
              {limitReached ? "Limit Reached" : "Start Learning"}
            </h2>
            <p className={cn("text-sm font-medium", limitReached ? "text-white/40" : "text-white/80")}>
              {limitReached ? "Upgrade to continue today" : `AI Challenges in ${profile.interests.join(", ")}`}
            </p>
          </div>
          <div className={cn(
            "w-16 h-16 rounded-2xl flex items-center justify-center transition-all",
            limitReached ? "bg-white/5 text-white/20" : "bg-white/20 group-hover:bg-white/30 text-white"
          )}>
            <Play fill="currentColor" size={32} />
          </div>
        </motion.button>

        {/* Daily Challenge Section */}
        <div className="p-6 rounded-3xl bg-white/5 border border-white/10 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4">
            <div className="px-3 py-1 bg-orange-500/20 text-orange-500 text-[10px] font-bold uppercase tracking-widest rounded-full">
              {profile.dailyChallengesCount >= CHALLENGE_LIMIT ? "Completed" : "2 Daily"}
            </div>
          </div>
          <div className="flex items-center gap-2 mb-4">
            <Zap className="text-orange-500" size={20} />
            <h3 className="font-bold uppercase tracking-tight">Daily Challenge</h3>
            <span className="px-2 py-0.5 bg-red-500/10 text-red-500 text-[8px] font-black uppercase tracking-widest rounded-md border border-red-500/20 ml-2">
              Elite Difficulty
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
              <Sparkles size={24} className="text-yellow-500" />
            </div>
            <div>
              <p className="text-sm font-medium">Hardcore Daily Challenge</p>
              <p className="text-[10px] text-white/40 uppercase tracking-widest">
                Reward: +50 XP • {profile.dailyChallengesCount}/{CHALLENGE_LIMIT} Done
              </p>
            </div>
            <button 
              disabled={profile.dailyChallengesCount >= CHALLENGE_LIMIT}
              onClick={() => navigate('/scenario?mode=challenge')}
              className={cn(
                "ml-auto px-6 h-10 font-bold rounded-xl text-xs uppercase tracking-tight transition-all",
                profile.dailyChallengesCount >= CHALLENGE_LIMIT
                  ? "bg-white/5 text-white/20 cursor-not-allowed"
                  : "bg-white text-black hover:bg-orange-500 hover:text-white"
              )}
            >
              {profile.dailyChallengesCount >= CHALLENGE_LIMIT ? "Done" : "Start"}
            </button>
          </div>
        </div>

        {/* Secondary Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => navigate('/analysis')}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 text-left hover:bg-white/10 transition-all group"
          >
            <Microscope className="text-blue-500 mb-4" size={24} />
            <h3 className="font-bold uppercase tracking-tight mb-1">Analyse Hub</h3>
            <p className="text-xs text-white/50 mb-4">Detect mistakes in your code, trades, or words</p>
            <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-blue-500 group-hover:translate-x-1 transition-transform">
              Enter Hub <ChevronRight size={12} />
            </div>
          </button>

          <button
            onClick={() => navigate('/leaderboard')}
            className="p-6 rounded-2xl bg-white/5 border border-white/10 text-left hover:bg-white/10 transition-all group"
          >
            <Trophy className="text-yellow-500 mb-4" size={24} />
            <h3 className="font-bold uppercase tracking-tight mb-1">Leaderboard</h3>
            <p className="text-xs text-white/50 mb-4">See how you rank against others</p>
            <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-yellow-500 group-hover:translate-x-1 transition-transform">
              View Rankings <ChevronRight size={12} />
            </div>
          </button>
        </div>
      </div>
    </Layout>
  );
}
