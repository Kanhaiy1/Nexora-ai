import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { ChevronRight, Check, User, Target, Brain, Layers } from 'lucide-react';
import { cn } from '../lib/utils';

const INTERESTS = ["Trading", "Entrepreneurship", "Coding", "Marketing", "Mixed"];
const MINDSET_MODES = [
  { id: "Explorer", label: "Explorer", desc: "Basic learning & discovery", icon: Target },
  { id: "Builder", label: "Builder", desc: "Medium difficulty, project focused", icon: Layers },
  { id: "Warrior", label: "Warrior", desc: "Advanced challenges, high pressure", icon: Brain },
];

export default function OnboardingScreen({ onComplete }: { onComplete: (profile: any) => void }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    username: '',
    age: '',
    gender: '',
    interests: [] as string[],
    customGoal: '',
    mindsetMode: 'Explorer',
    scenarioCount: 10,
  });

  const nextStep = () => setStep(s => s + 1);
  const prevStep = () => setStep(s => s - 1);

  const toggleInterest = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleComplete = async () => {
    if (!auth.currentUser) return;
    const profile = {
      ...formData,
      registrationInterests: [...formData.interests],
      hideInterests: false,
      interestStats: formData.interests.reduce((acc, curr) => ({ ...acc, [curr]: 0 }), {}),
      xp: 0,
      level: 1,
      strengths: [],
      weaknesses: [],
      planType: 'free',
      isVerified: false,
      strengthTags: [],
      improvementTags: [],
      fixedTags: [],
      dailyScenariosCount: 0,
      dailyChallengesCount: 0,
      lastActiveDate: new Date().toISOString().split('T')[0],
      streak: 0,
      createdAt: new Date().toISOString(),
      stats: {
        winRate: 0,
        totalScenarios: 0,
        successfulScenarios: 0,
        growth: 0
      }
    };
    await setDoc(doc(db, 'users', auth.currentUser.uid), profile);
    onComplete(profile);
  };

  return (
    <div className="min-h-screen p-6 flex flex-col max-w-lg mx-auto">
      {/* Progress Bar */}
      <div className="flex gap-1 mb-12">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-all duration-500",
              i <= step ? "bg-orange-500" : "bg-white/10"
            )}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div>
              <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-2">Identity</h2>
              <p className="text-white/50">Who are you in the Nexora ecosystem?</p>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 ml-1">Username</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter username"
                  className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 ml-1">Age</label>
                  <input
                    type="number"
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    placeholder="Years"
                    className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 ml-1">Gender</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all appearance-none"
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>
            <button
              onClick={nextStep}
              disabled={!formData.username || !formData.age}
              className="w-full h-16 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50"
            >
              Continue <ChevronRight size={20} />
            </button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div>
              <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-2">Interests</h2>
              <p className="text-white/50">What drives your ambition?</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {INTERESTS.map((interest) => (
                <button
                  key={interest}
                  onClick={() => toggleInterest(interest)}
                  className={cn(
                    "px-6 h-12 rounded-full border transition-all duration-300 flex items-center gap-2",
                    formData.interests.includes(interest)
                      ? "bg-orange-500 border-orange-500 text-white"
                      : "bg-white/5 border-white/10 text-white/60 hover:border-white/30"
                  )}
                >
                  {interest}
                  {formData.interests.includes(interest) && <Check size={16} />}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 ml-1">Custom Goal</label>
              <textarea
                value={formData.customGoal}
                onChange={(e) => setFormData({ ...formData, customGoal: e.target.value })}
                placeholder="I want to learn trading SMC and business..."
                className="w-full h-32 bg-white/5 border border-white/10 rounded-2xl p-6 focus:border-orange-500 outline-none transition-all resize-none"
              />
            </div>
            <div className="flex gap-4">
              <button onClick={prevStep} className="flex-1 h-16 bg-white/5 text-white font-bold rounded-2xl">Back</button>
              <button
                onClick={nextStep}
                disabled={formData.interests.length === 0}
                className="flex-[2] h-16 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50"
              >
                Continue <ChevronRight size={20} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div>
              <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-2">Mindset</h2>
              <p className="text-white/50">Choose your difficulty level.</p>
            </div>
            <div className="space-y-4">
              {MINDSET_MODES.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setFormData({ ...formData, mindsetMode: mode.id })}
                  className={cn(
                    "w-full p-6 rounded-2xl border text-left transition-all duration-300 flex items-center gap-6",
                    formData.mindsetMode === mode.id
                      ? "bg-orange-500/10 border-orange-500"
                      : "bg-white/5 border-white/10 hover:border-white/30"
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    formData.mindsetMode === mode.id ? "bg-orange-500 text-white" : "bg-white/10 text-white/40"
                  )}>
                    <mode.icon size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold uppercase tracking-tight">{mode.label}</h3>
                    <p className="text-xs text-white/50">{mode.desc}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex gap-4">
              <button onClick={prevStep} className="flex-1 h-16 bg-white/5 text-white font-bold rounded-2xl">Back</button>
              <button
                onClick={nextStep}
                className="flex-[2] h-16 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-2"
              >
                Continue <ChevronRight size={20} />
              </button>
            </div>
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div>
              <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-2">Intensity</h2>
              <p className="text-white/50">How many scenarios per session?</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {[5, 10, 15].map((count) => (
                <button
                  key={count}
                  onClick={() => setFormData({ ...formData, scenarioCount: count })}
                  className={cn(
                    "h-24 rounded-2xl border font-black text-2xl transition-all duration-300",
                    formData.scenarioCount === count
                      ? "bg-orange-500 border-orange-500 text-white"
                      : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  {count}
                </button>
              ))}
            </div>
            <div className="p-6 rounded-2xl bg-orange-500/10 border border-orange-500/20">
              <p className="text-xs text-orange-500 font-bold uppercase tracking-widest mb-2">Summary</p>
              <p className="text-sm text-white/80 leading-relaxed">
                You are <span className="text-white font-bold">{formData.username}</span>, 
                a <span className="text-white font-bold">{formData.mindsetMode}</span> focusing on 
                <span className="text-white font-bold"> {formData.interests.join(", ")}</span>. 
                Ready to upgrade your thinking?
              </p>
            </div>
            <div className="flex gap-4">
              <button onClick={prevStep} className="flex-1 h-16 bg-white/5 text-white font-bold rounded-2xl">Back</button>
              <button
                onClick={handleComplete}
                className="flex-[2] h-16 bg-orange-500 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
              >
                Launch Nexora AI <Check size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
