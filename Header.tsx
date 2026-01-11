
import React from 'react';

interface HeaderProps {
  onViewChange: (view: 'home' | 'camera' | 'results' | 'history') => void;
  currentView: string;
  onBack: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onViewChange, currentView, onBack }) => {
  const getTitle = () => {
    switch(currentView) {
      case 'home': return 'Dashboard';
      case 'camera': return 'Scanner';
      case 'results': return 'Nutrition Facts';
      case 'history': return 'Journal';
      default: return 'NutriLens';
    }
  };

  return (
    <header className={`px-6 pt-12 pb-4 flex items-center justify-between sticky top-0 z-[110] transition-colors duration-300 ${currentView === 'camera' || currentView === 'results' ? 'bg-transparent' : 'bg-[#F8FAFC]/80 backdrop-blur-xl'}`}>
      <div className="flex items-center gap-3">
        {currentView !== 'home' && (
          <button onClick={onBack} className={`p-2 rounded-xl border ${currentView === 'camera' || currentView === 'results' ? 'bg-white/10 border-white/20 text-white' : 'bg-white border-slate-100 text-slate-900'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </button>
        )}
        <h1 className={`text-xl font-black tracking-tight ${currentView === 'camera' || currentView === 'results' ? 'text-white' : 'text-slate-900'}`}>
          {getTitle()}
        </h1>
      </div>
      
      <div className="flex items-center gap-2">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center border ${currentView === 'camera' || currentView === 'results' ? 'bg-white/10 border-white/20' : 'bg-white border-slate-100 shadow-sm'}`}>
          <div className={`w-2 h-2 rounded-full ${currentView === 'camera' ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`}></div>
        </div>
      </div>
    </header>
  );
};
