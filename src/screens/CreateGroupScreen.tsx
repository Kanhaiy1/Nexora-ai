import { useState } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { ChevronLeft, Send, Users, Clock, Lock, Unlock, Hash, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

export default function CreateGroupScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Trading');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [memberLimit, setMemberLimit] = useState(50);
  const [accessType, setAccessType] = useState<'free' | 'paid'>('free');
  const [entryFee, setEntryFee] = useState(49);
  const [isCreating, setIsCreating] = useState(false);

  const categories = ['Trading', 'Business', 'Coding', 'Marketing', 'AI', 'Lifestyle'];

  const handleCreate = async () => {
    if (!name.trim() || !startTime || !auth.currentUser) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setIsCreating(true);
    try {
      const groupData = {
        name,
        description,
        category,
        adminId: auth.currentUser.uid,
        adminName: profile.username,
        startTime: new Date(startTime).toISOString(),
        endTime: endTime ? new Date(endTime).toISOString() : null,
        memberLimit: Number(memberLimit),
        memberCount: 1,
        accessType,
        entryFee: accessType === 'paid' ? Number(entryFee) : 0,
        isBroadcastMode: false,
        isChatEnabled: true,
        members: [auth.currentUser.uid],
        mutedUsers: [],
        status: 'active',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'groups'), groupData);
      toast.success("Group created successfully!");
      navigate('/groups');
    } catch (error) {
      console.error(error);
      toast.error("Failed to create group.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Layout title="Create Group">
      <div className="max-w-2xl mx-auto space-y-8">
        <button onClick={() => navigate('/groups')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all text-xs uppercase tracking-widest font-bold">
          <ChevronLeft size={16} /> Back to Groups
        </button>

        <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-8">
          <div className="space-y-6">
            {/* Basic Info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Group Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., BTC Trading Session"
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What will this group be about?"
                  className="w-full h-32 bg-white/5 border border-white/10 rounded-2xl p-6 focus:border-orange-500 outline-none transition-all text-sm resize-none"
                />
              </div>
            </div>

            {/* Category & Limits */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm appearance-none text-white"
                >
                  {categories.map(cat => <option key={cat} value={cat} className="bg-[#0a0a0a]">{cat}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Member Limit</label>
                <input
                  type="number"
                  value={memberLimit}
                  onChange={(e) => setMemberLimit(Number(e.target.value))}
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm"
                />
              </div>
            </div>

            {/* Scheduling */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Start Time *</label>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">End Time (Optional)</label>
                <input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm text-white"
                />
              </div>
            </div>

            {/* Access Type */}
            <div className="space-y-4 pt-4">
              <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Access Type</label>
              <div className="flex gap-4">
                <button
                  onClick={() => setAccessType('free')}
                  className={cn(
                    "flex-1 h-14 rounded-2xl border flex items-center justify-center gap-2 font-bold transition-all",
                    accessType === 'free' ? "bg-white text-black border-white" : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  <Unlock size={18} /> Free
                </button>
                <button
                  onClick={() => setAccessType('paid')}
                  className={cn(
                    "flex-1 h-14 rounded-2xl border flex items-center justify-center gap-2 font-bold transition-all",
                    accessType === 'paid' ? "bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-500/20" : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  <Lock size={18} /> Paid
                </button>
              </div>

              {accessType === 'paid' && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2"
                >
                  <label className="text-[10px] uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Entry Fee (₹)</label>
                  <input
                    type="number"
                    value={entryFee}
                    onChange={(e) => setEntryFee(Number(e.target.value))}
                    className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-6 focus:border-orange-500 outline-none transition-all text-sm"
                  />
                </motion.div>
              )}
            </div>
          </div>

          <button
            onClick={handleCreate}
            disabled={isCreating}
            className="w-full h-16 bg-orange-500 text-white font-black uppercase tracking-widest rounded-2xl shadow-2xl shadow-orange-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {isCreating ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Sparkles size={20} /> Create Group Session
              </>
            )}
          </button>
        </div>
      </div>
    </Layout>
  );
}
