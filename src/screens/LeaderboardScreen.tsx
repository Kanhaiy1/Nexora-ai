import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { Trophy, Medal, Crown, User, Zap, Search, X, Target, BarChart3, EyeOff } from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { cn } from '../lib/utils';
import { AnimatePresence } from 'motion/react';

export default function LeaderboardScreen({ profile }: { profile: any }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      orderBy('xp', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    return () => unsub();
  }, []);

  const filteredUsers = users.filter(u => 
    u.username?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentUserRank = users.findIndex(u => u.id === auth.currentUser?.uid) + 1;

  return (
    <Layout title="Leaderboard">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Top 3 Podium */}
        {!loading && users.length >= 3 && (
          <div className="flex items-end justify-center gap-4 pt-12 pb-8">
            {/* 2nd Place */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
                  <User size={32} />
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-slate-400 border-4 border-[#050505] flex items-center justify-center text-white">
                  <Medal size={14} />
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs font-black uppercase tracking-tight truncate w-24">{users[1].username}</p>
                <p className="text-[10px] font-bold text-orange-500">{users[1].xp} XP</p>
              </div>
              <div className="w-20 h-24 bg-white/5 border-x border-t border-white/10 rounded-t-2xl flex items-center justify-center">
                <span className="text-2xl font-black text-white/20 italic">2</span>
              </div>
            </motion.div>

            {/* 1st Place */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="relative">
                <div className="w-20 h-20 rounded-3xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500">
                  <User size={40} />
                </div>
                <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full bg-yellow-500 border-4 border-[#050505] flex items-center justify-center text-white shadow-xl shadow-yellow-500/20">
                  <Crown size={20} fill="currentColor" />
                </div>
              </div>
              <div className="text-center">
                <p className="text-sm font-black uppercase tracking-tighter italic text-white truncate w-28">{users[0].username}</p>
                <p className="text-xs font-bold text-orange-500">{users[0].xp} XP</p>
              </div>
              <div className="w-24 h-32 bg-orange-500/10 border-x border-t border-orange-500/20 rounded-t-3xl flex items-center justify-center">
                <span className="text-4xl font-black text-orange-500/40 italic">1</span>
              </div>
            </motion.div>

            {/* 3rd Place */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
                  <User size={32} />
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-orange-700 border-4 border-[#050505] flex items-center justify-center text-white">
                  <Medal size={14} />
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs font-black uppercase tracking-tight truncate w-24">{users[2].username}</p>
                <p className="text-[10px] font-bold text-orange-500">{users[2].xp} XP</p>
              </div>
              <div className="w-20 h-16 bg-white/5 border-x border-t border-white/10 rounded-t-2xl flex items-center justify-center">
                <span className="text-2xl font-black text-white/20 italic">3</span>
              </div>
            </motion.div>
          </div>
        )}

        {/* Search & Stats */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" size={16} />
            <input 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users..."
              className="w-full h-12 bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 text-sm text-white outline-none focus:border-orange-500 transition-all"
            />
          </div>
          
          {currentUserRank > 0 && (
            <div className="px-6 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center gap-3">
              <span className="text-[10px] uppercase tracking-widest font-bold text-white/40">Your Rank</span>
              <span className="text-xl font-black text-orange-500 italic">#{currentUserRank}</span>
            </div>
          )}
        </div>

        {/* List */}
        <div className="space-y-2">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-white/5 border border-white/10 rounded-2xl animate-pulse" />
            ))
          ) : (
            filteredUsers.map((user, index) => {
              const rank = users.findIndex(u => u.id === user.id) + 1;
              const isMe = user.id === auth.currentUser?.uid;

              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={cn(
                    "flex items-center gap-4 p-4 rounded-2xl border transition-all group cursor-pointer",
                    isMe 
                      ? "bg-orange-500/10 border-orange-500/30" 
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  )}
                  onClick={() => setSelectedUser(user)}
                >
                  <div className="w-8 text-center">
                    <span className={cn(
                      "text-sm font-black italic",
                      rank === 1 ? "text-yellow-500" :
                      rank === 2 ? "text-slate-400" :
                      rank === 3 ? "text-orange-700" :
                      "text-white/20"
                    )}>
                      {rank}
                    </span>
                  </div>

                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/40">
                    <User size={20} />
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-black uppercase tracking-tight text-white">{user.username}</h4>
                      {isMe && (
                        <span className="px-2 py-0.5 rounded-md bg-orange-500 text-[8px] font-black uppercase tracking-widest text-white">You</span>
                      )}
                    </div>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-mono">Level {user.level}</p>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right hidden sm:block">
                      <div className="flex items-center gap-1 justify-end text-white/60">
                        <Target size={12} />
                        <span className="text-sm font-black italic">{user.stats?.totalScenarios || 0}</span>
                      </div>
                      <p className="text-[10px] text-white/20 uppercase tracking-widest font-bold">Scenarios</p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 justify-end text-orange-500">
                        <Zap size={12} fill="currentColor" />
                        <span className="text-sm font-black italic">{user.xp}</span>
                      </div>
                      <p className="text-[10px] text-white/20 uppercase tracking-widest font-bold">Total XP</p>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>

        {/* User Profile Modal */}
        <AnimatePresence>
          {selectedUser && (
            <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#0a0a0a] border border-white/10 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl shadow-orange-500/10"
              >
                {/* Header */}
                <div className="p-8 bg-gradient-to-br from-orange-500/20 to-transparent relative">
                  <button 
                    onClick={() => setSelectedUser(null)}
                    className="absolute top-6 right-6 w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/40 hover:text-white transition-all"
                  >
                    <X size={18} />
                  </button>

                  <div className="flex flex-col items-center text-center">
                    <div className="w-20 h-20 rounded-3xl bg-orange-500 flex items-center justify-center text-white mb-4 shadow-xl shadow-orange-500/20">
                      <User size={40} />
                    </div>
                    <h3 className="text-2xl font-black uppercase tracking-tighter italic">{selectedUser.username}</h3>
                    <p className="text-xs font-mono text-white/40 uppercase tracking-widest">Level {selectedUser.level} • Rank #{users.findIndex(u => u.id === selectedUser.id) + 1}</p>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="p-8 space-y-8">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Total XP</p>
                      <p className="text-xl font-black text-orange-500 italic">{selectedUser.xp}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Scenarios</p>
                      <p className="text-xl font-black text-white italic">{selectedUser.stats?.totalScenarios || 0}</p>
                    </div>
                  </div>

                  {/* Interests Section */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-white/40">
                        <Target size={14} />
                        <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold">Interests & Mastery</h4>
                      </div>
                      {selectedUser.hideInterests && (
                        <div className="flex items-center gap-1 text-red-500/50">
                          <EyeOff size={12} />
                          <span className="text-[8px] font-bold uppercase tracking-widest">Private</span>
                        </div>
                      )}
                    </div>

                    {selectedUser.hideInterests ? (
                      <div className="p-6 rounded-2xl bg-white/5 border border-white/10 border-dashed text-center">
                        <p className="text-[10px] text-white/20 uppercase tracking-widest font-bold italic">Interests are hidden by user</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(selectedUser.interests || []).map((interest: string) => (
                          <div key={interest} className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-500">
                                <BarChart3 size={16} />
                              </div>
                              <span className="text-xs font-bold uppercase tracking-tight">{interest}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-black text-orange-500 italic">
                                {selectedUser.interestStats?.[interest] || 0}
                              </span>
                              <span className="text-[8px] text-white/20 uppercase tracking-widest font-bold ml-1">Done</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => setSelectedUser(null)}
                    className="w-full h-14 bg-white text-black font-black uppercase tracking-widest rounded-2xl hover:bg-orange-500 hover:text-white transition-all shadow-xl shadow-white/5"
                  >
                    Close Profile
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
