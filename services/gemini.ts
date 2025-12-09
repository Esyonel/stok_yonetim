
import { GoogleGenAI, Type } from "@google/genai";
import { AppData, TransactionType } from "../types";

const getAIClient = () => {
  const apiKey = process.env.API_KEY; 
  if (!apiKey) {
    console.warn("API Key not found");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const analyzeInventory = async (data: AppData, userPrompt?: string): Promise<string> => {
  const ai = getAIClient();
  if (!ai) return "API Anahtarı yapılandırılmamış veya bulunamadı.";

  const summary = {
    totalProducts: data.products.length,
    lowStockItems: data.products.filter(p => p.currentStock <= p.minStockLevel).map(p => ({name: p.name, stock: p.currentStock, min: p.minStockLevel})),
    totalValue: data.products.reduce((acc, p) => acc + (p.currentStock * p.purchasePrice), 0),
    suppliers: data.suppliers.map(s => s.name),
    topExpensiveProducts: [...data.products].sort((a,b) => b.purchasePrice - a.purchasePrice).slice(0,5).map(p => ({name: p.name, price: p.purchasePrice})),
    recentTransactions: data.transactions.slice(0, 10).map(t => {
        const p = data.products.find(prod => prod.id === t.productId);
        return {
            type: t.type, 
            product: p ? p.name : '?', 
            qty: t.quantity, 
            date: t.date, 
            entity: t.type === TransactionType.IN ? data.suppliers.find(s => s.id === t.supplierId)?.name : data.costCenters.find(c => c.id === t.costCenterId)?.name
        }
    }),
    payments: data.payments.slice(0,5)
  };

  let prompt = `
    Sen uzman bir şantiye ve stok yöneticisisin. Aşağıdaki yol yapım şantiyesi veritabanı özetini kullanarak analiz yap.
    
    Veri Özeti:
    ${JSON.stringify(summary, null, 2)}
  `;

  if (userPrompt && userPrompt.trim() !== '') {
      prompt += `
      
      KULLANICI SORUSU: "${userPrompt}"
      
      Lütfen sadece bu soruya odaklanarak, elindeki verileri kullanarak cevap ver. Eğer verilerde cevabı yoksa, "Elimdeki verilerle buna cevap veremiyorum" de.
      `;
  } else {
      prompt += `
      
      Lütfen şu formatta Türkçe bir rapor yaz:
      1. **Genel Durum:** Stokların finansal ve operasyonel sağlığı hakkında kısa yorum.
      2. **Kritik Uyarılar:** Biten veya azalan malzemeler (Varsa).
      3. **Tasarruf ve Yönetim Önerileri:** Verilere dayanarak ne yapılmalı?
      
      Rapor kısa, net ve profesyonel olsun.
      `;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "Analiz oluşturulamadı.";
  } catch (error) {
    console.error("AI Error:", error);
    return "Yapay zeka servisine bağlanırken hata oluştu.";
  }
};

export const generateDummyData = async (): Promise<any> => {
  const ai = getAIClient();
  if (!ai) return null;

  const prompt = `
    Yol yapım ve asfalt şantiyesi için gerçekçi stok verileri oluştur.
    
    İstediğim veriler:
    1. Kategoriler: "ASFALT PLENTİ", "KONKASÖR", "KADEME", "AKARYAKIT" gibi gerçekçi birimler olsun.
    2. Ürünler: Bitüm, Mıcır 0-25, Motorin, 15W40 Yağ, İş Eldiveni, Baret, Çimento vb. en az 8 ürün.
    
    Ürünlerin fiyatları ve stok miktarları mantıklı ve tutarlı olsun.
  `;

  try {
     // Markdown temizliği için regex ekleyelim
     const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            categories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: "Kategori adı örn: AKARYAKIT İSTASYONU" },
                  description: { type: Type.STRING, description: "Kategori açıklaması" }
                }
              }
            },
            products: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  code: { type: Type.STRING, description: "Benzersiz stok kodu örn: YKT-001" },
                  name: { type: Type.STRING, description: "Ürün adı örn: MOTORİN" },
                  categoryName: { type: Type.STRING, description: "Yukarıdaki kategorilerden biriyle eşleşmeli" },
                  unit: { type: Type.STRING, description: "Birim: Litre, Ton, Adet" },
                  purchasePrice: { type: Type.NUMBER },
                  salePrice: { type: Type.NUMBER },
                  currentStock: { type: Type.NUMBER },
                  minStockLevel: { type: Type.NUMBER }
                }
              }
            }
          }
        }
      }
    });
    
    let text = response.text || "{}";
    // Markdown code block temizliği (Bazen model ```json ... ``` döner)
    if (text.startsWith("```json")) {
        text = text.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    }
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Generate Data Error", error);
    return null;
  }
}
