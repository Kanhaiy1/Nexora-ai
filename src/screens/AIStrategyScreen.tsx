import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { Sparkles, TrendingUp, Clock, Target, ChevronLeft, Plus, Send, Hash, Zap } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { generateContentIdeas, generateSpeech } from '../services/gemini';
import { toast } from 'sonner';
import VoicePlayer from '../components/VoicePlayer';

export default function AIStrategyScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [ideas, setIdeas] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!auth.currentUser) return;
    setIsGenerating(true);
    try {
      const result = await generateContentIdeas(profile.interests || []);
      setIdeas(result);
      toast.success("Viral ideas generated!");
    } catch (error) {
      console.error(error);
      toast.error("Failed to generate ideas.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUseIdea = (idea: any) => {
    // Navigate to create screen with pre-filled data
    navigate(`/create-post?caption=${encodeURIComponent(idea.caption)}&hashtags=${encodeURIComponent(idea.hashtags.join(','))}`);
  };

  return (
    <Layout title="AI Content Strategy">
      <div className="max-w-4xl mx-auto space-y-8">
        <button onClick={() => navigate('/creator')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all text-xs uppercase tracking-widest font-bold">
          <ChevronLeft size={16} /> Back to Creator Hub
        </button>

        {/* Strategy Header */}
        <div className="p-12 rounded-3xl bg-gradient-to-br from-orange-500/20 to-purple-500/20 border border-white/10 text-center space-y-6">
          <div className="w-20 h-20 rounded-3xl bg-orange-500/10 flex items-center justify-center text-orange-500 mx-auto">
            <Sparkles size={40} />
          </div>
          <div className="max-w-md mx-auto">
            <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-2">AI Content Engine</h2>
            <p className="text-white/60 text-sm leading-relaxed">
              Our AI analyzes your audience and trending topics to suggest high-impact content ideas.
            </p>
          </div>
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-12 h-16 bg-orange-500 text-white font-bold rounded-2xl uppercase tracking-tight shadow-xl shadow-orange-500/20 hover:scale-105 transition-all disabled:opacity-50"
          >
            {isGenerating ? "Analyzing Trends..." : "Generate Viral Ideas"}
          </button>
        </div>

        {/* Suggested Ideas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {ideas.map((idea, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6 flex flex-col"
            >
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                  {idea.category}
                </span>
                <div className="flex items-center gap-1 text-orange-500">
                  <TrendingUp size={14} />
                  <span className="text-xs font-black">{idea.expectedEngagement}% Score</span>
                </div>
              </div>

              <div className="flex-1 space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <p className="text-lg font-bold leading-tight text-white/90">{idea.caption}</p>
                  <VoicePlayer text={idea.caption} className="scale-75 origin-right" />
                </div>
                <div className="flex flex-wrap gap-2">
                  {idea.hashtags.map((tag: string, j: number) => (
                    <span key={j} className="text-[10px] font-bold text-white/30">#{tag}</span>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 text-white/40">
                    <Clock size={12} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{idea.postingTime}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleUseIdea(idea)}
                  className="px-6 h-10 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white hover:bg-orange-500 hover:border-orange-500 transition-all flex items-center gap-2"
                >
                  Use Idea <Plus size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </div>

        {ideas.length === 0 && !isGenerating && (
          <div className="text-center py-20">
            <Zap size={48} className="text-white/5 mx-auto mb-4" />
            <p className="text-xs text-white/20 uppercase tracking-widest">Click generate to see AI content suggestions</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
