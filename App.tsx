import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ChatMessage, Diagnosis, MarketAnalysis, AppView, SoilAnalysis, Language, WeatherData } from './types';
import * as gemini from './services/geminiService';
import { playAudio } from './services/audioUtils';
import { useMediaRecorder } from './hooks/useMediaRecorder';
import { useAutoTranslation } from './hooks/useAutoTranslation';
import {
  MessageSquare, Camera, RefreshCw, Leaf, ShoppingCart, Loader2, Bot, Upload, X, FlaskConical, ArrowLeft, Globe, Volume2, History, ChevronDown, Wifi, WifiOff
} from './components/Icons';
import ChatModal from './components/ChatModal';
import CameraModal from './components/CameraModal';
import WeatherBox from './components/WeatherBox';


const LOCAL_STORAGE_DIAGNOSES = "smartFarmerDiagnoses";
const LOCAL_STORAGE_SOIL = "smartFarmerSoilAnalyses";

const blobToDataURL = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>('English');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  const [location, setLocation] = useState<string>(() => localStorage.getItem('smartFarmerLocation') || 'Rajahmundry, India');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [isWeatherLoading, setIsWeatherLoading] = useState(true);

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

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [currentInput, setCurrentInput] = useState("");
  const { isRecording, startRecording, stopRecording } = useMediaRecorder();
  
  const [dailyAdvice, setDailyAdvice] = useState("Loading daily advice...");
  const [recentDiagnoses, setRecentDiagnoses] = useState<Diagnosis[]>([]);
  const [recentSoilAnalyses, setRecentSoilAnalyses] = useState<SoilAnalysis[]>([]);

  // States for Crop Health view
  const [diagnosisImage, setDiagnosisImage] = useState<string | null>(null);
  const [diagnosisResult, setDiagnosisResult] = useState<string | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  // States for Soil Test view
  const [soilTestImage, setSoilTestImage] = useState<string | null>(null);
  const [soilTestResult, setSoilTestResult] = useState<string | null>(null);
  const [isTestingSoil, setIsTestingSoil] = useState(false);
  
  const fetchWeather = useCallback(async (loc: string) => {
    if (!isOnline) {
        setWeather(null);
        setIsWeatherLoading(false);
        return;
    }
    setIsWeatherLoading(true);
    try {
        const data = await gemini.getWeather(loc);
        setWeather(data);
    } catch (err: any) {
        console.error("Weather fetch error:", err);
        setWeather(null);
    } finally {
        setIsWeatherLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    fetchWeather(location);
  }, [location, fetchWeather]);

  const getDailyAdvice = useCallback(async () => {
    if (!isOnline) {
        setDailyAdvice("You are offline. Connect to the internet to get new advice.");
        return;
    }
    if (isWeatherLoading && isOnline) return; // Wait for weather data

    setDailyAdvice("Fetching personalized AI advice...");
    try {
      let prompt = `Act as an agricultural expert for the ${location} region in India.`;
      
      const contextParts = [];
      if (weather) {
          contextParts.push(`- Current Weather: ${weather.temperature}, ${weather.condition}.`);
      }
      if (recentDiagnoses.length > 0) {
          const latestDiagnosisSummary = recentDiagnoses[0].text.split(/[\n.]/)[0];
          contextParts.push(`- Latest Crop Health Issue: A diagnosis identified '${latestDiagnosisSummary}'.`);
      }
      if (recentSoilAnalyses.length > 0) {
          const latestSoilSummary = recentSoilAnalyses[0].text.split(/[\n.]/)[0];
          contextParts.push(`- Latest Soil Analysis Finding: An analysis indicated '${latestSoilSummary}'.`);
      }

      if (contextParts.length > 0) {
        prompt += "\n\nConsider the following recent farmer-specific data:\n" + contextParts.join("\n");
        prompt += "\n\nBased on all this information (location, weather, and farmer data), provide one short, practical, and highly relevant piece of farming advice for today.";
      } else {
        prompt += "\n\nProvide one short, practical, and motivational piece of farming advice for today based on the location's general conditions.";
      }
      
      prompt += " The advice should be easy to understand for a local farmer. First, write the advice in English. Then, provide a clear and natural translation of the same advice in Telugu. Use headings 'English Advice:' and 'Telugu Advice:'.";
      
      const advice = await gemini.generateText(prompt);
      setDailyAdvice(advice);
    } catch (e) {
      setDailyAdvice("Could not fetch AI advice. Check your connection or API key.");
    }
  }, [isOnline, location, weather, recentDiagnoses, recentSoilAnalyses, isWeatherLoading]);


  useEffect(() => {
    try {
      const storedDiagnoses = localStorage.getItem(LOCAL_STORAGE_DIAGNOSES);
      if (storedDiagnoses) setRecentDiagnoses(JSON.parse(storedDiagnoses));
      const storedSoil = localStorage.getItem(LOCAL_STORAGE_SOIL);
      if (storedSoil) setRecentSoilAnalyses(JSON.parse(storedSoil));
    } catch (e) { console.warn("localStorage load error", e); }
  }, []);

  useEffect(() => {
    getDailyAdvice();
  }, [getDailyAdvice]);
  
  useEffect(() => {
      if(isChatOpen) {
        gemini.startChat();
      }
  }, [isChatOpen]);

  const saveDiagnosis = useCallback((text: string, imageUrl: string | null) => {
    try {
      const newItem: Diagnosis = { id: Date.now().toString(), text, imageUrl, timestamp: new Date().toISOString() };
      const updated = [newItem, ...recentDiagnoses.slice(0, 49)];
      localStorage.setItem(LOCAL_STORAGE_DIAGNOSES, JSON.stringify(updated));
      setRecentDiagnoses(updated);
    } catch (e) {
      console.error(e);
      setError("Could not save diagnosis.");
    }
  }, [recentDiagnoses]);
  
  const saveSoilAnalysis = useCallback((text: string, imageUrl: string | null) => {
    try {
      const newItem: SoilAnalysis = { id: Date.now().toString(), text, imageUrl, timestamp: new Date().toISOString() };
      const updated = [newItem, ...recentSoilAnalyses.slice(0, 49)];
      localStorage.setItem(LOCAL_STORAGE_SOIL, JSON.stringify(updated));
      setRecentSoilAnalyses(updated);
    } catch (e) {
      console.error(e);
      setError("Could not save soil analysis.");
    }
  }, [recentSoilAnalyses]);

  const addMessage = (message: Omit<ChatMessage, 'timestamp'>) => {
    setChatMessages(prev => [...prev, {...message, timestamp: Date.now()}]);
  }

  const handleSpeak = useCallback(async (text: string) => {
    if (!text || isSpeaking || !isOnline) return;
    setIsSpeaking(true);
    setError(null);
    try {
        const audioBase64 = await gemini.generateSpeech(text);
        await playAudio(audioBase64);
    } catch (err: any) {
        console.error("Audio playback error:", err);
        setError("Could not generate audio response.");
    } finally {
        setIsSpeaking(false);
    }
  }, [isSpeaking, isOnline]);

  const playAndLogAudio = useCallback(async (text: string) => {
    try {
      const audioBase64 = await gemini.generateSpeech(text);
      await playAudio(audioBase64);
    } catch (err: any) {
      console.error("Audio playback error:", err);
      setError("Could not generate audio response.");
    }
  }, []);

  const handleSendMessage = useCallback(async (text: string) => {
    if (!text || isLoading || !isOnline) return;
    addMessage({ role: 'user', text });
    setCurrentInput("");
    setIsLoading(true);
    try {
      const responseText = await gemini.sendMessageInChat(text);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
    } catch (err: any) {
      const errorMsg = `AI Error: ${err.message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, playAndLogAudio, isOnline]);
  
  const handleSendImageInChat = useCallback(async (fileOrBase64: File | string) => {
    let imageBase64: string, dataUrl: string, mimeType: string;
    const userPrompt = "Please diagnose this crop disease from the image and provide a step-by-step remedy.";
    
    setIsLoading(true);
    if (typeof fileOrBase64 === 'string') {
      dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
      imageBase64 = fileOrBase64;
      mimeType = 'image/jpeg';
    } else {
      mimeType = fileOrBase64.type;
      dataUrl = await blobToDataURL(fileOrBase64);
      imageBase64 = dataUrl.split(',')[1];
    }
    addMessage({ role: 'user', text: userPrompt, image: dataUrl });
    
    try {
      const responseText = await gemini.sendMessageWithImageInChat(userPrompt, imageBase64, mimeType);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
      saveDiagnosis(responseText, dataUrl);
    } catch (err: any) {
      const errorMsg = `Vision API Error: ${err.message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [playAndLogAudio, saveDiagnosis]);

  const handleStopRecording = useCallback(async () => {
    const audioBlob = await stopRecording();
    if (!audioBlob) return;
    setIsLoading(true);
    try {
      const audioDataUrl = await blobToDataURL(audioBlob);
      const audioBase64 = audioDataUrl.split(',')[1];
      const transcribedText = await gemini.transcribeAudio(audioBase64, audioBlob.type);
      addMessage({ role: 'user', text: `(Voice) ${transcribedText}`});
      const responseText = await gemini.sendMessageInChat(transcribedText);
      addMessage({ role: 'assistant', text: responseText, isAudio: true });
      await playAndLogAudio(responseText);
    // FIX: Removed incorrect arrow function '=>' from catch block for correct syntax.
    } catch (err: any) {
      const errorMsg = `Voice Error: ${(err as Error).message}`;
      addMessage({ role: 'assistant', text: errorMsg });
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  }, [stopRecording, playAndLogAudio]);

  const handleStartDiagnosis = useCallback(async (fileOrBase64: File | string) => {
    setIsDiagnosing(true);
    setDiagnosisResult(null);

    let imageBase64: string, dataUrl: string, mimeType: string;
    if (typeof fileOrBase64 === 'string') {
        dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
        imageBase64 = fileOrBase64;
        mimeType = 'image/jpeg';
    } else {
        mimeType = fileOrBase64.type;
        dataUrl = await blobToDataURL(fileOrBase64);
        imageBase64 = dataUrl.split(',')[1];
    }
    setDiagnosisImage(dataUrl);
    
    try {
        const responseText = await gemini.getCropDiagnosis(imageBase64, mimeType);
        setDiagnosisResult(responseText);
        saveDiagnosis(responseText, dataUrl);
    } catch (err: any) {
        const errorMsg = `Diagnosis API Error: ${err.message}`;
        setDiagnosisResult(errorMsg);
        setError(errorMsg);
    } finally {
        setIsDiagnosing(false);
    }
  }, [saveDiagnosis]);
  
  const handleStartSoilTest = useCallback(async (fileOrBase64: File | string) => {
    setIsTestingSoil(true);
    setSoilTestResult(null);

    let imageBase64: string, dataUrl: string, mimeType: string;
    if (typeof fileOrBase64 === 'string') {
        dataUrl = `data:image/jpeg;base64,${fileOrBase64}`;
        imageBase64 = fileOrBase64;
        mimeType = 'image/jpeg';
    } else {
        mimeType = fileOrBase64.type;
        dataUrl = await blobToDataURL(fileOrBase64);
        imageBase64 = dataUrl.split(',')[1];
    }
    setSoilTestImage(dataUrl);
    
    try {
        const responseText = await gemini.getSoilAnalysis(imageBase64, mimeType);
        setSoilTestResult(responseText);
        saveSoilAnalysis(responseText, dataUrl);
    } catch (err: any) {
        const errorMsg = `Soil Test API Error: ${err.message}`;
        setSoilTestResult(errorMsg);
        setError(errorMsg);
    } finally {
        setIsTestingSoil(false);
    }
  }, [saveSoilAnalysis]);

  const clearDiagnosis = () => {
    setDiagnosisImage(null);
    setDiagnosisResult(null);
  };
  
  const clearSoilTest = () => {
    setSoilTestImage(null);
    setSoilTestResult(null);
  };
  
  const handleLocationChange = (newLocation: string) => {
    if (newLocation.trim()) {
        const trimmedLocation = newLocation.trim();
        setLocation(trimmedLocation);
        localStorage.setItem('smartFarmerLocation', trimmedLocation);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 grid grid-cols-1 md:grid-cols-4 gap-6">
        <main className="mt-6 md:col-span-3">
          <Header language={language} onLanguageChange={setLanguage} isOnline={isOnline} />
          {!isOnline && 
            <div className="mt-4 p-3 bg-amber-100 border border-amber-200 text-amber-800 text-sm rounded-lg text-center">
                You are currently offline. Some features may be unavailable.
            </div>
          }
          <div className="mt-8">
            {view === 'dashboard' && <Dashboard 
                onNavigate={setView} 
                onOpenChat={() => setIsChatOpen(true)} 
                dailyAdvice={dailyAdvice} 
                onRefreshAdvice={getDailyAdvice} 
                recentDiagnoses={recentDiagnoses}
                recentSoilAnalyses={recentSoilAnalyses}
                language={language}
                onSpeak={handleSpeak}
                isSpeaking={isSpeaking}
                isOnline={isOnline}
            />}
            {view === 'marketplace' && <Marketplace 
                onBack={() => setView('dashboard')}
                language={language}
                onSpeak={handleSpeak}
                isSpeaking={isSpeaking}
                isOnline={isOnline}
            />}
            {view === 'cropHealth' && <CropHealthView 
                onBack={() => { setView('dashboard'); clearDiagnosis(); }}
                onDiagnose={handleStartDiagnosis}
                onOpenCamera={() => setIsCameraOpen(true)}
                imagePreview={diagnosisImage}
                clearImage={clearDiagnosis}
                result={diagnosisResult}
                isDiagnosing={isDiagnosing}
                language={language}
                onSpeak={handleSpeak}
                isSpeaking={isSpeaking}
                isOnline={isOnline}
            />}
            {view === 'soilTest' && <SoilTestView 
                onBack={() => { setView('dashboard'); clearSoilTest(); }}
                onTest={handleStartSoilTest}
                onOpenCamera={() => setIsCameraOpen(true)}
                imagePreview={soilTestImage}
                clearImage={clearSoilTest}
                result={soilTestResult}
                isTesting={isTestingSoil}
                language={language}
                onSpeak={handleSpeak}
                isSpeaking={isSpeaking}
                isOnline={isOnline}
            />}
            {view === 'history' && <HistoryView 
                onBack={() => setView('dashboard')}
                diagnoses={recentDiagnoses}
                soilAnalyses={recentSoilAnalyses}
                language={language}
                onSpeak={handleSpeak}
                isSpeaking={isSpeaking}
                isOnline={isOnline}
            />}
          </div>
        </main>
        
        <aside className="hidden md:block md:col-span-1 mt-6">
           <WeatherBox 
              isOnline={isOnline}
              weather={weather}
              isWeatherLoading={isWeatherLoading}
              location={location}
              onLocationChange={handleLocationChange}
           />
        </aside>
        
        <ChatModal
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          messages={chatMessages}
          currentInput={currentInput}
          setCurrentInput={setCurrentInput}
          onSendMessage={handleSendMessage}
          onSendImage={handleSendImageInChat}
          isRecording={isRecording}
          onStartRecording={startRecording}
          onStopRecording={handleStopRecording}
          isLoading={isLoading}
          isOnline={isOnline}
        />

        <CameraModal
          isOpen={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onCapture={(imageBase64) => {
              if (view === 'cropHealth') {
                  handleStartDiagnosis(imageBase64);
              } else if (view === 'soilTest') {
                  handleStartSoilTest(imageBase64);
              } else {
                  handleSendImageInChat(imageBase64);
              }
          }}
        />
        
        {error && <ErrorToast message={error} onClose={() => setError(null)} />}
      </div>
    </div>
  );
}

const Header = ({ language, onLanguageChange, isOnline }: { language: Language; onLanguageChange: (lang: Language) => void; isOnline: boolean }) => (
    <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-2xl shadow-lg">🌾</div>
          <div>
              <h1 className="text-2xl font-bold text-slate-900">Smart Farmer AI</h1>
              <p className="text-sm text-slate-500">Your Digital Farming Partner</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
                <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>
            <div className="relative">
                <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <select
                    value={language}
                    onChange={(e) => onLanguageChange(e.target.value as Language)}
                    className="pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-emerald-500 outline-none appearance-none"
                    aria-label="Select language"
                >
                    <option value="English">English</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Hindi">Hindi</option>
                </select>
            </div>
        </div>
    </header>
);

const Dashboard = ({ onNavigate, onOpenChat, dailyAdvice, onRefreshAdvice, recentDiagnoses, recentSoilAnalyses, language, onSpeak, isSpeaking, isOnline }: { onNavigate: (view: AppView) => void; onOpenChat: () => void; dailyAdvice: string; onRefreshAdvice: () => void; recentDiagnoses: Diagnosis[], recentSoilAnalyses: SoilAnalysis[], language: Language, onSpeak: (text: string) => void, isSpeaking: boolean, isOnline: boolean }) => {
    const { currentText, isTranslating, isTranslated, showOriginal, toggleShowOriginal } = useAutoTranslation(dailyAdvice, language, isOnline);
    
    return (
    <div className="space-y-8 animate-fade-in">
        <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Hello Farmer 👋</h2>
                    <p className="mt-1 text-slate-600">Here's your AI-powered advice for today.</p>
                </div>
                <button onClick={onRefreshAdvice} disabled={!isOnline} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 transition-colors active:scale-95 disabled:bg-slate-400 disabled:cursor-not-allowed">
                    <RefreshCw size={16} /> <span className="hidden sm:inline">Refresh</span>
                </button>
            </div>
            <div className="mt-4 p-4 bg-emerald-50 rounded-xl border border-emerald-200 min-h-[80px]">
                <div className="flex justify-between items-start">
                    <h3 className="text-sm text-emerald-800 font-semibold">Daily AI Tip</h3>
                    <TranslationControls
                        onToggleView={toggleShowOriginal}
                        onSpeak={() => onSpeak(currentText)}
                        isTranslated={isTranslated}
                        isTranslating={isTranslating}
                        isSpeaking={isSpeaking}
                        showOriginal={showOriginal}
                        targetLanguage={language}
                        isOnline={isOnline}
                    />
                </div>
                <div className="mt-2 text-slate-700 whitespace-pre-line text-sm" dangerouslySetInnerHTML={{ __html: currentText.replace(/English Advice:|Telugu Advice:/g, (match) => `<strong class="text-emerald-900">${match}</strong>`) }} />
            </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <DashboardCard title="Crop Health" icon={<Leaf size={28} />} onClick={() => onNavigate('cropHealth')} />
            <DashboardCard title="Soil Test" icon={<FlaskConical size={28} />} onClick={() => onNavigate('soilTest')} />
            <DashboardCard title="Marketplace" icon={<ShoppingCart size={28} />} onClick={() => onNavigate('marketplace')} />
            <DashboardCard title="AI Chat" icon={<MessageSquare size={28} />} onClick={onOpenChat} />
            <DashboardCard title="History" icon={<History size={28} />} onClick={() => onNavigate('history')} />
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
             <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200">
                 <div className="flex items-center gap-3 mb-3">
                    <Leaf className="text-emerald-500" />
                    <h3 className="font-semibold text-slate-700">Recent Crop Diagnoses</h3>
                </div>
                {recentDiagnoses.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-3 text-center py-4">No saved diagnoses yet.</p>
                ) : (
                    <ul className="space-y-3">
                    {recentDiagnoses.slice(0, 3).map(d => (
                        <li key={d.id} className="flex items-center gap-3">
                        {d.imageUrl ? <img src={d.imageUrl} alt="crop" className="w-12 h-12 rounded-md object-cover bg-slate-100" /> : <div className="w-12 h-12 bg-slate-100 rounded-md flex items-center justify-center"><Leaf/></div>}
                        <div className="text-sm overflow-hidden">
                            <div className="font-medium text-slate-800 truncate">{d.text.split(/[\n.]/)[0]}</div>
                            <div className="text-xs text-slate-500">{new Date(d.timestamp).toLocaleDateString()}</div>
                        </div>
                        </li>
                    ))}
                    </ul>
                )}
            </div>
             <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200">
                 <div className="flex items-center gap-3 mb-3">
                    <FlaskConical className="text-amber-600" />
                    <h3 className="font-semibold text-slate-700">Recent Soil Analyses</h3>
                </div>
                {recentSoilAnalyses.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-3 text-center py-4">No saved soil analyses yet.</p>
                ) : (
                    <ul className="space-y-3">
                    {recentSoilAnalyses.slice(0, 3).map(d => (
                        <li key={d.id} className="flex items-center gap-3">
                        {d.imageUrl ? <img src={d.imageUrl} alt="soil" className="w-12 h-12 rounded-md object-cover bg-slate-100" /> : <div className="w-12 h-12 bg-slate-100 rounded-md flex items-center justify-center"><FlaskConical/></div>}
                        <div className="text-sm overflow-hidden">
                            <div className="font-medium text-slate-800 truncate">{d.text.split(/[\n.]/)[0]}</div>
                            <div className="text-xs text-slate-500">{new Date(d.timestamp).toLocaleDateString()}</div>
                        </div>
                        </li>
                    ))}
                    </ul>
                )}
            </div>
        </div>
    </div>
    )
};

const DashboardCard = ({ title, icon, onClick }: { title: string; icon: React.ReactElement; onClick: () => void; }) => (
    <button onClick={onClick} className="flex flex-col items-center justify-center p-4 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all text-center aspect-square group">
        <div className="flex items-center justify-center w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 mb-3 transition-colors group-hover:bg-emerald-500 group-hover:text-white">{icon}</div>
        <h4 className="font-semibold text-slate-800 text-sm sm:text-base">{title}</h4>
    </button>
);

const Marketplace = ({ onBack, language, onSpeak, isSpeaking, isOnline }: { onBack: () => void; language: Language, onSpeak: (text: string) => void, isSpeaking: boolean, isOnline: boolean }) => {
    const [crop, setCrop] = useState('');
    const [region, setRegion] = useState('');
    const [analysis, setAnalysis] = useState<MarketAnalysis | null>(null);
    const [translatedAnalysis, setTranslatedAnalysis] = useState<MarketAnalysis | null>(null);
    const [showOriginalAnalysis, setShowOriginalAnalysis] = useState(true);
    const [isTranslating, setIsTranslating] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!analysis || !isOnline) {
            setTranslatedAnalysis(null);
            return;
        }

        if (language === 'English') {
            setTranslatedAnalysis(null);
            setShowOriginalAnalysis(true);
            return;
        }

        let isCancelled = false;

        const translateAnalysis = async () => {
            setIsTranslating(true);
            try {
                const [price, markets, exports, tip] = await Promise.all([
                    gemini.translateText(analysis.priceRange, language),
                    gemini.translateText(analysis.localMarkets, language),
                    gemini.translateText(analysis.exportOpportunities, language),
                    gemini.translateText(analysis.aiProTip, language),
                ]);
                if (!isCancelled) {
                    setTranslatedAnalysis({ priceRange: price, localMarkets: markets, exportOpportunities: exports, aiProTip: tip });
                    setShowOriginalAnalysis(false);
                }
            } catch (e) {
                console.error(e);
                if (!isCancelled) setError("Translation failed.");
            } finally {
                if (!isCancelled) setIsTranslating(false);
            }
        };
        
        translateAnalysis();

        return () => { isCancelled = true; };
    }, [analysis, language, isOnline]);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isOnline) {
            setError("You are offline. Connect to the internet to get market analysis.");
            return;
        }
        if (!crop || !region) {
            setError("Please enter both crop and region.");
            return;
        }
        setLoading(true);
        setError(null);
        setAnalysis(null);
        setTranslatedAnalysis(null);
        setShowOriginalAnalysis(true);
        try {
            const resultText = await gemini.getMarketAnalysis(crop, region);
            setAnalysis(resultText);
        } catch (err: any) {
            console.error(err);
            setError("Could not get market analysis from AI. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleToggleView = () => {
        if (translatedAnalysis) {
            setShowOriginalAnalysis(s => !s);
        }
    }
    
    const currentAnalysis = (showOriginalAnalysis || !translatedAnalysis) ? analysis : translatedAnalysis;
    
    return (
        <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <ShoppingCart className="text-emerald-600" size={28}/>
                    <h2 className="text-xl font-bold">Marketplace Advisor</h2>
                </div>
                <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> Back</button>
            </div>
            <p className="text-slate-600">Get AI insights on where to sell your crops for the best price, locally and internationally.</p>
            
            <form onSubmit={handleSearch} className="grid sm:grid-cols-3 gap-4 items-end">
                <div className="w-full">
                    <label htmlFor="crop" className="text-sm font-medium text-slate-700">Crop Name</label>
                    <input id="crop" value={crop} onChange={e => setCrop(e.target.value)} placeholder="e.g., Basmati Rice" className="w-full mt-1 px-3 py-2 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
                </div>
                <div className="w-full">
                    <label htmlFor="region" className="text-sm font-medium text-slate-700">Your Location</label>
                    <input id="region" value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g., Rajahmundry" className="w-full mt-1 px-3 py-2 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none" />
                </div>
                <button type="submit" disabled={loading || !isOnline} className="w-full px-4 py-2 bg-emerald-600 text-white rounded-md font-semibold hover:bg-emerald-700 disabled:bg-slate-400 flex items-center justify-center gap-2 transition-colors active:scale-95">
                    {loading ? <><Loader2 className="animate-spin" />Analyzing...</> : 'Get AI Advice'}
                </button>
            </form>

            {error && <p className="text-red-500 text-sm">{error}</p>}
            
            {analysis && currentAnalysis && (
              <>
                <div className="flex justify-end">
                    <TranslationControls onToggleView={handleToggleView} onSpeak={() => {}} isTranslated={!!translatedAnalysis} isTranslating={isTranslating} isSpeaking={isSpeaking} showOriginal={showOriginalAnalysis} targetLanguage={language} hideSpeaker={true} isOnline={isOnline}/>
                </div>
                <div className="mt-2 grid md:grid-cols-2 gap-6 animate-fade-in">
                    <MarketResultCard title="Price & Local Markets" onSpeak={() => onSpeak(`Price Range: ${currentAnalysis.priceRange}. Top Local Markets: ${currentAnalysis.localMarkets}`)} isSpeaking={isSpeaking} isOnline={isOnline}>
                        <p><strong>Price Range:</strong> {currentAnalysis.priceRange}</p>
                        <p className="mt-2"><strong>Top Local Markets:</strong></p>
                        <p className="whitespace-pre-line">{currentAnalysis.localMarkets}</p>
                    </MarketResultCard>
                     <MarketResultCard title="Export Opportunities" onSpeak={() => onSpeak(`Top Destinations & Standards: ${currentAnalysis.exportOpportunities}`)} isSpeaking={isSpeaking} isOnline={isOnline}>
                        <p><strong>Top Destinations & Standards:</strong></p>
                        <p className="whitespace-pre-line">{currentAnalysis.exportOpportunities}</p>
                    </MarketResultCard>
                    <div className="md:col-span-2 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg">
                        <div className="flex justify-between items-start">
                           <h4 className="font-bold text-yellow-800">🤖 AI Pro Tip</h4>
                           <button onClick={() => onSpeak(currentAnalysis.aiProTip)} disabled={isSpeaking || !isOnline} className="p-1.5 rounded-full hover:bg-yellow-200 disabled:opacity-50 text-yellow-700 transition-colors">
                            {isSpeaking ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />}
                           </button>
                        </div>
                        <p className="mt-1 text-yellow-700">{currentAnalysis.aiProTip}</p>
                    </div>
                </div>
              </>
            )}
        </div>
    )
};

const CropHealthView: React.FC<{
  onBack: () => void;
  onDiagnose: (file: File | string) => void;
  onOpenCamera: () => void;
  imagePreview: string | null;
  clearImage: () => void;
  result: string | null;
  isDiagnosing: boolean;
  language: Language, 
  onSpeak: (text: string) => void, 
  isSpeaking: boolean;
  isOnline: boolean;
}> = ({ onBack, onDiagnose, onOpenCamera, imagePreview, clearImage, result, isDiagnosing, language, onSpeak, isSpeaking, isOnline }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onDiagnose(file);
  };
  
  const { currentText, isTranslating, isTranslated, showOriginal, toggleShowOriginal } = useAutoTranslation(result, language, isOnline);
  
  return (
      <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                  <Leaf className="text-emerald-600" size={28}/>
                  <h2 className="text-xl font-bold">AI Crop Health Doctor</h2>
              </div>
              <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> Back</button>
          </div>
          <p className="text-slate-600">Upload or take a photo of an affected crop leaf for an instant AI diagnosis and remedy plan.</p>

          <div className="grid md:grid-cols-2 gap-6 items-start mt-4">
              <div className="space-y-4">
                  {!imagePreview && (
                      <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-slate-500 text-center">
                          <Upload size={40} className="mb-2" />
                          <h3 className="font-semibold text-slate-700">Upload Your Crop Image</h3>
                          <p className="text-sm mt-1">Get an instant diagnosis from our AI.</p>
                           <div className="flex flex-col sm:flex-row gap-4 mt-4 w-full">
                              <button onClick={() => fileInputRef.current?.click()} disabled={!isOnline} className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-md font-semibold hover:bg-emerald-700 active:scale-95 transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed">Upload</button>
                              <button onClick={onOpenCamera} disabled={!isOnline} className="flex-1 px-4 py-2 bg-slate-700 text-white rounded-md font-semibold hover:bg-slate-800 active:scale-95 transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed">Use Camera</button>
                          </div>
                      </div>
                  )}
                  {imagePreview && (
                      <div className="relative">
                          <img src={imagePreview} alt="Crop preview" className="w-full rounded-lg shadow-md" />
                          <button onClick={clearImage} className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors">
                              <X size={18} />
                          </button>
                      </div>
                  )}
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
              </div>

              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 min-h-[200px] flex flex-col">
                  <div className="flex justify-between items-start mb-2 flex-shrink-0">
                    <h4 className="font-bold text-slate-800">AI Diagnosis Result</h4>
                    {result && <TranslationControls onToggleView={toggleShowOriginal} onSpeak={() => onSpeak(currentText)} isTranslated={isTranslated} isTranslating={isTranslating} isSpeaking={isSpeaking} showOriginal={showOriginal} targetLanguage={language} isOnline={isOnline} />}
                  </div>
                  <div className="flex-grow flex items-center justify-center overflow-y-auto">
                    {isDiagnosing && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500">
                            <Loader2 className="animate-spin mb-2" size={32} />
                            <p>AI is analyzing your image...</p>
                        </div>
                    )}
                    {currentText && <div className="text-sm text-slate-700 space-y-2 whitespace-pre-wrap w-full">{currentText}</div>}
                    {!isDiagnosing && !result && (
                         <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center">
                            <Bot size={32} className="mb-2"/>
                            <p>Your diagnosis will appear here.</p>
                        </div>
                    )}
                  </div>
              </div>
          </div>
      </div>
  );
};

