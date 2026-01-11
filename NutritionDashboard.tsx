
import React, { useState, useRef } from 'react';
import { NutritionResult } from '../types';
import { generateNutritionTTS } from '../services/geminiService';

interface NutritionDashboardProps {
  result: NutritionResult;
  image: string | null;
  dailyTotals: { protein: number; carbs: number; fats: number; calories: number };
  dailyGoal: number;
  onBack: () => void;
}

const GRADE_COLORS: Record<string, string> = {
  'A+': 'bg-emerald-500',
  'A': 'bg-emerald-500',
  'B': 'bg-blue-500',
  'C': 'bg-amber-500',
  'D': 'bg-orange-500',
  'F': 'bg-rose-500',
};

const RECOMMENDATION_STYLES: Record<string, string> = {
  'Safe': 'bg-emerald-50 text-emerald-600 border-emerald-100',
  'Caution': 'bg-amber-50 text-amber-600 border-amber-100',
  'Avoid': 'bg-rose-50 text-rose-600 border-rose-100',
};

const IMPACT_COLORS: Record<string, string> = {
  'Positive': 'text-emerald-500',
  'Neutral': 'text-slate-400',
  'Negative': 'text-rose-500',
};

export const NutritionDashboard: React.FC<NutritionDashboardProps> = ({ result, image, dailyTotals, dailyGoal, onBack }) => {
  const [expandedIngredients, setExpandedIngredients] = useState<Record<number, boolean>>({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  const toggleIngredient = (idx: number) => {
    setExpandedIngredients(prev => ({
      ...prev,
      [idx]: !prev[idx]
    }));
  };

  const decodeBase64 = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext) => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length;
    const buffer = ctx.createBuffer(1, frameCount, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }
    return buffer;
  };

  const handleSpeakReport = async () => {
    if (isSpeaking) return;
    setIsSpeaking(true);

    try {
      const summaryText = `${result.foodName}. Estimated ${result.calories} calories. ${result.summary}. Grade: ${result.healthAnalysis.grade}. NutriTip: ${result.healthAnalysis.nutriTip}`;
      const base64Audio = await generateNutritionTTS(summaryText);
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }

      const audioData = decodeBase64(base64Audio);
      const buffer = await decodeAudioData(audioData, audioContextRef.current);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsSpeaking(false);
      source.start(0);
    } catch (err) {
      console.error("TTS failed:", err);
      setIsSpeaking(false);
    }
  };

  // Goal Calculation (25% Protein, 45% Carbs, 30% Fats)
  const macroGoals = {
    protein: (dailyGoal * 0.25) / 4,
    carbs: (dailyGoal * 0.45) / 4,
    fats: (dailyGoal * 0.30) / 9,
  };

  const getPercent = (current: number, goal: number) => Math.min(100, (current / goal) * 100);

  return (
    <div className="flex flex-col bg-slate-50 min-h-full animate-in fade-in duration-500 pb-20">
      <style>{`
        @keyframes grade-pop {
          0% { transform: scale(0.8); opacity: 0; }
          50% { transform: scale(1.1); }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-grade-pop {
          animation: grade-pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
        .progress-bar-fill {
          transition: width 1.5s cubic-bezier(0.65, 0, 0.35, 1);
        }
      `}</style>

      {image && (
        <div className="h-[320px] w-full relative">
          <img src={image} alt={result.foodName} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent"></div>
          
          <div className="absolute top-12 left-6 right-6 flex justify-between items-start">
             <button onClick={onBack} className="w-10 h-10 bg-white/20 backdrop-blur-xl border border-white/20 rounded-2xl flex items-center justify-center text-white active:scale-90 transition-all shadow-lg">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
               </svg>
             </button>
             <button 
                onClick={handleSpeakReport}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl backdrop-blur-md border border-white/20 font-bold text-xs uppercase transition-all ${isSpeaking ? 'bg-emerald-500 text-white animate-pulse' : 'bg-white/20 text-white hover:bg-white/30'}`}
             >
               <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
               </svg>
               {isSpeaking ? 'Playing...' : 'Hear Report'}
             </button>
          </div>

          <div className="absolute bottom-10 left-6 right-6">
            <h2 className="text-4xl font-black text-white leading-tight drop-shadow-md">{result.foodName}</h2>
            <div className="flex items-center gap-4 mt-3">
              <div className="flex items-baseline gap-1 text-emerald-400">
                <span className="text-2xl font-black">{result.calories}</span>
                <span className="text-xs font-bold uppercase">kcal</span>
              </div>
              <div className="h-4 w-px bg-white/30"></div>
              <p className="text-white/80 text-xs italic line-clamp-2 leading-relaxed">{result.summary}</p>
            </div>
          </div>
        </div>
      )}

      <div className="p-6 space-y-8 bg-white -mt-6 rounded-t-[2.5rem] shadow-2xl relative z-10 flex-1">
        {/* Health Grade Section */}
        <section className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 flex items-center gap-6 shadow-inner">
          <div 
            key={result.healthAnalysis.grade}
            className={`w-20 h-20 rounded-[1.8rem] ${GRADE_COLORS[result.healthAnalysis.grade] || 'bg-slate-500'} flex flex-col items-center justify-center text-white shadow-[0_10px_20px_-5px_rgba(0,0,0,0.1)] animate-grade-pop`}
          >
             <span className="text-[10px] font-bold uppercase opacity-80 mb-1">Grade</span>
             <span className="text-3xl font-black leading-none">{result.healthAnalysis.grade}</span>
          </div>
          <div className="flex-1">
             <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">NutriTip</h4>
             <p className="text-sm text-slate-600 font-medium leading-relaxed italic">"{result.healthAnalysis.nutriTip}"</p>
          </div>
        </section>

        {/* Macro Grid with Progress Bars */}
        <section className="space-y-4">
          <div className="flex justify-between items-center px-1">
            <h3 className="text-lg font-black text-slate-800">Macro Progress</h3>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Daily Goals</span>
          </div>
          <div className="grid grid-cols-1 gap-4">
             {/* Protein */}
             <div className="bg-emerald-50/50 rounded-3xl p-5 border border-emerald-100/50 space-y-3">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-tighter">Protein</p>
                    <p className="text-xl font-black text-emerald-900 mt-1">{result.macros.protein} <span className="text-xs font-normal text-slate-400">/ {Math.round(macroGoals.protein)}g goal</span></p>
                  </div>
                  <span className="text-xs font-black text-emerald-600">{Math.round(getPercent(dailyTotals.protein, macroGoals.protein))}%</span>
                </div>
                <div className="h-2 w-full bg-emerald-200/30 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full progress-bar-fill shadow-[0_0_8px_rgba(16,185,129,0.4)]" 
                    style={{ width: `${getPercent(dailyTotals.protein, macroGoals.protein)}%` }}
                  ></div>
                </div>
             </div>

             {/* Carbs */}
             <div className="bg-blue-50/50 rounded-3xl p-5 border border-blue-100/50 space-y-3">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-tighter">Carbohydrates</p>
                    <p className="text-xl font-black text-blue-900 mt-1">{result.macros.carbs} <span className="text-xs font-normal text-slate-400">/ {Math.round(macroGoals.carbs)}g goal</span></p>
                  </div>
                  <span className="text-xs font-black text-blue-600">{Math.round(getPercent(dailyTotals.carbs, macroGoals.carbs))}%</span>
                </div>
                <div className="h-2 w-full bg-blue-200/30 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-500 rounded-full progress-bar-fill shadow-[0_0_8px_rgba(59,130,246,0.4)]" 
                    style={{ width: `${getPercent(dailyTotals.carbs, macroGoals.carbs)}%` }}
                  ></div>
                </div>
             </div>

             {/* Fats */}
             <div className="bg-rose-50/50 rounded-3xl p-5 border border-rose-100/50 space-y-3">
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-[10px] font-black text-rose-600 uppercase tracking-tighter">Fats</p>
                    <p className="text-xl font-black text-rose-900 mt-1">{result.macros.fats} <span className="text-xs font-normal text-slate-400">/ {Math.round(macroGoals.fats)}g goal</span></p>
                  </div>
                  <span className="text-xs font-black text-rose-600">{Math.round(getPercent(dailyTotals.fats, macroGoals.fats))}%</span>
                </div>
                <div className="h-2 w-full bg-rose-200/30 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-rose-500 rounded-full progress-bar-fill shadow-[0_0_8px_rgba(244,63,94,0.4)]" 
                    style={{ width: `${getPercent(dailyTotals.fats, macroGoals.fats)}%` }}
                  ></div>
                </div>
             </div>
          </div>
          
          <div className="grid grid-cols-3 gap-3">
             <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <p className="text-[9px] font-bold text-slate-400 uppercase">Fiber</p>
                <p className="text-xs font-black text-slate-700">{result.macros.fiber || '-'}</p>
             </div>
             <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <p className="text-[9px] font-bold text-slate-400 uppercase">Sugar</p>
                <p className="text-xs font-black text-slate-700">{result.macros.sugar || '-'}</p>
             </div>
             <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <p className="text-[9px] font-bold text-slate-400 uppercase">Sodium</p>
                <p className="text-xs font-black text-slate-700">{result.macros.sodium || '-'}</p>
             </div>
          </div>
        </section>

        {/* Patient Safety Advice */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <h3 className="text-lg font-black text-slate-800">Medical Nutrition</h3>
            <span className="px-2 py-0.5 bg-blue-100 text-blue-600 rounded text-[9px] font-black uppercase">Clinical</span>
          </div>
          <div className="space-y-3">
            {result.healthAnalysis.patientSafety.map((advice, idx) => (
              <div key={idx} className={`p-4 rounded-3xl border ${RECOMMENDATION_STYLES[advice.recommendation]}`}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-black uppercase tracking-widest">{advice.condition}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-current opacity-70">
                    {advice.recommendation}
                  </span>
                </div>
                <p className="text-xs font-medium leading-relaxed">{advice.reason}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Deep Ingredient Analysis */}
        <section className="space-y-4">
          <h3 className="text-lg font-black text-slate-800 px-1">Ingredient Deep Search</h3>
          <div className="space-y-4">
            {result.ingredientAnalysis.map((ing, idx) => {
              const isExpanded = !!expandedIngredients[idx];
              return (
                <div key={idx} className={`bg-slate-50 p-4 rounded-3xl border transition-all duration-300 ${isExpanded ? 'border-emerald-200 shadow-md ring-1 ring-emerald-50' : 'border-slate-100 hover:border-slate-200'}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h4 className="font-black text-slate-800 text-sm">{ing.name}</h4>
                      {!isExpanded && (
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block mt-0.5">{ing.role}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`text-[10px] font-black uppercase px-2 py-1 rounded-lg bg-white shadow-sm border border-slate-100 ${IMPACT_COLORS[ing.healthImpact]}`}>
                        {ing.healthImpact}
                      </div>
                      <button 
                        onClick={() => toggleIngredient(idx)}
                        className={`p-1.5 rounded-full transition-all ${isExpanded ? 'bg-emerald-500 text-white' : 'bg-white text-slate-400 border border-slate-100 shadow-sm'}`}
                      >
                        <svg 
                          xmlns="http://www.w3.org/2000/svg" 
                          className={`h-4 w-4 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} 
                          fill="none" 
                          viewBox="0 0 24 24" 
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  
                  {isExpanded && (
                    <div className="mt-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="p-3 bg-white/50 rounded-2xl border border-slate-100">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Functional Role</span>
                        <p className="text-xs font-bold text-slate-700">{ing.role}</p>
                      </div>
                      <div className="p-3 bg-white/50 rounded-2xl border border-slate-100">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Health Analysis</span>
                        <p className="text-[11px] text-slate-600 leading-relaxed font-medium">{ing.description}</p>
                      </div>
                      
                      {ing.healthImpact === 'Negative' && ing.healthierAlternatives && ing.healthierAlternatives.length > 0 && (
                        <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100">
                          <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest block mb-2">Nutri-Swap Suggestions</span>
                          <div className="flex flex-wrap gap-2">
                            {ing.healthierAlternatives.map((alt, i) => (
                              <span key={i} className="px-2 py-1 bg-white border border-emerald-200 rounded-lg text-[10px] font-bold text-emerald-700">
                                {alt}
                              </span>
                            ))}
                          </div>
                          <p className="text-[9px] text-emerald-600/70 mt-2 italic font-medium">Similar texture and culinary use.</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Pro/Con Quick View */}
        <section className="grid grid-cols-2 gap-6 bg-slate-50/50 p-6 rounded-[2rem] border border-slate-100">
          <div className="space-y-4">
             <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-emerald-100 rounded-lg flex items-center justify-center">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-600" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                   </svg>
                </div>
                <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Benefits</h4>
             </div>
             <ul className="space-y-2">
               {result.healthAnalysis.good.map((item, i) => (
                 <li key={i} className="text-[11px] text-slate-500 leading-tight pl-2 border-l-2 border-emerald-300 font-medium">{item}</li>
               ))}
             </ul>
          </div>
          <div className="space-y-4">
             <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-rose-100 rounded-lg flex items-center justify-center">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-rose-600" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                   </svg>
                </div>
                <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Alerts</h4>
             </div>
             <ul className="space-y-2">
               {result.healthAnalysis.bad.map((item, i) => (
                 <li key={i} className="text-[11px] text-slate-500 leading-tight pl-2 border-l-2 border-rose-300 font-medium">{item}</li>
               ))}
             </ul>
          </div>
        </section>

        {/* Allergen Alert */}
        {result.healthAnalysis.allergens.length > 0 && (
          <section className="p-5 bg-rose-600 rounded-3xl text-white shadow-lg shadow-rose-200">
            <div className="flex items-center gap-3 mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <h4 className="font-black text-sm uppercase tracking-widest">Allergen Warning</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.healthAnalysis.allergens.map((allergen, i) => (
                <span key={i} className="px-3 py-1 bg-white/20 rounded-full text-[10px] font-black uppercase">
                  {allergen}
                </span>
              ))}
            </div>
          </section>
        )}

        <button 
          onClick={onBack}
          className="w-full bg-slate-900 text-white font-black py-5 rounded-[2rem] shadow-2xl active:scale-[0.98] transition-all flex items-center justify-center gap-3 mt-4"
        >
          <span>LOG ENTRY & CONTINUE</span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </button>
      </div>
    </div>
  );
};
