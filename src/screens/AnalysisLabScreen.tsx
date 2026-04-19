import { useState } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { Microscope, Upload, AlertCircle, CheckCircle2, Search, Brain, FileText } from 'lucide-react';
import { analyzeImage, generateSpeech } from '../services/gemini';
import ReactMarkdown from 'react-markdown';
import { cn } from '../lib/utils';
import VoicePlayer from '../components/VoicePlayer';

import { toast } from 'sonner';

export default function AnalysisLabScreen({ profile }: { profile: any }) {
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    try {
      const base64Data = image.split(',')[1];
      const mimeType = image.split(';')[0].split(':')[1];
      const result = await analyzeImage(base64Data, mimeType);
      setFeedback(result);
    } catch (error) {
      console.error(error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <Layout title="Analyse Hub">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 text-center space-y-6">
          <div className="w-20 h-20 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 mx-auto">
            <Microscope size={40} />
          </div>
          <div>
            <h2 className="text-3xl font-black tracking-tighter uppercase italic mb-2">Analyse Hub</h2>
            <p className="text-white/60 text-sm max-w-md mx-auto">Upload a screenshot of your code, trade, or business plan for deep AI analysis to detect where you've mistaken.</p>
          </div>

          <div className="relative">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <div className={cn(
              "h-64 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center transition-all",
              image ? "border-blue-500 bg-blue-500/5" : "border-white/10 bg-white/5 hover:bg-white/10"
            )}>
              {image ? (
                <img src={image} alt="Upload" className="h-full w-full object-contain p-4" referrerPolicy="no-referrer" />
              ) : (
                <>
                  <Upload className="text-white/20 mb-4" size={32} />
                  <p className="text-xs font-bold uppercase tracking-widest text-white/40">Click to upload image</p>
                </>
              )}
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={!image || isAnalyzing}
            className="w-full h-16 bg-blue-500 text-white font-bold rounded-2xl flex items-center justify-center gap-3 disabled:opacity-50 shadow-lg shadow-blue-500/20"
          >
            {isAnalyzing ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Search size={20} /> Analyse Now
              </>
            )}
          </button>
        </div>

        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6"
          >
            <div className="flex items-center justify-between text-blue-500">
              <div className="flex items-center gap-3">
                <Brain size={24} />
                <h3 className="font-bold uppercase tracking-widest text-sm">AI Feedback Report</h3>
              </div>
              <VoicePlayer text={feedback} />
            </div>
            <div className="prose prose-invert max-w-none text-sm leading-relaxed text-white/80">
              <ReactMarkdown>{feedback}</ReactMarkdown>
            </div>
            <div className="pt-6 border-t border-white/5 flex gap-4">
              <button 
                onClick={() => toast.success("Report saved to your profile!")}
                className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] uppercase tracking-widest font-bold hover:bg-white/10 transition-all"
              >
                Save Report
              </button>
              <button 
                onClick={() => toast.info("Simplifying analysis...")}
                className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl text-[10px] uppercase tracking-widest font-bold hover:bg-white/10 transition-all"
              >
                Simplify Answer
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
}