const SoilTestView: React.FC<{
  onBack: () => void;
  onTest: (file: File | string) => void;
  onOpenCamera: () => void;
  imagePreview: string | null;
  clearImage: () => void;
  result: string | null;
  isTesting: boolean;
  language: Language,
  onSpeak: (text: string) => void,
  isSpeaking: boolean;
  isOnline: boolean;
}> = ({ onBack, onTest, onOpenCamera, imagePreview, clearImage, result, isTesting, language, onSpeak, isSpeaking, isOnline }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) onTest(file);
  };

  const { currentText, isTranslating, isTranslated, showOriginal, toggleShowOriginal } = useAutoTranslation(result, language, isOnline);

  return (
      <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                  <FlaskConical className="text-amber-600" size={28}/>
                  <h2 className="text-xl font-bold">AI Soil Analysis</h2>
              </div>
              <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> Back</button>
          </div>
          <p className="text-slate-600">Upload or take a photo of a soil sample for an AI-powered analysis of its type, quality, and recommendations.</p>

          <div className="grid md:grid-cols-2 gap-6 items-start mt-4">
              <div className="space-y-4">
                  {!imagePreview && (
                      <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 text-slate-500 text-center">
                          <Upload size={40} className="mb-2" />
                          <h3 className="font-semibold text-slate-700">Upload Your Soil Image</h3>
                          <p className="text-sm mt-1">Get an instant analysis from our AI.</p>
                           <div className="flex flex-col sm:flex-row gap-4 mt-4 w-full">
                              <button onClick={() => fileInputRef.current?.click()} disabled={!isOnline} className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-md font-semibold hover:bg-amber-700 active:scale-95 transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed">Upload</button>
                              <button onClick={onOpenCamera} disabled={!isOnline} className="flex-1 px-4 py-2 bg-slate-700 text-white rounded-md font-semibold hover:bg-slate-800 active:scale-95 transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed">Use Camera</button>
                          </div>
                      </div>
                  )}
                  {imagePreview && (
                      <div className="relative">
                          <img src={imagePreview} alt="Soil preview" className="w-full rounded-lg shadow-md" />
                          <button onClick={clearImage} className="absolute top-2 right-2 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors">
                              <X size={18} />
                          </button>
                      </div>
                  )}
                  <input type="file" accept="image/*" ref={fileInputRef} className="hidden" onChange={handleFileChange} />
              </div>

              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 min-h-[200px] flex flex-col">
                  <div className="flex justify-between items-start mb-2 flex-shrink-0">
                    <h4 className="font-bold text-slate-800">AI Soil Analysis Result</h4>
                    {result && <TranslationControls onToggleView={toggleShowOriginal} onSpeak={() => onSpeak(currentText)} isTranslated={isTranslated} isTranslating={isTranslating} isSpeaking={isSpeaking} showOriginal={showOriginal} targetLanguage={language} isOnline={isOnline}/>}
                  </div>
                  <div className="flex-grow flex items-center justify-center overflow-y-auto">
                    {isTesting && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500">
                            <Loader2 className="animate-spin mb-2" size={32} />
                            <p>AI is analyzing your soil...</p>
                        </div>
                    )}
                    {currentText && <div className="text-sm text-slate-700 space-y-2 whitespace-pre-wrap w-full">{currentText}</div>}
                    {!isTesting && !result && (
                         <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center">
                            <Bot size={32} className="mb-2"/>
                            <p>Your soil analysis will appear here.</p>
                        </div>
                    )}
                  </div>
              </div>
          </div>
      </div>
  );
};

