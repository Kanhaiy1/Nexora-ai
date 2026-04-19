import { db, auth, storage } from '../firebase';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp, 
  query, 
  where, 
  onSnapshot, 
  getDocs,
  limit,
  orderBy,
  getDoc
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import CryptoJS from 'crypto-js';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const ChatService = {
  // E2EE Simulation: In a real app, we'd use RSA/ECDH key pairs.
  // Here we use a simplified version where the chatId acts as a base for the secret.
  encryptMessage: (text: string, chatId: string) => {
    return CryptoJS.AES.encrypt(text, chatId).toString();
  },

  decryptMessage: (ciphertext: string, chatId: string) => {
    try {
      const bytes = CryptoJS.AES.decrypt(ciphertext, chatId);
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (e) {
      return "[Encrypted Message]";
    }
  },

  // AI Safety Monitoring
  checkSafety: async (text: string) => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: `Analyze the following message for fraud, illegal activities, harmful content, or abusive behavior. 
        Respond with a single word: "safe", "warning", or "harmful".
        Message: "${text}"`,
      });
      const result = response.text?.toLowerCase().trim();
      return result === "safe" || result === "warning" || result === "harmful" ? result : "safe";
    } catch (e) {
      console.error("Safety check failed", e);
      return "safe"; // Default to safe if AI check fails to avoid blocking communication
    }
  },

  sendChatRequest: async (toId: string, fromUsername: string) => {
    if (!auth.currentUser) return;
    
    // Check if request already exists
    const q = query(
      collection(db, 'chatRequests'),
      where('fromId', '==', auth.currentUser.uid),
      where('toId', '==', toId),
      where('status', '==', 'pending')
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) throw new Error("Request already pending");

    await addDoc(collection(db, 'chatRequests'), {
      fromId: auth.currentUser.uid,
      fromUsername,
      toId,
      status: 'pending',
      createdAt: serverTimestamp()
    });
  },

  respondToRequest: async (requestId: string, status: 'accepted' | 'declined', fromId: string, fromUsername: string, toUsername: string) => {
    if (!auth.currentUser) return;
    
    const requestRef = doc(db, 'chatRequests', requestId);
    await updateDoc(requestRef, { status });

    if (status === 'accepted') {
      // Create chat
      await addDoc(collection(db, 'chats'), {
        participants: [fromId, auth.currentUser.uid],
        participantNames: {
          [fromId]: fromUsername,
          [auth.currentUser.uid]: toUsername
        },
        lastMessage: "Chat started",
        lastMessageAt: serverTimestamp(),
        status: 'active',
        createdAt: serverTimestamp()
      });
    }
  },

  sendMessage: async (chatId: string, text: string, type: 'text' | 'image' | 'video' | 'audio' | 'file' = 'text', file?: File) => {
    if (!auth.currentUser) return;

    let fileUrl = '';
    let fileName = '';

    if (file) {
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
      const storageRef = ref(storage, `chats/${chatId}/${Date.now()}_${sanitizedName}`);
      
      const uploadTask = uploadBytesResumable(storageRef, file);
      const snapshot = await new Promise<any>((resolve, reject) => {
        uploadTask.on('state_changed', null, (error) => reject(error), () => resolve(uploadTask.snapshot));
      });
      
      fileUrl = await getDownloadURL(snapshot.ref);
      fileName = file.name;
    }

    const encryptedContent = ChatService.encryptMessage(text || fileName, chatId);
    const safetyStatus = await ChatService.checkSafety(text || fileName);

    await addDoc(collection(db, 'messages'), {
      chatId,
      senderId: auth.currentUser.uid,
      content: encryptedContent,
      type,
      fileUrl,
      fileName,
      aiSafetyStatus: safetyStatus,
      createdAt: serverTimestamp()
    });

    // Update last message in chat
    const chatRef = doc(db, 'chats', chatId);
    await updateDoc(chatRef, {
      lastMessage: encryptedContent,
      lastMessageAt: serverTimestamp()
    });

    return safetyStatus;
  },

  blockUser: async (blockedId: string) => {
    if (!auth.currentUser) return;
    await addDoc(collection(db, 'blocks'), {
      blockerId: auth.currentUser.uid,
      blockedId,
      createdAt: serverTimestamp()
    });
  },

  reportChat: async (chatId: string) => {
    const chatRef = doc(db, 'chats', chatId);
    await updateDoc(chatRef, { status: 'reported' });
  }
};
