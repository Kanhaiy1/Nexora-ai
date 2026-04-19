import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { generateScenario, evaluateResponse, generateScenarioChoices } from '../services/gemini';
import VoicePlayer from '../components/VoicePlayer';
import { 
  Send, Mic, MicOff, Zap, Check, ChevronRight, Brain, 
  AlertCircle, Languages, Crown, Sparkles, Target,
  TrendingUp, Code, Briefcase, Megaphone, BarChart3
} from 'lucide-react';
import { doc, updateDoc, arrayUnion, increment, addDoc, collection } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';

import { toast } from 'sonner';

const INTEREST_ICONS: Record<string, any> = {
  'Trading': BarChart3,
  'Coding': Code,
  'Entrepreneurship': Briefcase,
  'Marketing': Megaphone,
  'Mixed': Zap
};

export default function ScenarioScreen({ profile }: { profile: any }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isChallenge = searchParams.get('mode') === 'challenge';
  
  const [loading, setLoading] = useState(true);
  const [choices, setChoices] = useState<any[]>([]);
  const [selectedChoice, setSelectedChoice] = useState<any>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [scenario, setScenario] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sessionStats, setSessionStats] = useState({ xp: 0, strengths: [] as string[], weaknesses: [] as string[], correctAnswers: 0, totalTurns: 0 });
  const [language, setLanguage] = useState<'English' | 'Hinglish'>('English');
  const [showLanguagePrompt, setShowLanguagePrompt] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const SCENARIO_LIMIT = 5;
  const CHALLENGE_LIMIT = 2;
  const isPremium = profile.planType && profile.planType !== 'free';
  
  const limitReached = !isChallenge && profile.dailyScenariosCount >= SCENARIO_LIMIT && !isPremium;
  const challengeLimitReached = isChallenge && profile.dailyChallengesCount >= CHALLENGE_LIMIT;

  // Handle Language Change for Active Scenario
  useEffect(() => {
    if (selectedChoice && scenario && messages.length <= 2) {
      // If language changes before user has sent any message, re-generate the scenario
      // messages.length <= 2 means only the initial AI messages are present
      const reGenerate = async () => {
        setLoading(true);
        try {
          const data = await generateScenario([selectedCategory || profile.interests[0]], profile.mindsetMode, language, isChallenge, selectedChoice.title);
          setScenario(data);
          setMessages([{ role: 'ai', text: data.description }, { role: 'ai', text: data.initialQuestion }]);
          setLoading(false);
        } catch (error) {
          console.error(error);
          setLoading(false);
        }
      };
      reGenerate();
    }
  }, [language]);

  // Handle Initial Category Selection
  useEffect(() => {
    if (profile.interests.length === 1) {
      setSelectedCategory(profile.interests[0]);
    } else {
      const lastCategory = localStorage.getItem('last_scenario_category');
      if (lastCategory && profile.interests.includes(lastCategory)) {
        // We could auto-select or just highlight it. Let's just set it as a suggestion.
      }
      setLoading(false);
    }
  }, [profile.interests]);

  useEffect(() => {
    if (limitReached || challengeLimitReached || !selectedCategory) {
      if (!selectedCategory && profile.interests.length > 1) {
        setLoading(false);
      }
      return;
    }

    const fetchChoices = async () => {
      setLoading(true);
      try {
        // Fetch choices specifically for the selected category
        const data = await generateScenarioChoices([selectedCategory], profile.mindsetMode, language, isChallenge);
        setChoices(data);
        setLoading(false);
      } catch (error) {
        console.error(error);
        toast.error("Failed to generate choices");
        setLoading(false);
      }
    };
    fetchChoices();
  }, [profile, language, isChallenge, limitReached, challengeLimitReached, selectedCategory]);

  const handleCategorySelect = async (category: string) => {
    setSelectedCategory(category);
    localStorage.setItem('last_scenario_category', category);
    if (auth.currentUser) {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, { lastInterest: category });
    }
  };

  const startScenario = async (choice: any, lang?: 'English' | 'Hinglish') => {
    const targetLang = lang || language;
    setSelectedChoice(choice);
    setLoading(true);
    try {
      const data = await generateScenario([selectedCategory || profile.interests[0]], profile.mindsetMode, targetLang, isChallenge, choice.title);
      setScenario(data);
      setMessages([{ role: 'ai', text: data.description }, { role: 'ai', text: data.initialQuestion }]);
      setLoading(false);
    } catch (error) {
      console.error(error);
      toast.error("Failed to start scenario");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isEvaluating) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsEvaluating(true);

    try {
      const evaluation = await evaluateResponse(scenario.description, messages[messages.length - 1].text, userMsg, language, profile.interests);
      
      // Bonus XP for challenges
      const xpGained = isChallenge ? evaluation.xp + 20 : evaluation.xp;

      setMessages(prev => [...prev, { 
        role: 'ai', 
        text: evaluation.feedback, 
        explanation: evaluation.explanation,
        xp: xpGained,
        area: evaluation.area,
        isStrength: evaluation.isStrength,
        strengthTag: evaluation.strengthTag,
        improvementTag: evaluation.improvementTag,
        weakPoints: evaluation.weakPoints,
        correctAnswer: evaluation.correctAnswer
      }]);

      const newCorrectAnswers = sessionStats.correctAnswers + (evaluation.isCorrect ? 1 : 0);
      const newTotalTurns = sessionStats.totalTurns + 1;

      setSessionStats(prev => ({
        xp: prev.xp + xpGained,
        strengths: evaluation.isStrength ? [...new Set([...prev.strengths, evaluation.area])] : prev.strengths,
        weaknesses: !evaluation.isStrength ? [...new Set([...prev.weaknesses, evaluation.area])] : prev.weaknesses,
        correctAnswers: newCorrectAnswers,
        totalTurns: newTotalTurns
      }));

      // Update Firebase (Per-turn updates)
      if (auth.currentUser) {
        const userRef = doc(db, 'users', auth.currentUser.uid);
        
        const updates: any = {
          xp: increment(xpGained),
          strengths: evaluation.isStrength ? arrayUnion(evaluation.area) : profile.strengths,
          weaknesses: !evaluation.isStrength ? arrayUnion(evaluation.area) : profile.weaknesses,
          strengthTags: arrayUnion(evaluation.strengthTag),
          improvementTags: arrayUnion(evaluation.improvementTag),
        };

        // If there are specific weak points, add them to improvementTags
        if (evaluation.weakPoints && evaluation.weakPoints.length > 0) {
          updates.improvementTags = arrayUnion(...evaluation.weakPoints);
        }

        await updateDoc(userRef, updates);
      }

      // Check if session should end (usually after 3 exchanges)
      if (messages.length >= 8) {
        setSessionComplete(true);
        // Increment daily counters and session stats
        if (auth.currentUser) {
          const userRef = doc(db, 'users', auth.currentUser.uid);
          
          const currentInterest = selectedCategory || profile.interests[0];
          
          // Calculate overall success for the scenario
          const isScenarioSuccessful = newCorrectAnswers > (newTotalTurns / 2);
          
          await updateDoc(userRef, {
            [isChallenge ? 'dailyChallengesCount' : 'dailyScenariosCount']: increment(1),
            'stats.totalScenarios': increment(1),
            'stats.successfulScenarios': increment(isScenarioSuccessful ? 1 : 0),
            // Interest specific stats using dynamic dot notation for atomic increments
            [`interestStats.${currentInterest}`]: increment(1)
          });

          await addDoc(collection(db, 'sessions'), {
            userId: auth.currentUser.uid,
            scenarioType: scenario.title,
            isChallenge,
            date: new Date().toISOString(),
            conversation: [...messages, { role: 'user', text: userMsg }, { role: 'ai', text: evaluation.feedback }],
            xpGained: sessionStats.xp + xpGained,
            feedback: evaluation.feedback,
            interest: currentInterest
          });
        }
      } else {
        setMessages(prev => [...prev, { role: 'ai', text: evaluation.nextQuestion }]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsEvaluating(false);
    }
  };

  if (loading) {
    return (
      <Layout title="Scenario">
        <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full"
          />
          <p className="text-white/40 uppercase tracking-[0.3em] text-xs font-mono animate-pulse">
            {selectedChoice ? "Generating Scenario..." : "Analyzing Interests..."}
          </p>
        </div>
      </Layout>
    );
  }

  if (showLanguagePrompt && pendingChoice) {
    return (
      <Layout title="Select Language">
        <div className="max-w-md mx-auto flex flex-col items-center justify-center h-[70vh] text-center space-y-8">
          <div className="w-24 h-24 rounded-3xl bg-orange-500/10 flex items-center justify-center text-orange-500">
            <Languages size={48} />
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-black tracking-tighter uppercase italic">
              Choose Your Language
            </h2>
            <p className="text-white/60 font-medium">
              Would you like the AI to interact in English or Hinglish (Hindi + English)?
            </p>
          </div>
          <div className="grid grid-cols-1 w-full gap-4">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setLanguage('English');
                setShowLanguagePrompt(false);
                startScenario(pendingChoice, 'English');
              }}
              className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl font-black uppercase tracking-widest italic hover:bg-white/10 transition-all"
            >
              English
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setLanguage('Hinglish');
                setShowLanguagePrompt(false);
                startScenario(pendingChoice, 'Hinglish');
              }}
              className="w-full h-16 bg-orange-500 rounded-2xl font-black uppercase tracking-widest italic shadow-xl shadow-orange-500/20"
            >
              Hinglish (Hindi + English)
            </motion.button>
          </div>
          <button 
            onClick={() => {
              setShowLanguagePrompt(false);
              setPendingChoice(null);
            }}
            className="text-xs uppercase tracking-[0.3em] font-bold text-white/40 hover:text-white transition-all"
          >
            Back to Topics
          </button>
        </div>
      </Layout>
    );
  }

  if (!selectedCategory && profile.interests.length > 1 && !limitReached && !challengeLimitReached) {
    const lastCategory = profile.lastInterest || localStorage.getItem('last_scenario_category');

    return (
      <Layout title="Current Focus">
        <div className="max-w-2xl mx-auto space-y-8 py-8">
          {/* Language Toggle */}
          <div className="flex justify-end">
            <div className="flex p-1 bg-white/5 rounded-xl border border-white/10">
              <button
                onClick={() => setLanguage('English')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                  language === 'English' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >
                English
              </button>
              <button
                onClick={() => setLanguage('Hinglish')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                  language === 'Hinglish' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >
                Hinglish
              </button>
            </div>
          </div>

          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 mx-auto mb-4">
              <Brain size={32} />
            </div>
            <h2 className="text-3xl font-black tracking-tighter uppercase italic">
              Choose your scenario based on your current focus
            </h2>
            <p className="text-white/40 text-sm font-medium">
              Pick what you want to practice right now
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {profile.interests.map((interest: string) => {
              const Icon = INTEREST_ICONS[interest] || Target;
              const isSuggested = interest === lastCategory;

              return (
                <motion.button
                  key={interest}
                  whileHover={{ scale: 1.02, y: -5 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleCategorySelect(interest)}
                  className={cn(
                    "p-6 rounded-3xl border flex flex-col items-start gap-4 transition-all text-left relative overflow-hidden group",
                    isSuggested 
                      ? "bg-orange-500/10 border-orange-500/50" 
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  )}
                >
                  {isSuggested && (
                    <div className="absolute top-0 right-0 px-3 py-1 bg-orange-500 text-[8px] font-black uppercase tracking-widest rounded-bl-xl">
                      Suggested
                    </div>
                  )}
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center transition-all",
                    isSuggested ? "bg-orange-500 text-white" : "bg-white/10 text-white/40 group-hover:bg-orange-500 group-hover:text-white"
                  )}>
                    <Icon size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black uppercase tracking-tight italic">
                      {interest} Scenario
                    </h3>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">
                      Practice {interest.toLowerCase()} skills
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="pt-8 border-t border-white/5 flex justify-center">
            <button 
              onClick={() => navigate('/')}
              className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 hover:text-white transition-all"
            >
              Cancel and Return
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  if (!selectedChoice && !limitReached && !challengeLimitReached) {
    return (
      <Layout title={isChallenge ? "Daily Challenge" : "Choose Your Scenario"}>
        <div className="max-w-2xl mx-auto space-y-8 py-8">
          {/* Language Toggle */}
          <div className="flex justify-end">
            <div className="flex p-1 bg-white/5 rounded-xl border border-white/10">
              <button
                onClick={() => setLanguage('English')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                  language === 'English' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >
                English
              </button>
              <button
                onClick={() => setLanguage('Hinglish')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                  language === 'Hinglish' ? "bg-white text-black" : "text-white/40 hover:text-white"
                )}
              >
                Hinglish
              </button>
            </div>
          </div>

          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 mx-auto mb-4">
              <Sparkles size={32} />
            </div>
            <h2 className="text-3xl font-black tracking-tighter uppercase italic">
              {isChallenge ? "Today's Challenges" : "Pick Your Practice"}
            </h2>
            <p className="text-white/40 text-sm font-medium">
              AI has curated these scenarios based on your interests in {profile.interests.slice(0, 2).join(", ")}...
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {choices.map((choice) => (
              <motion.div
                key={choice.id}
                whileHover={{ scale: 1.02, x: 10 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setPendingChoice(choice);
                  setShowLanguagePrompt(true);
                }}
                className="p-6 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-between group hover:bg-white/10 transition-all text-left cursor-pointer"
              >
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 group-hover:bg-orange-500 group-hover:text-white transition-all">
                    <Target size={28} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-black uppercase tracking-tight italic group-hover:text-orange-500 transition-all">
                        {choice.title}
                      </h3>
                      {isChallenge && (
                        <span className="px-2 py-0.5 bg-red-500/10 text-red-500 text-[8px] font-black uppercase tracking-widest rounded-md border border-red-500/20">
                          Hardcore
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/40 font-medium line-clamp-1 mb-2">
                      {choice.description}
                    </p>
                    <div onClick={(e) => e.stopPropagation()}>
                      <VoicePlayer text={choice.description} className="scale-75 origin-left" />
                    </div>
                  </div>
                </div>
                <ChevronRight size={24} className="text-white/20 group-hover:text-white transition-all" />
              </motion.div>
            ))}
          </div>

          <div className="pt-8 border-t border-white/5 flex justify-center">
            <button 
              onClick={() => navigate('/')}
              className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 hover:text-white transition-all"
            >
              Cancel and Return
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  if (limitReached || challengeLimitReached) {
    return (
      <Layout title="Limit Reached">
        <div className="max-w-md mx-auto flex flex-col items-center justify-center h-[70vh] text-center space-y-8">
          <div className="w-24 h-24 rounded-3xl bg-orange-500/10 flex items-center justify-center text-orange-500">
            {isChallenge ? <Sparkles size={48} /> : <Crown size={48} />}
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-black tracking-tighter uppercase italic">
              {isChallenge ? "Challenges Done" : "Daily Limit Reached"}
            </h2>
            <p className="text-white/60 font-medium">
              {isChallenge 
                ? "You've completed your daily challenges. Come back tomorrow for more bonus rewards!"
                : "You’ve completed today’s practice. Consistency builds mastery. Come back tomorrow or upgrade to continue."}
            </p>
          </div>
          {!isPremium && !isChallenge && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/growth')}
              className="w-full h-16 bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl font-black uppercase tracking-widest italic shadow-xl shadow-orange-500/20"
            >
              Unlock Unlimited with Premium
            </motion.button>
          )}
          <button 
            onClick={() => navigate('/')}
            className="text-xs uppercase tracking-[0.3em] font-bold text-white/40 hover:text-white transition-all"
          >
            Back to Dashboard
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={scenario?.title || "Scenario"}>
      <div className="max-w-2xl mx-auto flex flex-col h-[calc(100vh-12rem)]">
        {/* Chat Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-6 pr-2 scrollbar-hide pb-8">
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: msg.role === 'ai' ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn(
                "flex flex-col gap-2",
                msg.role === 'ai' ? "items-start" : "items-end"
              )}
            >
              <div className={cn(
                "p-4 rounded-2xl max-w-[85%] text-sm leading-relaxed relative group/msg",
                msg.role === 'ai' 
                  ? "bg-white/5 border border-white/10 text-white/90" 
                  : "bg-orange-500 text-white font-medium"
              )}>
                <ReactMarkdown>{msg.text}</ReactMarkdown>
                {msg.role === 'ai' && (
                  <div className="mt-3 pt-3 border-t border-white/5">
                    <VoicePlayer text={msg.text} />
                  </div>
                )}
              </div>
              {msg.explanation && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-400 max-w-[85%]"
                >
                  <div className="flex items-center gap-2 mb-2 font-bold uppercase tracking-widest">
                    <Brain size={14} /> AI Insights
                  </div>
                  <ReactMarkdown>{msg.explanation}</ReactMarkdown>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex gap-2">
                      <span className="px-2 py-1 bg-orange-500/20 text-orange-500 rounded-md font-bold">+{msg.xp} XP</span>
                      <span className={cn(
                        "px-2 py-1 rounded-md font-bold",
                        msg.isStrength ? "bg-green-500/20 text-green-500" : "bg-red-500/20 text-red-500"
                      )}>
                        {msg.area}
                      </span>
                    </div>
                    <VoicePlayer text={msg.explanation} className="scale-75 origin-right" />
                  </div>
                </motion.div>
              )}
              {msg.weakPoints && msg.weakPoints.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 max-w-[85%]"
                >
                  <div className="flex items-center gap-2 mb-2 font-bold uppercase tracking-widest">
                    <AlertCircle size={14} /> Weak Points
                  </div>
                  <ul className="list-disc list-inside space-y-1">
                    {msg.weakPoints.map((wp: string, idx: number) => (
                      <li key={idx}>{wp}</li>
                    ))}
                  </ul>
                </motion.div>
              )}
              {msg.correctAnswer && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 rounded-2xl bg-green-500/10 border border-green-500/20 text-xs text-green-400 max-w-[85%]"
                >
                  <div className="flex items-center gap-2 mb-2 font-bold uppercase tracking-widest">
                    <Check size={14} /> Mentor's Solution
                  </div>
                  <ReactMarkdown>{msg.correctAnswer}</ReactMarkdown>
                  <div className="mt-3 flex justify-end">
                    <VoicePlayer text={msg.correctAnswer} className="scale-75 origin-right" />
                  </div>
                </motion.div>
              )}
            </motion.div>
          ))}
          {isEvaluating && (
            <div className="flex gap-1">
              <div className="w-1 h-1 bg-white/40 rounded-full animate-bounce" />
              <div className="w-1 h-1 bg-white/40 rounded-full animate-bounce [animation-delay:0.2s]" />
              <div className="w-1 h-1 bg-white/40 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          )}
        </div>

        {/* Input Area */}
        {!sessionComplete ? (
          <div className="p-4 bg-white/5 border border-white/10 rounded-3xl flex items-center gap-3">
            <button 
              onClick={() => toast.info("Voice input coming soon!")}
              className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white transition-all"
            >
              <Mic size={20} />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Type your response..."
              className="flex-1 bg-transparent outline-none text-sm"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isEvaluating}
              className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center text-white disabled:opacity-50"
            >
              <Send size={18} />
            </button>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-8 rounded-3xl bg-gradient-to-br from-green-500 to-green-600 text-white text-center"
          >
            <h2 className="text-3xl font-black tracking-tighter uppercase italic mb-2">Session Complete</h2>
            <p className="text-white/80 mb-6 font-medium">You've gained +{sessionStats.xp} XP total!</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => window.location.href = '/'}
                className="px-8 h-12 bg-white text-black font-bold rounded-xl uppercase tracking-tight"
              >
                Dashboard
              </button>
              <button
                onClick={() => window.location.href = '/growth'}
                className="px-8 h-12 bg-black/20 text-white font-bold rounded-xl uppercase tracking-tight"
              >
                View Growth
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
