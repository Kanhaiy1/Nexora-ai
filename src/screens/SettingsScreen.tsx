import { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { signOut, deleteUser } from 'firebase/auth';
import { doc, updateDoc, increment, deleteDoc, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import Layout from '../components/Layout';
import { 
  User, LogOut, ChevronRight, Camera, Sparkles, 
  Brain, ShieldCheck, ArrowLeft, RefreshCw, Crown,
  Check, Target, Eye, EyeOff, Trash2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { 
  enhanceBio, suggestUsername, checkSecurityStrength
} from '../services/gemini';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import ConfirmModal from '../components/ConfirmModal';

type SettingsView = 'main' | 'account' | 'interests';

const INTERESTS_LIST = ["Trading", "Entrepreneurship", "Coding", "Marketing", "Mixed"];

export default function SettingsScreen({ profile }: { profile: any }) {
  const [view, setView] = useState<SettingsView>('main');
  const [isEnhancingBio, setIsEnhancingBio] = useState(false);
  const [isSuggestingUsername, setIsSuggestingUsername] = useState(false);
  const [securityReport, setSecurityReport] = useState<any>(null);
  const [isCheckingSecurity, setIsCheckingSecurity] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Local state for editable fields
  const [editProfile, setEditProfile] = useState({
    username: profile.username || '',
    fullName: profile.fullName || '',
    bio: profile.bio || '',
    handle: profile.handle || `@${profile.username?.toLowerCase().replace(/\s/g, '')}`,
    phoneNumber: profile.phoneNumber || '',
    interests: profile.interests || [],
    hideInterests: profile.hideInterests || false,
  });

  const registrationInterests = profile.registrationInterests || profile.interests || [];

  const toggleInterest = async (interest: string) => {
    if (registrationInterests.includes(interest)) {
      toast.error("Registration interests cannot be removed");
      return;
    }

    const newInterests = editProfile.interests.includes(interest)
      ? editProfile.interests.filter((i: string) => i !== interest)
      : [...editProfile.interests, interest];
    
    setEditProfile(prev => ({ ...prev, interests: newInterests }));
    await handleUpdateProfile({ interests: newInterests });
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleUpdateProfile = async (updates: any) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), updates);
      toast.success("Profile updated!");
    } catch (error) {
      toast.error("Failed to update profile");
    }
  };

  const handleEnhanceBio = async () => {
    setIsEnhancingBio(true);
    try {
      const result = await enhanceBio(profile.interests || [], profile.mindsetMode || 'Explorer', 'English');
      setEditProfile(prev => ({ ...prev, bio: result.bio }));
      await handleUpdateProfile({ bio: result.bio });
    } catch (error) {
      toast.error("AI enhancement failed");
    } finally {
      setIsEnhancingBio(false);
    }
  };

  const handleSuggestUsername = async () => {
    setIsSuggestingUsername(true);
    try {
      const suggestions = await suggestUsername(profile.interests || []);
      toast.info(`AI Suggestions: ${suggestions.join(', ')}`);
    } catch (error) {
      toast.error("AI suggestion failed");
    } finally {
      setIsSuggestingUsername(false);
    }
  };

  const handleSecurityCheck = async () => {
    setIsCheckingSecurity(true);
    try {
      const result = await checkSecurityStrength(auth.currentUser?.email || '', editProfile.phoneNumber);
      setSecurityReport(result);
    } catch (error) {
      toast.error("Security check failed");
    } finally {
      setIsCheckingSecurity(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!auth.currentUser) return;
    setIsDeleting(true);
    const user = auth.currentUser;
    const uid = user.uid;

    try {
      // 1. Delete user-related data (sessions)
      const sessionsQuery = query(collection(db, 'sessions'), where('userId', '==', uid));
      const sessionsSnapshot = await getDocs(sessionsQuery);
      const batch = writeBatch(db);
      sessionsSnapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();

      // 2. Delete user document
      await deleteDoc(doc(db, 'users', uid));

      // 3. Delete auth user
      await deleteUser(user);
      
      toast.success("Account deleted successfully");
    } catch (error: any) {
      console.error("Error deleting account:", error);
      if (error.code === 'auth/requires-recent-login') {
        toast.error("Please logout and login again to delete your account for security reasons.");
      } else {
        toast.error("Failed to delete account. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const renderMain = () => (
    <div className="space-y-8">
      {/* Premium Profile Card */}
      <div className="p-8 rounded-3xl bg-white/5 border border-white/10 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-5">
          <Crown size={120} />
        </div>
        
        <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
          <div className="relative group">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white shadow-2xl shadow-orange-500/20 overflow-hidden">
              {profile.photoURL ? (
                <img src={profile.photoURL} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <User size={48} />
              )}
            </div>
            <button className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-white text-black flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-all">
              <Camera size={16} />
            </button>
          </div>

          <div className="flex-1 text-center md:text-left">
            <div className="flex flex-col md:flex-row md:items-center gap-2 mb-2">
              <h2 className="text-3xl font-black tracking-tighter uppercase italic">{profile.username}</h2>
              <span className="text-xs font-mono text-white/40">{editProfile.handle}</span>
              <div className="flex gap-2 justify-center md:justify-start">
                <span className="px-2 py-0.5 rounded-md bg-orange-500/20 text-orange-500 text-[10px] font-bold uppercase tracking-widest">Lvl {profile.level}</span>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-500 text-[10px] font-bold uppercase tracking-widest">Rank #42</span>
              </div>
            </div>
            
            <p className="text-sm text-white/60 mb-4 max-w-md">
              {profile.bio || "No bio yet. Use AI to create a professional one!"}
            </p>

            <div className="flex flex-wrap gap-4 justify-center md:justify-start items-center">
              <button 
                onClick={handleEnhanceBio}
                disabled={isEnhancingBio}
                className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-orange-500 hover:text-orange-400 transition-all"
              >
                {isEnhancingBio ? <RefreshCw size={12} className="animate-spin" /> : <Sparkles size={12} />}
                Enhance Bio with AI
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-8 pt-8 border-t border-white/5">
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Win Rate</p>
            <p className="text-lg font-black text-green-500">
              {profile.stats?.totalScenarios 
                ? Math.round(((profile.stats?.successfulScenarios || 0) / profile.stats.totalScenarios) * 100) 
                : 0}%
            </p>
          </div>
          <div className="text-center border-x border-white/5">
            <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Scenarios</p>
            <p className="text-lg font-black text-white">{profile.stats?.totalScenarios || 0}</p>
          </div>
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Join Date</p>
            <p className="text-lg font-black text-white/60 font-mono">04/26</p>
          </div>
        </div>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 gap-4">
        <button 
          onClick={() => setView('account')}
          className="p-6 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-between group hover:bg-white/10 transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <User size={24} />
            </div>
            <div className="text-left">
              <h3 className="font-bold uppercase tracking-tight">Account Details</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest">Security & Identity</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-white/20 group-hover:text-white transition-all" />
        </button>

        <button 
          onClick={() => setView('interests')}
          className="p-6 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-between group hover:bg-white/10 transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500">
              <Target size={24} />
            </div>
            <div className="text-left">
              <h3 className="font-bold uppercase tracking-tight">My Interests</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest">Personalize your learning path</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-white/20 group-hover:text-white transition-all" />
        </button>
      </div>

      {/* Logout */}
      <button
        onClick={handleLogout}
        className="w-full h-16 bg-red-500/10 border border-red-500/20 text-red-500 font-bold rounded-2xl flex items-center justify-center gap-2 hover:bg-red-500 hover:text-white transition-all duration-300"
      >
        <LogOut size={20} />
        <span className="uppercase tracking-tight">Logout</span>
      </button>
    </div>
  );

  const renderAccount = () => (
    <div className="space-y-6">
      <button onClick={() => setView('main')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all mb-4">
        <ArrowLeft size={16} />
        <span className="text-[10px] uppercase tracking-widest font-bold">Back to Settings</span>
      </button>

      <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black uppercase tracking-tighter italic">Account Details</h3>
          <button 
            onClick={handleSuggestUsername}
            disabled={isSuggestingUsername}
            className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-blue-500"
          >
            {isSuggestingUsername ? <RefreshCw size={12} className="animate-spin" /> : <Brain size={12} />}
            Suggest Username
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-white/40 ml-2">Full Name</label>
            <input 
              type="text" 
              value={editProfile.fullName}
              onChange={(e) => setEditProfile(prev => ({ ...prev, fullName: e.target.value }))}
              onBlur={() => handleUpdateProfile({ fullName: editProfile.fullName })}
              className="w-full h-14 bg-white/5 border border-white/10 rounded-xl px-4 text-sm focus:border-blue-500 outline-none transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-white/40 ml-2">Username</label>
            <input 
              type="text" 
              value={editProfile.username}
              onChange={(e) => setEditProfile(prev => ({ ...prev, username: e.target.value }))}
              onBlur={() => handleUpdateProfile({ username: editProfile.username })}
              className="w-full h-14 bg-white/5 border border-white/10 rounded-xl px-4 text-sm focus:border-blue-500 outline-none transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-white/40 ml-2">Email Address</label>
            <input 
              type="email" 
              value={auth.currentUser?.email || ''} 
              disabled
              className="w-full h-14 bg-white/5 border border-white/10 rounded-xl px-4 text-sm text-white/40 cursor-not-allowed"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-widest text-white/40 ml-2">Phone Number</label>
            <input 
              type="tel" 
              value={editProfile.phoneNumber}
              onChange={(e) => setEditProfile(prev => ({ ...prev, phoneNumber: e.target.value }))}
              onBlur={() => handleUpdateProfile({ phoneNumber: editProfile.phoneNumber })}
              placeholder="+91 XXXXX XXXXX"
              className="w-full h-14 bg-white/5 border border-white/10 rounded-xl px-4 text-sm focus:border-blue-500 outline-none transition-all"
            />
          </div>
        </div>

        <div className="pt-6 border-t border-white/5 space-y-4">
          <button 
            onClick={handleSecurityCheck}
            disabled={isCheckingSecurity}
            className="w-full h-14 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-center gap-2 text-blue-500 font-bold uppercase tracking-widest text-xs"
          >
            {isCheckingSecurity ? <RefreshCw size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            Security Strength Check
          </button>

          {securityReport && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/10"
            >
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase tracking-widest text-blue-400">Score: {securityReport.score}/100</span>
                <div className="h-1.5 w-24 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500" style={{ width: `${securityReport.score}%` }} />
                </div>
              </div>
              <ul className="space-y-1">
                {securityReport.tips.map((tip: string, i: number) => (
                  <li key={i} className="text-[10px] text-white/60 flex items-start gap-2">
                    <span className="text-blue-500">•</span> {tip}
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          <div className="pt-6 border-t border-white/5">
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="w-full h-14 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center justify-center gap-2 text-red-500 font-bold uppercase tracking-widest text-xs hover:bg-red-500 hover:text-white transition-all duration-300"
            >
              <Trash2 size={16} />
              Delete My Account
            </button>
            <p className="text-[10px] text-white/20 text-center mt-2 uppercase tracking-widest font-bold">
              This action is permanent and cannot be undone
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderInterests = () => (
    <div className="space-y-6">
      <button onClick={() => setView('main')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all mb-4">
        <ArrowLeft size={16} />
        <span className="text-[10px] uppercase tracking-widest font-bold">Back to Settings</span>
      </button>

      <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black uppercase tracking-tighter italic mb-2">My Interests</h3>
            <p className="text-sm text-white/40">Select additional interests to expand your learning experience.</p>
          </div>
          <button
            onClick={() => {
              const newValue = !editProfile.hideInterests;
              setEditProfile(prev => ({ ...prev, hideInterests: newValue }));
              handleUpdateProfile({ hideInterests: newValue });
            }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl border transition-all",
              editProfile.hideInterests 
                ? "bg-red-500/10 border-red-500/20 text-red-500" 
                : "bg-green-500/10 border-green-500/20 text-green-500"
            )}
          >
            {editProfile.hideInterests ? <EyeOff size={16} /> : <Eye size={16} />}
            <span className="text-[10px] font-black uppercase tracking-widest">
              {editProfile.hideInterests ? 'Hidden' : 'Visible'}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          {INTERESTS_LIST.map((interest) => {
            const isRegistrationInterest = registrationInterests.includes(interest);
            const isSelected = editProfile.interests.includes(interest);
            
            return (
              <button
                key={interest}
                onClick={() => toggleInterest(interest)}
                className={cn(
                  "px-6 h-12 rounded-full border transition-all duration-300 flex items-center gap-2",
                  isSelected
                    ? "bg-orange-500 border-orange-500 text-white"
                    : "bg-white/5 border-white/10 text-white/60 hover:border-white/30",
                  isRegistrationInterest && "opacity-100 cursor-default"
                )}
              >
                {interest}
                {isSelected && <Check size={16} />}
                {isRegistrationInterest && <ShieldCheck size={14} className="text-white/50" />}
              </button>
            );
          })}
        </div>

        <div className="p-6 rounded-2xl bg-orange-500/5 border border-orange-500/10">
          <div className="flex items-center gap-3 text-orange-500 mb-2">
            <Sparkles size={18} />
            <h4 className="text-xs font-bold uppercase tracking-widest">AI Customization</h4>
          </div>
          <p className="text-[11px] text-white/60 leading-relaxed">
            Your selected interests directly influence the scenarios, challenges, and lessons generated by Nexora AI. 
            Adding more interests will diversify your daily practice.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <Layout title={view === 'main' ? 'Settings' : view.charAt(0).toUpperCase() + view.slice(1)}>
      <div className="max-w-4xl mx-auto pb-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {view === 'main' && renderMain()}
            {view === 'account' && renderAccount()}
            {view === 'interests' && renderInterests()}
          </motion.div>
        </AnimatePresence>

        <ConfirmModal
          isOpen={showDeleteConfirm}
          onClose={() => setShowDeleteConfirm(false)}
          onConfirm={handleDeleteAccount}
          title="Delete Account?"
          message="Are you sure you want to delete your account? This will lead to permanent deletion of all your data, progress, and XP. This action cannot be undone."
          confirmText={isDeleting ? "Deleting..." : "Delete Permanently"}
          variant="danger"
        />
      </div>
    </Layout>
  );
}
