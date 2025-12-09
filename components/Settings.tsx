
import React, { useState } from 'react';
import { AppData, UnitSet, Product, CostCenter, CostCenterType } from '../types';
import { StorageService } from '../services/storage';
import { generateDummyData } from '../services/gemini';
import { Trash2, Plus, Wand2, Loader2 } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

interface SimpleCrudProps {
  title: string;
  items: { id: string; name: string }[];
  onAdd: (name: string) => void;
  onDelete: (id: string) => void;
}

const SimpleCrud: React.FC<SimpleCrudProps> = ({ title, items, onAdd, onDelete }) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');

  const handleAdd = () => {
    if (name.trim()) {
      onAdd(name);
      setName('');
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
      <h3 className="font-bold text-lg mb-4 text-slate-800">{title}</h3>
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value.toLocaleUpperCase('tr-TR'))}
          className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
          placeholder={t('settings.addNew')}
        />
        <button
          onClick={handleAdd}
          className="bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
        </button>
      </div>
      <ul className="space-y-2">
        {items.map(item => (
          <li key={item.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg group">
            <span className="text-slate-700">{item.name}</span>
            <button
              onClick={() => onDelete(item.id)}
              className="text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <Trash2 size={18} />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="text-sm text-slate-400 italic text-center">{t('common.noData')}</li>}
      </ul>
    </div>
  );
};

interface SettingsProps {
  data: AppData;
  onUpdate: () => void;
  view: 'UNITS' | 'SETTINGS';
}

export const SettingsView: React.FC<SettingsProps> = ({ data, onUpdate, view }) => {
  const { t } = useTranslation();
  const [loadingAi, setLoadingAi] = useState(false);

  const addUnit = async (name: string) => {
    const newUnit: UnitSet = { id: StorageService.generateId(), name };
    try {
      await StorageService.save({ ...data, units: [...data.units, newUnit] });
      await onUpdate();
    } catch (error) {
      console.error('❌ Birim ekleme hatası:', error);
      alert('Birim eklenemedi. Lütfen tekrar deneyin.');
    }
  };

  const deleteUnit = async (id: string) => {
    if (data.products.some(p => p.unitId === id)) {
      alert(t('settings.unitHasProducts'));
      return;
    }
    try {
      const newUnits = data.units.filter(u => u.id !== id);
      await StorageService.save({ ...data, units: newUnits });
      await onUpdate();
    } catch (error) {
      console.error('❌ Birim silme hatası:', error);
      alert('Birim silinemedi. Lütfen tekrar deneyin.');
    }
  };

  const updateGeneralSettings = async (companyName: string, currency: string) => {
    try {
      await StorageService.save({
        ...data,
        settings: { companyName, currency }
      });
      await onUpdate();
    } catch (error) {
      console.error('❌ Ayarlar güncellenirken hata:', error);
    }
  }

  const handleGenerateData = async () => {
    if (!confirm(t('settings.confirmGenerateData'))) return;

    setLoadingAi(true);
    const generated = await generateDummyData();

    if (generated && generated.products && generated.categories) {

      let updatedCostCenters = [...data.costCenters];
      let updatedUnits = [...data.units];
      let updatedProducts = [...data.products];

      // 1. Kategorileri (Cost Centers) İşle
      const categoryMap: { [key: string]: string } = {}; // Name -> ID mapping

      generated.categories.forEach((genCat: any) => {
        const catName = genCat.name.toLocaleUpperCase('tr-TR');
        // Kategori var mı kontrol et
        let existingCat = updatedCostCenters.find(c => c.name === catName);

        if (!existingCat) {
          const newId = StorageService.generateId();
          const newCostCenter: CostCenter = {
            id: newId,
            name: catName,
            parentId: null, // Ana Kategori olarak ekle
            isGroup: true, // AI'dan gelenler grup (klasör) olsun
            type: CostCenterType.PLANT,
            description: genCat.description
          };
          updatedCostCenters.push(newCostCenter);
          categoryMap[catName] = newId;
        } else {
          categoryMap[catName] = existingCat.id;
        }
      });

      // 2. Ürünleri İşle
      generated.products.forEach((genProd: any) => {
        const unitName = genProd.unit || 'Adet';

        // Birim Kontrolü
        let unitId = updatedUnits.find(u => u.name.toLowerCase() === unitName.toLowerCase())?.id;
        if (!unitId) {
          const newUnitId = StorageService.generateId();
          updatedUnits.push({ id: newUnitId, name: unitName });
          unitId = newUnitId;
        }

        // Kategori Kontrolü
        const catNameUpper = genProd.categoryName.toLocaleUpperCase('tr-TR');
        let categoryId = categoryMap[catNameUpper];

        // Eğer AI kategori ismini yanlış eşlediyse, ilk kategoriyi veya "Genel" diye bir kategori oluşturup ona ata
        if (!categoryId) {
          if (updatedCostCenters.length > 0) {
            categoryId = updatedCostCenters[0].id;
          } else {
            const newId = StorageService.generateId();
            updatedCostCenters.push({
              id: newId, name: 'GENEL MALZEMELER', parentId: null, isGroup: true, type: CostCenterType.PLANT
            });
            categoryId = newId;
          }
        }

        const newProd: Product = {
          id: StorageService.generateId(),
          code: genProd.code.toLocaleUpperCase('tr-TR'),
          name: genProd.name.toLocaleUpperCase('tr-TR'),
          categoryId: categoryId,
          unitId: unitId,
          supplierId: '',
          currentStock: genProd.currentStock || 0,
          minStockLevel: genProd.minStockLevel || 0,
          purchasePrice: genProd.purchasePrice || 0,
          salePrice: genProd.salePrice || 0,
        };
        updatedProducts.push(newProd);
      });

      await StorageService.save({
        ...data,
        costCenters: updatedCostCenters,
        units: updatedUnits,
        products: updatedProducts
      });

      onUpdate();
      alert(t('settings.generateSuccess', { count: generated.products.length }));
    } else {
      alert(t('settings.generateError'));
    }
    setLoadingAi(false);
  };

  if (view === 'UNITS') {
    return (
      <div className="max-w-2xl mx-auto">
        <SimpleCrud title={t('settings.unitSets')} items={data.units} onAdd={addUnit} onDelete={deleteUnit} />
      </div>
    );
  }

  // General Settings
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-100">
        <h2 className="text-2xl font-bold mb-6 text-slate-800">{t('settings.generalSettings')}</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('settings.companyName')}</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={data.settings.companyName}
              onChange={(e) => updateGeneralSettings(e.target.value.toLocaleUpperCase('tr-TR'), data.settings.currency)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t('settings.currencySymbol')}</label>
            <input
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={data.settings.currency}
              onChange={(e) => updateGeneralSettings(data.settings.companyName, e.target.value.toLocaleUpperCase('tr-TR'))}
            />
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-8 rounded-xl shadow-lg text-white flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Wand2 className="text-yellow-300" />
            <h3 className="text-lg font-bold">{t('settings.aiTitle')}</h3>
          </div>
          <p className="text-indigo-100 text-sm max-w-md">
            {t('settings.aiDescription')}
          </p>
        </div>
        <button
          onClick={handleGenerateData}
          disabled={loadingAi}
          className="px-6 py-3 bg-white text-indigo-600 font-bold rounded-lg shadow-sm hover:bg-indigo-50 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
        >
          {loadingAi ? (
            <>
              <Loader2 className="animate-spin" size={20} />
              {t('settings.generating')}
            </>
          ) : (
            <>
              <Wand2 size={20} />
              {t('settings.generateData')}
            </>
          )}
        </button>
      </div>

      <div className="bg-red-50 p-8 rounded-xl shadow-sm border border-red-100">
        <h4 className="font-bold text-red-600 mb-2 text-lg">{t('settings.dangerZone')}</h4>
        <p className="text-red-400 text-sm mb-4">{t('settings.resetDescription')}</p>
        <button
          onClick={() => {
            if (confirm(t('settings.confirmReset'))) {
              localStorage.clear();
              window.location.reload();
            }
          }}
          className="px-4 py-2 bg-white border border-red-200 text-red-600 rounded hover:bg-red-50 transition-colors text-sm font-medium"
        >
          {t('settings.resetDatabase')}
        </button>
      </div>
    </div>
  );
};
