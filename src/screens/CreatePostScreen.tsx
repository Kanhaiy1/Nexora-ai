import { useState, useRef } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { Send, Hash, Sparkles, Image as ImageIcon, User, ChevronLeft, Check, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth, storage, handleFirestoreError, OperationType, handleStorageError } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, getDownloadURL, uploadBytesResumable } from 'firebase/storage';
import { useNavigate } from 'react-router-dom';
import { optimizePost } from '../services/gemini';
import { toast } from 'sonner';

export default function CreatePostScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState('');
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [category, setCategory] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [backgroundUploadPromise, setBackgroundUploadPromise] = useState<Promise<string> | null>(null);
  const uploadTaskRef = useRef<any>(null);

  const startBackgroundUpload = async (file: File) => {
    // Cancel any existing upload task
    if (uploadTaskRef.current) {
      console.log("Canceling previous upload task...");
      uploadTaskRef.current.cancel();
    }

    // Sanitize filename
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const storagePath = `posts/${auth.currentUser?.uid}/${Date.now()}_${sanitizedName}`;
    const storageRef = ref(storage, storagePath);
    console.log("Starting background upload for:", file.name);
    
    try {
      const uploadTask = uploadBytesResumable(storageRef, file);
      uploadTaskRef.current = uploadTask;
      
      const promise = new Promise<string>((resolve, reject) => {
        uploadTask.on('state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
          },
          (error) => {
            console.error("Background upload failed:", error);
            handleStorageError(error, OperationType.UPLOAD, storagePath);
            reject(error);
          },
          async () => {
            const url = await getDownloadURL(uploadTask.snapshot.ref);
            console.log("Background upload complete:", url);
            resolve(url);
          }
        );
      });
      
      setBackgroundUploadPromise(promise);
      return promise;
    } catch (error) {
      console.error("Error starting background upload:", error);
      return null;
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        setSelectedFile(file);
        const url = URL.createObjectURL(file);
        setImageUrl(url);
        toast.success("Image selected! Starting upload...");
        
        // Start uploading immediately in the background
        if (auth.currentUser) {
          startBackgroundUpload(file);
        }
      } else {
        toast.error("Please select a valid image file.");
      }
    }
  };

  const handleOptimize = async () => {
    if (!content.trim()) return;
    setIsOptimizing(true);
    try {
      const result = await optimizePost(content, 'post');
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
    if (!content.trim() || !auth.currentUser) {
      toast.error("Please add content and ensure you're logged in.");
      return;
    }
    
    setIsPosting(true);
    setUploadProgress(0);
    const toastId = toast.loading("Preparing your post...");
    console.log("Starting post process for user:", auth.currentUser.uid);
    
    try {
      let finalImageUrl = imageUrl;
      
      if (selectedFile) {
        if (backgroundUploadPromise) {
          toast.loading("Finishing upload...", { id: toastId });
          finalImageUrl = await backgroundUploadPromise;
        } else {
          // Fallback if background upload didn't start
          toast.loading("Uploading image...", { id: toastId });
          const sanitizedName = selectedFile.name.replace(/[^a-zA-Z0-9.]/g, '_');
          const storagePath = `posts/${auth.currentUser.uid}/${Date.now()}_${sanitizedName}`;
          const storageRef = ref(storage, storagePath);
          
          try {
            const uploadTask = uploadBytesResumable(storageRef, selectedFile);
            const snapshot = await new Promise<any>((resolve, reject) => {
              uploadTask.on('state_changed', null, (error) => reject(error), () => resolve(uploadTask.snapshot));
            });
            finalImageUrl = await getDownloadURL(snapshot.ref);
          } catch (storageError) {
            handleStorageError(storageError, OperationType.UPLOAD, storagePath);
            throw storageError;
          }
        }
      }

      toast.loading("Finalizing post...", { id: toastId });
      const postData = {
        authorId: auth.currentUser.uid,
        authorName: isAnonymous ? 'Anonymous' : (profile?.username || 'Anonymous'),
        content,
        hashtags,
        type: 'post',
        category: category || 'General',
        imageUrl: finalImageUrl || null,
        anonymous: isAnonymous,
        likes: 0,
        comments: 0,
        shares: 0,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'posts'), postData);
      toast.success("Post published successfully!", { id: toastId });
      navigate('/creator');
    } catch (error: any) {
      console.error("CRITICAL ERROR in handlePost:", error);
      let message = error.message || "Unknown error";
      
      if (error.code === 'storage/unauthorized') {
        message = "Storage permission denied. Please check your Firebase Storage rules.";
      } else if (error.code === 'storage/canceled') {
        message = "Upload was interrupted. Please keep the tab active during upload.";
      }
      
      toast.error(`Failed to publish: ${message}`, { id: toastId });
    } finally {
      setIsPosting(false);
      setUploadProgress(0);
    }
  };

  return (
    <Layout title="Create Post">
      <div className="max-w-2xl mx-auto space-y-8">
        <button onClick={() => navigate('/creator')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all text-xs uppercase tracking-widest font-bold">
          <ChevronLeft size={16} /> Back to Creator Hub
        </button>

        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Post Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind? Share your expertise..."
              className="w-full h-48 bg-white/5 border border-white/10 rounded-2xl p-6 focus:border-orange-500 outline-none transition-all resize-none text-sm leading-relaxed"
            />
          </div>

          {imageUrl && (
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-white/10">
              <img src={imageUrl} className="w-full h-full object-cover" alt="Preview" />
              
              {/* Background Upload Progress Bar */}
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 z-30">
                  <motion.div 
                    className="h-full bg-orange-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              <button 
                onClick={() => {
                  setImageUrl('');
                  setSelectedFile(null);
                }}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/50 backdrop-blur-xl flex items-center justify-center text-white hover:text-red-500 transition-all"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {hashtags.map((tag, i) => (
              <span key={i} className="px-3 py-1 bg-orange-500/10 border border-orange-500/20 rounded-full text-[10px] font-bold text-orange-500">
                #{tag}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-white/5">
            <div className="flex gap-4">
              <input 
                type="file" 
                ref={imageInputRef} 
                onChange={handleImageChange} 
                accept="image/*" 
                className="hidden" 
              />
              <button 
                onClick={() => imageInputRef.current?.click()}
                className={cn(
                  "w-12 h-12 rounded-xl border flex items-center justify-center transition-all",
                  imageUrl ? "bg-orange-500 border-orange-500 text-white" : "bg-white/5 border-white/10 text-white/40 hover:text-white"
                )}
              >
                <ImageIcon size={20} />
              </button>
              <button 
                onClick={() => setIsAnonymous(!isAnonymous)}
                className={cn(
                  "px-4 h-12 rounded-xl border flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest transition-all",
                  isAnonymous ? "bg-orange-500 border-orange-500 text-white" : "bg-white/5 border-white/10 text-white/40"
                )}
              >
                <User size={14} /> {isAnonymous ? "Anonymous ON" : "Anonymous OFF"}
              </button>
            </div>

            <button
              onClick={handleOptimize}
              disabled={!content.trim() || isOptimizing}
              className="px-6 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest text-orange-500 flex items-center gap-2 hover:bg-white/10 transition-all disabled:opacity-50"
            >
              {isOptimizing ? (
                <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              AI Optimize
            </button>
          </div>
        </div>

        {category && (
          <div className="px-6 py-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-widest font-bold text-blue-400">AI Detected Category</span>
            <span className="text-xs font-black text-white">{category}</span>
          </div>
        )}

        <button
          onClick={handlePost}
          disabled={!content.trim() || isPosting}
          className="w-full h-16 bg-orange-500 text-white font-bold rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-orange-500/20 hover:scale-[1.02] transition-all disabled:opacity-50 relative overflow-hidden"
        >
          {isPosting && uploadProgress > 0 && (
            <div 
              className="absolute inset-0 bg-white/20 origin-left"
              style={{ transform: `scaleX(${uploadProgress / 100})`, transition: 'transform 0.1s ease-out' }}
            />
          )}
          <span className="relative z-10 flex items-center gap-3">
            {isPosting ? (
              uploadProgress > 0 && uploadProgress < 100 
                ? `Uploading ${Math.round(uploadProgress)}%` 
                : "Publishing..."
            ) : "Publish Post"}
            <Send size={20} />
          </span>
        </button>
      </div>
    </Layout>
  );
}
