
export type Language = 'English' | 'Telugu' | 'Hindi';

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: string; // data URL for display
  isAudio?: boolean;
  timestamp: number;
}

export interface Diagnosis {
  id: string;
  text: string;
  imageUrl: string | null;
  timestamp: string;
}

export interface SoilAnalysis {
    id: string;
    text: string;
    imageUrl: string | null;
    timestamp: string;
}

export interface MarketAnalysis {
  priceRange: string;
  localMarkets: string;
  exportOpportunities: string;
  aiProTip: string;
}

export interface WeatherData {
    temperature: string;
    condition: string;
    location: string;
}

export type AppView = 'dashboard' | 'marketplace' | 'cropHealth' | 'soilTest' | 'history';