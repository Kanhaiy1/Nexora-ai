import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { PenTool, Crown, TrendingUp, Users, Zap, ChevronRight, Star, CheckCircle2, ArrowUpRight, MessageSquare, User, Sparkles, Plus, Share2, Video, BarChart3, Building2, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { doc, updateDoc, collection, query, where, orderBy, onSnapshot, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import VerificationModal from '../components/VerificationModal';
import ConfirmModal from '../components/ConfirmModal';
import ComingSoonModal from '../components/ComingSoonModal';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

export default function CreatorScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [isCreator, setIsCreator] = useState(profile.isCreator);
  const [showVerification, setShowVerification] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);

  useEffect(() => {
    // Show coming soon popup if they are already in creator mode or when they enter
    if (isCreator) {
      setShowComingSoon(true);
    }
  }, []);

  const handleSwitch = async () => {
    // Instead of switching, show the coming soon popup
    setShowComingSoon(true);
    return;
    
    /* Original logic commented out for now
    if (!auth.currentUser) return;
    const userRef = doc(db, 'users', auth.currentUser.uid);
    try {
      const newState = !isCreator;
      setIsCreator(newState);
      await updateDoc(userRef, { isCreator: newState });
      toast.success(newState ? "Creator Mode Activated!" : "Switched to Normal Mode");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userRef.path);
    }
    */
  };

  if (!isCreator) {
    return (
      <Layout title="Creator Mode">
        <div className="max-w-2xl mx-auto flex flex-col items-center justify-center h-[70vh] text-center space-y-8">
          <div className="w-24 h-24 rounded-3xl bg-orange-500/10 flex items-center justify-center text-orange-500">
            <PenTool size={48} />
          </div>
          <div>
            <h2 className="text-4xl font-black tracking-tighter uppercase italic mb-4">Become a Creator</h2>
            <p className="text-white/60 text-sm max-w-md mx-auto leading-relaxed">
              Share your expertise, build your impact score, and unlock exclusive rewards. 
              Join the elite circle of Nexora creators.
            </p>
          </div>
          <button
            onClick={handleSwitch}
            className="px-12 h-16 bg-orange-500 text-white font-bold rounded-2xl uppercase tracking-tight shadow-xl shadow-orange-500/20 hover:scale-105 transition-all"
          >
            Activate Creator Mode
          </button>

          <ComingSoonModal 
            isOpen={showComingSoon} 
            onClose={() => setShowComingSoon(false)}
            featureName="Creator Mode"
            message="Our team is currently working on bringing the Creator Hub to life. Soon you'll be able to share your expertise and build your impact score!"
          />
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Creator Dashboard">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Creator Header */}
        <div className="p-8 rounded-3xl bg-gradient-to-br from-orange-500/20 to-purple-500/20 border border-white/10 flex flex-col md:flex-row items-center gap-8">
          <div className="w-24 h-24 rounded-full bg-white/10 flex items-center justify-center relative shadow-2xl">
            <User size={48} className="text-white/40" />
            <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-orange-500 border-4 border-[#050505] flex items-center justify-center">
              <Star size={16} className="text-white" fill="currentColor" />
            </div>
          </div>
          <div className="flex-1 text-center md:text-left">
            <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
              <h2 className="text-3xl font-black tracking-tighter uppercase italic">{profile.username}</h2>
              {profile.isVerified && (
                <CheckCircle2 size={24} className="text-blue-500 fill-blue-500/20" />
              )}
            </div>
            <p className="text-xs text-white/40 uppercase tracking-[0.3em] font-mono mb-4">Level {profile.creatorLevel} Elite Creator</p>
            
            <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-6">
              {profile.strengthTags?.slice(0, 2).map((tag: string, i: number) => (
                <span key={i} className="px-2 py-0.5 bg-green-500/10 border border-green-500/20 rounded-full text-[8px] font-bold uppercase tracking-widest text-green-500 flex items-center gap-1">
                  <CheckCircle2 size={8} /> {tag}
                </span>
              ))}
              {profile.improvementTags?.slice(0, 1).map((tag: string, i: number) => (
                <span key={i} className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-[8px] font-bold uppercase tracking-widest text-blue-400 flex items-center gap-1">
                  <Sparkles size={8} /> {tag}
                </span>
              ))}
            </div>

            {!profile.isVerified && (
              <button 
                onClick={() => setShowVerification(true)}
                className="px-4 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest text-orange-500 hover:bg-orange-500 hover:text-white transition-all flex items-center gap-2 mx-auto md:mx-0"
              >
                <Crown size={12} /> Get Verified
              </button>
            )}
          </div>
          <div className="bg-black/50 backdrop-blur-xl p-6 rounded-2xl border border-white/10 text-center min-w-[140px]">
            <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Impact Score</p>
            <p className="text-3xl font-black text-orange-500">{profile.impactScore}</p>
          </div>
        </div>

        {/* Creator Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button 
            onClick={() => navigate('/create-post')}
            className="p-8 rounded-3xl bg-orange-500 text-white flex items-center justify-between group shadow-2xl shadow-orange-500/20 hover:scale-[1.02] transition-all"
          >
            <div className="text-left">
              <h3 className="text-2xl font-black tracking-tighter uppercase italic mb-1">Create Post</h3>
              <p className="text-white/80 text-xs font-medium">Share your insights with the community</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center group-hover:bg-white/30 transition-all">
              <Plus size={24} />
            </div>
          </button>

          <button 
            onClick={() => navigate('/create-swip')}
            className="p-8 rounded-3xl bg-blue-600 text-white flex items-center justify-between group shadow-2xl shadow-blue-600/20 hover:scale-[1.02] transition-all"
          >
            <div className="text-left">
              <h3 className="text-2xl font-black tracking-tighter uppercase italic mb-1">Create Swip</h3>
              <p className="text-white/80 text-xs font-medium">Short vertical videos for viral reach</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center group-hover:bg-white/30 transition-all">
              <Video size={24} />
            </div>
          </button>
        </div>

        {/* Creator Dashboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button 
            onClick={() => navigate('/content-hub')}
            className="p-6 rounded-3xl bg-white/5 border border-white/10 text-left hover:bg-white/10 transition-all group space-y-4"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-500">
              <BarChart3 size={20} />
            </div>
            <div>
              <h3 className="font-bold uppercase tracking-tight text-sm">Content Hub</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1">Analytics & Performance</p>
            </div>
            <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-purple-500 group-hover:translate-x-1 transition-transform">
              View Stats <ChevronRight size={12} />
            </div>
          </button>

          <button 
            onClick={() => navigate('/ai-strategy')}
            className="p-6 rounded-3xl bg-white/5 border border-white/10 text-left hover:bg-white/10 transition-all group space-y-4"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="font-bold uppercase tracking-tight text-sm">AI Strategy</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1">Viral Content Ideas</p>
            </div>
            <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-orange-500 group-hover:translate-x-1 transition-transform">
              Get Ideas <ChevronRight size={12} />
            </div>
          </button>

          <button 
            onClick={() => navigate('/brand-portal')}
            className="p-6 rounded-3xl bg-white/5 border border-white/10 text-left hover:bg-white/10 transition-all group space-y-4"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Building2 size={20} />
            </div>
            <div>
              <h3 className="font-bold uppercase tracking-tight text-sm">Brand Portal</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest mt-1">Collabs & Earnings</p>
            </div>
            <div className="flex items-center text-[10px] uppercase tracking-widest font-bold text-blue-500 group-hover:translate-x-1 transition-transform">
              Manage Deals <ChevronRight size={12} />
            </div>
          </button>
        </div>

        {/* Switch Back */}
        <div className="pt-8 flex justify-center">
          <button
            onClick={handleSwitch}
            className="text-[10px] uppercase tracking-widest font-bold text-white/20 hover:text-white transition-all"
          >
            Switch to Normal Mode
          </button>
        </div>

        {showVerification && (
          <VerificationModal onClose={() => setShowVerification(false)} />
        )}

        <ComingSoonModal 
          isOpen={showComingSoon} 
          onClose={() => setShowComingSoon(false)}
          featureName="Creator Mode"
          message="Our team is currently working on bringing the Creator Hub to life. Soon you'll be able to share your expertise and build your impact score!"
        />
      </div>
    </Layout>
  );
}

function MyContentSection() {
  const [mySwips, setMySwips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleDelete = async () => {
    if (!deleteId) return;
    const swipRef = doc(db, 'posts', deleteId);
    try {
      await deleteDoc(swipRef);
      toast.success("Swip deleted successfully");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, swipRef.path);
    }
  };

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(
      collection(db, 'posts'), 
      where('authorId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((p: any) => p.type === 'swip')
        .slice(0, 6);
      setMySwips(docs);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  if (loading) return null;
  if (mySwips.length === 0) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-black uppercase tracking-widest italic text-white flex items-center gap-2">
          <Video size={16} className="text-orange-500" /> My Swips
        </h3>
        <button 
          onClick={() => navigate('/community?mode=swips')}
          className="text-[10px] uppercase tracking-widest font-bold text-white/40 hover:text-white"
        >
          View All
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {mySwips.map((swip) => (
          <motion.div 
            key={swip.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="aspect-[9/16] rounded-2xl bg-white/5 border border-white/10 overflow-hidden relative group cursor-pointer"
            onClick={() => navigate('/community?mode=swips')}
          >
            <video 
              src={swip.videoUrl || 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4'} 
              className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity"
              muted
              playsInline
              onError={(e) => {
                const video = e.currentTarget;
                if (video.src !== 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4') {
                  video.src = 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4';
                }
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            <div className="absolute bottom-2 left-2 right-2">
              <p className="text-[8px] text-white font-bold line-clamp-1 uppercase tracking-tight">{swip.content}</p>
            </div>
            {/* Delete Button */}
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setDeleteId(swip.id);
              }}
              className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-red-500/20 backdrop-blur-md border border-red-500/30 flex items-center justify-center text-red-500 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500 hover:text-white"
            >
              <Trash2 size={12} />
            </button>
          </motion.div>
        ))}
      </div>

      <ConfirmModal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Swip"
        message="Are you sure you want to delete this swip?"
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}