const HistoryItem: React.FC<{
    item: Diagnosis | SoilAnalysis;
    type: 'diagnosis' | 'soil';
    language: Language;
    onSpeak: (text: string) => void;
    isSpeaking: boolean;
    isOnline: boolean;
}> = ({ item, type, language, onSpeak, isSpeaking, isOnline }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const { currentText, isTranslating, isTranslated, showOriginal, toggleShowOriginal } = useAutoTranslation(item.text, language, isOnline);
    
    const Icon = type === 'diagnosis' ? Leaf : FlaskConical;
    const iconColor = type === 'diagnosis' ? 'text-emerald-500' : 'text-amber-600';

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 transition-shadow hover:shadow-md">
            <button className="w-full p-4 text-left flex items-center gap-4" onClick={() => setIsExpanded(!isExpanded)}>
                {item.imageUrl ? (
                    <img src={item.imageUrl} alt={type} className="w-14 h-14 rounded-lg object-cover bg-slate-100 flex-shrink-0" />
                ) : (
                    <div className={`w-14 h-14 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0 ${iconColor}`}>
                        <Icon size={28} />
                    </div>
                )}
                <div className="flex-grow overflow-hidden">
                    <p className="font-semibold text-slate-800 truncate">{item.text.split(/[\n.]/)[0]}</p>
                    <p className="text-sm text-slate-500">{new Date(item.timestamp).toLocaleString()}</p>
                </div>
                <ChevronDown size={20} className={`text-slate-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
            {isExpanded && (
                <div className="p-4 border-t border-slate-200 animate-fade-in">
                    {item.imageUrl && <img src={item.imageUrl} alt={type} className="w-full max-w-sm mx-auto rounded-lg mb-4 shadow-md" />}
                    <div className="flex justify-end mb-2">
                        <TranslationControls
                            onToggleView={toggleShowOriginal}
                            onSpeak={() => onSpeak(currentText)}
                            isTranslated={isTranslated}
                            isTranslating={isTranslating}
                            isSpeaking={isSpeaking}
                            showOriginal={showOriginal}
                            targetLanguage={language}
                            isOnline={isOnline}
                        />
                    </div>
                    <div className="text-sm text-slate-700 space-y-2 whitespace-pre-wrap w-full bg-slate-50 p-3 rounded-lg border">
                        {isTranslating ? <div className="flex items-center gap-2 text-slate-500"><Loader2 size={16} className="animate-spin" /> Translating...</div> : currentText}
                    </div>
                </div>
            )}
        </div>
    );
};


const HistoryView: React.FC<{
    onBack: () => void;
    diagnoses: Diagnosis[];
    soilAnalyses: SoilAnalysis[];
    language: Language;
    onSpeak: (text: string) => void;
    isSpeaking: boolean;
    isOnline: boolean;
}> = ({ onBack, diagnoses, soilAnalyses, language, onSpeak, isSpeaking, isOnline }) => {
    return (
        <div className="p-6 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <History className="text-emerald-600" size={28}/>
                    <h2 className="text-xl font-bold">Session History</h2>
                </div>
                <button onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-emerald-600 hover:underline"><ArrowLeft size={16}/> Back</button>
            </div>
            
            <div>
                <h3 className="text-lg font-semibold text-slate-800 mb-3 flex items-center gap-2"><Leaf size={20} className="text-emerald-500" /> Crop Diagnosis History</h3>
                <div className="space-y-3">
                    {diagnoses.length > 0 ? (
                        diagnoses.map(d => <HistoryItem key={d.id} item={d} type="diagnosis" language={language} onSpeak={onSpeak} isSpeaking={isSpeaking} isOnline={isOnline} />)
                    ) : (
                        <p className="text-sm text-slate-500 text-center py-6 bg-slate-50 rounded-lg">No crop diagnoses recorded yet.</p>
                    )}
                </div>
            </div>

            <div>
                <h3 className="text-lg font-semibold text-slate-800 mb-3 flex items-center gap-2"><FlaskConical size={20} className="text-amber-600" /> Soil Analysis History</h3>
                <div className="space-y-3">
                    {soilAnalyses.length > 0 ? (
                        soilAnalyses.map(s => <HistoryItem key={s.id} item={s} type="soil" language={language} onSpeak={onSpeak} isSpeaking={isSpeaking} isOnline={isOnline} />)
                    ) : (
                        <p className="text-sm text-slate-500 text-center py-6 bg-slate-50 rounded-lg">No soil analyses recorded yet.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

const TranslationControls: React.FC<{onToggleView: () => void; onSpeak: () => void; isTranslating: boolean; isSpeaking: boolean; isTranslated: boolean; showOriginal: boolean; targetLanguage: Language; hideSpeaker?: boolean; isOnline: boolean}> = 
({onToggleView, onSpeak, isTranslating, isSpeaking, isTranslated, showOriginal, targetLanguage, hideSpeaker, isOnline}) => {
    const getButtonText = () => {
        if (targetLanguage === 'English') return 'Translate';
        if (!isTranslated) return `Translate to ${targetLanguage}`;
        return showOriginal ? 'Show Translation' : 'Show Original';
    };
    return (
        <div className="flex items-center gap-2">
            <button onClick={onToggleView} disabled={isTranslating || !isTranslated || !isOnline} className="text-xs font-medium text-emerald-600 hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1">
              {isTranslating ? <Loader2 size={14} className="animate-spin"/> : <Globe size={14} />} {getButtonText()}
            </button>
            {!hideSpeaker &&
            <button onClick={onSpeak} disabled={isSpeaking || !isOnline} className="p-1.5 rounded-full hover:bg-slate-200 disabled:opacity-50 text-slate-600 transition-colors">
                {isSpeaking ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />}
            </button>
            }
        </div>
    );
};

const MarketResultCard = ({ title, children, onSpeak, isSpeaking, isOnline }: { title: string; children: React.ReactNode, onSpeak: () => void, isSpeaking: boolean, isOnline: boolean }) => (
    <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
        <div className="flex justify-between items-start mb-2">
            <h4 className="font-bold text-slate-800">{title}</h4>
            <button onClick={onSpeak} disabled={isSpeaking || !isOnline} className="p-1.5 rounded-full hover:bg-slate-200 disabled:opacity-50 text-slate-600 transition-colors">
              {isSpeaking ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />}
            </button>
        </div>
        <div className="text-sm text-slate-700 space-y-1">{children}</div>
    </div>
);

const ErrorToast: React.FC<{message: string; onClose: () => void}> = ({ message, onClose }) => (
    <div className="fixed right-6 bottom-6 bg-red-600 text-white p-4 rounded-xl shadow-lg z-[100] max-w-sm animate-fade-in">
      <div className="flex items-start gap-3">
        <div className="flex-1 text-sm font-medium">{message}</div>
        <button onClick={onClose} className="p-1 -m-1 rounded-full hover:bg-red-700">
            <X size={18} />
        </button>
      </div>
    </div>
  );