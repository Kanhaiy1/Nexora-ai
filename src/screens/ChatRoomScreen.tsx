import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import Layout from '../components/Layout';
import { 
  Send, 
  Image as ImageIcon, 
  Video, 
  Mic, 
  File, 
  MoreVertical, 
  ChevronLeft, 
  Shield, 
  AlertTriangle, 
  User, 
  Trash2, 
  Flag, 
  Ban, 
  X,
  Paperclip
} from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc } from 'firebase/firestore';
import { ChatService } from '../services/ChatService';
import { toast } from 'sonner';
import { cn } from '../lib/utils';

export default function ChatRoomScreen({ profile }: { profile: any }) {
  const { chatId } = useParams();
  const navigate = useNavigate();
  const [chat, setChat] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chatId || !auth.currentUser) return;

    // Fetch chat details
    const fetchChat = async () => {
      const chatDoc = await getDoc(doc(db, 'chats', chatId));
      if (chatDoc.exists()) {
        setChat({ id: chatDoc.id, ...chatDoc.data() });
      } else {
        toast.error("Chat not found");
        navigate('/messages');
      }
    };
    fetchChat();

    // Listen for messages
    const q = query(
      collection(db, 'messages'),
      where('chatId', '==', chatId),
      orderBy('createdAt', 'asc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      scrollToBottom();
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'messages');
    });

    return () => unsub();
  }, [chatId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSendMessage = async () => {
    if ((!newMessage.trim() && !selectedFile) || !chatId || isSending) return;
    setIsSending(true);
    try {
      let type: 'text' | 'image' | 'video' | 'audio' | 'file' = 'text';
      if (selectedFile) {
        if (selectedFile.type.startsWith('image/')) type = 'image';
        else if (selectedFile.type.startsWith('video/')) type = 'video';
        else if (selectedFile.type.startsWith('audio/')) type = 'audio';
        else type = 'file';
      }

      const safetyStatus = await ChatService.sendMessage(chatId, newMessage, type, selectedFile || undefined);
      
      if (safetyStatus === 'warning') {
        toast.warning("AI Safety: Your message contains sensitive content. Please maintain respectful communication.");
      } else if (safetyStatus === 'harmful') {
        toast.error("AI Safety: Message blocked. Harmful content detected.");
      }

      setNewMessage('');
      setSelectedFile(null);
      setFilePreview(null);
    } catch (error) {
      toast.error("Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => setFilePreview(reader.result as string);
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null);
      }
    }
  };

  if (!chat) return <Layout title="Chat"><div className="flex items-center justify-center h-screen"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div></Layout>;

  const otherParticipantId = chat.participants.find((p: string) => p !== auth.currentUser?.uid);
  const otherParticipantName = chat.participantNames[otherParticipantId];

  return (
    <Layout title={otherParticipantName} showNav={false}>
      <div className="flex flex-col h-[calc(100vh-160px)] max-w-2xl mx-auto relative">
        {/* Chat Header Controls */}
        <div className="absolute -top-16 left-0 right-0 flex items-center justify-between p-4 z-50">
          <button onClick={() => navigate('/messages')} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white">
            <ChevronLeft size={20} />
          </button>
          <div className="flex gap-2">
            <button onClick={() => setShowOptions(!showOptions)} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white">
              <MoreVertical size={20} />
            </button>
          </div>
        </div>

        {/* Options Menu */}
        <AnimatePresence>
          {showOptions && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-0 right-0 w-48 bg-[#0a0a0a] border border-white/10 rounded-2xl p-2 z-50 shadow-2xl"
            >
              <button onClick={() => { ChatService.blockUser(otherParticipantId); toast.success("User blocked"); setShowOptions(false); }} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-red-500/10 text-red-500 transition-all">
                <Ban size={16} /> <span className="text-[10px] font-black uppercase tracking-widest">Block User</span>
              </button>
              <button onClick={() => { ChatService.reportChat(chat.id); toast.success("Chat reported"); setShowOptions(false); }} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-orange-500/10 text-orange-500 transition-all">
                <Flag size={16} /> <span className="text-[10px] font-black uppercase tracking-widest">Report Chat</span>
              </button>
              <button onClick={() => navigate('/messages')} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 text-white/40 transition-all">
                <X size={16} /> <span className="text-[10px] font-black uppercase tracking-widest">Exit Chat</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
          {messages.map((msg) => {
            const isMe = msg.senderId === auth.currentUser?.uid;
            const decryptedContent = ChatService.decryptMessage(msg.content, chat.id);

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={cn(
                  "flex flex-col max-w-[80%]",
                  isMe ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <div className={cn(
                  "p-4 rounded-2xl border text-sm relative group",
                  isMe ? "bg-orange-500 text-white border-orange-600 rounded-tr-none" : "bg-white/5 text-white/80 border-white/10 rounded-tl-none"
                )}>
                  {msg.type === 'image' && msg.fileUrl && (
                    <img src={msg.fileUrl} alt="Shared" className="w-full rounded-xl mb-2 border border-white/10" referrerPolicy="no-referrer" />
                  )}
                  {msg.type === 'video' && msg.fileUrl && (
                    <video src={msg.fileUrl} controls className="w-full rounded-xl mb-2 border border-white/10" />
                  )}
                  {msg.type === 'file' && msg.fileUrl && (
                    <a href={msg.fileUrl} target="_blank" className="flex items-center gap-2 p-2 rounded-lg bg-black/20 mb-2 hover:bg-black/40 transition-all">
                      <File size={16} /> <span className="text-[10px] font-bold truncate w-32">{msg.fileName}</span>
                    </a>
                  )}
                  
                  <p className="leading-relaxed">{decryptedContent}</p>
                  
                  {msg.aiSafetyStatus === 'warning' && (
                    <div className="mt-2 flex items-center gap-1 text-[8px] uppercase tracking-widest font-black text-yellow-500">
                      <AlertTriangle size={10} /> AI Safety Warning
                    </div>
                  )}
                </div>
                <span className="text-[8px] text-white/20 mt-1 font-mono">
                  {msg.createdAt?.toDate ? new Date(msg.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sending...'}
                </span>
              </motion.div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-[#050505] border-t border-white/10 space-y-4">
          {filePreview && (
            <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-white/10">
              <img src={filePreview} alt="Preview" className="w-full h-full object-cover" />
              <button onClick={() => { setSelectedFile(null); setFilePreview(null); }} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center text-white">
                <X size={12} />
              </button>
            </div>
          )}
          {selectedFile && !filePreview && (
            <div className="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/10">
              <File size={16} className="text-orange-500" />
              <span className="text-[10px] font-bold text-white/60 truncate w-48">{selectedFile.name}</span>
              <button onClick={() => setSelectedFile(null)} className="ml-auto text-white/20 hover:text-white"><X size={14} /></button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              <div className="relative">
                <input type="file" onChange={handleFileSelect} className="absolute inset-0 opacity-0 cursor-pointer" />
                <button className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-all">
                  <Paperclip size={18} />
                </button>
              </div>
            </div>
            
            <div className="flex-1 relative">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Type an encrypted message..."
                className="w-full h-12 bg-white/5 border border-white/10 rounded-2xl pl-4 pr-12 text-sm text-white outline-none focus:border-orange-500 transition-all"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                <Shield size={14} className="text-orange-500/40" />
              </div>
            </div>

            <button
              onClick={handleSendMessage}
              disabled={(!newMessage.trim() && !selectedFile) || isSending}
              className="w-12 h-12 bg-orange-500 text-white rounded-2xl flex items-center justify-center hover:bg-orange-600 transition-all disabled:opacity-50 shadow-lg shadow-orange-500/20"
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
