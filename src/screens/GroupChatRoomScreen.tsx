import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { 
  Send, Image as ImageIcon, Video, Mic, File, Users, 
  Shield, ShieldAlert, MoreVertical, X, Check, 
  Volume2, VolumeX, MessageSquare, Lock, Unlock,
  Coins, Flag, LogOut, Trash2, Ban, MicOff, Megaphone,
  ChevronLeft, Clock, AlertCircle
} from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth, storage, handleFirestoreError, OperationType, handleStorageError } from '../firebase';
import { 
  doc, onSnapshot, updateDoc, arrayUnion, arrayRemove, 
  collection, addDoc, query, where, orderBy, limit, 
  serverTimestamp, increment 
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { toast } from 'sonner';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function GroupChatRoomScreen({ profile }: { profile: any }) {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [group, setGroup] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showTipModal, setShowTipModal] = useState<string | null>(null);
  const [tipAmount, setTipAmount] = useState(10);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isMember = group?.members?.includes(auth.currentUser?.uid);
  const isAdmin = group?.adminId === auth.currentUser?.uid;
  const isMuted = group?.mutedUsers?.includes(auth.currentUser?.uid);
  const isChatEnabled = group?.isChatEnabled;
  const isBroadcastMode = group?.isBroadcastMode;

  // Time logic
  const now = new Date();
  const startTime = group?.startTime ? new Date(group.startTime) : null;
  const endTime = group?.endTime ? new Date(group.endTime) : null;
  const isStarted = startTime ? now >= startTime : true;
  const isEnded = endTime ? now >= endTime : false;
  const isActive = isStarted && !isEnded;

  useEffect(() => {
    if (!groupId) return;
    const unsubscribe = onSnapshot(doc(db, 'groups', groupId), (doc) => {
      if (doc.exists()) {
        setGroup({ id: doc.id, ...doc.data() });
      } else {
        toast.error("Group not found");
        navigate('/groups');
      }
    });
    return unsubscribe;
  }, [groupId]);

  useEffect(() => {
    if (!groupId || !isMember) return;
    const q = query(
      collection(db, 'groupMessages'),
      where('groupId', '==', groupId),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(msgs);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return unsubscribe;
  }, [groupId, isMember]);

  const handleJoin = async () => {
    if (!group || !auth.currentUser) return;
    
    if (group.memberCount >= group.memberLimit) {
      toast.error("Group is full");
      return;
    }

    if (isEnded) {
      toast.error("This session has ended");
      return;
    }

    if (group.accessType === 'paid') {
      // Simulation of payment
      const confirmed = window.confirm(`Join this group for ₹${group.entryFee}?`);
      if (!confirmed) return;
      toast.success("Payment successful!");
    }

    try {
      await updateDoc(doc(db, 'groups', group.id), {
        members: arrayUnion(auth.currentUser.uid),
        memberCount: increment(1)
      });
      toast.success("Joined group!");
    } catch (error) {
      console.error(error);
      toast.error("Failed to join group");
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newMessage.trim() || !group || !auth.currentUser) return;
    if (!isAdmin && (isMuted || !isChatEnabled || isBroadcastMode || !isActive)) return;

    const content = newMessage.trim();
    setNewMessage('');

    try {
      // AI Safety Check
      const model = ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: `Analyze this group chat message for safety (fraud, spam, abuse). Return "safe", "warning", or "harmful". Message: "${content}"`,
      });
      const response = await model;
      const safetyStatus = response.text.toLowerCase().includes('harmful') ? 'harmful' : 
                          response.text.toLowerCase().includes('warning') ? 'warning' : 'safe';

      if (safetyStatus === 'harmful') {
        toast.error("Message blocked by AI Safety Monitor");
        return;
      }

      await addDoc(collection(db, 'groupMessages'), {
        groupId: group.id,
        senderId: auth.currentUser.uid,
        senderName: profile.username,
        content,
        type: 'text',
        createdAt: serverTimestamp(),
        aiSafetyStatus: safetyStatus
      });
    } catch (error) {
      console.error(error);
      toast.error("Failed to send message");
    }
  };

  const handleFileUpload = async (type: 'image' | 'video' | 'audio' | 'file', file: File) => {
    if (!group || !auth.currentUser) return;
    setIsUploading(true);
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
    const storagePath = `groups/${group.id}/${Date.now()}_${sanitizedName}`;
    const storageRef = ref(storage, storagePath);

    try {
      const uploadTask = uploadBytesResumable(storageRef, file);
      const snapshot = await new Promise<any>((resolve, reject) => {
        uploadTask.on('state_changed', null, (error) => reject(error), () => resolve(uploadTask.snapshot));
      });
      const url = await getDownloadURL(snapshot.ref);

      await addDoc(collection(db, 'groupMessages'), {
        groupId: group.id,
        senderId: auth.currentUser.uid,
        senderName: profile.username,
        content: `Shared a ${type}`,
        type,
        fileUrl: url,
        fileName: file.name,
        createdAt: serverTimestamp(),
        aiSafetyStatus: 'safe'
      });
    } catch (error) {
      handleStorageError(error, OperationType.UPLOAD, storagePath);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAdminAction = async (action: string, targetId?: string) => {
    if (!isAdmin || !group) return;
    try {
      const groupRef = doc(db, 'groups', group.id);
      switch (action) {
        case 'toggleChat':
          await updateDoc(groupRef, { isChatEnabled: !group.isChatEnabled });
          break;
        case 'toggleBroadcast':
          await updateDoc(groupRef, { isBroadcastMode: !group.isBroadcastMode });
          break;
        case 'mute':
          if (targetId) await updateDoc(groupRef, { mutedUsers: arrayUnion(targetId) });
          break;
        case 'unmute':
          if (targetId) await updateDoc(groupRef, { mutedUsers: arrayRemove(targetId) });
          break;
        case 'kick':
          if (targetId) await updateDoc(groupRef, { 
            members: arrayRemove(targetId),
            memberCount: increment(-1)
          });
          break;
      }
      toast.success("Action completed");
    } catch (error) {
      console.error(error);
      toast.error("Action failed");
    }
  };

  const handleSendTip = async () => {
    if (!showTipModal || !group || !auth.currentUser) return;
    try {
      await addDoc(collection(db, 'groupMessages'), {
        groupId: group.id,
        senderId: auth.currentUser.uid,
        senderName: profile.username,
        content: `Sent a tip of ₹${tipAmount}`,
        type: 'text',
        isTip: true,
        tipAmount,
        recipientId: group.adminId,
        createdAt: serverTimestamp(),
        aiSafetyStatus: 'safe'
      });
      toast.success(`Tip of ₹${tipAmount} sent!`);
      setShowTipModal(null);
    } catch (error) {
      console.error(error);
      toast.error("Failed to send tip");
    }
  };

  if (!group) return null;

  if (!isMember) {
    return (
      <Layout title="Join Group">
        <div className="max-w-xl mx-auto py-20 px-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-10 rounded-[40px] bg-white/5 border border-white/10 text-center space-y-8"
          >
            <div className="w-24 h-24 rounded-3xl bg-orange-500/10 flex items-center justify-center text-orange-500 mx-auto">
              <Users size={48} />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black tracking-tighter uppercase italic">{group.name}</h2>
              <p className="text-white/40 text-sm uppercase tracking-widest font-bold">{group.category} • {group.memberCount}/{group.memberLimit} Members</p>
            </div>
            <p className="text-white/60 leading-relaxed">{group.description}</p>
            
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <p className="text-[8px] uppercase tracking-widest font-bold text-white/20">Starts At</p>
                <p className="text-xs font-bold">{new Date(group.startTime).toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                <p className="text-[8px] uppercase tracking-widest font-bold text-white/20">Ends At</p>
                <p className="text-xs font-bold">{group.endTime ? new Date(group.endTime).toLocaleString() : "Ongoing"}</p>
              </div>
            </div>

            <div className="pt-8 border-t border-white/5">
              {isEnded ? (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-bold uppercase tracking-widest">
                  This session has ended
                </div>
              ) : (
                <button
                  onClick={handleJoin}
                  className="w-full h-16 bg-orange-500 text-white font-black uppercase tracking-widest rounded-2xl shadow-2xl shadow-orange-500/20 hover:scale-[1.02] transition-all flex items-center justify-center gap-3"
                >
                  {group.accessType === 'paid' ? `Pay ₹${group.entryFee} & Join` : "Join Group for Free"}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={group.name}>
      <div className="max-w-4xl mx-auto h-[calc(100vh-180px)] flex flex-col bg-white/5 border border-white/10 rounded-[40px] overflow-hidden relative">
        {/* Chat Header */}
        <div className="p-6 border-b border-white/10 bg-white/5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/groups')} className="p-2 hover:bg-white/5 rounded-xl transition-colors">
              <ChevronLeft size={20} className="text-white/40" />
            </button>
            <div>
              <h3 className="font-black tracking-tighter uppercase italic flex items-center gap-2">
                {group.name}
                {isBroadcastMode && <Megaphone size={14} className="text-orange-500" />}
              </h3>
              <p className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                {group.memberCount} Members • {group.category}
                {!isActive && (
                  <span className="text-orange-500 flex items-center gap-1">
                    <Clock size={10} /> {isEnded ? "Ended" : "Scheduled"}
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => setShowAdminPanel(!showAdminPanel)}
                className={cn(
                  "p-3 rounded-xl transition-all",
                  showAdminPanel ? "bg-orange-500 text-white" : "bg-white/5 text-white/40 hover:text-white"
                )}
              >
                <Shield size={20} />
              </button>
            )}
            <button className="p-3 bg-white/5 text-white/40 hover:text-white rounded-xl transition-all">
              <MoreVertical size={20} />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
          {!isStarted && (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center text-white/20">
                <Clock size={32} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold uppercase tracking-widest">Session not started yet</p>
                <p className="text-xs text-white/40">This group will become active at {new Date(group.startTime).toLocaleString()}</p>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, x: msg.senderId === auth.currentUser?.uid ? 20 : -20 }}
              animate={{ opacity: 1, x: 0 }}
              onContextMenu={(e) => {
                if (msg.senderId === group.adminId && msg.senderId !== auth.currentUser?.uid) {
                  e.preventDefault();
                  setShowTipModal(msg.id);
                }
              }}
              className={cn(
                "flex flex-col max-w-[80%]",
                msg.senderId === auth.currentUser?.uid ? "ml-auto items-end" : "items-start"
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[8px] font-bold uppercase tracking-widest text-white/20">
                  {msg.senderName} {msg.senderId === group.adminId && "• ADMIN"}
                </span>
              </div>
              
              <div className={cn(
                "p-4 rounded-2xl relative group",
                msg.isTip ? "bg-yellow-500/10 border border-yellow-500/20 text-yellow-500" :
                msg.senderId === auth.currentUser?.uid ? "bg-orange-500 text-white" : "bg-white/5 text-white/80"
              )}>
                {msg.type === 'image' && (
                  <img src={msg.fileUrl} alt="Shared" className="rounded-xl mb-2 max-w-full" referrerPolicy="no-referrer" />
                )}
                {msg.type === 'video' && (
                  <video src={msg.fileUrl} controls className="rounded-xl mb-2 max-w-full" />
                )}
                <p className="text-sm leading-relaxed">{msg.content}</p>
                
                {msg.senderId === group.adminId && msg.senderId !== auth.currentUser?.uid && (
                  <button 
                    onClick={() => setShowTipModal(msg.id)}
                    className="absolute -right-10 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all p-2 bg-yellow-500 text-black rounded-lg"
                  >
                    <Coins size={14} />
                  </button>
                )}
              </div>
              
              <span className="text-[8px] text-white/20 mt-1">
                {msg.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </motion.div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Admin Panel Overlay */}
        <AnimatePresence>
          {showAdminPanel && (
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="absolute bottom-24 left-6 right-6 p-6 bg-[#0a0a0a] border border-white/10 rounded-3xl shadow-2xl z-50 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs uppercase tracking-widest font-black text-orange-500 flex items-center gap-2">
                  <Shield size={14} /> Admin Control Center
                </h4>
                <button onClick={() => setShowAdminPanel(false)} className="text-white/20 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleAdminAction('toggleChat')}
                  className={cn(
                    "p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all",
                    group.isChatEnabled ? "bg-green-500/10 border-green-500/20 text-green-500" : "bg-red-500/10 border-red-500/20 text-red-500"
                  )}
                >
                  {group.isChatEnabled ? <MessageSquare size={20} /> : <Ban size={20} />}
                  <span className="text-[10px] font-bold uppercase tracking-widest">
                    {group.isChatEnabled ? "Chat Enabled" : "Chat Disabled"}
                  </span>
                </button>

                <button
                  onClick={() => handleAdminAction('toggleBroadcast')}
                  className={cn(
                    "p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all",
                    group.isBroadcastMode ? "bg-orange-500 text-white border-orange-500" : "bg-white/5 border-white/10 text-white/40"
                  )}
                >
                  <Megaphone size={20} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">
                    {group.isBroadcastMode ? "Broadcast Mode" : "Normal Mode"}
                  </span>
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-[8px] uppercase tracking-widest font-bold text-white/20">Active Members</p>
                <div className="max-h-40 overflow-y-auto space-y-2 pr-2">
                  {group.members.map((mId: string) => (
                    <div key={mId} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                      <span className="text-xs font-bold text-white/60">{mId === auth.currentUser?.uid ? "You (Admin)" : `User ${mId.slice(0, 5)}...`}</span>
                      {mId !== auth.currentUser?.uid && (
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleAdminAction(group.mutedUsers?.includes(mId) ? 'unmute' : 'mute', mId)}
                            className={cn("p-2 rounded-lg", group.mutedUsers?.includes(mId) ? "bg-orange-500/20 text-orange-500" : "bg-white/5 text-white/20")}
                          >
                            {group.mutedUsers?.includes(mId) ? <Mic size={14} /> : <MicOff size={14} />}
                          </button>
                          <button 
                            onClick={() => handleAdminAction('kick', mId)}
                            className="p-2 bg-red-500/20 text-red-500 rounded-lg"
                          >
                            <Ban size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input Area */}
        <div className="p-6 border-t border-white/10 bg-white/5">
          {isEnded ? (
            <div className="h-14 flex items-center justify-center bg-red-500/5 rounded-2xl border border-red-500/10">
              <p className="text-[10px] uppercase tracking-widest font-bold text-red-500/40 flex items-center gap-2">
                <AlertCircle size={14} /> This session has ended. Chat is closed.
              </p>
            </div>
          ) : !isAdmin && isBroadcastMode ? (
            <div className="h-14 flex items-center justify-center bg-white/5 rounded-2xl border border-white/10">
              <p className="text-[10px] uppercase tracking-widest font-bold text-white/20 flex items-center gap-2">
                <Megaphone size={14} /> Broadcast Mode Enabled - Only Admin Can Message
              </p>
            </div>
          ) : !isAdmin && !isChatEnabled ? (
            <div className="h-14 flex items-center justify-center bg-red-500/5 rounded-2xl border border-red-500/10">
              <p className="text-[10px] uppercase tracking-widest font-bold text-red-500/40 flex items-center gap-2">
                <Ban size={14} /> Chat has been disabled by Admin
              </p>
            </div>
          ) : !isAdmin && isMuted ? (
            <div className="h-14 flex items-center justify-center bg-red-500/5 rounded-2xl border border-red-500/10">
              <p className="text-[10px] uppercase tracking-widest font-bold text-red-500/40 flex items-center gap-2">
                <MicOff size={14} /> You have been muted by Admin
              </p>
            </div>
          ) : (
            <form onSubmit={handleSendMessage} className="flex gap-4">
              <div className="flex gap-2">
                <input
                  type="file"
                  id="group-file-upload"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload('file', e.target.files[0])}
                />
                <label htmlFor="group-file-upload" className="p-4 bg-white/5 hover:bg-white/10 text-white/40 hover:text-white rounded-2xl transition-all cursor-pointer">
                  <ImageIcon size={20} />
                </label>
              </div>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={isAdmin ? "Message as Admin..." : "Type a message..."}
                className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 text-sm focus:border-orange-500 outline-none transition-all"
              />
              <button
                type="submit"
                className="p-4 bg-orange-500 text-white rounded-2xl shadow-lg shadow-orange-500/20 hover:scale-105 transition-all"
              >
                <Send size={20} />
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Tip Modal */}
      <AnimatePresence>
        {showTipModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm p-8 rounded-[40px] bg-[#0a0a0a] border border-white/10 space-y-8"
            >
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-yellow-500/10 flex items-center justify-center text-yellow-500 mx-auto mb-4">
                  <Coins size={32} />
                </div>
                <h3 className="text-xl font-black tracking-tighter uppercase italic">Support Admin</h3>
                <p className="text-xs text-white/40 uppercase tracking-widest font-bold">Send a tip to show appreciation</p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[10, 49, 99, 199, 499, 999].map(amount => (
                  <button
                    key={amount}
                    onClick={() => setTipAmount(amount)}
                    className={cn(
                      "h-12 rounded-xl border text-xs font-bold transition-all",
                      tipAmount === amount ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 border-white/10 text-white/40"
                    )}
                  >
                    ₹{amount}
                  </button>
                ))}
              </div>

              <div className="flex gap-4">
                <button onClick={() => setShowTipModal(null)} className="flex-1 h-14 bg-white/5 text-white/40 font-bold uppercase tracking-widest text-[10px] rounded-2xl">Cancel</button>
                <button onClick={handleSendTip} className="flex-1 h-14 bg-yellow-500 text-black font-black uppercase tracking-widest text-[10px] rounded-2xl shadow-xl shadow-yellow-500/20">Send Tip</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Layout>
  );
}
