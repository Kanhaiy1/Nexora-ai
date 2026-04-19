import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { TrendingUp, Users, MessageSquare, Share2, Heart, ChevronLeft, Sparkles, BarChart3, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { analyzeCreatorPerformance } from '../services/gemini';
import { toast } from 'sonner';

export default function ContentHubScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiFeedback, setAiFeedback] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'posts'),
          where('authorId', '==', auth.currentUser.uid),
          orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        const postsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPosts(postsData);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const handleGetAiFeedback = async () => {
    if (posts.length === 0) return;
    setIsAnalyzing(true);
    try {
      const stats = {
        totalPosts: posts.length,
        totalLikes: posts.reduce((acc, p) => acc + (p.likes || 0), 0),
        totalComments: posts.reduce((acc, p) => acc + (p.comments || 0), 0),
        totalShares: posts.reduce((acc, p) => acc + (p.shares || 0), 0),
        bestPost: posts.sort((a, b) => (b.likes || 0) - (a.likes || 0))[0]
      };
      const feedback = await analyzeCreatorPerformance(stats);
      setAiFeedback(feedback);
      toast.success("AI Analysis Complete!");
    } catch (error) {
      console.error(error);
      toast.error("AI Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const totalLikes = posts.reduce((acc, p) => acc + (p.likes || 0), 0);
  const totalComments = posts.reduce((acc, p) => acc + (p.comments || 0), 0);
  const totalShares = posts.reduce((acc, p) => acc + (p.shares || 0), 0);
  const bestPost = [...posts].sort((a, b) => (b.likes || 0) - (a.likes || 0))[0];
  const worstPost = [...posts].sort((a, b) => (a.likes || 0) - (b.likes || 0))[0];

  return (
    <Layout title="Content Hub">
      <div className="max-w-4xl mx-auto space-y-8">
        <button onClick={() => navigate('/creator')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all text-xs uppercase tracking-widest font-bold">
          <ChevronLeft size={16} /> Back to Creator Hub
        </button>

        {/* Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Posts', value: posts.length, icon: BarChart3, trend: '+12%', up: true },
            { label: 'Total Likes', value: totalLikes, icon: Heart, trend: '+5%', up: true },
            { label: 'Comments', value: totalComments, icon: MessageSquare, trend: '-2%', up: false },
            { label: 'Shares', value: totalShares, icon: Share2, trend: '+8%', up: true },
          ].map((stat) => (
            <div key={stat.label} className="p-6 rounded-3xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <stat.icon size={16} className="text-white/20" />
                <span className={cn("text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5", stat.up ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500")}>
                  {stat.up ? <ArrowUpRight size={8} /> : <ArrowDownRight size={8} />} {stat.trend}
                </span>
              </div>
              <p className="text-2xl font-black tracking-tighter">{stat.value}</p>
              <p className="text-[10px] uppercase tracking-widest text-white/40 font-mono">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Best/Worst Performance */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-8 rounded-3xl bg-green-500/5 border border-green-500/10 space-y-4">
            <h3 className="text-xs uppercase tracking-widest font-bold text-green-500 flex items-center gap-2">
              <TrendingUp size={14} /> Best Performing Post
            </h3>
            {bestPost ? (
              <div className="space-y-2">
                <p className="text-sm text-white/80 line-clamp-2">{bestPost.content}</p>
                <div className="flex gap-4 text-[10px] font-bold text-white/40 uppercase">
                  <span>{bestPost.likes} Likes</span>
                  <span>{bestPost.comments} Comments</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/20 uppercase tracking-widest">No data yet</p>
            )}
          </div>

          <div className="p-8 rounded-3xl bg-red-500/5 border border-red-500/10 space-y-4">
            <h3 className="text-xs uppercase tracking-widest font-bold text-red-500 flex items-center gap-2">
              <TrendingUp size={14} className="rotate-180" /> Needs Improvement
            </h3>
            {worstPost ? (
              <div className="space-y-2">
                <p className="text-sm text-white/80 line-clamp-2">{worstPost.content}</p>
                <div className="flex gap-4 text-[10px] font-bold text-white/40 uppercase">
                  <span>{worstPost.likes} Likes</span>
                  <span>{worstPost.comments} Comments</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/20 uppercase tracking-widest">No data yet</p>
            )}
          </div>
        </div>

        {/* AI Feedback */}
        <div className="p-8 rounded-3xl bg-gradient-to-br from-orange-500/10 to-purple-500/10 border border-white/10 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black tracking-tighter uppercase italic flex items-center gap-2">
              <Sparkles size={20} className="text-orange-500" /> AI Performance Feedback
            </h3>
            <button
              onClick={handleGetAiFeedback}
              disabled={posts.length === 0 || isAnalyzing}
              className="px-6 h-10 bg-orange-500 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl shadow-lg shadow-orange-500/20 disabled:opacity-50"
            >
              {isAnalyzing ? "Analyzing..." : "Refresh Analysis"}
            </button>
          </div>

          {aiFeedback ? (
            <div className="prose prose-invert max-w-none">
              <p className="text-sm text-white/70 leading-relaxed whitespace-pre-wrap">{aiFeedback}</p>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-xs text-white/20 uppercase tracking-widest">Click refresh to get AI insights on your content</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
