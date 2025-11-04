import React, { useEffect, useRef } from 'react';
import { ChatMessage } from '../types';
import { Camera, Loader2, Mic, Send, X } from './Icons';

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  currentInput: string;
  setCurrentInput: (value: string) => void;
  onSendMessage: (text: string) => void;
  onSendImage: (file: File) => void;
  isRecording: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  isLoading: boolean;
  isOnline: boolean;
}

const ChatModal: React.FC<ChatModalProps> = ({
  isOpen, onClose, messages, currentInput, setCurrentInput, 
  onSendMessage, onSendImage, isRecording, onStartRecording, 
  onStopRecording, isLoading, isOnline
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSendImage(file);
    }
  };

  const handleSend = () => {
    if (currentInput.trim()) {
      onSendMessage(currentInput.trim());
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div 
        className="bg-slate-50 rounded-2xl shadow-2xl w-full max-w-2xl h-[90vh] max-h-[700px] flex flex-col overflow-hidden animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-lg font-bold">AI Assistant</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200">
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, index) => (
            <div key={index} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl p-3 ${msg.role === 'user' ? 'bg-emerald-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                {msg.image && <img src={msg.image} alt="user upload" className="rounded-lg mb-2 max-h-48" />}
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
            </div>
          ))}
          {isLoading && !messages.some(m => m.role === 'assistant' && m.text.includes('Error')) && (
            <div className="flex justify-start">
                 <div className="bg-white border border-slate-200 rounded-2xl p-3 rounded-bl-none flex items-center gap-2">
                    <Loader2 size={20} className="animate-spin text-emerald-500" />
                    <span className="text-slate-500 text-sm">AI is thinking...</span>
                </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <footer className="p-4 border-t border-slate-200 bg-white">
          {!isOnline && <p className="text-xs text-center text-red-600 mb-2">Chat is disabled while offline.</p>}
          <div className="flex items-center gap-2">
            <button onClick={() => fileInputRef.current?.click()} disabled={!isOnline} className="p-2 rounded-full hover:bg-slate-200 text-slate-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
              <Camera size={22} />
            </button>
            <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
            
            <button
              onClick={isRecording ? onStopRecording : onStartRecording}
              className={`p-2 rounded-full transition-colors ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'hover:bg-slate-200 text-slate-600'}`}
              disabled={!isOnline}
            >
              <Mic size={22} />
            </button>
            
            <input
              type="text"
              value={currentInput}
              onChange={(e) => setCurrentInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={isOnline ? "Ask me anything on own languague Telugu,Hindi " : "Connect to internet to chat"}
              className="flex-1 px-4 py-2 bg-white border border-slate-300 rounded-full focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              disabled={isLoading || !isOnline}
            />
            
            <button onClick={handleSend} disabled={isLoading || !currentInput.trim() || !isOnline} className="p-2.5 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 disabled:bg-slate-400 transition-colors">
              <Send size={20} />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ChatModal;