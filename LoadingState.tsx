
import React from 'react';

export const LoadingState: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-white z-[200] fixed inset-0">
      <div className="relative">
        <div className="w-32 h-32 bg-emerald-50 rounded-[2.5rem] flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500 to-cyan-500 opacity-10 animate-pulse"></div>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-emerald-600 relative z-10 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <div className="absolute -inset-4 rounded-[3rem] border border-emerald-100 animate-[spin_4s_linear_infinite]"></div>
      </div>
      
      <div className="mt-12 space-y-4">
        <h3 className="text-3xl font-black text-slate-900">Decoding Meal...</h3>
        <p className="text-slate-500 text-sm max-w-[240px] leading-relaxed mx-auto">Gemini AI is scanning cellular structure to estimate nutritional density.</p>
      </div>
      
      <div className="mt-12 w-full max-w-[120px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-emerald-500 w-1/2 animate-[loading_1.5s_ease-in-out_infinite] rounded-full"></div>
      </div>

      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  );
};
