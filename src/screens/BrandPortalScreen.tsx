import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import Layout from '../components/Layout';
import { Shield, DollarSign, MessageSquare, Check, X, ChevronLeft, Building2, Crown, TrendingUp, User, Star } from 'lucide-react';
import { cn } from '../lib/utils';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, getDocs, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

export default function BrandPortalScreen({ profile }: { profile: any }) {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRequests = async () => {
      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'collabRequests'),
          where('creatorId', '==', auth.currentUser.uid)
        );
        const snapshot = await getDocs(q);
        const requestsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setRequests(requestsData);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchRequests();
  }, []);

  const handleStatusUpdate = async (requestId: string, status: 'accepted' | 'rejected') => {
    const requestRef = doc(db, 'collabRequests', requestId);
    try {
      await updateDoc(requestRef, { status });
      setRequests(requests.map(r => r.id === requestId ? { ...r, status } : r));
      toast.success(`Collaboration ${status}!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, requestRef.path);
    }
  };

  return (
    <Layout title="Brand Portal">
      <div className="max-w-4xl mx-auto space-y-8">
        <button onClick={() => navigate('/creator')} className="flex items-center gap-2 text-white/40 hover:text-white transition-all text-xs uppercase tracking-widest font-bold">
          <ChevronLeft size={16} /> Back to Creator Hub
        </button>

        {/* Brand Portal Header */}
        <div className="p-12 rounded-3xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10 flex flex-col md:flex-row items-center gap-12">
          <div className="w-24 h-24 rounded-3xl bg-blue-500/10 flex items-center justify-center text-blue-500">
            <Building2 size={48} />
          </div>
          <div className="flex-1 text-center md:text-left space-y-4">
            <h2 className="text-4xl font-black tracking-tighter uppercase italic">Brand Collaboration Hub</h2>
            <p className="text-white/60 text-sm leading-relaxed max-w-md">
              Manage incoming collaboration requests, view offers, and build your professional brand partnerships.
            </p>
          </div>
          <div className="p-8 rounded-2xl bg-black/50 backdrop-blur-xl border border-white/10 text-center min-w-[160px]">
            <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Total Earnings</p>
            <p className="text-3xl font-black text-blue-500">₹0.00</p>
            <p className="text-[8px] uppercase tracking-widest text-white/20 mt-1">Future-Ready System</p>
          </div>
        </div>

        {/* Requests List */}
        <div className="space-y-4">
          <h3 className="text-xs uppercase tracking-[0.3em] font-bold text-white/30 ml-2">Collaboration Requests</h3>
          
          {loading ? (
            <div className="p-20 text-center">
              <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : requests.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {requests.map((request) => (
                <div key={request.id} className="p-8 rounded-3xl bg-white/5 border border-white/10 flex flex-col md:flex-row items-center gap-8 group hover:bg-white/10 transition-all">
                  <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-white/40 overflow-hidden">
                    {request.brandLogo ? (
                      <img src={request.brandLogo} alt={request.brandName} className="w-full h-full object-cover" />
                    ) : (
                      <Building2 size={32} />
                    )}
                  </div>
                  <div className="flex-1 text-center md:text-left space-y-1">
                    <div className="flex items-center justify-center md:justify-start gap-2">
                      <h4 className="text-xl font-black tracking-tighter uppercase italic">{request.brandName}</h4>
                      <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-[8px] font-bold text-blue-400 uppercase tracking-widest">Verified Brand</span>
                    </div>
                    <p className="text-sm text-white/60 leading-relaxed">{request.message}</p>
                    <div className="flex items-center justify-center md:justify-start gap-4 pt-2">
                      <div className="flex items-center gap-1 text-green-500">
                        <DollarSign size={14} />
                        <span className="text-xs font-black">Offer: ₹{request.offerAmount}</span>
                      </div>
                      <div className="flex items-center gap-1 text-white/40">
                        <Star size={12} />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Premium Deal</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    {request.status === 'pending' ? (
                      <>
                        <button 
                          onClick={() => handleStatusUpdate(request.id, 'rejected')}
                          className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all"
                        >
                          <X size={20} />
                        </button>
                        <button 
                          onClick={() => handleStatusUpdate(request.id, 'accepted')}
                          className="px-8 h-12 bg-green-500 text-white font-bold rounded-xl uppercase tracking-tight text-xs shadow-lg shadow-green-500/20 hover:scale-105 transition-all"
                        >
                          Accept Offer
                        </button>
                      </>
                    ) : (
                      <div className={cn(
                        "px-6 h-12 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest",
                        request.status === 'accepted' ? "bg-green-500/10 text-green-500 border border-green-500/20" : "bg-red-500/10 text-red-500 border border-red-500/20"
                      )}>
                        {request.status === 'accepted' ? <Check size={14} /> : <X size={14} />}
                        {request.status}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-20 text-center rounded-3xl bg-white/5 border border-white/10 border-dashed">
              <Building2 size={48} className="text-white/5 mx-auto mb-4" />
              <p className="text-xs text-white/20 uppercase tracking-widest font-bold">No collaboration requests yet</p>
              <p className="text-[10px] text-white/10 uppercase tracking-widest mt-1">Keep growing your impact score to attract brands</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
