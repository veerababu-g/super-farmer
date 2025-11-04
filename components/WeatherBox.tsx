import React, { useState, useEffect } from 'react';
import { Sun, Loader2, Search } from './Icons';
import { WeatherData } from '../types';

interface WeatherBoxProps {
    isOnline: boolean;
    weather: WeatherData | null;
    isWeatherLoading: boolean;
    location: string;
    onLocationChange: (location: string) => void;
}

const WeatherBox: React.FC<WeatherBoxProps> = ({ isOnline, weather, isWeatherLoading, location, onLocationChange }) => {
    const [inputLocation, setInputLocation] = useState(location);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setInputLocation(location);
    }, [location]);

    useEffect(() => {
        if (!isOnline) {
            setError("Connect to internet for weather.");
        } else if (!weather && !isWeatherLoading) {
            setError("Could not fetch weather data.");
        } else {
            setError(null);
        }
    }, [isOnline, weather, isWeatherLoading]);
    
    const handleLocationSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onLocationChange(inputLocation);
    };

    return (
        <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200 space-y-3">
            <h3 className="font-semibold text-slate-700">Today's Weather</h3>
            <form onSubmit={handleLocationSubmit} className="flex gap-2">
                <input
                    type="text"
                    value={inputLocation}
                    onChange={(e) => setInputLocation(e.target.value)}
                    placeholder="Enter location..."
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    disabled={!isOnline}
                />
                <button type="submit" className="p-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors active:scale-95 disabled:bg-slate-300" disabled={isWeatherLoading || !isOnline}>
                    <Search size={16} />
                </button>
            </form>
            <div className="h-24 flex items-center justify-center">
                {isWeatherLoading && (
                    <div className="flex flex-col items-center text-slate-500">
                        <Loader2 className="animate-spin" />
                        <span className="text-sm mt-2">Fetching weather...</span>
                    </div>
                )}
                {error && <p className="text-sm text-red-500 text-center">{error}</p>}
                {weather && !isWeatherLoading && !error && (
                    <div className="flex items-center gap-4 w-full">
                        <Sun size={48} className="text-yellow-500 flex-shrink-0" />
                        <div>
                            <p className="text-3xl font-bold">{weather.temperature}</p>
                            <p className="text-slate-600">{weather.condition}</p>
                            <p className="text-xs text-slate-500">{weather.location}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default WeatherBox;