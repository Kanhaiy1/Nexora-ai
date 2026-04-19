import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { db, auth, handleFirestoreError, OperationType, storage, handleStorageError } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, addDoc, serverTimestamp, where, updateDoc, doc, increment, arrayUnion, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Users, MessageSquare, Heart, Share2, Send, Filter, Play, User, Zap, Volume2, VolumeX, ChevronUp, ChevronDown, X, Trash2, Video, Image, Camera, Search, Plus, Lock, Unlock, Clock, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import ConfirmModal from '../components/ConfirmModal';

function SwipItem({ 
  swip, 
  isMuted, 
  setIsMuted, 
  handleLike, 
  handleShare, 
  setShowComments, 
  setCurrentSwipId,
  showHeartAnim,
  setShowHeartAnim
}: any) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLiked, setIsLiked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [lastClickTime, setLastClickTime] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const isAuthor = auth.currentUser?.uid === swip.authorId;

  const handleDelete = async () => {
    const swipRef = doc(db, 'posts', swip.id);
    try {
      await deleteDoc(swipRef);
      toast.success("Swip deleted successfully");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, swipRef.path);
    }
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            videoRef.current?.play().catch(() => {});
            setIsPlaying(true);
            setCurrentSwipId(swip.id);
          } else {
            videoRef.current?.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: 0.7 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    const video = videoRef.current;
    const handleTimeUpdate = () => {
      if (video) {
        setProgress((video.currentTime / video.duration) * 100);
      }
    };

    video?.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      observer.disconnect();
      video?.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [swip.id, setCurrentSwipId]);

  const handleTap = () => {
    const now = Date.now();
    if (now - lastClickTime < 300) {
      // Double tap
      if (!isLiked) {
        handleLike(swip.id);
        setIsLiked(true);
      }
      setShowHeartAnim(true);
      setTimeout(() => setShowHeartAnim(false), 800);
      setLastClickTime(0); // Reset to prevent triple tap issues
    } else {
      // Single tap - toggle play/pause
      if (videoRef.current) {
        if (videoRef.current.paused) {
          videoRef.current.play();
          setIsPlaying(true);
        } else {
          videoRef.current.pause();
          setIsPlaying(false);
        }
      }
      setLastClickTime(now);
    }
  };

  return (
    <div 
      ref={containerRef}
      className="w-full h-full relative snap-start shrink-0 overflow-hidden"
      onClick={handleTap}
    >
      <video 
        ref={videoRef}
        src={swip.videoUrl || 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4'} 
        className="w-full h-full object-cover" 
        loop 
        muted={isMuted}
        playsInline
        onError={(e) => {
          console.error("Swip video error", e);
          // If video fails, try to set a fallback or hide it
          const video = e.currentTarget;
          if (video.src !== 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4') {
            video.src = 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4';
          }
        }}
      />
      
      {/* Play/Pause Indicator Overlay */}
      <AnimatePresence>
        {!isPlaying && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.5 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-xl flex items-center justify-center text-white">
              <Play size={32} fill="currentColor" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/80 pointer-events-none" />
      
      {/* Progress Bar */}
      <div className="absolute bottom-0 left-0 w-full h-1 bg-white/10 z-20">
        <motion.div 
          className="h-full bg-orange-500"
          style={{ width: `${progress}%` }}
          transition={{ type: 'spring', bounce: 0, duration: 0.1 }}
        />
      </div>
      
      {/* Mute Toggle */}
      <button 
        onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); }}
        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-black/40 backdrop-blur-xl flex items-center justify-center text-white hover:bg-black/60 transition-all z-20"
      >
        {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      
      {/* Swip Overlay */}
      <div className="absolute bottom-0 left-0 w-full p-8 space-y-4 pointer-events-none">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-xl flex items-center justify-center text-white">
            <User size={20} />
          </div>
          <div>
            <h4 className="text-sm font-black tracking-tight text-white">{swip.authorName}</h4>
            <button 
              onClick={(e) => { e.stopPropagation(); toast.success(`Following ${swip.authorName}`); }}
              className="text-[10px] font-bold text-orange-500 uppercase tracking-widest pointer-events-auto"
            >
              Follow
            </button>
          </div>
        </div>
        <p className="text-sm text-white/90 leading-tight line-clamp-2">{swip.content}</p>
        
        {/* Music Track Name Scrolling */}
        <div className="flex items-center gap-2 overflow-hidden w-48">
          <Zap size={12} className="text-orange-500 shrink-0" />
          <div className="whitespace-nowrap animate-marquee text-[10px] font-bold text-white/60 uppercase tracking-widest">
            Original Audio • {swip.authorName} • AI Strategy Insights • 
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {swip.hashtags?.map((tag: string, i: number) => (
            <span key={i} className="text-[10px] font-bold text-orange-500">#{tag}</span>
          ))}
        </div>
      </div>

      {/* Side Actions */}
      <div className="absolute right-4 bottom-24 flex flex-col gap-6 items-center">
        {isAuthor && (
          <button 
            onClick={(e) => { e.stopPropagation(); setShowDeleteConfirm(true); }} 
            className="flex flex-col items-center gap-1 group"
          >
            <div className="w-12 h-12 rounded-full bg-red-500/10 backdrop-blur-xl border border-red-500/20 flex items-center justify-center text-red-500 hover:bg-red-500 hover:text-white transition-all">
              <Trash2 size={24} />
            </div>
            <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">Delete</span>
          </button>
        )}
        <button 
          onClick={(e) => { e.stopPropagation(); handleLike(swip.id); setIsLiked(true); }} 
          className="flex flex-col items-center gap-1"
        >
          <div className={cn(
            "w-12 h-12 rounded-full backdrop-blur-xl flex items-center justify-center transition-all",
            isLiked ? "bg-red-500 text-white" : "bg-white/10 text-white hover:text-red-500"
          )}>
            <Heart size={24} fill={isLiked ? "currentColor" : "none"} />
          </div>
          <span className="text-[10px] font-bold text-white">{swip.likes + (isLiked ? 1 : 0) || 0}</span>
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); setShowComments(true); }} 
          className="flex flex-col items-center gap-1"
        >
          <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white hover:text-blue-500 transition-all">
            <MessageSquare size={24} />
          </div>
          <span className="text-[10px] font-bold text-white">{swip.comments || 0}</span>
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); handleShare(swip.id); }} 
          className="flex flex-col items-center gap-1"
        >
          <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-xl flex items-center justify-center text-white hover:text-green-500 transition-all">
            <Share2 size={24} />
          </div>
        </button>
      </div>

      {/* Heart Animation on Like */}
      <AnimatePresence>
        {showHeartAnim && (
          <motion.div 
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1.5, opacity: 1 }}
            exit={{ scale: 2, opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-50"
          >
            <Heart size={120} className="text-red-500 fill-red-500 drop-shadow-2xl" />
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Swip"
        message="Are you sure you want to permanently delete this swip? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}

export default function CommunityScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as 'feed' | 'swips' | 'groups') || 'feed';
  const [mode, setMode] = useState<'feed' | 'swips' | 'groups'>(initialMode);
  const [posts, setPosts] = useState<any[]>([]);
  const [swips, setSwips] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [newPost, setNewPost] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [deletePostId, setDeletePostId] = useState<string | null>(null);

  const [currentSwipId, setCurrentSwipId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<any[]>([]);
  const [showHeartAnim, setShowHeartAnim] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const categories = ['All', 'Trading', 'Business', 'Coding', 'Marketing', 'AI'];

  const handleLike = async (swipId: string) => {
    const swipRef = doc(db, 'posts', swipId);
    try {
      await updateDoc(swipRef, {
        likes: increment(1)
      });
      toast.success("Liked!");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, swipRef.path);
    }
  };

  const handleShare = (swipId: string) => {
    const shareUrl = `${window.location.origin}/community?mode=swips&id=${swipId}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success("Live link copied to clipboard!");
  };

  const handleAddComment = async (swipId: string) => {
    if (!commentText.trim() || !auth.currentUser) return;
    const swipRef = doc(db, 'posts', swipId);
    const commentsColRef = collection(db, 'posts', swipId, 'comments');
    try {
      await updateDoc(swipRef, {
        comments: increment(1)
      });
      
      await addDoc(commentsColRef, {
        authorId: auth.currentUser.uid,
        authorName: profile.username,
        text: commentText,
        createdAt: serverTimestamp()
      });
      
      setCommentText('');
      toast.success("Comment added!");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, swipRef.path);
    }
  };

  useEffect(() => {
    if (showComments && currentSwipId) {
      const path = `posts/${currentSwipId}/comments`;
      const q = query(collection(db, path), orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(q, (snapshot) => {
        setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      });
      return () => unsub();
    }
  }, [showComments, currentSwipId]);

  useEffect(() => {
    const qPosts = query(collection(db, 'posts'), where('type', '==', 'post'), orderBy('createdAt', 'desc'), limit(20));
    const qSwips = query(collection(db, 'posts'), where('type', '==', 'swip'), orderBy('createdAt', 'desc'), limit(20));
    const qGroups = query(collection(db, 'groups'), orderBy('createdAt', 'desc'));
    
    const unsubPosts = onSnapshot(qPosts, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'posts');
    });

    const unsubSwips = onSnapshot(qSwips, (snapshot) => {
      setSwips(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'posts');
    });

    const unsubGroups = onSnapshot(qGroups, (snapshot) => {
      setGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Error fetching groups:", error);
    });

    return () => {
      unsubPosts();
      unsubSwips();
      unsubGroups();
    };
  }, []);

  const filteredGroups = groups.filter(group => {
    const matchesSearch = group.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         group.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || group.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePost = async () => {
    if ((!newPost.trim() && !selectedImage) || !auth.currentUser) return;
    setIsUploading(true);
    try {
      let imageUrl = null;
      if (selectedImage) {
        // Sanitize filename to avoid potential issues with special characters
        const sanitizedName = selectedImage.name.replace(/[^a-zA-Z0-9.]/g, '_');
        const storagePath = `posts/${auth.currentUser.uid}/${Date.now()}_${sanitizedName}`;
        const storageRef = ref(storage, storagePath);
        
        try {
          // Use uploadBytesResumable for better reliability and progress tracking if needed
          const uploadTask = uploadBytesResumable(storageRef, selectedImage);
          
          // Wait for upload to complete
          const snapshot = await new Promise<any>((resolve, reject) => {
            uploadTask.on('state_changed', 
              null, // progress
              (error) => reject(error),
              () => resolve(uploadTask.snapshot)
            );
          });
          
          imageUrl = await getDownloadURL(snapshot.ref);
        } catch (storageError) {
          console.error("Storage upload failed:", storageError);
          handleStorageError(storageError, OperationType.UPLOAD, storagePath);
          return; // Stop execution if upload fails
        }
      }

      const postData = {
        authorId: auth.currentUser.uid,
        authorName: isAnonymous ? 'Anonymous' : profile.username,
        content: newPost || "",
        imageUrl,
        hashtags: profile.interests || [],
        type: 'post',
        interests: profile.interests || [],
        anonymous: isAnonymous,
        createdAt: serverTimestamp(),
        likes: 0,
        comments: 0
      };

      console.log("Attempting to create post:", postData);
      await addDoc(collection(db, 'posts'), postData);
      
      setNewPost('');
      setSelectedImage(null);
      setImagePreview(null);
      toast.success("Post shared successfully!");
    } catch (error) {
      console.error("Error creating post:", error);
      handleFirestoreError(error, OperationType.CREATE, 'posts');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeletePost = async () => {
    if (!deletePostId) return;
    const postRef = doc(db, 'posts', deletePostId);
    try {
      await deleteDoc(postRef);
      toast.success("Post deleted successfully");
      setDeletePostId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, postRef.path);
    }
  };

  return (
    <Layout title="Community Hub">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Mode Switcher */}
        <div className="flex p-1 bg-white/5 rounded-2xl border border-white/10">
          <button
            onClick={() => setMode('feed')}
            className={cn(
              "flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-bold uppercase tracking-tight text-xs transition-all",
              mode === 'feed' ? "bg-white text-black shadow-xl" : "text-white/40 hover:text-white"
            )}
          >
            <MessageSquare size={16} /> Feed
          </button>
          <button
            onClick={() => setMode('swips')}
            className={cn(
              "flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-bold uppercase tracking-tight text-xs transition-all",
              mode === 'swips' ? "bg-orange-500 text-white shadow-xl shadow-orange-500/20" : "text-white/40 hover:text-white"
            )}
          >
            <Play size={16} /> Swips
          </button>
          <button
            onClick={() => setMode('groups')}
            className={cn(
              "flex-1 h-12 rounded-xl flex items-center justify-center gap-2 font-bold uppercase tracking-tight text-xs transition-all",
              mode === 'groups' ? "bg-green-500 text-white shadow-xl shadow-green-500/20" : "text-white/40 hover:text-white"
            )}
          >
            <Users size={16} /> Groups
          </button>
        </div>

        {mode === 'feed' ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 space-y-8">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-24 h-24 rounded-[2rem] bg-orange-500/10 flex items-center justify-center text-orange-500 shadow-2xl shadow-orange-500/5"
            >
              <MessageSquare size={48} className="animate-pulse" />
            </motion.div>
            
            <div className="space-y-4 max-w-md">
              <motion.h2 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-3xl font-black tracking-tighter uppercase italic"
              >
                🚧 Feed Feature Coming Soon
              </motion.h2>
              
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="space-y-4"
              >
                <p className="text-sm text-white/60 leading-relaxed">
                  We’re sorry, this service is not available yet. 
                  Our team is currently working on bringing the Community Feed to life.
                </p>
                
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-4 text-left">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-500 shrink-0">
                    <Zap size={20} fill="currentColor" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/80 leading-tight">
                    ⚡ Soon you’ll be able to share insights, ask questions, and connect with other creators.
                  </p>
                </div>
                
                <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 pt-4">
                  Thank you for your patience and support — stay tuned for updates!
                </p>
              </motion.div>
            </div>

            <motion.button
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              onClick={() => setMode('groups')}
              className="px-8 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white/40 hover:bg-white/10 hover:text-white transition-all"
            >
              Explore Groups
            </motion.button>
          </div>
        ) : mode === 'groups' ? (
          <div className="space-y-8">
            {/* Header Actions */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                <input
                  type="text"
                  placeholder="Search groups..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 text-sm focus:border-green-500 outline-none transition-all"
                />
              </div>
              <button
                onClick={() => navigate('/groups/create')}
                className="h-14 px-8 bg-green-500 text-white rounded-2xl font-bold flex items-center gap-2 shadow-xl shadow-green-500/20 hover:scale-[1.02] transition-all whitespace-nowrap w-full md:w-auto"
              >
                <Plus size={20} /> Create Group
              </button>
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-6 h-10 rounded-full border text-[10px] uppercase tracking-widest font-bold transition-all whitespace-nowrap",
                    activeCategory === cat ? "bg-white text-black border-white" : "bg-white/5 border-white/10 text-white/40 hover:text-white"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Groups Grid */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : filteredGroups.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredGroups.map((group) => (
                  <motion.div
                    key={group.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => navigate(`/groups/${group.id}`)}
                    className="p-6 rounded-3xl bg-white/5 border border-white/10 hover:border-green-500/50 transition-all cursor-pointer group relative overflow-hidden"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-green-500/10 text-green-500 text-[8px] font-bold uppercase tracking-widest">
                            {group.category}
                          </span>
                          {group.accessType === 'paid' ? (
                            <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 text-[8px] font-bold uppercase tracking-widest flex items-center gap-1">
                              <Lock size={8} /> Paid (₹{group.entryFee})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 text-[8px] font-bold uppercase tracking-widest flex items-center gap-1">
                              <Unlock size={8} /> Free
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-black tracking-tighter uppercase italic group-hover:text-green-500 transition-colors">
                          {group.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1 text-white/40 text-[10px] font-bold uppercase">
                        <Users size={12} /> {group.memberCount}/{group.memberLimit}
                      </div>
                    </div>

                    <p className="text-xs text-white/60 line-clamp-2 mb-6 font-medium leading-relaxed">
                      {group.description || "No description provided."}
                    </p>

                    <div className="flex items-center justify-between pt-4 border-t border-white/5">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-white/40 uppercase tracking-widest">
                        <Clock size={12} /> {new Date(group.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="flex items-center gap-1 text-green-500 font-bold text-[10px] uppercase tracking-widest">
                        Join Group <ChevronRight size={14} />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center text-white/20 mx-auto">
                  <MessageSquare size={32} />
                </div>
                <p className="text-sm text-white/40 uppercase tracking-widest font-bold">No groups found in this category</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 space-y-8">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-24 h-24 rounded-[2rem] bg-orange-500/10 flex items-center justify-center text-orange-500 shadow-2xl shadow-orange-500/5"
            >
              <Video size={48} className="animate-pulse" />
            </motion.div>
            
            <div className="space-y-4 max-w-md">
              <motion.h2 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-3xl font-black tracking-tighter uppercase italic"
              >
                🚧 Swips Feature Coming Soon
              </motion.h2>
              
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="space-y-4"
              >
                <p className="text-sm text-white/60 leading-relaxed">
                  We’re sorry, this service is not available yet. 
                  Our team is currently working on bringing Swips to life.
                </p>
                
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-4 text-left">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-500 shrink-0">
                    <Play size={20} fill="currentColor" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/80 leading-tight">
                    🎬 Soon you’ll be able to create and explore short video content right here on Nexora AI.
                  </p>
                </div>
                
                <p className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/20 pt-4">
                  Thank you for your patience and support — stay tuned for updates!
                </p>
              </motion.div>
            </div>

            <motion.button
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              onClick={() => setMode('feed')}
              className="px-8 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white/40 hover:bg-white/10 hover:text-white transition-all"
            >
              Back to Feed
            </motion.button>
          </div>
        )}

        <ConfirmModal
          isOpen={!!deletePostId}
          onClose={() => setDeletePostId(null)}
          onConfirm={handleDeletePost}
          title="Delete Post"
          message="Are you sure you want to permanently delete this post? This action cannot be undone."
          confirmText="Delete"
          variant="danger"
        />
      </div>
    </Layout>
  );
}
