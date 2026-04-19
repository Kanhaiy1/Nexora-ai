import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { Toaster } from 'sonner';

// Screens
import SplashScreen from './screens/SplashScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import DashboardScreen from './screens/DashboardScreen';
import ScenarioScreen from './screens/ScenarioScreen';
import GrowthScreen from './screens/GrowthScreen';
import AIStrategyScreen from './screens/AIStrategyScreen';
import BrandPortalScreen from './screens/BrandPortalScreen';
import AnalysisLabScreen from './screens/AnalysisLabScreen';
import LeaderboardScreen from './screens/LeaderboardScreen';
import SettingsScreen from './screens/SettingsScreen';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data());
        }
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) return <SplashScreen />;

  return (
    <Router>
      <div className="min-h-screen bg-[#050505] text-white font-sans overflow-x-hidden">
        <Routes>
          {!user ? (
            <>
              <Route path="/" element={<WelcomeScreen />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          ) : !profile ? (
            <>
              <Route path="/onboarding" element={<OnboardingScreen onComplete={(p: any) => setProfile(p)} />} />
              <Route path="*" element={<Navigate to="/onboarding" />} />
            </>
          ) : (
            <>
              <Route path="/" element={<DashboardScreen profile={profile} />} />
              <Route path="/scenario" element={<ScenarioScreen profile={profile} />} />
              <Route path="/growth" element={<GrowthScreen profile={profile} />} />
              <Route path="/ai-strategy" element={<AIStrategyScreen profile={profile} />} />
              <Route path="/brand-portal" element={<BrandPortalScreen profile={profile} />} />
              <Route path="/analysis" element={<AnalysisLabScreen profile={profile} />} />
              <Route path="/leaderboard" element={<LeaderboardScreen profile={profile} />} />
              <Route path="/settings" element={<SettingsScreen profile={profile} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </>
          )}
        </Routes>
        <Toaster position="top-center" theme="dark" />
      </div>
    </Router>
  );
}
