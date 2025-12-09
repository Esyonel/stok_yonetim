import { AppData } from '../types';

const STORAGE_KEY = 'yol_yapi_stok_db_v11';

const INITIAL_DATA: AppData = {
  settings: {
    companyName: 'SINE MIDAS STROI',
    currency: 'KZT',
  },
  categories: [],
  units: [
    { id: '1', name: 'Adet' },
    { id: '2', name: 'Ton' },
    { id: '3', name: 'm3' },
    { id: '4', name: 'Litre' },
    { id: '5', name: 'Kg' },
    { id: '6', name: 'Varil' },
    { id: '7', name: 'Saat' },
  ],
  suppliers: [],
  costCenters: [],
  products: [],
  transactions: [],
  requests: [],
  payments: []
};

// Electron API Type Definition
interface ElectronAPI {
  loadData: () => Promise<{ success: boolean; data: AppData; error?: string }>;
  saveData: (data: AppData) => Promise<{ success: boolean; error?: string }>;
}

declare global {
  interface Window {
    electron?: ElectronAPI;
  }
}

export const StorageService = {
  load: async (): Promise<AppData> => {
    // 1. Electron Kontrolü
    if (window.electron) {
      try {
        console.log("Electron üzerinden veri yükleniyor...");
        const result = await window.electron.loadData();
        if (result.success && result.data) {
          return result.data;
        } else {
          console.error("Electron veri yükleme hatası:", result.error);
          // Hata durumunda boş veri veya localStorage fallback'i düşünülebilir ama
          // veritabanı hatası varsa localStorage'a dönmek veri tutarsızlığı yaratır.
          // Şimdilik INITIAL_DATA dönelim.
          return INITIAL_DATA;
        }
      } catch (e) {
        console.error("Electron load exception:", e);
        return INITIAL_DATA;
      }
    }

    // 2. Web (LocalStorage) Fallback
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Defensive loading
        if (!parsed.requests) parsed.requests = [];
        if (!parsed.costCenters) parsed.costCenters = [];
        if (!parsed.products) parsed.products = [];
        if (!parsed.transactions) parsed.transactions = [];
        if (!parsed.suppliers) parsed.suppliers = [];
        if (!parsed.payments) parsed.payments = [];
        return parsed;
      }
    } catch (e) {
      console.error("Failed to load data from localStorage", e);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATA));
    return INITIAL_DATA;
  },

  save: async (data: AppData) => {
    // 1. Electron Kayıt
    if (window.electron) {
      try {
        console.log("Electron üzerinden veri kaydediliyor...", {
          suppliers: data.suppliers.length,
          products: data.products.length,
          transactions: data.transactions.length
        });
        const result = await window.electron.saveData(data);
        if (!result.success) {
          console.error("❌ Electron veri kaydetme hatası:", result.error);
          throw new Error(result.error || 'Veri kaydedilemedi');
        }
        console.log("✅ Electron veritabanına başarıyla kaydedildi");
      } catch (e) {
        console.error("❌ Electron save exception:", e);
        throw e; // Re-throw to caller
      }
      return; // Electron varsa localStorage'a yazmaya gerek yok (veya yedek olarak yazılabilir)
    }

    // 2. Web (LocalStorage) Kayıt
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      console.log("✅ LocalStorage'a kaydedildi");
    } catch (e) {
      console.error("❌ LocalStorage kayıt hatası:", e);
      throw e;
    }
  },

  generateId: (): string => {
    return Math.random().toString(36).substr(2, 9);
  }
};
