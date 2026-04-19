import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { MessageSquare, User, Check, X, ChevronRight, Shield, AlertTriangle, Search } from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { ChatService } from '../services/ChatService';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';

export default function ChatHubScreen({ profile }: { profile: any }) {
  const [requests, setRequests] = useState<any[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'chats' | 'requests'>('chats');
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.currentUser) return;

    // Listen for chat requests
    const qRequests = query(
      collection(db, 'chatRequests'),
      where('toId', '==', auth.currentUser.uid),
      where('status', '==', 'pending')
    );

    const unsubRequests = onSnapshot(qRequests, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Listen for active chats
    const qChats = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', auth.currentUser.uid),
      orderBy('lastMessageAt', 'desc')
    );

    const unsubChats = onSnapshot(qChats, (snapshot) => {
      setChats(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    return () => {
      unsubRequests();
      unsubChats();
    };
  }, []);

  const handleResponse = async (request: any, status: 'accepted' | 'declined') => {
    try {
      await ChatService.respondToRequest(
        request.id, 
        status, 
        request.fromId, 
        request.fromUsername, 
        profile.username
      );
      toast.success(status === 'accepted' ? "Chat request accepted!" : "Chat request declined");
    } catch (error) {
      toast.error("Failed to respond to request");
    }
  };

  return (
    <Layout title="Messages">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Tabs */}
        <div className="flex p-1 bg-white/5 rounded-2xl border border-white/10">
          <button
            onClick={() => setActiveTab('chats')}
            className={cn(
              "flex-1 h-10 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all",
              activeTab === 'chats' ? "bg-white text-black shadow-xl" : "text-white/40 hover:text-white/60"
            )}
          >
            Chats ({chats.length})
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={cn(
              "flex-1 h-10 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all relative",
              activeTab === 'requests' ? "bg-white text-black shadow-xl" : "text-white/40 hover:text-white/60"
            )}
          >
            Requests ({requests.length})
            {requests.length > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
            )}
          </button>
        </div>

        {/* Security Banner */}
        <div className="p-4 rounded-2xl bg-orange-500/5 border border-orange-500/20 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500">
            <Shield size={20} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-orange-500">End-to-End Encrypted</p>
            <p className="text-xs text-white/40">Your conversations are private and secured with Nexora AI encryption.</p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-4">
          {activeTab === 'requests' ? (
            requests.length === 0 ? (
              <div className="text-center py-20 space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-white/10 mx-auto">
                  <MessageSquare size={32} />
                </div>
                <p className="text-sm text-white/20 font-bold uppercase tracking-widest">No pending requests</p>
              </div>
            ) : (
              requests.map((req) => (
                <motion.div
                  key={req.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white/40">
                      <User size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-black uppercase tracking-tight text-white">{req.fromUsername}</p>
                      <p className="text-[10px] text-white/40 uppercase tracking-widest font-mono">Wants to connect</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleResponse(req, 'accepted')}
                      className="w-10 h-10 rounded-xl bg-green-500/10 border border-green-500/20 text-green-500 hover:bg-green-500 hover:text-white transition-all flex items-center justify-center"
                    >
                      <Check size={18} />
                    </button>
                    <button
                      onClick={() => handleResponse(req, 'declined')}
                      className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </motion.div>
              ))
            )
          ) : (
            chats.length === 0 ? (
              <div className="text-center py-20 space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-white/10 mx-auto">
                  <MessageSquare size={32} />
                </div>
                <p className="text-sm text-white/20 font-bold uppercase tracking-widest">No active conversations</p>
                <button 
                  onClick={() => navigate('/leaderboard')}
                  className="text-[10px] text-orange-500 font-black uppercase tracking-widest hover:underline"
                >
                  Find users to chat with
                </button>
              </div>
            ) : (
              chats.map((chat) => {
                const otherParticipantId = chat.participants.find((p: string) => p !== auth.currentUser?.uid);
                const otherParticipantName = chat.participantNames[otherParticipantId];

                return (
                  <motion.div
                    key={chat.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => navigate(`/messages/${chat.id}`)}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between hover:bg-white/10 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white/40 group-hover:scale-110 transition-transform">
                        <User size={24} />
                      </div>
                      <div>
                        <p className="text-sm font-black uppercase tracking-tight text-white">{otherParticipantName}</p>
                        <p className="text-[10px] text-white/40 truncate w-48 font-mono">
                          {chat.lastMessage ? "[Encrypted Message]" : "No messages yet"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <p className="text-[8px] text-white/20 font-mono">
                        {chat.lastMessageAt?.toDate ? new Date(chat.lastMessageAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </p>
                      <ChevronRight size={16} className="text-white/10 group-hover:text-white/40 transition-colors" />
                    </div>
                  </motion.div>
                );
              })
            )
          )}
        </div>

        {/* AI Safety Footer */}
        <div className="pt-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10">
            <Shield size={12} className="text-orange-500" />
            <span className="text-[8px] uppercase tracking-widest font-black text-white/40">AI Safety Monitoring Active</span>
          </div>
        </div>
      </div>
    </Layout>
  );
}
