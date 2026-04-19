import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { Play, Video, Sparkles, User, ChevronLeft, Check, Send, Hash, Upload, X, Volume2, VolumeX, Wand2, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth, storage, handleFirestoreError, OperationType, handleStorageError } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { useNavigate } from 'react-router-dom';
import { optimizePost } from '../services/gemini';
import { GoogleGenAI } from "@google/genai";
import { toast } from 'sonner';

export default function CreateSwipScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState('');
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [category, setCategory] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [isPreviewMuted, setIsPreviewMuted] = useState(true);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [generationStep, setGenerationStep] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type.startsWith('video/')) {
        setSelectedFile(file);
        const url = URL.createObjectURL(file);
        setVideoUrl(url);
        toast.success("Video selected! Note: Uploaded videos are temporary in this preview.");
      } else {
        toast.error("Please select a valid video file.");
      }
    }
  };

  const handleGenerateAIVideo = async () => {
    if (!content.trim()) {
      toast.error("Please enter a caption first to guide the AI.");
      return;
    }

    setIsGeneratingVideo(true);
    setGenerationStep('Analyzing prompt...');
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      setGenerationStep('Generating cinematic visuals...');
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-lite-generate-preview',
        prompt: `A cinematic, high-quality vertical video for Nexora AI: ${content}. Professional lighting, dynamic movement, 4k resolution feel.`,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '9:16'
        }
      });

      // Poll for completion
      let attempts = 0;
      while (!operation.done && attempts < 30) {
        setGenerationStep(`Rendering frames... (${attempts * 3}%)`);
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
        attempts++;
      }

      if (operation.done && operation.response?.generatedVideos?.[0]?.video?.uri) {
        const downloadLink = operation.response.generatedVideos[0].video.uri;
        const response = await fetch(downloadLink, {
          method: 'GET',
          headers: {
            'x-goog-api-key': process.env.GEMINI_API_KEY!,
          },
        });
        const blob = await response.blob();
        setVideoBlob(blob);
        const url = URL.createObjectURL(blob);
        setVideoUrl(url);
        toast.success("AI Video Generated!");
      } else {
        throw new Error("Generation timed out or failed.");
      }
    } catch (error) {
      console.error(error);
      toast.error("AI Video Generation failed. Using fallback visuals.");
      // Fallback to a nice stock video
      setVideoUrl('https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4');
    } finally {
      setIsGeneratingVideo(false);
      setGenerationStep('');
    }
  };

  const handleOptimize = async () => {
    if (!content.trim()) return;
    setIsOptimizing(true);
    try {
      const result = await optimizePost(content, 'swip');
      setContent(result.optimizedCaption);
      setHashtags(result.suggestedHashtags);
      setCategory(result.category);
      toast.success("AI Optimization Complete!");
    } catch (error) {
      console.error(error);
      toast.error("AI Optimization failed.");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handlePost = async () => {
    if (!content.trim() || !auth.currentUser) return;
    setIsPosting(true);
    try {
      let finalVideoUrl = '';

      // Upload to Firebase Storage for persistence
      if (selectedFile || videoBlob) {
        const fileToUpload = selectedFile || videoBlob;
        const extension = selectedFile ? selectedFile.name.split('.').pop() : 'mp4';
        const sanitizedName = selectedFile ? selectedFile.name.replace(/[^a-zA-Z0-9.]/g, '_') : `${Date.now()}.mp4`;
        const storagePath = `swips/${auth.currentUser.uid}/${Date.now()}_${sanitizedName}`;
        const storageRef = ref(storage, storagePath);
        
        toast.info("Uploading video to secure storage...");
        try {
          const uploadTask = uploadBytesResumable(storageRef, fileToUpload as Blob);
          const snapshot = await new Promise<any>((resolve, reject) => {
            uploadTask.on('state_changed', null, (error) => reject(error), () => resolve(uploadTask.snapshot));
          });
          finalVideoUrl = await getDownloadURL(snapshot.ref);
        } catch (storageError) {
          handleStorageError(storageError, OperationType.UPLOAD, storagePath);
          throw storageError;
        }
      } else if (videoUrl && !videoUrl.startsWith('blob:')) {
        // If it's already a persistent URL (like the fallback stock video)
        finalVideoUrl = videoUrl;
      }

      await addDoc(collection(db, 'posts'), {
        authorId: auth.currentUser.uid,
        authorName: profile.username,
        content,
        hashtags,
        type: 'swip',
        category,
        videoUrl: finalVideoUrl || 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-light-dancing-40150-large.mp4',
        anonymous: false,
        likes: 0,
        comments: 0,
        shares: 0,
        createdAt: serverTimestamp()
      });
      toast.success("Swip published successfully!");
      navigate('/creator');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'posts');
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <Layout title="Create Swip">
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[70vh] text-center p-8 space-y-8">
        <motion.div 
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 rounded-[2rem] bg-orange-500/10 flex items-center justify-center text-orange-500 shadow-2xl shadow-orange-500/5"
        >
          <Sparkles size={48} className="animate-pulse" />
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
                <Video size={20} />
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
          onClick={() => navigate('/creator')}
          className="px-8 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest text-white/40 hover:bg-white/10 hover:text-white transition-all"
        >
          Back to Creator Hub
        </motion.button>
      </div>
    </Layout>
  );
}
