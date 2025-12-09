
import React, { useState } from 'react';
import { AppData, Payment } from '../types';
import { StorageService } from '../services/storage';
import { Plus, Trash2, CreditCard, Calendar, Building2, Banknote, Search } from 'lucide-react';

interface PaymentsProps {
    data: AppData;
    onUpdate: () => void;
}

export const Payments: React.FC<PaymentsProps> = ({ data, onUpdate }) => {
    const [selectedSupplier, setSelectedSupplier] = useState('');
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [type, setType] = useState<'CASH' | 'BANK' | 'CHECK'>('BANK');
    const [notes, setNotes] = useState('');

    const [searchTerm, setSearchTerm] = useState('');

    const handleSave = async () => {
        if (!selectedSupplier || !amount) {
            alert('Lütfen tedarikçi ve tutar giriniz.');
            return;
        }

        const newPayment: Payment = {
            id: StorageService.generateId(),
            supplierId: selectedSupplier,
            date: new Date(date).toISOString(),
            amount: Number(amount),
            type: type,
            notes: notes
        };

        try {
            // Ensure payments array exists
            const currentPayments = data.payments || [];
            await StorageService.save({
                ...data,
                payments: [newPayment, ...currentPayments]
            });
            await onUpdate();

            // Reset Form
            setAmount('');
            setNotes('');
            console.log('✅ Ödeme başarıyla kaydedildi');
        } catch (error) {
            console.error('❌ Ödeme kaydetme hatası:', error);
            alert('Ödeme kaydedilemedi. Lütfen tekrar deneyin.');
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm('Ödeme kaydını silmek istiyor musunuz?')) {
            try {
                const filtered = data.payments.filter(p => p.id !== id);
                await StorageService.save({ ...data, payments: filtered });
                await onUpdate();
                console.log('✅ Ödeme başarıyla silindi');
            } catch (error) {
                console.error('❌ Ödeme silme hatası:', error);
                alert('Ödeme silinemedi. Lütfen tekrar deneyin.');
            }
        }
    };

    const filteredPayments = (data.payments || []).filter(p => {
        const s = data.suppliers.find(sup => sup.id === p.supplierId);
        const term = searchTerm.toLocaleUpperCase('tr-TR');
        return s?.name.includes(term) || p.notes?.includes(term);
    });

    return (
        <div className="space-y-8 max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Tedarikçi Ödemeleri</h2>
                    <p className="text-slate-500">Cari hesap ödemelerini yönetin ve borç takibi yapın.</p>
                </div>
            </div>

            {/* Payment Entry Form */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <CreditCard size={20} className="text-blue-600" />
                    Yeni Ödeme Girişi
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tedarikçi (Kime)</label>
                        <select
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                            value={selectedSupplier}
                            onChange={e => setSelectedSupplier(e.target.value)}
                        >
                            <option value="">-- SEÇİNİZ --</option>
                            {data.suppliers.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tarih</label>
                        <input
                            type="date"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={date}
                            onChange={e => setDate(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Tutar</label>
                        <input
                            type="number"
                            placeholder="0.00"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold text-right"
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Ödeme Türü</label>
                        <select
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={type}
                            onChange={e => setType(e.target.value as any)}
                        >
                            <option value="BANK">Banka / Havale</option>
                            <option value="CASH">Nakit</option>
                            <option value="CHECK">Çek / Senet</option>
                        </select>
                    </div>
                </div>
                <div className="mt-4 flex gap-4 items-center">
                    <div className="flex-1">
                        <label className="block text-xs font-bold text-slate-600 mb-1">Açıklama / Not</label>
                        <input
                            type="text"
                            placeholder="ÖRN: 123 NOLU FATURA ÖDEMESİ"
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                            value={notes}
                            onChange={e => setNotes(e.target.value.toLocaleUpperCase('tr-TR'))}
                        />
                    </div>
                    <button
                        onClick={handleSave}
                        className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-bold hover:bg-blue-700 flex items-center gap-2 mt-5"
                    >
                        <Plus size={20} /> KAYDET
                    </button>
                </div>
            </div>

            {/* Payments List */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-700">Ödeme Geçmişi</h3>
                    <div className="relative w-64">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            placeholder="ARA..."
                            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg uppercase focus:outline-none"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'))}
                        />
                    </div>
                </div>
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                        <tr>
                            <th className="p-4">Tarih</th>
                            <th className="p-4">Tedarikçi</th>
                            <th className="p-4">Ödeme Türü</th>
                            <th className="p-4">Açıklama</th>
                            <th className="p-4 text-right">Tutar</th>
                            <th className="p-4 text-center">İşlem</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {filteredPayments.length === 0 ? (
                            <tr><td colSpan={6} className="p-8 text-center text-slate-400">Kayıtlı ödeme yok.</td></tr>
                        ) : (
                            filteredPayments.map(p => {
                                const supplierName = data.suppliers.find(s => s.id === p.supplierId)?.name || 'Bilinmiyor';
                                return (
                                    <tr key={p.id} className="hover:bg-slate-50">
                                        <td className="p-4 text-slate-600">
                                            <div className="flex items-center gap-2">
                                                <Calendar size={14} className="text-slate-400" />
                                                {new Date(p.date).toLocaleDateString('tr-TR')}
                                            </div>
                                        </td>
                                        <td className="p-4 font-bold text-slate-800 flex items-center gap-2">
                                            <Building2 size={16} className="text-slate-400" />
                                            {supplierName}
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold border ${p.type === 'CASH' ? 'bg-green-50 text-green-700 border-green-200' :
                                                    p.type === 'CHECK' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                        'bg-blue-50 text-blue-700 border-blue-200'
                                                }`}>
                                                {p.type === 'CASH' ? 'NAKİT' : p.type === 'CHECK' ? 'ÇEK' : 'BANKA'}
                                            </span>
                                        </td>
                                        <td className="p-4 text-slate-600">{p.notes || '-'}</td>
                                        <td className="p-4 text-right font-bold text-slate-800">
                                            {p.amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}
                                        </td>
                                        <td className="p-4 text-center">
                                            <button onClick={() => handleDelete(p.id)} className="text-slate-400 hover:text-red-600">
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
    );
};
