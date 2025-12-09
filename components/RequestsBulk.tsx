
import React, { useState, useRef } from 'react';
import { AppData, Request, RequestStatus, Product, CostCenter } from '../types';
import { Plus, Search, X, Save, Trash2, ShoppingCart, PackagePlus } from 'lucide-react';
import { StorageService } from '../services/storage';
import { SearchableSelect } from './SearchableSelect';
import { useTranslation } from '../hooks/useTranslation';

interface BasketRequest {
    productName: string;
    costCenterId: string;
    quantity: number;
    unit: string;
    requester: string;
    urgency: 'LOW' | 'MEDIUM' | 'HIGH';
    notes: string;
}

interface RequestsBulkProps {
    data: AppData;
    onUpdate: () => void;
    onClose: () => void;
}

export const RequestsBulk: React.FC<RequestsBulkProps> = ({ data, onUpdate, onClose }) => {
    const { t } = useTranslation();
    const [basket, setBasket] = useState<BasketRequest[]>([]);
    const [formData, setFormData] = useState<Partial<BasketRequest>>({
        quantity: 1,
        urgency: 'MEDIUM',
        unit: 'Adet'
    });

    // Search State
    const [searchTerm, setSearchTerm] = useState('');
    const [showSuggestions, setShowSuggestions] = useState(false);

    const filteredProducts = data.products.filter(p =>
        p.name.includes(searchTerm) || p.code.includes(searchTerm)
    ).slice(0, 10);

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

    const handleAddToBasket = (e: React.FormEvent) => {
        e.preventDefault();

        if (!searchTerm || !formData.costCenterId || !formData.requester) {
            alert(t('requests.bulkAlertFillFields'));
            return;
        }

        const newRequest: BasketRequest = {
            productName: searchTerm,
            costCenterId: formData.costCenterId,
            quantity: formData.quantity || 1,
            unit: formData.unit || 'Adet',
            requester: formData.requester,
            urgency: formData.urgency || 'MEDIUM',
            notes: formData.notes || ''
        };

        setBasket([...basket, newRequest]);

        // Reset specific fields but keep common ones like requester/cost center for faster entry
        setSearchTerm('');
        setFormData({
            ...formData,
            quantity: 1,
            notes: ''
        });
    };

    const handleRemoveFromBasket = (index: number) => {
        const newBasket = [...basket];
        newBasket.splice(index, 1);
        setBasket(newBasket);
    };

    const handleSaveAll = async () => {
        if (basket.length === 0) {
            alert(t('requests.bulkAlertBasketEmpty'));
            return;
        }

        const newRequests: Request[] = [];
        let updatedProducts = [...data.products];

        for (const item of basket) {
            // 1. Ürün Kontrolü / Oluşturma
            let targetProductId = '';
            const existingProduct = updatedProducts.find(p => p.name === item.productName);

            if (existingProduct) {
                targetProductId = existingProduct.id;
            } else {
                // Yeni Ürün Oluştur
                let isUnique = false;
                let autoCode = '';
                while (!isUnique) {
                    const rnd = Math.floor(100000 + Math.random() * 900000);
                    autoCode = `STK-${rnd}`;
                    if (!updatedProducts.some(p => p.code === autoCode)) isUnique = true;
                }

                const newId = StorageService.generateId();
                const newProduct: Product = {
                    id: newId,
                    code: autoCode,
                    name: item.productName,
                    categoryId: data.costCenters[0]?.id || '', // Default category
                    unitId: data.units.find(u => u.name === item.unit)?.id || data.units[0]?.id || '',
                    supplierId: '',
                    currentStock: 0,
                    minStockLevel: 0,
                    purchasePrice: 0,
                    salePrice: 0
                };
                updatedProducts.push(newProduct);
                targetProductId = newId;
            }

            // 2. Talep Oluşturma
            newRequests.push({
                id: StorageService.generateId(),
                costCenterId: item.costCenterId,
                productId: targetProductId,
                productName: item.productName,
                quantity: item.quantity,
                unit: item.unit,
                requester: item.requester,
                urgency: item.urgency,
                status: RequestStatus.PENDING,
                date: new Date().toISOString(),
                notes: item.notes
            });
        }

        await StorageService.save({
            ...data,
            products: updatedProducts,
            requests: [...newRequests, ...(data.requests || [])]
        });

        onUpdate();
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <ShoppingCart size={20} className="text-blue-600" />
                        {t('requests.bulkTitle')}
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X size={24} />
                    </button>
                </div>

                {/* Entry Form */}
                <form onSubmit={handleAddToBasket} className="p-6 bg-blue-50 border-b border-blue-200">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

                        {/* Ürün Arama */}
                        <div className="relative md:col-span-2">
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('requests.requestedMaterial')} *</label>
                            <div className="relative">
                                <input
                                    placeholder={t('requests.searchPlaceholder')}
                                    className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                    value={searchTerm}
                                    onChange={e => {
                                        setSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'));
                                        setShowSuggestions(true);
                                    }}
                                    onFocus={() => setShowSuggestions(true)}
                                />
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            </div>
                            {showSuggestions && searchTerm.length > 0 && (
                                <div className="absolute z-50 w-full bg-white border border-slate-200 rounded-lg shadow-xl mt-1 max-h-60 overflow-y-auto">
                                    {filteredProducts.map(p => (
                                        <div
                                            key={p.id}
                                            className="px-4 py-2 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0 flex justify-between items-center"
                                            onClick={() => {
                                                setSearchTerm(p.name);
                                                const pUnit = data.units.find(u => u.id === p.unitId)?.name;
                                                if (pUnit) setFormData({ ...formData, unit: pUnit });
                                                setShowSuggestions(false);
                                            }}
                                        >
                                            <span className="font-medium text-slate-800">{p.name}</span>
                                            <span className="text-xs text-slate-400">{p.code}</span>
                                        </div>
                                    ))}
                                    {!filteredProducts.some(p => p.name === searchTerm) && (
                                        <div className="px-4 py-3 text-blue-600 bg-blue-50/50 flex items-center gap-2 font-medium border-t border-blue-100">
                                            <PackagePlus size={16} />
                                            "{searchTerm}" {t('requests.willBeAddedAsNew')}
                                        </div>
                                    )}
                                </div>
                            )}
                            {showSuggestions && (
                                <div className="fixed inset-0 z-[-1]" onClick={() => setShowSuggestions(false)}></div>
                            )}
                        </div>

                        {/* Cost Center */}
                        <div className="md:col-span-2">
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('common.costCenter')} *</label>
                            <SearchableSelect
                                options={data.costCenters
                                    .sort((a, b) => getHierarchyPath(a.id).localeCompare(getHierarchyPath(b.id)))
                                    .map(cc => ({ value: cc.id, label: getHierarchyPath(cc.id) }))}
                                value={formData.costCenterId || ''}
                                onChange={(val) => setFormData({ ...formData, costCenterId: val })}
                                placeholder={t('common.select')}
                            />
                        </div>

                        {/* Quantity & Unit */}
                        <div>
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('common.quantity')}</label>
                            <input
                                type="number"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setFormData({ ...formData, quantity: Number(e.target.value) })}
                                value={formData.quantity}
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('common.unit')}</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setFormData({ ...formData, unit: e.target.value })}
                                value={formData.unit}
                            >
                                {data.units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                                {!data.units.length && <option value="Adet">Adet</option>}
                            </select>
                        </div>

                        {/* Requester */}
                        <div>
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('common.requester')} *</label>
                            <input
                                placeholder={t('requests.requesterPlaceholder')}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                onChange={e => setFormData({ ...formData, requester: e.target.value.toLocaleUpperCase('tr-TR') })}
                                value={formData.requester || ''}
                            />
                        </div>

                        {/* Urgency */}
                        <div>
                            <label className="text-sm font-medium text-slate-700 block mb-1">{t('common.urgency')}</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setFormData({ ...formData, urgency: e.target.value as any })}
                                value={formData.urgency}
                            >
                                <option value="LOW">{t('common.low')}</option>
                                <option value="MEDIUM">{t('common.normal')}</option>
                                <option value="HIGH">{t('common.high')}</option>
                            </select>
                        </div>

                        {/* Notes */}
                        <div className="md:col-span-4">
                            <input
                                placeholder={t('requests.notesPlaceholder')}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                onChange={e => setFormData({ ...formData, notes: e.target.value.toLocaleUpperCase('tr-TR') })}
                                value={formData.notes || ''}
                            />
                        </div>

                        <div className="md:col-span-4 flex justify-end">
                            <button
                                type="submit"
                                className="flex items-center justify-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors font-bold"
                            >
                                <Plus size={20} />
                                {t('requests.addToList')}
                            </button>
                        </div>
                    </div>
                </form>

                {/* Basket Table */}
                <div className="flex-1 overflow-auto p-6">
                    <div className="bg-white rounded-lg border border-slate-200">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                                <tr>
                                    <th className="p-3 font-medium">#</th>
                                    <th className="p-3 font-medium">{t('common.material')}</th>
                                    <th className="p-3 font-medium">{t('common.unit')} / {t('common.costCenter')}</th>
                                    <th className="p-3 font-medium">{t('common.quantity')}</th>
                                    <th className="p-3 font-medium">{t('common.requester')}</th>
                                    <th className="p-3 font-medium">{t('common.urgency')}</th>
                                    <th className="p-3 font-medium text-center">{t('common.action')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {basket.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-8 text-center text-slate-400">
                                            {t('requests.bulkBasketEmpty')}
                                        </td>
                                    </tr>
                                ) : (
                                    basket.map((item, idx) => {
                                        const category = data.costCenters.find(c => c.id === item.costCenterId);
                                        return (
                                            <tr key={idx} className="hover:bg-slate-50">
                                                <td className="p-3 text-slate-500">{idx + 1}</td>
                                                <td className="p-3 font-medium text-slate-800">
                                                    {item.productName}
                                                    {item.notes && <div className="text-xs text-slate-400">{item.notes}</div>}
                                                </td>
                                                <td className="p-3 text-slate-600 text-xs">{category ? getHierarchyPath(category.id) : '-'}</td>
                                                <td className="p-3 font-bold text-slate-700">{item.quantity} {item.unit}</td>
                                                <td className="p-3 text-slate-600">{item.requester}</td>
                                                <td className="p-3">
                                                    {item.urgency === 'HIGH' ? <span className="text-red-600 font-bold text-xs">{t('common.high')}</span> : <span className="text-slate-500 text-xs">{item.urgency === 'LOW' ? t('common.low') : t('common.normal')}</span>}
                                                </td>
                                                <td className="p-3 text-center">
                                                    <button
                                                        onClick={() => handleRemoveFromBasket(idx)}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Sil"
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
                        <span className="font-bold text-slate-800">{basket.length}</span> {t('requests.requestListed')}
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-slate-700 font-medium hover:bg-slate-200 rounded-lg transition-colors"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            onClick={handleSaveAll}
                            disabled={basket.length === 0}
                            className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Save size={18} />
                            {t('requests.saveAll')} ({basket.length})
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
