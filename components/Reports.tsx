
import React, { useState } from 'react';
import { AppData } from '../types';
import { Wand2, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { analyzeInventory } from '../services/gemini';

interface ReportsProps {
  data: AppData;
}

export const Reports: React.FC<ReportsProps> = ({ data }) => {
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [userPrompt, setUserPrompt] = useState('');

  const handleAIAnalyze = async () => {
    setLoadingAi(true);
    const result = await analyzeInventory(data, userPrompt);
    setAiAnalysis(result);
    setLoadingAi(false);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">AI Destekli Raporlar</h2>
          <p className="text-slate-500">Stok ve finansal durumunuz hakkında yapay zekaya soru sorun.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 space-y-4">
          <div className="flex items-center gap-2 text-indigo-600 font-bold">
              <MessageSquare size={20}/>
              <label>Analiz İsteği veya Sorunuz</label>
          </div>
          <textarea 
            className="w-full border border-slate-300 rounded-lg p-4 min-h-[100px] focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 uppercase"
            placeholder="ÖRN: EN ÇOK HARCAMA YAPAN MASRAF MERKEZİ HANGİSİ? VEYA KRİTİK STOKLARIM NELER?"
            value={userPrompt}
            onChange={e => setUserPrompt(e.target.value.toLocaleUpperCase('tr-TR'))}
          ></textarea>
          <div className="flex justify-end">
             <button 
                onClick={handleAIAnalyze}
                disabled={loadingAi}
                className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg shadow-sm hover:bg-indigo-700 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loadingAi ? (
                  <>
                    <Loader2 className="animate-spin" size={20} />
                    AI Düşünüyor...
                  </>
                ) : (
                  <>
                    <Sparkles size={20} />
                    {userPrompt ? 'Soruyu Cevapla' : 'Genel Rapor Oluştur'}
                  </>
                )}
              </button>
          </div>
      </div>
      
      {aiAnalysis && (
        <div className="bg-white rounded-xl border border-indigo-100 shadow-lg overflow-hidden animate-fade-in">
          <div className="bg-indigo-50 border-b border-indigo-100 p-4 flex items-center gap-2">
            <Wand2 size={18} className="text-indigo-600"/>
            <span className="font-bold text-indigo-900">AI Analiz Sonucu</span>
          </div>
          <div className="p-8 text-slate-700 leading-relaxed whitespace-pre-line">
            {aiAnalysis}
          </div>
        </div>
      )}

      {!aiAnalysis && !loadingAi && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center opacity-70">
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-4xl mb-2">📉</div>
                <h4 className="font-bold text-slate-800">Kritik Stoklar</h4>
                <p className="text-xs text-slate-500 mt-1">"Hangi ürünler bitmek üzere?"</p>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-4xl mb-2">💰</div>
                <h4 className="font-bold text-slate-800">Maliyet Analizi</h4>
                <p className="text-xs text-slate-500 mt-1">"En çok kime ödeme yapıyoruz?"</p>
            </div>
            <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-4xl mb-2">🚜</div>
                <h4 className="font-bold text-slate-800">Tüketim</h4>
                <p className="text-xs text-slate-500 mt-1">"Konkasör ne kadar yakıt harcadı?"</p>
            </div>
        </div>
      )}
    </div>
  );
};
