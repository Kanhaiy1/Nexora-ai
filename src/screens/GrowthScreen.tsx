import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { TrendingUp, Zap, Target, AlertCircle, CheckCircle2, Crown, ChevronRight, ArrowUpRight, History, Clock, Sparkles, X, Brain, Languages, ShieldCheck, HelpCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, orderBy, limit, getDocs, doc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { getAILesson, generateSpeech, getLessonQuiz, evaluateQuizAnswer } from '../services/gemini';
import ReactMarkdown from 'react-markdown';
import VoicePlayer from '../components/VoicePlayer';

import { toast } from 'sonner';

export default function GrowthScreen({ profile }: { profile: any }) {
  const [showPremium, setShowPremium] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [lessonTopic, setLessonTopic] = useState<string | null>(null);
  const [lessonContent, setLessonContent] = useState<string | null>(null);
  const [isFetchingLesson, setIsFetchingLesson] = useState(false);
  const [lessonLanguage, setLessonLanguage] = useState<'English' | 'Hinglish'>('English');
  const [showLanguagePrompt, setShowLanguagePrompt] = useState(false);
  const [pendingTopic, setPendingTopic] = useState<string | null>(null);
  const [showProveItPrompt, setShowProveItPrompt] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [isFetchingQuiz, setIsFetchingQuiz] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [quizResults, setQuizResults] = useState<{ correct: number, total: number } | null>(null);
  const [isEvaluatingQuiz, setIsEvaluatingQuiz] = useState(false);

  useEffect(() => {
    const fetchHistory = async () => {
      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'sessions'),
          where('userId', '==', auth.currentUser.uid),
          orderBy('date', 'desc'),
          limit(5)
        );
        const snapshot = await getDocs(q);
        setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        console.error("Error fetching history:", error);
      }
    };
    fetchHistory();
  }, []);

  const handleFix = async (topic: string, lang?: 'English' | 'Hinglish') => {
    const targetLang = lang || lessonLanguage;
    setLessonTopic(topic);
    setIsFetchingLesson(true);
    try {
      const content = await getAILesson(topic, targetLang, profile.interests);
      setLessonContent(content);
    } catch (error) {
      console.error(error);
      toast.error("Failed to fetch AI lesson");
    } finally {
      setIsFetchingLesson(false);
    }
  };

  const startQuiz = async () => {
    if (!lessonTopic) return;
    setIsFetchingQuiz(true);
    setShowProveItPrompt(false);
    try {
      const questions = await getLessonQuiz(lessonTopic, lessonLanguage, profile.interests);
      setQuizQuestions(questions);
      setCurrentQuizIndex(0);
      setQuizResults(null);
      setQuizFeedback(null);
    } catch (error) {
      console.error(error);
      toast.error("Failed to generate quiz");
    } finally {
      setIsFetchingQuiz(false);
    }
  };

  const handleQuizAnswer = async (index: number) => {
    if (isEvaluatingQuiz || !lessonTopic) return;
    setIsEvaluatingQuiz(true);
    const question = quizQuestions[currentQuizIndex];
    const isCorrect = index === question.correctIndex;
    
    try {
      const feedback = await evaluateQuizAnswer(lessonTopic, question.question, question.options[index], isCorrect, lessonLanguage);
      setQuizFeedback(feedback);
      
      if (isCorrect) {
        setQuizResults(prev => ({
          correct: (prev?.correct || 0) + 1,
          total: (prev?.total || 0) + 1
        }));
      } else {
        setQuizResults(prev => ({
          correct: prev?.correct || 0,
          total: (prev?.total || 0) + 1
        }));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsEvaluatingQuiz(false);
    }
  };

  const nextQuizQuestion = () => {
    if (currentQuizIndex < quizQuestions.length - 1) {
      setCurrentQuizIndex(prev => prev + 1);
      setQuizFeedback(null);
    } else {
      // Quiz finished
      handleQuizFinish();
    }
  };

  const handleQuizFinish = async () => {
    if (!quizResults || !lessonTopic || !auth.currentUser) return;
    
    const passed = quizResults.correct === quizQuestions.length;
    
    if (passed) {
      toast.success("Congratulations! You've mastered this topic.");
      try {
        const userRef = doc(db, 'users', auth.currentUser.uid);
        await updateDoc(userRef, {
          improvementTags: arrayRemove(lessonTopic),
          fixedTags: arrayUnion(lessonTopic)
        });
      } catch (error) {
        console.error("Error updating fixed tags:", error);
      }
    } else {
      toast.error(`You got ${quizResults.correct}/${quizQuestions.length} correct. Try again to master it!`);
    }
    
    // Reset quiz state
    setQuizQuestions([]);
    setLessonTopic(null);
    setLessonContent(null);
    setQuizResults(null);
    setQuizFeedback(null);
  };

  const levelProgress = (profile.xp % 1000) / 10;

  return (
    <Layout title="Growth Dashboard">
      <div className="space-y-8 max-w-4xl mx-auto">
        {/* Level Progress */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 p-8 rounded-3xl bg-white/5 border border-white/10 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-10">
              <TrendingUp size={120} />
            </div>
            <div className="relative z-10">
              <div className="flex justify-between items-end mb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.5em] text-white/40 font-mono mb-1">Current Status</p>
                  <h2 className="text-4xl font-black tracking-tighter uppercase italic">Level {profile.level}</h2>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-orange-500 uppercase tracking-widest">{profile.xp % 1000} / 1000 XP</p>
                  <p className="text-[10px] text-white/40 uppercase tracking-widest">To Level {profile.level + 1}</p>
                </div>
              </div>
              <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${levelProgress}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-orange-500 to-orange-400"
                />
              </div>
            </div>
          </div>

          <div className="p-8 rounded-3xl bg-gradient-to-br from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 flex flex-col items-center justify-center text-center">
            <Sparkles size={48} className="text-yellow-500 mb-4" />
            <h3 className="text-4xl font-black tracking-tighter italic">{profile.streak || 0}</h3>
            <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/40">Day Streak</p>
            <div className="mt-4 flex gap-1">
              {[1, 2, 3, 4, 5, 6, 7].map(i => (
                <div key={i} className={cn(
                  "w-1.5 h-4 rounded-full",
                  i <= (profile.streak % 7 || (profile.streak > 0 ? 7 : 0)) ? "bg-yellow-500" : "bg-white/10"
                )} />
              ))}
            </div>
          </div>
        </div>

        {/* Strengths & Weaknesses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-green-500/5 border border-green-500/10">
            <div className="flex items-center gap-2 mb-6 text-green-500">
              <CheckCircle2 size={20} />
              <h3 className="font-bold uppercase tracking-widest text-xs">AI Strength Tags</h3>
            </div>
            <div className="space-y-3">
              {profile.strengthTags?.length > 0 ? profile.strengthTags.map((s: string, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-green-500/10 border border-green-500/20">
                  <span className="text-sm font-medium text-green-400">{s}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3].map(j => <div key={j} className="w-1 h-1 rounded-full bg-green-500" />)}
                  </div>
                </div>
              )) : (
                <p className="text-xs text-white/30 italic">Complete scenarios to identify strengths.</p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-blue-500/5 border border-blue-500/10">
            <div className="flex items-center gap-2 mb-6 text-blue-500">
              <Sparkles size={20} />
              <h3 className="font-bold uppercase tracking-widest text-xs">AI Improvement Tags</h3>
            </div>
            <div className="space-y-3">
              {profile.improvementTags?.length > 0 ? profile.improvementTags.map((w: string, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                  <span className="text-sm font-medium text-blue-400">{w}</span>
                  <button 
                    onClick={() => {
                      setPendingTopic(w);
                      setShowLanguagePrompt(true);
                    }} 
                    className="text-[10px] uppercase tracking-widest font-black text-blue-500 hover:underline"
                  >
                    Fix
                  </button>
                </div>
              )) : (
                <p className="text-xs text-white/30 italic">Complete scenarios to identify growth areas.</p>
              )}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-orange-500/5 border border-orange-500/10">
            <div className="flex items-center gap-2 mb-6 text-orange-500">
              <ShieldCheck size={20} />
              <h3 className="font-bold uppercase tracking-widest text-xs">Fixed Tags</h3>
            </div>
            <div className="space-y-3">
              {profile.fixedTags?.length > 0 ? profile.fixedTags.map((f: string, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-orange-500/10 border border-orange-500/20">
                  <span className="text-sm font-medium text-orange-400">{f}</span>
                  <div className="flex items-center gap-1 text-orange-500">
                    <CheckCircle2 size={14} />
                    <span className="text-[8px] font-black uppercase tracking-widest">Mastered</span>
                  </div>
                </div>
              )) : (
                <p className="text-xs text-white/30 italic">Master improvement tags to see them here.</p>
              )}
            </div>
          </div>
        </div>

        {/* AI Teacher Modal */}
        <AnimatePresence>
          {lessonTopic && (
            <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[110] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#0a0a0a] border border-white/10 rounded-3xl max-w-2xl w-full max-h-[80vh] flex flex-col relative overflow-hidden shadow-2xl shadow-blue-500/10"
              >
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-500">
                      <Brain size={20} />
                    </div>
                    <div>
                      <h3 className="font-black uppercase tracking-tight italic">AI Mentor Lesson</h3>
                      <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Topic: {lessonTopic}</p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto">
                    <div className="flex bg-white/5 p-1 rounded-lg border border-white/10 w-full sm:w-auto">
                      <button 
                        onClick={() => {
                          setLessonLanguage('English');
                          if (lessonTopic) handleFix(lessonTopic, 'English');
                        }}
                        className={cn(
                          "flex-1 sm:flex-none px-3 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md transition-all",
                          lessonLanguage === 'English' ? "bg-blue-500 text-white" : "text-white/40 hover:text-white"
                        )}
                      >
                        English
                      </button>
                      <button 
                        onClick={() => {
                          setLessonLanguage('Hinglish');
                          if (lessonTopic) handleFix(lessonTopic, 'Hinglish');
                        }}
                        className={cn(
                          "flex-1 sm:flex-none px-3 py-1 text-[10px] uppercase tracking-widest font-bold rounded-md transition-all",
                          lessonLanguage === 'Hinglish' ? "bg-blue-500 text-white" : "text-white/40 hover:text-white"
                        )}
                      >
                        Hinglish
                      </button>
                    </div>
                    <div className="flex items-center justify-end gap-3 border-t sm:border-t-0 border-white/5 pt-3 sm:pt-0">
                      {lessonContent && !isFetchingLesson && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500">
                          <VoicePlayer text={lessonContent} />
                          <span className="text-[10px] font-black uppercase tracking-widest">Listen</span>
                        </div>
                      )}
                      <button 
                        onClick={() => {
                          setLessonTopic(null);
                          setLessonContent(null);
                        }}
                        className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-white/40 hover:text-white transition-all border border-white/10"
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                  {isFetchingLesson ? (
                    <div className="flex flex-col items-center justify-center h-64 space-y-4">
                      <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                      <p className="text-xs text-white/40 uppercase tracking-widest font-bold animate-pulse">AI Mentor is preparing your lesson...</p>
                    </div>
                  ) : (
                    <div className="prose prose-invert prose-sm max-w-none">
                      <div className="markdown-body">
                        <ReactMarkdown>
                          {lessonContent || "No lesson content available."}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-white/10 bg-white/5 flex justify-end">
                  <button 
                    onClick={() => {
                      setShowProveItPrompt(true);
                    }}
                    className="px-6 h-12 bg-blue-500 text-white font-black uppercase tracking-widest rounded-xl hover:bg-blue-400 transition-all shadow-lg shadow-blue-500/20"
                  >
                    Got it, Coach!
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Prove It Prompt Modal */}
        <AnimatePresence>
          {showProveItPrompt && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[120] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl max-w-md w-full text-center relative overflow-hidden shadow-2xl shadow-orange-500/10"
              >
                <div className="w-20 h-20 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 mx-auto mb-6">
                  <Brain size={40} />
                </div>
                <h2 className="text-2xl font-black tracking-tighter uppercase italic mb-2">Now you have to prove it!</h2>
                <p className="text-white/60 text-sm mb-8 font-medium">
                  You've finished the lesson. Now, let's see if you've truly mastered <span className="text-orange-400">"{lessonTopic}"</span>.
                </p>
                
                <div className="grid grid-cols-1 gap-4">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={startQuiz}
                    className="w-full h-14 bg-orange-500 text-white rounded-xl font-bold uppercase tracking-widest text-xs shadow-lg shadow-orange-500/20"
                  >
                    Prove Now
                  </motion.button>
                  <button 
                    onClick={() => {
                      setShowProveItPrompt(false);
                      setLessonTopic(null);
                      setLessonContent(null);
                    }}
                    className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 hover:text-white transition-all"
                  >
                    Maybe Later
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Quiz Modal */}
        <AnimatePresence>
          {(isFetchingQuiz || quizQuestions.length > 0) && (
            <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[130] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#0a0a0a] border border-white/10 rounded-3xl max-w-xl w-full max-h-[80vh] flex flex-col relative overflow-hidden shadow-2xl shadow-orange-500/10"
              >
                {/* Header */}
                <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-500">
                      <HelpCircle size={20} />
                    </div>
                    <div>
                      <h3 className="font-black uppercase tracking-tight italic text-orange-500">Mastery Quiz</h3>
                      <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Topic: {lessonTopic}</p>
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-white/5 border border-white/10">
                    <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">Question {currentQuizIndex + 1}/{quizQuestions.length || 3}</span>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                  {isFetchingQuiz ? (
                    <div className="flex flex-col items-center justify-center h-64 space-y-4">
                      <div className="w-12 h-12 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin" />
                      <p className="text-xs text-white/40 uppercase tracking-widest font-bold animate-pulse">Generating your mastery quiz...</p>
                    </div>
                  ) : (
                    <div className="space-y-8">
                      <div className="p-6 rounded-2xl bg-white/5 border border-white/10">
                        <h4 className="text-lg font-bold leading-relaxed text-white">
                          {quizQuestions[currentQuizIndex].question}
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        {quizQuestions[currentQuizIndex].options.map((option: string, i: number) => (
                          <button
                            key={i}
                            disabled={quizFeedback !== null || isEvaluatingQuiz}
                            onClick={() => handleQuizAnswer(i)}
                            className={cn(
                              "w-full p-5 rounded-xl border text-left transition-all duration-300 flex items-center justify-between group",
                              quizFeedback !== null 
                                ? i === quizQuestions[currentQuizIndex].correctIndex
                                  ? "bg-green-500/10 border-green-500 text-green-500"
                                  : "bg-white/5 border-white/10 opacity-50"
                                : "bg-white/5 border-white/10 hover:border-orange-500/50 hover:bg-white/10"
                            )}
                          >
                            <span className="text-sm font-medium">{option}</span>
                            {quizFeedback !== null && i === quizQuestions[currentQuizIndex].correctIndex && <CheckCircle2 size={18} />}
                          </button>
                        ))}
                      </div>

                      <AnimatePresence>
                        {quizFeedback && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              "p-6 rounded-2xl border",
                              quizFeedback.toLowerCase().includes("correct") || quizFeedback.toLowerCase().includes("sahi")
                                ? "bg-green-500/5 border-green-500/20 text-green-400"
                                : "bg-red-500/5 border-red-500/20 text-red-400"
                            )}
                          >
                            <p className="text-sm leading-relaxed">{quizFeedback}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-white/10 bg-white/5 flex justify-end">
                  {quizFeedback && (
                    <button 
                      onClick={nextQuizQuestion}
                      className="px-8 h-12 bg-orange-500 text-white font-black uppercase tracking-widest rounded-xl hover:bg-orange-400 transition-all shadow-lg shadow-orange-500/20 flex items-center gap-2"
                    >
                      {currentQuizIndex < quizQuestions.length - 1 ? "Next Question" : "Finish Quiz"}
                      <ChevronRight size={18} />
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Improvement Action */}
        <button
          onClick={() => setShowPremium(true)}
          className="w-full p-6 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between group hover:bg-white/10 transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500">
              <Target size={24} />
            </div>
            <div className="text-left">
              <h3 className="font-bold uppercase tracking-tight">Personalized Improvement Plan</h3>
              <p className="text-xs text-white/50">AI-curated path to fix your weaknesses</p>
            </div>
          </div>
          <ArrowUpRight className="text-white/20 group-hover:text-white transition-all" />
        </button>

        {/* Session History */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-white/40 ml-2">
            <History size={16} />
            <h3 className="text-[10px] uppercase tracking-[0.3em] font-bold">Session History</h3>
          </div>
          <div className="space-y-3">
            {history.length > 0 ? history.map((session) => (
              <div key={session.id} className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/40">
                    <Clock size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold uppercase tracking-tight">{session.scenarioType}</h4>
                    <p className="text-[10px] text-white/40 font-mono">{new Date(session.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-orange-500">+{session.xpGained} XP</p>
                  <p className="text-[10px] text-white/40 uppercase tracking-widest">Success</p>
                </div>
              </div>
            )) : (
              <div className="p-8 rounded-2xl bg-white/5 border border-white/10 text-center">
                <p className="text-xs text-white/30 italic">No session history found. Start your first scenario!</p>
              </div>
            )}
          </div>
        </div>

        {/* Premium Modal */}
        {showPremium && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl max-w-md w-full text-center relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-blue-500 to-orange-500" />
              <Crown className="mx-auto text-orange-500 mb-6" size={48} />
              <h2 className="text-3xl font-black tracking-tighter uppercase italic mb-2">Nexora Premium</h2>
              <p className="text-white/60 text-sm mb-8">Unlock advanced AI analysis, unlimited scenarios, and personalized weakness training.</p>
              
              <div className="space-y-3 mb-8">
                {[
                  { label: 'Weekly Trial', price: '₹51' },
                  { label: 'Monthly Plan', price: '₹499' },
                  { label: '1-Year (Best Value)', price: '₹3999' },
                ].map((plan) => (
                  <button key={plan.label} className="w-full h-14 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between px-6 hover:bg-white/10 transition-all">
                    <span className="font-bold uppercase tracking-tight text-xs">{plan.label}</span>
                    <span className="font-black text-orange-500">{plan.price}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-4">
                <button onClick={() => setShowPremium(false)} className="flex-1 h-12 bg-white/5 text-white font-bold rounded-xl uppercase tracking-tight text-xs">Later</button>
                <button 
                  onClick={() => {
                    toast.success("Upgrade successful! (Simulation)");
                    setShowPremium(false);
                  }}
                  className="flex-1 h-12 bg-orange-500 text-white font-bold rounded-xl uppercase tracking-tight text-xs shadow-lg shadow-orange-500/20"
                >
                  Upgrade Now
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Language Selection Prompt */}
        <AnimatePresence>
          {showLanguagePrompt && pendingTopic && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[150] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl max-w-md w-full text-center relative overflow-hidden shadow-2xl shadow-blue-500/10"
              >
                <div className="w-20 h-20 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 mx-auto mb-6">
                  <Languages size={40} />
                </div>
                <h2 className="text-2xl font-black tracking-tighter uppercase italic mb-2">Select Language</h2>
                <p className="text-white/60 text-sm mb-8 font-medium">
                  Choose your preferred language for the AI Mentor Lesson on <span className="text-blue-400">"{pendingTopic}"</span>.
                </p>
                
                <div className="grid grid-cols-1 gap-4 mb-6">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setLessonLanguage('English');
                      setShowLanguagePrompt(false);
                      handleFix(pendingTopic, 'English');
                      setPendingTopic(null);
                    }}
                    className="w-full h-14 bg-white/5 border border-white/10 rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-white/10 transition-all"
                  >
                    English
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setLessonLanguage('Hinglish');
                      setShowLanguagePrompt(false);
                      handleFix(pendingTopic, 'Hinglish');
                      setPendingTopic(null);
                    }}
                    className="w-full h-14 bg-blue-500 text-white rounded-xl font-bold uppercase tracking-widest text-xs shadow-lg shadow-blue-500/20"
                  >
                    Hinglish (Hindi + English)
                  </motion.button>
                </div>

                <button 
                  onClick={() => {
                    setShowLanguagePrompt(false);
                    setPendingTopic(null);
                  }}
                  className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 hover:text-white transition-all"
                >
                  Cancel
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
