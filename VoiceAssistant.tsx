
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { UserProfile } from '../types';

interface VoiceAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onProfileUpdate: (newProfile: Partial<UserProfile>) => void;
}

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({ isOpen, onClose, profile, onProfileUpdate }) => {
  const [isActive, setIsActive] = useState(false);
  const [transcription, setTranscription] = useState<string>('');
  const [aiTranscription, setAiTranscription] = useState<string>('');
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [detectedLang, setDetectedLang] = useState<string>('Detecting...');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const outAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const profileRef = useRef(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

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

  const encodePCM = (data: Float32Array) => {
    const int16 = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) {
      int16[i] = data[i] * 32768;
    }
    const bytes = new Uint8Array(int16.buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const startAssistant = useCallback(async () => {
    if (isActive) return;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const getGoalsFn: FunctionDeclaration = {
        name: 'getDailyGoals',
        description: 'Get the user\'s current daily nutritional goals for calories, protein, carbs, and fats.',
        parameters: { type: Type.OBJECT, properties: {} }
      };

      const setGoalFn: FunctionDeclaration = {
        name: 'setDailyGoal',
        description: 'Update the user\'s daily nutritional goal for calories, protein, carbs, or fats.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            nutrient: { 
              type: Type.STRING, 
              enum: ['calories', 'protein', 'carbs', 'fats'],
              description: 'The specific goal to update.' 
            },
            value: { 
              type: Type.NUMBER, 
              description: 'The new target value.' 
            }
          },
          required: ['nutrient', 'value']
        }
      };

      const detectLangFn: FunctionDeclaration = {
        name: 'updateDetectedLanguage',
        description: 'Update the visual indicator for the language currently being spoken by the user.',
        parameters: {
          type: Type.OBJECT,
          properties: {
            language: { type: Type.STRING, description: 'The name of the language (e.g. "English", "Spanish", "Hindi").' }
          },
          required: ['language']
        }
      };
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            setIsActive(true);
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const base64Data = encodePCM(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({
                  media: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
                });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              setTranscription(prev => prev + message.serverContent!.inputTranscription!.text);
            }
            if (message.serverContent?.outputTranscription) {
              setAiTranscription(prev => prev + message.serverContent!.outputTranscription!.text);
            }

            if (message.toolCall) {
              const responses = [];
              for (const fc of message.toolCall.functionCalls) {
                let result: any = { status: 'success' };
                if (fc.name === 'getDailyGoals') {
                  result = {
                    calories: profileRef.current.dailyGoal,
                    protein: profileRef.current.proteinGoal,
                    carbs: profileRef.current.carbsGoal,
                    fats: profileRef.current.fatsGoal
                  };
                } else if (fc.name === 'setDailyGoal') {
                  const { nutrient, value } = fc.args as any;
                  const update: Partial<UserProfile> = {};
                  if (nutrient === 'calories') update.dailyGoal = value;
                  else if (nutrient === 'protein') update.proteinGoal = value;
                  else if (nutrient === 'carbs') update.carbsGoal = value;
                  else if (nutrient === 'fats') update.fatsGoal = value;
                  
                  onProfileUpdate(update);
                  result = { message: `Updated ${nutrient} goal to ${value}.` };
                } else if (fc.name === 'updateDetectedLanguage') {
                  const { language } = fc.args as any;
                  setDetectedLang(language);
                  result = { acknowledged: true };
                }
                responses.push({
                  id: fc.id,
                  name: fc.name,
                  response: result
                });
              }
              
              if (responses.length > 0) {
                sessionPromise.then(session => {
                  session.sendToolResponse({
                    functionResponses: responses
                  });
                });
              }
            }

            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              setIsAiSpeaking(true);
              const ctx = outAudioContextRef.current!;
              // Critical: Use nextStartTime cursor to ensure gapless playback.
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              const buffer = await decodeAudioData(decodeBase64(audioData), ctx);
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsAiSpeaking(false);
              };
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => {
                try { s.stop(); } catch(e) {}
              });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsAiSpeaking(false);
            }
            
            if (message.serverContent?.turnComplete) {
              setTranscription('');
              setAiTranscription('');
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => console.error('Voice Error:', e)
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
          },
          tools: [{ functionDeclarations: [getGoalsFn, setGoalFn, detectLangFn] }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `You are the NutriLens World Coach, a highly advanced, multilingual biohacking expert. 

          TTS & LANGUAGE RULES:
          1. NATIVE MULTILINGUAL: You are a native speaker of ALL languages. Respond precisely in the same language the user speaks. If the user changes language mid-conversation, follow them instantly.
          2. AUDIO-FIRST: Rely on your native audio generation. Every word you output is also spoken to the user.
          3. CLARITY & AMBIGUITY: If a user's intent is unclear (e.g. "Increase my limit"), ASK a clarifying question (e.g. "By how many calories should I increase your goal?").
          4. LANGUAGE INDICATOR: Call 'updateDetectedLanguage' whenever you switch languages or detect a new one to update the UI badge.
          5. EXPERT TONE: Be encouraging and data-driven. Use clinical insights but explain them in simple terms across all languages.
          
          User is starting a conversation now. Greet them in a friendly way.`
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Failed to start assistant:', err);
    }
  }, [isActive, onProfileUpdate]);

  const stopAssistant = useCallback(() => {
    if (sessionRef.current) {
      setIsActive(false);
      window.location.reload(); 
    }
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/95 backdrop-blur-3xl flex flex-col items-center justify-center p-8 animate-in fade-in duration-500">
      <button 
        onClick={() => { stopAssistant(); onClose(); }}
        className="absolute top-12 right-8 text-white/30 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <div className="flex-1 flex flex-col items-center justify-center space-y-12 w-full max-w-sm">
        {/* Multilingual Badge */}
        <div className="bg-emerald-500/10 px-4 py-1.5 rounded-full border border-emerald-500/20 flex items-center gap-2 animate-pulse">
           <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
           <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">{detectedLang}</span>
        </div>

        <div className="relative group">
          <div className={`w-56 h-56 rounded-full flex items-center justify-center transition-all duration-1000 ${isActive ? 'bg-emerald-500/10 scale-110' : 'bg-white/5'}`}>
            <div className={`w-40 h-40 rounded-full flex items-center justify-center transition-all duration-500 ${isActive ? 'bg-emerald-500 shadow-[0_0_100px_rgba(16,185,129,0.5)]' : 'bg-white/10'}`}>
              <div className="relative">
                {isActive && (
                   <div className="absolute -inset-12">
                     <div className={`w-full h-full rounded-full border border-white/20 ${isAiSpeaking ? 'animate-[ping_2s_linear_infinite]' : ''}`}></div>
                   </div>
                )}
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-16 w-16 text-white transition-transform ${isAiSpeaking ? 'scale-110' : 'scale-100'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center space-y-3">
          <h3 className="text-3xl font-black text-white tracking-tight">
            {isActive ? (isAiSpeaking ? 'Coach is Speaking' : 'Listening...') : 'AI Bio-Coach'}
          </h3>
          <p className="text-emerald-400/80 text-xs font-black uppercase tracking-[0.3em]">
            Voice TTS Multi-Language
          </p>
        </div>

        <div className="w-full min-h-[160px] bg-white/5 backdrop-blur-md p-8 rounded-[2.5rem] border border-white/10 flex flex-col justify-center text-center shadow-inner relative overflow-hidden">
          {isActive && (
            <div className="absolute top-0 left-0 h-1 bg-emerald-500 transition-all duration-300" style={{ width: isAiSpeaking ? '100%' : '0%' }}></div>
          )}
          
          {transcription && (
             <div className="text-emerald-300 text-sm font-bold italic mb-3 animate-in fade-in slide-in-from-bottom-2">
               "{transcription}"
             </div>
          )}
          {aiTranscription && (
             <div className="text-white text-lg font-bold leading-relaxed animate-in fade-in slide-in-from-bottom-2">
               {aiTranscription}
             </div>
          )}
          {!transcription && !aiTranscription && (
            <div className="space-y-3">
              <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">Global Language Engine Ready</p>
              <div className="flex justify-center gap-1.5 opacity-20">
                <span className="text-xs">🇺🇸</span><span className="text-xs">🇪🇸</span><span className="text-xs">🇮🇳</span><span className="text-xs">🇫🇷</span><span className="text-xs">🇨🇳</span>
              </div>
            </div>
          )}
        </div>

        {!isActive ? (
          <button 
            onClick={startAssistant}
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black py-6 rounded-[2rem] shadow-2xl active:scale-95 transition-all group overflow-hidden relative"
          >
            <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
            <span className="relative flex items-center justify-center gap-2">
               CONNECT VOICE SESSION
               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
               </svg>
            </span>
          </button>
        ) : (
          <button 
            onClick={stopAssistant}
            className="w-full bg-rose-500/10 text-rose-500 font-black py-6 rounded-[2rem] border border-rose-500/20 hover:bg-rose-500 hover:text-white active:scale-95 transition-all"
          >
            DISCONNECT
          </button>
        )}
      </div>
    </div>
  );
};
