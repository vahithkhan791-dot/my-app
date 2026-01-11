
import React, { useRef, useState, useEffect, useCallback } from 'react';

interface CameraModuleProps {
  onCapture: (base64Image: string) => void;
}

export const CameraModule: React.FC<CameraModuleProps> = ({ onCapture }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isActive, setIsActive] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [showFlash, setShowFlash] = useState(false);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, 
        audio: false 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsActive(true);
        setHasPermission(true);
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setHasPermission(false);
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
    };
  }, [startCamera]);

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      if ('vibrate' in navigator) navigator.vibrate(50);
      
      setShowFlash(true);
      setTimeout(() => setShowFlash(false), 150);

      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Use higher resolution
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        onCapture(dataUrl);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => onCapture(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  if (hasPermission === false) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-slate-900 p-8 text-white text-center">
        <div className="w-20 h-20 bg-rose-500/20 rounded-3xl flex items-center justify-center text-rose-500 mb-6">
           <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
           </svg>
        </div>
        <h3 className="text-2xl font-black mb-2">Camera Restricted</h3>
        <p className="text-slate-400 mb-8 text-sm">NutriLens requires camera access to analyze ingredients. Check your browser settings or upload an image.</p>
        <label className="w-full bg-white text-slate-900 px-8 py-5 rounded-[2rem] font-black cursor-pointer shadow-xl active:scale-95 transition-all block">
          UPLOAD MEAL PHOTO
          <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>
    );
  }

  return (
    <div className="relative flex-1 bg-black overflow-hidden flex items-center justify-center">
      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Grid Overlay */}
      <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
        <div className="border-[0.5px] border-white/20 border-l-0 border-t-0"></div>
        <div className="border-[0.5px] border-white/20 border-t-0"></div>
        <div className="border-[0.5px] border-white/20 border-r-0 border-t-0"></div>
        <div className="border-[0.5px] border-white/20 border-l-0"></div>
        <div className="border-[0.5px] border-white/20"></div>
        <div className="border-[0.5px] border-white/20 border-r-0"></div>
        <div className="border-[0.5px] border-white/20 border-l-0 border-b-0"></div>
        <div className="border-[0.5px] border-white/20 border-b-0"></div>
        <div className="border-[0.5px] border-white/20 border-r-0 border-b-0"></div>
      </div>

      {/* Focus Area */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
         <div className="w-72 h-72 rounded-[3rem] border-2 border-emerald-500/50 relative">
            <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-emerald-500 rounded-tl-2xl"></div>
            <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-emerald-500 rounded-tr-2xl"></div>
            <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-emerald-500 rounded-bl-2xl"></div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-emerald-500 rounded-br-2xl"></div>
         </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-24 left-0 right-0 flex justify-center items-center gap-12 px-8">
        <label className="w-14 h-14 bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl flex items-center justify-center cursor-pointer active:scale-90 transition-all">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
        </label>

        <button 
          onClick={captureImage}
          disabled={!isActive}
          className="w-24 h-24 rounded-full border-4 border-white/50 flex items-center justify-center active:scale-90 transition-all"
        >
          <div className="w-20 h-20 bg-white rounded-full border-2 border-black flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-slate-200"></div>
          </div>
        </button>

        <div className="w-14"></div>
      </div>

      {showFlash && <div className="absolute inset-0 bg-white z-[200]"></div>}

      <div className="absolute bottom-12 left-0 right-0 text-center">
        <p className="text-white/60 text-xs font-bold tracking-widest uppercase">Center Food in Focus Area</p>
      </div>
    </div>
  );
};
