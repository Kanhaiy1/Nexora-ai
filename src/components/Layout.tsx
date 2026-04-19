import { motion } from 'motion/react';
import { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, TrendingUp, Users, PenTool, Microscope, Settings, Trophy, MessageSquare } from 'lucide-react';
import { cn } from '../lib/utils';

interface LayoutProps {
  children: ReactNode;
  title?: string;
  showNav?: boolean;
}

export default function Layout({ children, title, showNav = true }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { icon: Home, path: '/', label: 'Home' },
    { icon: TrendingUp, path: '/growth', label: 'Growth' },
    { icon: Trophy, path: '/leaderboard', label: 'Rank' },
    { icon: Microscope, path: '/analysis', label: 'Analyse' },
    { icon: Settings, path: '/settings', label: 'Settings' },
  ];

  return (
    <div className="flex flex-col min-h-screen pb-24 md:pb-0 md:pl-20">
      {/* Header */}
      {title && (
        <header className="p-6 border-b border-white/10 flex justify-between items-center bg-black/50 backdrop-blur-xl sticky top-0 z-50">
          <h1 className="text-xl font-bold tracking-tight uppercase italic font-serif">{title}</h1>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest opacity-50 font-mono">System Online</span>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {children}
        </motion.div>
      </main>

      {/* Navigation */}
      {showNav && (
        <nav className="fixed bottom-0 left-0 right-0 h-20 bg-black/80 backdrop-blur-2xl border-t border-white/10 flex items-center justify-around z-50 md:top-0 md:bottom-0 md:left-0 md:right-auto md:w-20 md:flex-col md:border-t-0 md:border-r">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 transition-all duration-300",
                  isActive ? "text-orange-500 scale-110" : "text-white/40 hover:text-white/80"
                )}
              >
                <item.icon size={24} strokeWidth={isActive ? 2.5 : 1.5} />
                <span className="text-[10px] uppercase tracking-tighter font-bold md:hidden">{item.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="nav-indicator"
                    className="absolute -bottom-1 w-1 h-1 rounded-full bg-orange-500 md:bottom-auto md:-right-1 md:w-1 md:h-8"
                  />
                )}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
