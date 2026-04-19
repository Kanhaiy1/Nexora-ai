import { useState, useRef, useEffect } from 'react';
import { Play, Pause, Square, Volume2, Loader2, FastForward } from 'lucide-react';
import { generateSpeech } from '../services/gemini';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface VoicePlayerProps {
  text: string;
  className?: string;
}

export default function VoicePlayer({ text, className }: VoicePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0);

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {
        // Already stopped
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    pausedAtRef.current = 0;
  };

  useEffect(() => {
    return () => {
      stopAudio();
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const handlePlay = async () => {
    if (isPlaying) {
      // Pause logic
      if (audioContextRef.current) {
        pausedAtRef.current = audioContextRef.current.currentTime - startTimeRef.current;
        stopAudio();
      }
      return;
    }

    if (audioBufferRef.current) {
      playBuffer(audioBufferRef.current, pausedAtRef.current);
      return;
    }

    setIsLoading(true);
    try {
      const base64Audio = await generateSpeech(text);
      if (!base64Audio) throw new Error("No audio data");

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }

      const binaryString = atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // PCM 16-bit signed little-endian
      const float32Data = new Float32Array(len / 2);
      const view = new DataView(bytes.buffer);
      for (let i = 0; i < float32Data.length; i++) {
        float32Data[i] = view.getInt16(i * 2, true) / 32768.0;
      }

      const buffer = audioContextRef.current.createBuffer(1, float32Data.length, 24000);
      buffer.getChannelData(0).set(float32Data);
      audioBufferRef.current = buffer;

      playBuffer(buffer, 0);
    } catch (error) {
      console.error("TTS Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const playBuffer = (buffer: AudioBuffer, offset: number) => {
    if (!audioContextRef.current) return;

    const source = audioContextRef.current.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackSpeed;
    source.connect(audioContextRef.current.destination);
    
    source.onended = () => {
      if (sourceNodeRef.current === source) {
        setIsPlaying(false);
        pausedAtRef.current = 0;
      }
    };

    const startAt = Math.max(0, offset);
    source.start(0, startAt);
    sourceNodeRef.current = source;
    startTimeRef.current = audioContextRef.current.currentTime - startAt;
    setIsPlaying(true);
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5];
    const nextIndex = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
    const nextSpeed = speeds[nextIndex];
    setPlaybackSpeed(nextSpeed);
    if (sourceNodeRef.current) {
      sourceNodeRef.current.playbackRate.value = nextSpeed;
    }
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handlePlay}
        disabled={isLoading}
        className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
          isPlaying 
            ? "bg-orange-500 text-white" 
            : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white border border-white/10"
        )}
      >
        {isLoading ? (
          <Loader2 size={14} className="animate-spin" />
        ) : isPlaying ? (
          <Pause size={14} />
        ) : (
          <Volume2 size={14} />
        )}
        <span>{isLoading ? "Loading..." : isPlaying ? "Pause" : "Listen"}</span>
      </motion.button>

      <AnimatePresence>
        {isPlaying && (
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="flex items-center gap-1"
          >
            <button
              onClick={stopAudio}
              className="p-2 rounded-lg bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-all"
              title="Stop"
            >
              <Square size={14} fill="currentColor" />
            </button>
            <button
              onClick={cycleSpeed}
              className="px-2 py-1 rounded-lg bg-white/5 text-[10px] font-black text-white/40 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Change Speed"
            >
              <FastForward size={12} />
              {playbackSpeed}x
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
