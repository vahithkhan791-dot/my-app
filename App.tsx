
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { CameraModule } from './components/CameraModule';
import { NutritionDashboard } from './components/NutritionDashboard';
import { Header } from './components/Header';
import { LoadingState } from './components/LoadingState';
import { VoiceAssistant } from './components/VoiceAssistant';
import { ScanHistoryItem, NutritionResult, UserProfile, QueueItem } from './types';
import { analyzeFoodImage } from './services/geminiService';

const App: React.FC = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [currentResult, setCurrentResult] = useState<NutritionResult | null>(null);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'home' | 'camera' | 'results' | 'history'>('home');
  const [lastCapturedImage, setLastCapturedImage] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('nutrilens_profile');
    if (saved) return JSON.parse(saved);
    return { dailyGoal: 2000, name: 'User', proteinGoal: 150, carbsGoal: 250, fatsGoal: 70 };
  });

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const savedHistory = localStorage.getItem('nutrilens_history');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    
    const savedQueue = localStorage.getItem('nutrilens_queue');
    if (savedQueue) setQueue(JSON.parse(savedQueue));
  }, []);

  useEffect(() => {
    localStorage.setItem('nutrilens_profile', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem('nutrilens_queue', JSON.stringify(queue));
  }, [queue]);

  const saveToHistory = useCallback((image: string, result: NutritionResult) => {
    const newItem: ScanHistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      image,
      result
    };
    setHistory(prev => {
      const updated = [newItem, ...prev].slice(0, 50);
      localStorage.setItem('nutrilens_history', JSON.stringify(updated));
      return updated;
    });
  }, []);

  useEffect(() => {
    const processQueue = async () => {
      if (!isOnline || queue.length === 0 || isScanning) return;
      
      const item = queue[0];
      setIsScanning(true);
      
      try {
        const base64Data = item.image.split(',')[1];
        const result = await analyzeFoodImage(base64Data);
        saveToHistory(item.image, result);
        setQueue(prev => prev.filter(q => q.id !== item.id));
        setError(`Success: Queued scan processed!`);
        setTimeout(() => setError(null), 3000);
      } catch (err) {
        console.error("Queue processing failed:", err);
        setQueue(prev => {
          const rest = prev.filter(q => q.id !== item.id);
          return [...rest, { ...item, status: 'error' as const }];
        });
      } finally {
        setIsScanning(false);
      }
    };

    if (isOnline && queue.some(item => item.status !== 'error')) {
      processQueue();
    }
  }, [isOnline, queue, isScanning, saveToHistory]);

  const dailyTotals = useMemo(() => {
    const today = new Date().setHours(0,0,0,0);
    const todayHistory = history.filter(item => new Date(item.timestamp).setHours(0,0,0,0) === today);
    const parseMacro = (val: string = "") => parseFloat(val.replace(/[^0-9.]/g, '')) || 0;

    return todayHistory.reduce((acc, item) => ({
      calories: acc.calories + (item.result.calories || 0),
      protein: acc.protein + parseMacro(item.result.macros.protein),
      carbs: acc.carbs + parseMacro(item.result.macros.carbs),
      fats: acc.fats + parseMacro(item.result.macros.fats),
    }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
  }, [history]);

  // Unique Adaptive Theme Logic
  const latestGrade = history[0]?.result.healthAnalysis.grade || 'A';
  const getThemeColors = () => {
    if (latestGrade.startsWith('A')) return 'from-emerald-50 to-slate-50';
    if (latestGrade === 'B' || latestGrade === 'C') return 'from-blue-50 to-slate-50';
    return 'from-rose-50 to-slate-50';
  };

  const handleCapture = async (base64Image: string) => {
    if (!isOnline) {
      const newItem: QueueItem = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        image: base64Image,
        status: 'pending'
      };
      setQueue(prev => [...prev, newItem]);
      setError("Offline: Meal saved to queue.");
      setView('home');
      return;
    }

    setIsScanning(true);
    setError(null);
    setLastCapturedImage(base64Image);
    
    try {
      const base64Data = base64Image.split(',')[1];
      const result = await analyzeFoodImage(base64Data);
      setCurrentResult(result);
      saveToHistory(base64Image, result);
      setView('results');
    } catch (err: any) {
      setError(err.message || 'Analysis failed.');
      setView('camera');
    } finally {
      setIsScanning(false);
    }
  };

  const handleReset = () => {
    setCurrentResult(null);
    setLastCapturedImage(null);
    setError(null);
    setView('home');
  };

  const progressPercentage = Math.min(100, (dailyTotals.calories / profile.dailyGoal) * 100);
  const handleProfileUpdate = useCallback((newProfile: Partial<UserProfile>) => {
    setProfile(prev => ({ ...prev, ...newProfile }));
  }, []);

  return (
    <div className={`min-h-screen flex flex-col max-w-md mx-auto bg-gradient-to-b ${getThemeColors()} shadow-2xl relative overflow-hidden font-['Inter'] transition-colors duration-1000`}>
      {!isOnline && (
        <div className="bg-slate-900 text-white text-[9px] font-black text-center py-1.5 uppercase tracking-widest animate-pulse z-[200]">
          Offline Mode • Analysis Queued
        </div>
      )}
      
      <Header onViewChange={setView} currentView={view} onBack={handleReset} />

      <main className="flex-1 flex flex-col overflow-y-auto pb-24 scroll-smooth">
        {isScanning && <LoadingState />}
        
        {view === 'home' && !isScanning && (
          <div className="p-6 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Unique Feature: Metabolic Pulse */}
            <section className="bg-white/40 backdrop-blur-md p-4 rounded-[1.8rem] border border-white shadow-sm flex items-center gap-4">
               <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
               </div>
               <div className="flex-1">
                 <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Metabolic Pulse</h4>
                 <p className="text-xs font-bold text-slate-800 leading-tight">
                    {history.length > 0 
                      ? `Your last meal scored an ${latestGrade}. ${latestGrade.startsWith('A') ? 'Your metabolism is peaking!' : 'Focus on lean proteins for your next meal.'}`
                      : 'Scan your first meal to start bio-tracking.'}
                 </p>
               </div>
            </section>

            <section className="bg-white p-6 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-white">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Energy Bank</h2>
                  <p className="text-4xl font-black text-slate-900 mt-1">{Math.round(dailyTotals.calories)} <span className="text-lg font-medium text-slate-300">kcal</span></p>
                </div>
                <div className="relative w-20 h-20">
                  <svg className="w-20 h-20 transform -rotate-90">
                    <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-100" />
                    <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="8" fill="transparent" 
                      strokeDasharray={213.6} 
                      strokeDashoffset={213.6 - (213.6 * progressPercentage) / 100}
                      className="text-emerald-500 transition-all duration-1000 ease-out" 
                      strokeLinecap="round" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-xs font-black text-slate-500">
                    {Math.round(progressPercentage)}%
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center pt-5 border-t border-slate-50">
                <span className="text-[11px] font-bold text-slate-400">DAILY LIMIT: <span className="text-slate-900">{profile.dailyGoal} kcal</span></span>
                <button 
                   onClick={() => {
                     const val = prompt('Enter new daily goal:', profile.dailyGoal.toString());
                     if (val) handleProfileUpdate({ dailyGoal: parseInt(val) });
                   }}
                   className="text-[9px] font-black text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-4 py-2 rounded-full transition-colors"
                >
                  CALIBRATE
                </button>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={() => setView('camera')}
                className="bg-emerald-600 p-8 rounded-[2rem] text-white flex flex-col items-center gap-4 shadow-xl shadow-emerald-200 active:scale-95 transition-all group"
              >
                <div className="p-4 bg-white/20 rounded-2xl group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  </svg>
                </div>
                <span className="font-black text-sm tracking-tight">Vision Scanner</span>
              </button>
              <button 
                onClick={() => setIsVoiceOpen(true)}
                className="bg-slate-900 p-8 rounded-[2rem] text-white flex flex-col items-center gap-4 shadow-xl shadow-slate-300 active:scale-95 transition-all group"
              >
                <div className="p-4 bg-white/10 rounded-2xl text-emerald-400 group-hover:rotate-12 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <span className="font-black text-sm tracking-tight">Voice Coach</span>
              </button>
            </div>

            <section>
              <h3 className="text-sm font-black text-slate-800 mb-5 px-1 uppercase tracking-widest">Metabolic Journal</h3>
              <div className="space-y-4">
                {history.slice(0, 4).map(item => (
                  <div 
                    key={item.id}
                    onClick={() => {
                      setCurrentResult(item.result);
                      setLastCapturedImage(item.image);
                      setView('results');
                    }}
                    className="flex items-center gap-4 bg-white/60 p-4 rounded-[1.8rem] border border-white shadow-sm cursor-pointer hover:bg-white transition-all active:scale-[0.98]"
                  >
                    <img src={item.image} className="w-16 h-16 rounded-2xl object-cover shadow-md" />
                    <div className="flex-1">
                      <h4 className="font-black text-slate-800 text-sm line-clamp-1">{item.result.foodName}</h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{item.result.calories} kcal • {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs ${item.result.healthAnalysis.grade.startsWith('A') ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                      {item.result.healthAnalysis.grade}
                    </div>
                  </div>
                ))}
                {history.length === 0 && <p className="text-center text-slate-400 py-10 text-xs font-medium italic opacity-50">Empty journal. Start bio-scanning meals.</p>}
              </div>
            </section>
          </div>
        )}

        {view === 'camera' && !isScanning && (
          <div className="flex-1 flex flex-col h-full bg-black">
            <CameraModule onCapture={handleCapture} />
          </div>
        )}

        {view === 'results' && currentResult && (
          <NutritionDashboard 
            result={currentResult} 
            image={lastCapturedImage} 
            dailyTotals={dailyTotals}
            dailyGoal={profile.dailyGoal}
            onBack={handleReset} 
          />
        )}

        {view === 'history' && (
          <div className="p-6 space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Full Journal</h2>
              {history.length > 0 && (
                <button 
                  onClick={() => confirm("Clear all bio-logs?") && setHistory([])}
                  className="text-rose-500 text-[10px] font-black uppercase tracking-widest"
                >
                  Purge Data
                </button>
              )}
            </div>
            <div className="space-y-4">
              {queue.map(item => (
                <div key={item.id} className="flex bg-slate-100/50 rounded-[1.8rem] overflow-hidden border border-slate-200/50 opacity-60">
                   <img src={item.image} className="w-24 h-24 object-cover grayscale" />
                   <div className="p-4 flex flex-col justify-center">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></div>
                        <span className="text-[9px] font-black text-amber-600 uppercase">Awaiting Sync</span>
                      </div>
                      <h3 className="font-bold text-slate-400 text-xs italic">Processing...</h3>
                   </div>
                </div>
              ))}
              {history.map(item => (
                <div 
                  key={item.id}
                  onClick={() => {
                    setCurrentResult(item.result);
                    setLastCapturedImage(item.image);
                    setView('results');
                  }}
                  className="flex bg-white rounded-[1.8rem] overflow-hidden shadow-sm border border-slate-50 active:scale-95 transition-all"
                >
                  <img src={item.image} className="w-24 h-24 object-cover" />
                  <div className="p-4 flex flex-col justify-center flex-1">
                    <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">{new Date(item.timestamp).toLocaleDateString()}</span>
                    <h3 className="font-black text-slate-800 text-sm line-clamp-1">{item.result.foodName}</h3>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs font-black text-slate-900">{item.result.calories} kcal</span>
                      <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${item.result.healthAnalysis.grade.startsWith('A') ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                        {item.result.healthAnalysis.grade}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="fixed top-20 left-4 right-4 bg-white p-5 rounded-[1.5rem] shadow-2xl border-l-4 border-emerald-500 flex items-center justify-between animate-in slide-in-from-top-6 duration-300 z-[300]">
            <p className="text-xs font-bold text-slate-700 pr-4">{error}</p>
            <button onClick={() => setError(null)} className="text-slate-300 hover:text-slate-500 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        )}
      </main>
      
      <VoiceAssistant 
        isOpen={isVoiceOpen} 
        onClose={() => setIsVoiceOpen(false)} 
        profile={profile}
        onProfileUpdate={handleProfileUpdate}
      />

      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-[340px] bg-white/70 backdrop-blur-3xl border border-white/50 shadow-[0_25px_60px_rgba(0,0,0,0.15)] rounded-[2.2rem] flex justify-around items-center py-4 z-[100]">
        <button 
          onClick={() => setView('home')}
          className={`p-3 rounded-2xl transition-all hover:scale-110 active:scale-90 ${view === 'home' ? 'text-emerald-600' : 'text-slate-300'}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
          </svg>
        </button>
        <button 
          onClick={() => setView('camera')}
          className="p-5 bg-gradient-to-tr from-emerald-500 to-emerald-700 text-white rounded-[1.8rem] -translate-y-8 shadow-2xl shadow-emerald-200 active:scale-90 hover:shadow-emerald-300/50 transition-all border-4 border-white"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          </svg>
        </button>
        <button 
          onClick={() => setView('history')}
          className={`p-3 rounded-2xl transition-all hover:scale-110 active:scale-90 ${view === 'history' ? 'text-emerald-600' : 'text-slate-300'}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </button>
      </nav>
    </div>
  );
};

export default App;
