
import React, { useState, useEffect, useRef } from 'react';
import { AppData, Request, RequestStatus, CostCenter, Product, TransactionType } from '../types';
import { StorageService } from '../services/storage';
import { Plus, Trash2, CheckCircle, XCircle, Clock, AlertCircle, Tractor, Search, PackagePlus, Edit2, FileDown, ArrowDownToLine } from 'lucide-react';
import { exportRequestsPDF } from '../utils/pdfExport';
import { useTranslation } from '../hooks/useTranslation';

import { RequestsBulk } from './RequestsBulk';
import { SearchableSelect } from './SearchableSelect';

interface RequestsProps {
    data: AppData;
    onUpdate: () => void;
}

export const Requests: React.FC<RequestsProps> = ({ data, onUpdate }) => {
    const { t } = useTranslation();
    const [isAdding, setIsAdding] = useState(false);
    const [isBulkMode, setIsBulkMode] = useState(false);

    // Form State
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCostCenter, setSelectedCostCenter] = useState('');
    const [quantity, setQuantity] = useState<number>(1);
    const [unit, setUnit] = useState('Adet');
    const [requester, setRequester] = useState('');
    const [urgency, setUrgency] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
    const [notes, setNotes] = useState('');

    // Edit State
    const [editingRequest, setEditingRequest] = useState<Request | null>(null);
    const [editForm, setEditForm] = useState<Partial<Request>>({});

    const [showSuggestions, setShowSuggestions] = useState(false);

    // Filter State
    const [filterStatus, setFilterStatus] = useState<'ALL' | 'PENDING' | 'PARTIAL' | 'COMPLETED'>('ALL');

    // Helper: Hiyerarşik isim
    const getHierarchyPath = (center: CostCenter): string => {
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

    // Filtrelenmiş ürünler (Arama için)
    const filteredProducts = data.products.filter(p =>
        p.name.includes(searchTerm) || p.code.includes(searchTerm)
    ).slice(0, 10);

    // Helper to determine request state
    const getRequestState = (req: Request) => {
        const receivedAmount = data.transactions
            .filter(t => t.type === TransactionType.IN && t.requestId === req.id)
            .reduce((sum, t) => sum + t.quantity, 0);

        if (receivedAmount >= req.quantity || req.status === RequestStatus.COMPLETED) return 'COMPLETED';
        if (receivedAmount > 0) return 'PARTIAL';
        return 'PENDING';
    };

    // Dashboard Counts
    const pendingCount = data.requests.filter(r => getRequestState(r) === 'PENDING').length;
    const partialCount = data.requests.filter(r => getRequestState(r) === 'PARTIAL').length;
    const completedCount = data.requests.filter(r => getRequestState(r) === 'COMPLETED').length;
    const totalCount = data.requests.length;

    // Filtered Requests for Table & PDF
    const filteredRequests = data.requests.filter(req => {
        if (filterStatus === 'ALL') return true;
        return getRequestState(req) === filterStatus;
    });

    const handleSave = async () => {
        if (!searchTerm || !requester) {
            alert('Lütfen malzeme adı ve talep eden kişi bilgisini giriniz.');
            return;
        }

        if (!selectedCostCenter) {
            alert('Lütfen ilgili birimi / masraf merkezini seçiniz.');
            return;
        }

        // 1. Adım: Ürün Var mı Yok mu Kontrol Et / Yoksa Oluştur
        let targetProductId = '';
        let targetProductName = searchTerm;

        const existingProduct = data.products.find(p => p.name === searchTerm);

        if (existingProduct) {
            // Ürün zaten var, ID'sini kullan
            targetProductId = existingProduct.id;
        } else {
            // Ürün YOK. Yeni Stok Kartı Oluştur (Otomatik)

            // Benzersiz Kod Üretimi (STK-XXXX Standart)
            let isUnique = false;
            let autoCode = '';
            while (!isUnique) {
                const rnd = Math.floor(100000 + Math.random() * 900000); // 6 Hane
                autoCode = `STK-${rnd}`;
                if (!data.products.some(p => p.code === autoCode)) isUnique = true;
            }

            const newId = StorageService.generateId();
            const newProduct: Product = {
                id: newId,
                code: autoCode,
                name: searchTerm, // Kullanıcının yazdığı isim
                categoryId: data.costCenters[0]?.id || '', // Varsayılan kategori
                unitId: data.units.find(u => u.name === unit)?.id || data.units[0]?.id || '',
                supplierId: '',
                currentStock: 0,
                minStockLevel: 0,
                purchasePrice: 0,
                salePrice: 0
            };

            // Yeni ürünü kaydet
            const updatedProducts = [...data.products, newProduct];
            // State güncellemesi (LocalStorage save aşağıda yapılacak)
            data.products = updatedProducts;
            targetProductId = newId;
        }

        // 2. Adım: Talebi Oluştur ve ID ile Bağla
        const request: Request = {
            id: StorageService.generateId(),
            costCenterId: selectedCostCenter,
            productId: targetProductId, // ÖNEMLİ: ID Bağlantısı
            productName: targetProductName, // Yedek olarak isim (artık ID esas alınıyor)
            quantity: quantity,
            unit: unit,
            requester: requester,
            urgency: urgency,
            status: RequestStatus.PENDING,
            date: new Date().toISOString(),
            notes: notes
        };

        try {
            // Veriyi Kaydet
            const currentRequests = data.requests || [];
            await StorageService.save({
                ...data,
                requests: [request, ...currentRequests]
                // data.products yukarıda güncellenmişti referans olarak
            });

            await onUpdate();
            resetForm();
            console.log('✅ Talep başarıyla kaydedildi');
        } catch (error) {
            console.error('❌ Talep kaydetme hatası:', error);
            alert('Talep kaydedilemedi. Lütfen tekrar deneyin.');
        }
    };

    const resetForm = () => {
        setIsAdding(false);
        setSearchTerm('');
        setRequester('');
        setQuantity(1);
        setNotes('');
        setSelectedCostCenter('');
    };

    const handleDelete = async (id: string) => {
        if (confirm('Bu talebi silmek istediğinize emin misiniz?')) {
            try {
                const filtered = data.requests.filter(r => r.id !== id);
                await StorageService.save({ ...data, requests: filtered });
                await onUpdate();
                console.log('✅ Talep başarıyla silindi');
            } catch (error) {
                console.error('❌ Talep silme hatası:', error);
                alert('Talep silinemedi. Lütfen tekrar deneyin.');
            }
        }
    };

    const handleStatusChange = async (id: string, newStatus: RequestStatus) => {
        try {
            const updated = data.requests.map(r => r.id === id ? { ...r, status: newStatus } : r);
            await StorageService.save({ ...data, requests: updated });
            await onUpdate();
        } catch (error) {
            console.error('❌ Talep durumu değiştirme hatası:', error);
            alert('Talep durumu değiştirilemedi. Lütfen tekrar deneyin.');
        }
    };

    const getUrgencyBadge = (urgency: string) => {
        switch (urgency) {
            case 'HIGH': return <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-bold flex items-center gap-1"><AlertCircle size={12} /> ACİL</span>;
            case 'MEDIUM': return <span className="bg-yellow-100 text-yellow-700 px-2 py-1 rounded text-xs font-medium">Normal</span>;
            default: return <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs">Düşük</span>;
        }
    };

    const getStatusBadge = (status: RequestStatus) => {
        switch (status) {
            case RequestStatus.COMPLETED: return <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit"><CheckCircle size={12} /> {t('common.completed')}</span>;
            case RequestStatus.APPROVED: return <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs font-bold w-fit">{t('common.approved')}</span>;
            case RequestStatus.REJECTED: return <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit"><XCircle size={12} /> {t('common.rejected')}</span>;
            default: return <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 w-fit"><Clock size={12} /> {t('common.pending')}</span>;
        }
    };

    const startEdit = (req: Request) => {
        setEditingRequest(req);
        setEditForm({ ...req });
    };

    const saveEdit = async () => {
        if (!editingRequest) return;

        try {
            const updatedRequests = data.requests.map(r =>
                r.id === editingRequest.id ? { ...r, ...editForm } : r
            );

            await StorageService.save({ ...data, requests: updatedRequests as Request[] });
            await onUpdate();
            setEditingRequest(null);
            setEditForm({});
            console.log('✅ Talep başarıyla güncellendi');
        } catch (error) {
            console.error('❌ Talep güncelleme hatası:', error);
            alert('Talep güncellenemedi. Lütfen tekrar deneyin.');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">{t('requests.title')}</h2>
                    <p className="text-slate-500">{t('requests.subtitle')}</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => exportRequestsPDF(data, filteredRequests, t)}
                        className="bg-slate-600 text-white px-4 py-2 rounded-lg hover:bg-slate-700 flex items-center gap-2"
                    >
                        <FileDown size={20} />
                        {t('requests.exportPdf')}
                    </button>
                    <button
                        onClick={() => setIsBulkMode(true)}
                        className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors shadow-sm"
                    >
                        <PackagePlus size={20} />
                        {t('requests.bulkRequest')}
                    </button>
                    <button
                        onClick={() => setIsAdding(!isAdding)}
                        className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                    >
                        <Plus size={20} />
                        {t('requests.newRequest')}
                    </button>
                </div>
            </div>

            {/* Dashboard Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div
                    onClick={() => setFilterStatus('ALL')}
                    className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer transition-all ${filterStatus === 'ALL' ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-100 hover:border-blue-200'}`}
                >
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-slate-500 text-sm font-medium">{t('requests.total')}</p>
                            <h3 className="text-2xl font-bold text-slate-800">{totalCount}</h3>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-lg text-slate-600">
                            <FileDown size={24} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setFilterStatus('PENDING')}
                    className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer transition-all ${filterStatus === 'PENDING' ? 'border-orange-500 ring-2 ring-orange-100' : 'border-slate-100 hover:border-orange-200'}`}
                >
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-slate-500 text-sm font-medium">{t('requests.pending')}</p>
                            <h3 className="text-2xl font-bold text-orange-600">{pendingCount}</h3>
                        </div>
                        <div className="p-3 bg-orange-50 rounded-lg text-orange-600">
                            <Clock size={24} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setFilterStatus('PARTIAL')}
                    className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer transition-all ${filterStatus === 'PARTIAL' ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-100 hover:border-blue-200'}`}
                >
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-slate-500 text-sm font-medium">{t('requests.partial')}</p>
                            <h3 className="text-2xl font-bold text-blue-600">{partialCount}</h3>
                        </div>
                        <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
                            <ArrowDownToLine size={24} />
                        </div>
                    </div>
                </div>

                <div
                    onClick={() => setFilterStatus('COMPLETED')}
                    className={`bg-white p-4 rounded-xl shadow-sm border cursor-pointer transition-all ${filterStatus === 'COMPLETED' ? 'border-green-500 ring-2 ring-green-100' : 'border-slate-100 hover:border-green-200'}`}
                >
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-slate-500 text-sm font-medium">{t('requests.fullyReceived')}</p>
                            <h3 className="text-2xl font-bold text-green-600">{completedCount}</h3>
                        </div>
                        <div className="p-3 bg-green-50 rounded-lg text-green-600">
                            <CheckCircle size={24} />
                        </div>
                    </div>
                </div>
            </div>

            {isAdding && (
                <div className="bg-white p-6 rounded-xl shadow-md border border-blue-100 animate-fade-in relative z-10">
                    <h3 className="font-bold mb-4 text-slate-800">Yeni Malzeme İsteği</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">

                        {/* Ürün Arama / Ekleme Alanı */}
                        <div className="col-span-1 md:col-span-2 relative">
                            <label className="block text-xs font-medium text-slate-500 mb-1">İstenen Malzeme *</label>
                            <div className="relative">
                                <input
                                    placeholder="MALZEME ADI ARAYIN VEYA YENİ YAZIN..."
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

                            {/* Arama Önerileri */}
                            {showSuggestions && searchTerm.length > 0 && (
                                <div className="absolute z-50 w-full bg-white border border-slate-200 rounded-lg shadow-xl mt-1 max-h-60 overflow-y-auto">
                                    {filteredProducts.map(p => (
                                        <div
                                            key={p.id}
                                            className="px-4 py-2 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0 flex justify-between items-center"
                                            onClick={() => {
                                                setSearchTerm(p.name);
                                                const pUnit = data.units.find(u => u.id === p.unitId)?.name;
                                                if (pUnit) setUnit(pUnit);
                                                setShowSuggestions(false);
                                            }}
                                        >
                                            <div className="flex flex-col">
                                                <span className="font-medium text-slate-800">{p.name}</span>
                                                <span className="text-xs text-slate-500 font-mono">{p.code}</span>
                                            </div>
                                            <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded">{p.currentStock} Stok</span>
                                        </div>
                                    ))}
                                    {!filteredProducts.some(p => p.name === searchTerm) && (
                                        <div className="px-4 py-3 text-blue-600 bg-blue-50/50 flex items-center gap-2 font-medium border-t border-blue-100">
                                            <PackagePlus size={16} />
                                            "{searchTerm}" Yeni Stok Kartı Olarak Eklenecek
                                        </div>
                                    )}
                                </div>
                            )}
                            {/* Overlay to close suggestions */}
                            {showSuggestions && (
                                <div className="fixed inset-0 z-[-1]" onClick={() => setShowSuggestions(false)}></div>
                            )}
                        </div>

                        {/* Gider Merkezi Seçimi - ID Bazlı */}
                        <div className="col-span-1 md:col-span-2">
                            <label className="block text-xs font-medium text-slate-500 mb-1">İlgili Birim / Makine (Masraf Merkezi) *</label>
                            <SearchableSelect
                                options={data.costCenters
                                    .sort((a, b) => getHierarchyPath(a).localeCompare(getHierarchyPath(b)))
                                    .map(cc => ({ value: cc.id, label: getHierarchyPath(cc) }))}
                                value={selectedCostCenter}
                                onChange={(val) => setSelectedCostCenter(val)}
                                placeholder="-- BİRİM SEÇİNİZ --"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">Miktar</label>
                            <input
                                type="number"
                                placeholder="0"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setQuantity(Number(e.target.value))}
                                value={quantity}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">Birim</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setUnit(e.target.value)}
                                value={unit}
                            >
                                {data.units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                                {/* Fallbacks */}
                                {!data.units.length && (
                                    <>
                                        <option value="Adet">Adet</option>
                                        <option value="Kg">Kg</option>
                                    </>
                                )}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">Talep Eden *</label>
                            <input
                                placeholder="ÖRN: AHMET USTA"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                onChange={e => setRequester(e.target.value.toLocaleUpperCase('tr-TR'))}
                                value={requester}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">Aciliyet</label>
                            <select
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onChange={e => setUrgency(e.target.value as any)}
                                value={urgency}
                            >
                                <option value="LOW">Düşük</option>
                                <option value="MEDIUM">Normal</option>
                                <option value="HIGH">ACİL</option>
                            </select>
                        </div>
                    </div>
                    <textarea
                        placeholder="Varsa notlar (Marka tercihi, kullanım yeri vb.)"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4 uppercase"
                        rows={2}
                        onChange={e => setNotes(e.target.value.toLocaleUpperCase('tr-TR'))}
                        value={notes}
                    ></textarea>
                    <div className="flex justify-end gap-2">
                        <button onClick={resetForm} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">İptal</button>
                        <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Kaydet</button>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
                            <tr>
                                <th className="p-4 font-medium">{t('common.status')}</th>
                                <th className="p-4 font-medium">{t('common.costCenter')}</th>
                                <th className="p-4 font-medium">{t('common.product')}</th>
                                <th className="p-4 font-medium text-center bg-blue-50/50 text-blue-800">{t('requests.requested')}</th>
                                <th className="p-4 font-medium text-center bg-green-50/50 text-green-800">{t('requests.received')}</th>
                                <th className="p-4 font-medium text-center bg-orange-50/50 text-orange-800">{t('requests.remaining')}</th>
                                <th className="p-4 font-medium">{t('common.requester')}</th>
                                <th className="p-4 font-medium">{t('common.date')}</th>
                                <th className="p-4 font-medium text-center">{t('common.edit')} / {t('common.delete')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {(!filteredRequests || filteredRequests.length === 0) ? (
                                <tr>
                                    <td colSpan={9} className="p-8 text-center text-slate-400">
                                        {t('common.noData')}
                                    </td>
                                </tr>
                            ) : (
                                filteredRequests.map(req => {
                                    // Masraf Merkezi ID'den ismini bulma
                                    const costCenter = data.costCenters.find(c => c.id === req.costCenterId);

                                    // Ürün ID'den ismini bulma (SENKRONİZASYON BURADA SAĞLANIYOR)
                                    const product = data.products.find(p => p.id === req.productId);
                                    const displayName = product ? product.name : (req.productName + ' (Silinmiş Stok)');
                                    const displayCode = product ? product.code : '-';

                                    // GELEN / KALAN MİKTAR HESAPLAMA (ID ile Eşleşen Giriş Hareketleri)
                                    const receivedAmount = data.transactions
                                        .filter(t => t.type === TransactionType.IN && t.requestId === req.id)
                                        .reduce((sum, t) => sum + t.quantity, 0);

                                    const remainingAmount = Math.max(0, req.quantity - receivedAmount);
                                    const progressPercent = Math.min(100, (receivedAmount / req.quantity) * 100);

                                    return (
                                        <tr key={req.id} className="hover:bg-slate-50 group">
                                            <td className="p-4">
                                                <div className="flex flex-col gap-1">
                                                    {getStatusBadge(req.status)}
                                                    {req.urgency === 'HIGH' && getUrgencyBadge('HIGH')}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                                                    <Tractor size={14} className="text-slate-400" />
                                                    {costCenter ? costCenter.name : <span className="text-red-400 italic">Bilinmiyor</span>}
                                                </div>
                                            </td>
                                            <td className="p-4 font-medium text-slate-800">
                                                <div>{displayName}</div>
                                                <div className="text-xs font-mono text-slate-500 mt-0.5">{displayCode}</div>
                                                {req.notes && <div className="text-xs text-slate-400 mt-1 truncate max-w-xs">{req.notes}</div>}
                                            </td>

                                            {/* İstenen */}
                                            <td className="p-4 text-center font-bold text-blue-600 bg-blue-50/30">
                                                {req.quantity} {req.unit}
                                            </td>

                                            {/* Gelen */}
                                            <td className="p-4 text-center font-bold text-green-600 bg-green-50/30">
                                                {receivedAmount > 0 ? receivedAmount : '-'}
                                            </td>

                                            {/* Kalan */}
                                            <td className="p-4 text-center font-bold text-orange-600 bg-orange-50/30">
                                                {remainingAmount > 0 ? remainingAmount : <span className="text-green-500 text-xs">TAMAMLANDI</span>}
                                                {remainingAmount > 0 && (
                                                    <div className="w-full bg-orange-100 h-1.5 rounded-full mt-1 overflow-hidden">
                                                        <div className="bg-green-500 h-full" style={{ width: `${progressPercent}%` }}></div>
                                                    </div>
                                                )}
                                            </td>

                                            <td className="p-4 text-slate-600">
                                                {req.requester}
                                            </td>
                                            <td className="p-4 text-slate-500 text-xs">
                                                {new Date(req.date).toLocaleDateString('tr-TR')}
                                            </td>
                                            <td className="p-4 text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    {req.status === RequestStatus.PENDING && (
                                                        <>
                                                            <button
                                                                onClick={() => handleStatusChange(req.id, RequestStatus.APPROVED)}
                                                                className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                                                title="Onayla"
                                                            >
                                                                <CheckCircle size={18} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleStatusChange(req.id, RequestStatus.REJECTED)}
                                                                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                title="Reddet"
                                                            >
                                                                <XCircle size={18} />
                                                            </button>
                                                        </>
                                                    )}
                                                    {req.status === RequestStatus.APPROVED && remainingAmount === 0 && (
                                                        <button
                                                            onClick={() => handleStatusChange(req.id, RequestStatus.COMPLETED)}
                                                            className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                                        >
                                                            Arşive Kaldır
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => exportRequestsPDF(data, [req], t, `Talep_Detay_${req.requester}`)}
                                                        className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title={t('requests.exportPdf')}
                                                    >
                                                        <FileDown size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => startEdit(req)}
                                                        className="p-1.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Düzenle"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(req.id)}
                                                        className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        title="Sil"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Modal */}
            {editingRequest && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white p-6 rounded-xl shadow-lg w-full max-w-md animate-fade-in">
                        <h3 className="font-bold text-lg mb-4 text-slate-800">Talebi Düzenle</h3>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Miktar</label>
                                <input
                                    type="number"
                                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editForm.quantity}
                                    onChange={e => setEditForm({ ...editForm, quantity: Number(e.target.value) })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Talep Eden</label>
                                <input
                                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                    value={editForm.requester}
                                    onChange={e => setEditForm({ ...editForm, requester: e.target.value.toLocaleUpperCase('tr-TR') })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Aciliyet</label>
                                <select
                                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={editForm.urgency}
                                    onChange={e => setEditForm({ ...editForm, urgency: e.target.value as any })}
                                >
                                    <option value="LOW">Düşük</option>
                                    <option value="MEDIUM">Normal</option>
                                    <option value="HIGH">ACİL</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-500 mb-1">Notlar</label>
                                <textarea
                                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                                    rows={3}
                                    value={editForm.notes || ''}
                                    onChange={e => setEditForm({ ...editForm, notes: e.target.value.toLocaleUpperCase('tr-TR') })}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 mt-6">
                            <button
                                onClick={() => setEditingRequest(null)}
                                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                İptal
                            </button>
                            <button
                                onClick={saveEdit}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                            >
                                Kaydet
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isBulkMode && (
                <RequestsBulk
                    data={data}
                    onUpdate={onUpdate}
                    onClose={() => setIsBulkMode(false)}
                />
            )}
        </div>
    );
};
