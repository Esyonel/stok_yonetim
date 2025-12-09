import React from 'react';
import { useTranslation } from '../hooks/useTranslation';

export const LanguageSwitcher: React.FC = () => {
    const { language, setLanguage } = useTranslation();

    return (
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
                onClick={() => setLanguage('tr')}
                className={`px-2 py-1 rounded text-xs font-bold transition-colors flex items-center gap-1 ${language === 'tr'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
            >
                🇹🇷 TR
            </button>
            <button
                onClick={() => setLanguage('ru')}
                className={`px-2 py-1 rounded text-xs font-bold transition-colors flex items-center gap-1 ${language === 'ru'
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
            >
                🇷🇺 RU
            </button>
        </div>
    );
};
