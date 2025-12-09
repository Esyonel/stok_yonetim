
import React, { useState, useRef, useEffect } from 'react';
import { AppData, Product } from '../types';
import { Plus, Search, X, Save, Trash2, ShoppingCart, Lock } from 'lucide-react';
import { StorageService } from '../services/storage';
import { SearchableSelect } from './SearchableSelect';
import { useTranslation } from '../hooks/useTranslation';

interface BasketProduct {
    code: string;
    name: string;
    categoryId: string;
    unitId: string;
    supplierId: string;
    minStockLevel: number;
    purchasePrice: number;
}

interface StocksBulkProps {
    data: AppData;
    onUpdate: () => void;
    onClose: () => void;
}

export const StocksBulk: React.FC<StocksBulkProps> = ({ data, onUpdate, onClose }) => {
    const { t } = useTranslation();
    const [basket, setBasket] = useState<BasketProduct[]>([]);
    const [formData, setFormData] = useState<Partial<BasketProduct>>({});
    const searchRef = useRef<HTMLDivElement>(null);

    const generateUniqueCode = (existingProducts: Product[], existingBasket: BasketProduct[]): string => {
        let isUnique = false;
        let newCode = '';

        while (!isUnique) {
            const randomNum = Math.floor(100000 + Math.random() * 900000);
            newCode = `STK-${randomNum}`;

            const existsInProducts = existingProducts.some(p => p.code === newCode);
            const existsInBasket = existingBasket.some(b => b.code === newCode);

            if (!existsInProducts && !existsInBasket) {
                isUnique = true;
            }
        }
        return newCode;
    };

    const handleAddToBasket = (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name || !formData.categoryId || !formData.unitId) {
            alert(t('stocksBulk.validationError'));
            return;
        }

        const newProduct: BasketProduct = {
            code: generateUniqueCode(data.products, basket),
            name: formData.name || '',
            categoryId: formData.categoryId || '',
            unitId: formData.unitId || '',
            supplierId: formData.supplierId || '',
            minStockLevel: formData.minStockLevel || 0,
            purchasePrice: formData.purchasePrice || 0,
        };

        setBasket([...basket, newProduct]);
        setBulkFormData({
            categoryId: formData.categoryId, // Kategoriyi koru
            unitId: formData.unitId, // Birimi koru
            supplierId: formData.supplierId, // Tedarikçiyi koru
        });
    };

    const setBulkFormData = (data: Partial<BasketProduct>) => {
        setFormData(data);
    };

    const handleRemoveFromBasket = (index: number) => {
        const newBasket = [...basket];
        newBasket.splice(index, 1);
        setBasket(newBasket);
    };

    const handleSaveAll = async () => {
        if (basket.length === 0) {
            alert(t('stocksBulk.basketEmptyError'));
            return;
        }

        const newProducts: Product[] = basket.map(item => ({
            id: StorageService.generateId(),
            code: item.code,
            name: item.name,
            categoryId: item.categoryId,
            unitId: item.unitId,
            supplierId: item.supplierId,
            currentStock: 0,
            minStockLevel: item.minStockLevel,
            purchasePrice: item.purchasePrice,
            salePrice: 0,
        }));

        await StorageService.save({
            ...data,
            products: [...data.products, ...newProducts]
        });

        onUpdate();
        onClose();
    };

    const getHierarchyPath = (centerId: string): string => {
        const center = data.costCenters.find(c => c.id === centerId);
        if (!center) return '';

        const path = [center.name];
        let parentId = center.parentId;
        while (parentId) {
            const parent = data.costCenters.find(c => c.id === parentId);
            if (parent) {
                path.unshift(parent.name);
                parentId = parent.parentId;
            } else {
                break;
            }
        }
        return path.join(' > ');
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <ShoppingCart size={20} className="text-blue-600" />
                        {t('stocksBulk.title')}
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X size={24} />
                    </button>
                </div>

                {/* Entry Form */}
                <form onSubmit={handleAddToBasket} className="p-6 bg-blue-50 border-b border-blue-200">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.productName')} *</label>
                            <input
                                type="text"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900 uppercase"
                                value={formData.name || ''}
                                onChange={e => setFormData({ ...formData, name: e.target.value.toLocaleUpperCase('tr-TR') })}
                                placeholder={t('stocksBulk.productName').toUpperCase()}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.category')} *</label>
                            <SearchableSelect
                                options={data.costCenters
                                    .sort((a, b) => getHierarchyPath(a.id).localeCompare(getHierarchyPath(b.id)))
                                    .map(cc => ({ value: cc.id, label: getHierarchyPath(cc.id) }))}
                                value={formData.categoryId || ''}
                                onChange={(val) => setFormData({ ...formData, categoryId: val })}
                                placeholder={t('stocksBulk.categorySelect')}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.unit')} *</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                                value={formData.unitId || ''}
                                onChange={e => setFormData({ ...formData, unitId: e.target.value })}
                            >
                                <option value="">{t('stocksBulk.select')}</option>
                                {data.units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.supplier')}</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                                value={formData.supplierId || ''}
                                onChange={e => setFormData({ ...formData, supplierId: e.target.value })}
                            >
                                <option value="">{t('stocksBulk.supplierSelect')}</option>
                                {data.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.minStock')}</label>
                            <input
                                type="number"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                                value={formData.minStockLevel || 0}
                                onChange={e => setFormData({ ...formData, minStockLevel: Number(e.target.value) })}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">{t('stocksBulk.purchasePrice')}</label>
                            <input
                                type="number"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                                value={formData.purchasePrice || 0}
                                onChange={e => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                            />
                        </div>
                    </div>

                    <div className="flex items-end mt-4">
                        <button
                            type="submit"
                            className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                        >
                            <Plus size={20} />
                            {t('stocksBulk.addToBasket')}
                        </button>
                    </div>
                </form>

                {/* Basket Table */}
                <div className="flex-1 overflow-auto p-6">
                    <div className="bg-white rounded-lg border border-slate-200">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                                <tr>
                                    <th className="p-3 font-medium">#</th>
                                    <th className="p-3 font-medium">{t('stocksBulk.code')}</th>
                                    <th className="p-3 font-medium">{t('stocksBulk.productName')}</th>
                                    <th className="p-3 font-medium">{t('stocksBulk.category')}</th>
                                    <th className="p-3 font-medium">{t('stocksBulk.unit')}</th>
                                    <th className="p-3 font-medium">{t('stocksBulk.supplier')}</th>
                                    <th className="p-3 font-medium text-right">{t('stocksBulk.purchasePrice')}</th>
                                    <th className="p-3 font-medium text-center">{t('stocksBulk.actions')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {basket.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="p-8 text-center text-slate-400">
                                            {t('stocksBulk.emptyBasket')}
                                        </td>
                                    </tr>
                                ) : (
                                    basket.map((item, idx) => {
                                        const category = data.costCenters.find(c => c.id === item.categoryId);
                                        const unit = data.units.find(u => u.id === item.unitId);
                                        const supplier = data.suppliers.find(s => s.id === item.supplierId);

                                        return (
                                            <tr key={idx} className="hover:bg-slate-50">
                                                <td className="p-3 text-slate-500">{idx + 1}</td>
                                                <td className="p-3 font-mono text-xs text-slate-600">{item.code}</td>
                                                <td className="p-3 font-medium text-slate-800">{item.name}</td>
                                                <td className="p-3 text-slate-600 text-xs">{category?.name || '-'}</td>
                                                <td className="p-3 text-slate-600 text-xs">{unit?.name || '-'}</td>
                                                <td className="p-3 text-slate-600 text-xs">{supplier?.name || '-'}</td>
                                                <td className="p-3 text-right text-slate-600">
                                                    {item.purchasePrice.toFixed(2)} {data.settings.currency}
                                                </td>
                                                <td className="p-3 text-center">
                                                    <button
                                                        onClick={() => handleRemoveFromBasket(idx)}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title={t('stocks.delete')}
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-between items-center">
                    <div className="text-sm text-slate-600">
                        <span className="font-bold text-slate-800">{basket.length}</span> {t('stocksBulk.itemsInBasket')}
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-slate-700 font-medium hover:bg-slate-200 rounded-lg transition-colors"
                        >
                            {t('stocksBulk.cancel')}
                        </button>
                        <button
                            onClick={handleSaveAll}
                            disabled={basket.length === 0}
                            className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Save size={18} />
                            {t('stocksBulk.saveAll')} ({basket.length})
                        </button>
                    </div>
                </div>
            </div >
        </div >
    );
};
