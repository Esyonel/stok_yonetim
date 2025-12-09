
import React, { useState } from 'react';
import { AppData, Supplier, TransactionType } from '../types';
import { StorageService } from '../services/storage';
import { Plus, Trash2, Phone, Mail, MapPin, Building2, Search, Wallet, ChevronUp, FileText } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

interface SuppliersProps {
    data: AppData;
    onUpdate: () => void;
}

export const Suppliers: React.FC<SuppliersProps> = ({ data, onUpdate }) => {
    const { t } = useTranslation();
    const [isAdding, setIsAdding] = useState(false);
    const [newSupplier, setNewSupplier] = useState<Partial<Supplier>>({});
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

    const handleSave = async () => {
        if (!newSupplier.name) return;
        const supplier: Supplier = {
            id: StorageService.generateId(),
            name: newSupplier.name!,
            contactPerson: newSupplier.contactPerson || '',
            email: newSupplier.email || '',
            phone: newSupplier.phone || '',
            address: newSupplier.address || '',
        };
        try {
            await StorageService.save({ ...data, suppliers: [...data.suppliers, supplier] });
            await onUpdate();
            setIsAdding(false);
            setNewSupplier({});
            console.log('✅ Tedarikçi başarıyla kaydedildi:', supplier.name);
        } catch (error) {
            console.error('❌ Tedarikçi kaydetme hatası:', error);
            alert('Tedarikçi kaydedilemedi. Lütfen tekrar deneyin.');
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm(t('common.confirmDelete'))) {
            try {
                const filtered = data.suppliers.filter(s => s.id !== id);
                await StorageService.save({ ...data, suppliers: filtered });
                if (selectedSupplierId === id) setSelectedSupplierId(null);
                await onUpdate();
                console.log('✅ Tedarikçi başarıyla silindi');
            } catch (error) {
                console.error('❌ Tedarikçi silme hatası:', error);
                alert('Tedarikçi silinemedi. Lütfen tekrar deneyin.');
            }
        }
    }

    // Tedarikçiden yapılan toplam giriş tutarını hesapla
    // YENİ: Ödemeleri düşerek Cari Bakiye hesapla
    const calculateBalance = (supplierId: string) => {
        // 1. Toplam Borç (Girişler)
        const totalDebt = data.transactions
            .filter(t => t.type === TransactionType.IN && t.supplierId === supplierId)
            .reduce((acc, t) => {
                const product = data.products.find(p => p.id === t.productId);
                const price = t.price || product?.purchasePrice || 0;
                return acc + (t.quantity * price);
            }, 0);

        // 2. Toplam Ödeme
        const totalPaid = (data.payments || [])
            .filter(p => p.supplierId === supplierId)
            .reduce((acc, p) => acc + p.amount, 0);

        // 3. Kalan Bakiye
        return totalDebt - totalPaid;
    };

    const filteredSuppliers = data.suppliers.filter(s =>
        s.name.includes(searchTerm.toLocaleUpperCase('tr-TR')) ||
        s.contactPerson.toLocaleUpperCase('tr-TR').includes(searchTerm.toLocaleUpperCase('tr-TR'))
    );

    const totalDebt = filteredSuppliers.reduce((acc, s) => acc + calculateBalance(s.id), 0);

    // Seçili tedarikçinin hareketleri
    const selectedTransactions = selectedSupplierId
        ? data.transactions
            .filter(t => t.type === TransactionType.IN && t.supplierId === selectedSupplierId)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        : [];

    // Seçili tedarikçinin ödemeleri
    const selectedPayments = selectedSupplierId
        ? (data.payments || []).filter(p => p.supplierId === selectedSupplierId)
        : [];

    const selectedSupplierName = data.suppliers.find(s => s.id === selectedSupplierId)?.name;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">{t('suppliers.title')}</h2>
                    <p className="text-slate-500">{t('suppliers.description')}</p>
                </div>
                <div className="flex gap-2">
                    <div className="bg-white border border-slate-300 rounded-lg px-3 py-2 flex items-center gap-2 text-sm font-bold text-red-600 shadow-sm">
                        <Wallet size={16} />
                        {t('suppliers.totalDebt')}: {totalDebt.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}
                    </div>
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 shadow-sm"
                    >
                        <Plus size={20} />
                        {t('suppliers.newSupplier')}
                    </button>
                </div>
            </div>

            {isAdding && (
                <div className="bg-white p-6 rounded-xl shadow-md border border-indigo-100 animate-fade-in mb-6 relative z-10">
                    <h3 className="font-bold mb-4 text-indigo-900">{t('suppliers.newSupplierCard')}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="col-span-1 md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 mb-1">{t('suppliers.companyName')} *</label>
                            <input
                                type="text"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase font-bold"
                                value={newSupplier.name || ''}
                                onChange={e => setNewSupplier({ ...newSupplier, name: e.target.value.toLocaleUpperCase('tr-TR') })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">{t('suppliers.contactPerson')}</label>
                            <input
                                type="text"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                                value={newSupplier.contactPerson || ''}
                                onChange={e => setNewSupplier({ ...newSupplier, contactPerson: e.target.value.toLocaleUpperCase('tr-TR') })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">{t('suppliers.phone')}</label>
                            <input
                                type="text"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                                value={newSupplier.phone || ''}
                                onChange={e => setNewSupplier({ ...newSupplier, phone: e.target.value.toLocaleUpperCase('tr-TR') })}
                            />
                        </div>
                        <div className="col-span-1 md:col-span-2">
                            <label className="block text-xs font-bold text-slate-500 mb-1">{t('suppliers.email')}</label>
                            <input
                                type="text"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                                value={newSupplier.email || ''}
                                onChange={e => setNewSupplier({ ...newSupplier, email: e.target.value.toLocaleUpperCase('tr-TR') })}
                            />
                        </div>
                    </div>
                    <div className="mb-4">
                        <label className="block text-xs font-bold text-slate-500 mb-1">{t('suppliers.address')}</label>
                        <textarea
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                            rows={2}
                            value={newSupplier.address || ''}
                            onChange={e => setNewSupplier({ ...newSupplier, address: e.target.value.toLocaleUpperCase('tr-TR') })}
                        ></textarea>
                    </div>
                    <div className="flex justify-end gap-2">
                        <button onClick={() => setIsAdding(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">{t('common.cancel')}</button>
                        <button onClick={handleSave} className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">{t('common.save')}</button>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                {/* Search Bar */}
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                    <Search className="text-slate-400" size={20} />
                    <input
                        type="text"
                        placeholder={t('suppliers.searchPlaceholder')}
                        className="bg-transparent border-none focus:ring-0 text-sm w-full uppercase text-slate-900 font-medium"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'))}
                    />
                </div>

                {/* List Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-medium">
                            <tr>
                                <th className="p-4 w-10">#</th>
                                <th className="p-4">{t('suppliers.companyName')}</th>
                                <th className="p-4">{t('suppliers.contactPerson')}</th>
                                <th className="p-4">{t('suppliers.contact')}</th>
                                <th className="p-4">{t('suppliers.address')}</th>
                                <th className="p-4 text-right">{t('suppliers.currentBalance')}</th>
                                <th className="p-4 text-center">{t('common.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredSuppliers.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="p-8 text-center text-slate-400">{t('suppliers.noSuppliers')}</td>
                                </tr>
                            ) : (
                                filteredSuppliers.map((s, idx) => {
                                    const balance = calculateBalance(s.id);
                                    const isSelected = selectedSupplierId === s.id;
                                    return (
                                        <tr
                                            key={s.id}
                                            onClick={() => setSelectedSupplierId(isSelected ? null : s.id)}
                                            className={`group cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50 border-l-4 border-indigo-600' : 'hover:bg-slate-50 border-l-4 border-transparent'}`}
                                        >
                                            <td className="p-4 text-slate-400">{idx + 1}</td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2 font-bold text-slate-800">
                                                    <Building2 size={16} className={isSelected ? "text-indigo-600" : "text-indigo-400"} />
                                                    {s.name}
                                                </div>
                                                {isSelected && <div className="text-xs text-indigo-600 mt-1 font-medium">{t('suppliers.detailsBelow')}</div>}
                                            </td>
                                            <td className="p-4 text-slate-600">{s.contactPerson || '-'}</td>
                                            <td className="p-4 text-slate-600">
                                                <div className="flex flex-col gap-1">
                                                    {s.phone && <div className="flex items-center gap-1 text-xs"><Phone size={12} /> {s.phone}</div>}
                                                    {s.email && <div className="flex items-center gap-1 text-xs text-blue-600"><Mail size={12} /> {s.email}</div>}
                                                    {!s.phone && !s.email && '-'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-slate-500 text-xs max-w-xs truncate">
                                                <div className="flex items-center gap-1" title={s.address}>
                                                    {s.address ? <MapPin size={12} /> : null}
                                                    {s.address || '-'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right font-bold text-red-600">
                                                {balance.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}
                                            </td>
                                            <td className="p-4 text-center">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(s.id);
                                                    }}
                                                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                    title="Sil"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* SUPPLIER DETAIL SECTION */}
            {selectedSupplierId && (
                <div className="bg-white rounded-xl shadow-lg border border-indigo-100 overflow-hidden animate-fade-in grid grid-cols-1 lg:grid-cols-2">

                    {/* SOL: MAL ALIMLARI */}
                    <div className="border-r border-indigo-50">
                        <div className="bg-indigo-50 p-4 border-b border-indigo-100 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white rounded-lg text-indigo-600">
                                    <FileText size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-indigo-900">{t('suppliers.materialPurchases')}</h3>
                                    <p className="text-xs text-indigo-600">{selectedSupplierName}</p>
                                </div>
                            </div>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 sticky top-0">
                                    <tr>
                                        <th className="p-3">{t('common.date')}</th>
                                        <th className="p-3">{t('common.document')}</th>
                                        <th className="p-3">{t('common.product')}</th>
                                        <th className="p-3 text-right">{t('common.amount')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {selectedTransactions.map(t => {
                                        const product = data.products.find(p => p.id === t.productId);
                                        const price = t.price || product?.purchasePrice || 0;
                                        const total = t.quantity * price;
                                        return (
                                            <tr key={t.id} className="hover:bg-slate-50">
                                                <td className="p-3 text-slate-600 text-xs">{new Date(t.date).toLocaleDateString('tr-TR')}</td>
                                                <td className="p-3 text-slate-600 font-mono text-xs">{t.documentNo || '-'}</td>
                                                <td className="p-3 text-slate-800 font-medium text-xs">{product?.name}</td>
                                                <td className="p-3 text-right font-bold text-slate-800">{total.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* SAĞ: YAPILAN ÖDEMELER */}
                    <div>
                        <div className="bg-green-50 p-4 border-b border-green-100 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white rounded-lg text-green-600">
                                    <Wallet size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-green-900">{t('suppliers.paymentsMade')}</h3>
                                    <p className="text-xs text-green-600">{selectedSupplierName}</p>
                                </div>
                            </div>
                            <button onClick={() => setSelectedSupplierId(null)} className="p-2 hover:bg-green-100 rounded-lg text-green-600">
                                <ChevronUp size={20} />
                            </button>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 sticky top-0">
                                    <tr>
                                        <th className="p-3">{t('common.date')}</th>
                                        <th className="p-3">{t('common.description')}</th>
                                        <th className="p-3 text-right">{t('common.amount')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {selectedPayments.map(p => (
                                        <tr key={p.id} className="hover:bg-slate-50">
                                            <td className="p-3 text-slate-600 text-xs">{new Date(p.date).toLocaleDateString('tr-TR')}</td>
                                            <td className="p-3 text-slate-600 text-xs">{p.notes || '-'}</td>
                                            <td className="p-3 text-right font-bold text-green-600">{p.amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Alt Özet */}
                    <div className="col-span-1 lg:col-span-2 bg-indigo-900 text-white p-4 flex justify-between items-center">
                        <div className="text-xs opacity-80 uppercase font-bold tracking-wider">{t('suppliers.netBalance')}</div>
                        <div className="text-xl font-bold">
                            {calculateBalance(selectedSupplierId).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
