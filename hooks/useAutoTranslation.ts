import { useState, useEffect } from 'react';
import { Language } from '../types';
import * as gemini from '../services/geminiService';

export const useAutoTranslation = (originalText: string | null, targetLanguage: Language, isOnline: boolean) => {
    const [translatedText, setTranslatedText] = useState<string | null>(null);
    const [isTranslating, setIsTranslating] = useState(false);
    const [showOriginal, setShowOriginal] = useState(true);

    useEffect(() => {
        // Reset state when original text changes, preparing for a new translation
        setTranslatedText(null);
        setShowOriginal(true);

        if (!originalText || targetLanguage === 'English' || !isOnline) {
            return;
        }

        let isCancelled = false;

        const doTranslate = async () => {
            setIsTranslating(true);
            try {
                const translation = await gemini.translateText(originalText, targetLanguage);
                if (!isCancelled) {
                    setTranslatedText(translation);
                    setShowOriginal(false); // Automatically show translation upon success
                }
            } catch (e) {
                console.error(e);
                if (!isCancelled) {
                    setTranslatedText("Translation failed.");
                    setShowOriginal(true); // Fallback to original text on error
                }
            } finally {
                if (!isCancelled) {
                    setIsTranslating(false);
                }
            }
        };

        doTranslate();

        return () => {
            isCancelled = true;
        };
    }, [originalText, targetLanguage, isOnline]);

    const toggleShowOriginal = () => {
        if (translatedText) {
            setShowOriginal(s => !s);
        }
    };

    const currentText = (showOriginal || !translatedText) ? (originalText || "") : translatedText;
    const isTranslated = !!translatedText;

    return {
        currentText,
        isTranslating,
        isTranslated,
        showOriginal,
        toggleShowOriginal,
    };
};
