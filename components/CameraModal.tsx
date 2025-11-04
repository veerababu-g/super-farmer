
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, X, Loader2 } from './Icons';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageBase64: string) => void;
}

const CameraModal: React.FC<CameraModalProps> = ({ isOpen, onClose, onCapture }) => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startStream = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Camera access denied:", err);
      setError("Camera access was denied. Please enable it in your browser settings.");
    } finally {
        setIsLoading(false);
    }
  }, []);

  const stopStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  useEffect(() => {
    if (isOpen) {
      startStream();
    } else {
      stopStream();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const dataUrl = canvas.toDataURL('image/jpeg');
        onCapture(dataUrl.split(',')[1]); // Send only base64 part
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-slate-800 rounded-2xl w-full max-w-2xl aspect-video flex flex-col overflow-hidden relative" onClick={(e) => e.stopPropagation()}>
        {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white">
                <Loader2 size={40} className="animate-spin mb-4" />
                <p>Starting camera...</p>
            </div>
        )}
        {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white p-4 text-center">
                <h3 className="text-lg font-bold text-red-400">Error</h3>
                <p className="mt-2">{error}</p>
            </div>
        )}
        <video ref={videoRef} autoPlay playsInline className={`w-full h-full object-cover ${isLoading || error ? 'hidden' : 'block'}`} onLoadedData={() => setIsLoading(false)} />
        <canvas ref={canvasRef} className="hidden" />
        
        <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70">
          <X size={24} />
        </button>
        
        {!isLoading && !error && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
                <button onClick={handleCapture} className="w-16 h-16 bg-white rounded-full flex items-center justify-center border-4 border-white/50 ring-2 ring-black/30 shadow-lg hover:scale-105 transition-transform">
                    <Camera size={32} className="text-slate-800" />
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default CameraModal;
