
import React, { useState, useEffect, useRef } from 'react';
import { AppData, Transaction, TransactionType, Product, CostCenter, RequestStatus } from '../types';
import { StorageService } from '../services/storage';
import {
    ArrowDownToLine,
    ArrowUpFromLine,
    Save,
    Plus,
    Trash2,
    Search,
    Building2,
    Edit2,
    Check,
    BellRing,
    FileText,
    Tractor,
    User,
    UserCheck,
    FileDown
} from 'lucide-react';
import { exportTransactionReceiptPDF } from '../utils/pdfExport';
import { useTranslation } from '../hooks/useTranslation';

interface TransactionsProps {
    type: TransactionType;
    data: AppData;
    onUpdate: () => void;
}

interface BasketItem {
    product: Product;
    quantity: number;
    price: number; // İşlem anındaki fiyat
    requester?: string;
    receiver?: string;
    requestId?: string;
}

export const Transactions: React.FC<TransactionsProps> = ({ type, data, onUpdate }) => {
    const { t } = useTranslation();
    // Form Header State
    const [documentNo, setDocumentNo] = useState('');
    const [notes, setNotes] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedCostCenter, setSelectedCostCenter] = useState('');
    const [selectedSupplier, setSelectedSupplier] = useState('');

    const [requesterName, setRequesterName] = useState(''); // Talep Eden
    const [receiverName, setReceiverName] = useState(''); // Teslim Alan (Yeni)

    // Basket & VAT State
    const [basket, setBasket] = useState<BasketItem[]>([]);
    const [vatRate, setVatRate] = useState<number>(20); // Default 20%

    // Search & Selection State
    const [productSearchTerm, setProductSearchTerm] = useState('');
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [quantity, setQuantity] = useState<string>('');
    const [unitPrice, setUnitPrice] = useState<string>(''); // Yeni: Birim Fiyat State
    const [associatedRequestId, setAssociatedRequestId] = useState<string | null>(null);
    const searchRef = useRef<HTMLDivElement>(null);

    const [successMsg, setSuccessMsg] = useState('');
    const [pendingRequestInfo, setPendingRequestInfo] = useState<string | null>(null);

    // Edit State
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [editForm, setEditForm] = useState<Partial<Transaction>>({});

    const isStockIn = type === TransactionType.IN;

    // Reset form when type changes
    useEffect(() => {
        setBasket([]);
        setDocumentNo('');
        setNotes('');
        setRequesterName('');
        setReceiverName('');
        setSelectedCostCenter('');
        setSelectedSupplier('');
        setVatRate(20);
        setSuccessMsg('');
        setQuantity('');
        setUnitPrice('');
        setSelectedProduct(null);
        setProductSearchTerm('');
    }, [type]);

    // Click outside to close search
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setIsSearchOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const filteredProducts = data.products.filter(p => {
        const term = productSearchTerm.toLowerCase();
        return p.name.toLowerCase().includes(term) || p.code.toLowerCase().includes(term);
    }).slice(0, 50);

    const handleSelectProduct = (product: Product) => {
        setSelectedProduct(product);
        setProductSearchTerm(product.name);

        // Fiyatı otomatik doldur (Alış veya Satış/Maliyet fiyatı)
        const defaultPrice = product.purchasePrice || 0;
        setUnitPrice(defaultPrice.toString());

        setIsSearchOpen(false);
        setAssociatedRequestId(null);
        setPendingRequestInfo(null);

        // HEM Giriş HEM Çıkış için talep kontrolü
        const pendingReq = data.requests.find(r =>
            r.productId === product.id &&
            (r.status === RequestStatus.PENDING || r.status === RequestStatus.APPROVED)
        );

        if (pendingReq) {
            const unitName = data.units.find(u => u.name === pendingReq.unit)?.name || pendingReq.unit;
            setPendingRequestInfo(`BEKLEYEN TALEP: ${pendingReq.requester} (${pendingReq.quantity} ${unitName})`);
            setAssociatedRequestId(pendingReq.id);

            // Eğer başlıkta talep eden boşsa, talebi açan kişiyi doldur
            if (!requesterName) setRequesterName(pendingReq.requester);
        }
    };

    const handleAddToBasket = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedProduct || !quantity || Number(quantity) <= 0) return;

        const price = Number(unitPrice) || 0;

        if (!isStockIn) {
            const currentInBasket = basket
                .filter(item => item.product.id === selectedProduct.id)
                .reduce((sum, item) => sum + item.quantity, 0);

            if (selectedProduct.currentStock < (currentInBasket + Number(quantity))) {
                alert(`${t('common.error')}: ${selectedProduct.name} - ${t('common.currentStock')}: ${selectedProduct.currentStock}`);
                return;
            }
        }

        setBasket([...basket, {
            product: selectedProduct,
            quantity: Number(quantity),
            price: price,
            requester: requesterName,
            receiver: receiverName,
            requestId: associatedRequestId || undefined
        }]);

        // Reset entry line
        setSelectedProduct(null);
        setProductSearchTerm('');
        setQuantity('');
        setUnitPrice('');
        setPendingRequestInfo(null);
        setAssociatedRequestId(null);
    };

    const handleRemoveFromBasket = (index: number) => {
        const newBasket = [...basket];
        newBasket.splice(index, 1);
        setBasket(newBasket);
    };

    const handleCompleteTransaction = async () => {
        if (basket.length === 0) {
            alert(t('transactions.basketEmpty'));
            return;
        }

        if (!isStockIn && !selectedCostCenter) {
            alert('Lütfen Masraf Merkezi seçiniz.');
            return;
        }

        if (isStockIn && !selectedSupplier) {
            alert('Lütfen tedarikçi seçiniz.');
            return;
        }

        const newTransactions: Transaction[] = [];
        let updatedProducts = [...data.products];
        let updatedRequests = [...data.requests];

        basket.forEach(item => {
            const transaction: Transaction = {
                id: StorageService.generateId(),
                productId: item.product.id,
                type: type,
                quantity: item.quantity,
                price: item.price,
                date: new Date(date).toISOString(),
                documentNo: documentNo,
                notes: notes,
                costCenterId: !isStockIn ? selectedCostCenter : undefined,
                supplierId: isStockIn ? selectedSupplier : undefined,
                requester: item.requester, // Talep Eden
                receiver: item.receiver,   // Teslim Alan
                requestId: item.requestId
            };
            newTransactions.push(transaction);

            updatedProducts = updatedProducts.map(p => {
                if (p.id === item.product.id) {
                    const updatedPrice = isStockIn ? item.price : p.purchasePrice;
                    return {
                        ...p,
                        currentStock: isStockIn
                            ? p.currentStock + item.quantity
                            : p.currentStock - item.quantity,
                        purchasePrice: updatedPrice
                    };
                }
                return p;
            });
        });

        try {
            await StorageService.save({
                ...data,
                products: updatedProducts,
                transactions: [...newTransactions, ...data.transactions],
                requests: updatedRequests
            });
            await onUpdate();

            setBasket([]);
            setDocumentNo('');
            setNotes('');
            setSuccessMsg(`${newTransactions.length} kayıt işlendi.`);
            setTimeout(() => setSuccessMsg(''), 3000);
            console.log('✅ İşlemler başarıyla kaydedildi');
        } catch (error) {
            console.error('❌ İşlem kaydetme hatası:', error);
            alert('İşlemler kaydedilemedi. Lütfen tekrar deneyin.');
        }
    };

    // --- HISTORY & EDIT LOGIC ---
    const handleDeleteTransaction = async (transaction: Transaction) => {
        if (!confirm(t('common.confirmDelete'))) return;

        const product = data.products.find(p => p.id === transaction.productId);
        let updatedProducts = [...data.products];

        if (product) {
            const newStock = transaction.type === TransactionType.IN
                ? product.currentStock - transaction.quantity
                : product.currentStock + transaction.quantity;
            updatedProducts = updatedProducts.map(p => p.id === product.id ? { ...p, currentStock: newStock } : p);
        }

        try {
            await StorageService.save({
                ...data,
                products: updatedProducts,
                transactions: data.transactions.filter(t => t.id !== transaction.id)
            });
            await onUpdate();
            console.log('✅ İşlem başarıyla silindi');
        } catch (error) {
            console.error('❌ İşlem silme hatası:', error);
            alert('İşlem silinemedi. Lütfen tekrar deneyin.');
        }
    };

    const startEditTransaction = (t: Transaction) => {
        setEditingTransaction(t);
        setEditForm({ ...t });
    };

    const saveEditTransaction = async () => {
        if (!editingTransaction || !editForm.quantity) return;
        const product = data.products.find(p => p.id === editingTransaction.productId);
        if (!product) return;

        let updatedProducts = [...data.products];
        const oldQty = editingTransaction.quantity;
        const newQty = Number(editForm.quantity);
        let newStock = product.currentStock;

        if (editingTransaction.type === TransactionType.IN) {
            newStock = newStock - oldQty + newQty;
        } else {
            newStock = newStock + oldQty - newQty;
        }

        if (newStock < 0) {
            alert('Stok eksiye düşemez.');
            return;
        }

        updatedProducts = updatedProducts.map(p => p.id === product.id ? { ...p, currentStock: newStock } : p);
        const updatedTransactions = data.transactions.map(t => t.id === editingTransaction.id ? {
            ...t,
            quantity: newQty,
            date: editForm.date!,
            documentNo: editForm.documentNo,
            notes: editForm.notes,
            costCenterId: editForm.costCenterId,
            supplierId: editForm.supplierId,
            requester: editForm.requester,
            receiver: editForm.receiver
        } : t);

        try {
            await StorageService.save({ ...data, products: updatedProducts, transactions: updatedTransactions });
            await onUpdate();
            setEditingTransaction(null);
            setEditForm({});
            console.log('✅ İşlem başarıyla güncellendi');
        } catch (error) {
            console.error('❌ İşlem güncelleme hatası:', error);
            alert('İşlem güncellenemedi. Lütfen tekrar deneyin.');
        }
    };

    const getHierarchyPath = (center: CostCenter): string => {
        const path = [center.name];
        let parentId = center.parentId;
        while (parentId) {
            const parent = data.costCenters.find(c => c.id === parentId);
            if (parent) {
                path.unshift(parent.name);
                parentId = parent.parentId;
            } else { break; }
        }
        return path.join(' > ');
    };

    const history = data.transactions
        .filter(t => t.type === type)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const basketTotal = basket.reduce((acc, item) => acc + (item.quantity * item.price), 0);
    const vatAmount = basketTotal * (vatRate / 100);
    const grandTotal = basketTotal + vatAmount;
    const entryTotal = (Number(quantity) || 0) * (Number(unitPrice) || 0);

    return (
        <div className="max-w-7xl mx-auto pb-12 space-y-8">

            {/* --- MASTER-DETAIL INVOICE FORM --- */}
            <div className="bg-slate-300 p-1.5 rounded shadow border border-slate-500">

                {/* 1. Header (Master) */}
                <div className="bg-slate-200 border border-slate-400 p-4 mb-2 grid grid-cols-1 lg:grid-cols-12 gap-4">

                    {/* Fiş Tipi & No */}
                    <div className="lg:col-span-3 space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.type')}</label>
                            <div className={`w-full border border-slate-400 p-2 font-bold text-sm flex items-center gap-2 shadow-sm ${isStockIn ? 'bg-blue-100 text-blue-900' : 'bg-orange-100 text-orange-900'}`}>
                                {isStockIn ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
                                {isStockIn ? `01 - ${t('transactions.stockInTitle')}` : `02 - ${t('transactions.stockOutTitle')}`}
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.documentNo')}</label>
                            <input
                                type="text"
                                value={documentNo}
                                onChange={e => setDocumentNo(e.target.value.toLocaleUpperCase('tr-TR'))}
                                className="w-full border border-slate-400 p-1.5 text-sm font-mono font-bold uppercase focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                            />
                        </div>
                    </div>

                    {/* Cari / Tarih / Kişiler */}
                    <div className="lg:col-span-5 space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-800 mb-1">
                                {isStockIn ? t('common.supplier') : t('common.costCenter')}
                            </label>
                            <div className="flex shadow-sm">
                                <div className="bg-slate-300 border border-r-0 border-slate-400 p-1.5 flex items-center justify-center w-10 text-slate-700">
                                    {isStockIn ? <Building2 size={16} /> : <Tractor size={16} />}
                                </div>
                                {isStockIn ? (
                                    <select
                                        className="w-full border border-slate-400 p-1.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                                        value={selectedSupplier}
                                        onChange={(e) => setSelectedSupplier(e.target.value)}
                                    >
                                        <option value="">{t('transactions.selectSupplier')}</option>
                                        {data.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                ) : (
                                    <select
                                        className="w-full border border-slate-400 p-1.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                                        value={selectedCostCenter}
                                        onChange={(e) => setSelectedCostCenter(e.target.value)}
                                    >
                                        <option value="">{t('transactions.selectCostCenter')}</option>
                                        {data.costCenters.sort((a, b) => getHierarchyPath(a).localeCompare(getHierarchyPath(b))).map(cc => (
                                            <option key={cc.id} value={cc.id}>{getHierarchyPath(cc)}</option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.date')}</label>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    className="w-full border border-slate-400 p-1.5 text-sm font-medium focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                />
                            </div>

                            {/* PERSONEL ALANLARI - GİRİŞ VE ÇIKIŞ İÇİN FARKLI */}
                            {isStockIn ? (
                                <div>
                                    <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.receiver')}</label>
                                    <div className="relative">
                                        <User size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={requesterName}
                                            onChange={e => setRequesterName(e.target.value.toLocaleUpperCase('tr-TR'))}
                                            className="w-full border border-slate-400 pl-7 pr-2 py-1.5 text-sm uppercase focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                        />
                                    </div>
                                </div>
                            ) : (
                                // ÇIKIŞ İÇİN İKİ ALAN: TALEP EDEN & TESLİM ALAN
                                <div className="col-span-1">
                                    <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.requester')}</label>
                                    <div className="relative">
                                        <User size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={requesterName}
                                            onChange={e => setRequesterName(e.target.value.toLocaleUpperCase('tr-TR'))}
                                            className="w-full border border-slate-400 pl-7 pr-2 py-1.5 text-sm uppercase focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                            placeholder="Talebi Açan"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* SADECE ÇIKIŞ İÇİN TESLİM ALAN ALANI (EKSTRA SATIR) */}
                        {!isStockIn && (
                            <div>
                                <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.receiver')}</label>
                                <div className="relative">
                                    <UserCheck size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={receiverName}
                                        onChange={e => setReceiverName(e.target.value.toLocaleUpperCase('tr-TR'))}
                                        className="w-full border border-slate-400 pl-7 pr-2 py-1.5 text-sm uppercase focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                        placeholder="Malzemeyi Alan Kişi"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Açıklama */}
                    <div className="lg:col-span-4 space-y-3">
                        <div className="h-full flex flex-col">
                            <label className="block text-xs font-bold text-slate-800 mb-1">{t('common.notes')}</label>
                            <textarea
                                rows={isStockIn ? 4 : 6}
                                value={notes}
                                onChange={e => setNotes(e.target.value.toLocaleUpperCase('tr-TR'))}
                                className="w-full flex-1 border border-slate-400 p-2 text-sm uppercase resize-none focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                            ></textarea>
                        </div>
                    </div>
                </div>

                {/* 2. Entry Line (Add to Basket) */}
                <form onSubmit={handleAddToBasket} className="bg-blue-100 border border-blue-300 p-2 mb-2 shadow-sm relative z-20">
                    <div className="grid grid-cols-12 gap-2 mb-1 text-[10px] font-bold text-blue-800 uppercase tracking-wide">
                        <div className="col-span-4">{t('common.stockCode')} / {t('common.stockName')}</div>
                        <div className="col-span-2">{t('common.quantity')}</div>
                        <div className="col-span-1">{t('common.unit')}</div>
                        <div className="col-span-2">{t('common.price')}</div>
                        <div className="col-span-2">{t('common.total')}</div>
                        <div className="col-span-1"></div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center" ref={searchRef}>
                        <div className="col-span-4 relative">
                            <div className="relative">
                                <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    className="w-full border border-slate-400 pl-7 pr-2 py-1.5 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none uppercase placeholder:font-normal bg-white shadow-sm"
                                    placeholder={t('common.search')}
                                    value={productSearchTerm}
                                    onChange={(e) => {
                                        setProductSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'));
                                        setIsSearchOpen(true);
                                        setSelectedProduct(null);
                                    }}
                                    onFocus={() => setIsSearchOpen(true)}
                                />
                            </div>
                            {isSearchOpen && productSearchTerm.length > 0 && (
                                <div className="absolute left-0 top-full mt-1 w-[400px] bg-white border border-slate-400 shadow-2xl max-h-60 overflow-y-auto z-50">
                                    {filteredProducts.map(p => (
                                        <div
                                            key={p.id}
                                            onClick={() => handleSelectProduct(p)}
                                            className="px-3 py-2 hover:bg-blue-100 cursor-pointer border-b border-slate-100 text-sm flex justify-between items-center"
                                        >
                                            <div>
                                                <div className="font-bold text-slate-900">{p.name}</div>
                                                <div className="text-xs font-mono text-slate-500">{p.code}</div>
                                            </div>
                                            <div className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded font-medium">
                                                {p.currentStock} {data.units.find(u => u.id === p.unitId)?.name}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="col-span-2">
                            <input
                                type="number"
                                step="any"
                                placeholder="0"
                                className="w-full border border-slate-400 px-2 py-1.5 text-sm font-bold text-right focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                value={quantity}
                                onChange={e => setQuantity(e.target.value)}
                            />
                        </div>

                        <div className="col-span-1">
                            <div className="w-full bg-white border border-slate-400 py-1.5 px-1 text-xs text-center font-bold text-slate-700 h-[34px] flex items-center justify-center shadow-sm truncate">
                                {selectedProduct ? data.units.find(u => u.id === selectedProduct.unitId)?.name : '-'}
                            </div>
                        </div>

                        <div className="col-span-2">
                            <input
                                type="number"
                                step="any"
                                className="w-full border border-slate-400 px-2 py-1.5 text-sm font-bold text-right focus:ring-2 focus:ring-blue-600 outline-none bg-white text-slate-900 shadow-sm"
                                value={unitPrice}
                                onChange={e => setUnitPrice(e.target.value)}
                            />
                        </div>

                        <div className="col-span-2">
                            <div className="w-full bg-slate-100 border border-slate-400 px-2 py-1.5 text-sm font-bold text-right text-slate-600 h-[34px] flex items-center justify-end shadow-sm">
                                {entryTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                            </div>
                        </div>

                        <div className="col-span-1">
                            <button
                                type="submit"
                                disabled={!selectedProduct}
                                className="w-full h-[34px] bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 disabled:opacity-50 flex items-center justify-center gap-1 uppercase shadow-sm"
                            >
                                <Plus size={16} /> {t('common.add')}
                            </button>
                        </div>
                    </div>
                </form>

                {pendingRequestInfo && (
                    <div className="bg-amber-100 border border-amber-300 text-amber-900 px-3 py-2 mb-2 text-sm font-bold flex items-center gap-2 shadow-sm">
                        <BellRing size={16} /> {pendingRequestInfo}
                    </div>
                )}
                {successMsg && (
                    <div className="bg-green-100 border border-green-300 text-green-900 px-3 py-2 mb-2 text-sm font-bold flex items-center gap-2 shadow-sm">
                        <Check size={16} /> {successMsg}
                    </div>
                )}

                {/* 3. Grid (Basket) */}
                <div className="bg-white border border-slate-400 min-h-[250px] flex flex-col">
                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-200 text-slate-800 text-xs uppercase font-bold border-b border-slate-400">
                                <tr>
                                    <th className="p-2 border-r border-slate-300 w-10 text-center">#</th>
                                    <th className="p-2 border-r border-slate-300 w-32">{t('common.stockCode')}</th>
                                    <th className="p-2 border-r border-slate-300">{t('common.stockName')}</th>
                                    <th className="p-2 border-r border-slate-300 w-24 text-right">{t('common.quantity')}</th>
                                    <th className="p-2 border-r border-slate-300 w-20 text-center">{t('common.unit')}</th>
                                    <th className="p-2 border-r border-slate-300 w-32 text-right">{t('common.price')}</th>
                                    <th className="p-2 border-r border-slate-300 w-32 text-right">{t('common.total')}</th>
                                    <th className="p-2 w-10 text-center"></th>
                                </tr>
                            </thead>
                            <tbody className="text-sm text-slate-900">
                                {basket.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="p-8 text-center text-slate-400 italic">{t('transactions.basketEmpty')}</td>
                                    </tr>
                                ) : (
                                    basket.map((item, idx) => {
                                        const unitName = data.units.find(u => u.id === item.product.unitId)?.name;
                                        const total = item.quantity * item.price;
                                        return (
                                            <tr key={idx} className="even:bg-slate-50 hover:bg-blue-50 border-b border-slate-200 last:border-0">
                                                <td className="p-2 border-r border-slate-200 text-center text-xs text-slate-500">{idx + 1}</td>
                                                <td className="p-2 border-r border-slate-200 font-mono text-xs text-slate-700">{item.product.code}</td>
                                                <td className="p-2 border-r border-slate-200 font-semibold text-slate-900">{item.product.name}</td>
                                                <td className="p-2 border-r border-slate-200 text-right font-bold text-slate-900">{item.quantity}</td>
                                                <td className="p-2 border-r border-slate-200 text-center text-xs">{unitName}</td>
                                                <td className="p-2 border-r border-slate-200 text-right text-slate-700">
                                                    {item.price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-2 border-r border-slate-200 text-right font-medium">
                                                    {total.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-2 text-center">
                                                    <button onClick={() => handleRemoveFromBasket(idx)} className="text-slate-400 hover:text-red-600">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="bg-slate-100 border-t border-slate-400 p-3 flex justify-end items-center gap-6">
                        <div className="text-right">
                            <div className="text-xs font-bold text-slate-500 uppercase">{t('common.subTotal')}</div>
                            <div className="text-sm font-bold text-slate-900">{basketTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}</div>
                        </div>
                        <div className="text-right">
                            <div className="text-xs font-bold text-slate-500 uppercase flex items-center justify-end gap-1">
                                {t('common.vat')} (%
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    className="w-10 p-0 h-5 text-xs text-center bg-white border border-slate-300 rounded focus:ring-1 focus:ring-blue-500"
                                    value={vatRate}
                                    onChange={e => setVatRate(Number(e.target.value))}
                                />
                                )
                            </div>
                            <div className="text-sm font-bold text-slate-900">{vatAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}</div>
                        </div>
                        <div className="bg-slate-900 text-white px-4 py-2 rounded-sm text-right min-w-[150px] shadow-md">
                            <div className="text-[10px] opacity-70 uppercase">{t('common.grandTotal')}</div>
                            <div className="text-lg font-bold">{grandTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {data.settings.currency}</div>
                        </div>
                        <button
                            onClick={() => exportTransactionReceiptPDF(data, basket, {
                                type,
                                documentNo,
                                date,
                                requester: requesterName,
                                receiver: receiverName,
                                entityName: isStockIn
                                    ? data.suppliers.find(s => s.id === selectedSupplier)?.name || ''
                                    : getHierarchyPath(data.costCenters.find(c => c.id === selectedCostCenter)!),
                                notes
                            }, t)}
                            disabled={basket.length === 0}
                            className={`px-4 py-3 text-white font-bold shadow-md uppercase flex items-center gap-2 rounded-sm ${basket.length === 0 ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-600 hover:bg-slate-700'}`}
                        >
                            <FileDown size={18} />
                            {t('common.pdfReceipt')}
                        </button>
                        <button
                            onClick={handleCompleteTransaction}
                            disabled={basket.length === 0}
                            className={`px-6 py-3 text-white font-bold shadow-md uppercase flex items-center gap-2 rounded-sm ${basket.length === 0 ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-700 hover:bg-blue-800'}`}
                        >
                            <Save size={18} />
                            {isStockIn ? t('transactions.saveIn') : t('transactions.saveOut')}
                        </button>
                    </div>
                </div>
            </div>

            {/* --- HISTORY SECTION --- */}
            <div className="border-t border-slate-300 pt-8">
                <h3 className="text-lg font-bold text-slate-700 mb-4 flex items-center gap-2">
                    <FileText size={20} className="text-slate-400" />
                    {t('dashboard.lastTransactions')}
                </h3>
                <div className="bg-white border border-slate-300 overflow-hidden rounded-sm shadow-sm">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                            <tr>
                                <th className="p-3">{t('common.date')}</th>
                                <th className="p-3">{t('common.documentNo')}</th>
                                <th className="p-3">{t('common.stockCode')}</th>
                                <th className="p-3">{t('common.stockName')}</th>
                                <th className="p-3 text-right">{t('common.quantity')}</th>
                                <th className="p-3 text-center">{t('common.unit')}</th>
                                <th className="p-3 text-right">{t('common.price')}</th>
                                <th className="p-3 text-right">{t('common.total')}</th>
                                <th className="p-3">{t('common.supplier')} / {t('common.costCenter')}</th>
                                <th className="p-3 text-center">{t('common.edit')} / {t('common.delete')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {history.slice(0, 10).map(t => {
                                const product = data.products.find(p => p.id === t.productId);
                                const unit = data.units.find(u => u.id === product?.unitId)?.name;
                                const entityName = isStockIn
                                    ? data.suppliers.find(s => s.id === t.supplierId)?.name
                                    : data.costCenters.find(c => c.id === t.costCenterId)?.name;

                                const price = t.price || product?.purchasePrice || 0;
                                const total = t.quantity * price;

                                return (
                                    <tr key={t.id} className="hover:bg-slate-50">
                                        <td className="p-3 text-slate-700 font-medium whitespace-nowrap">{new Date(t.date).toLocaleDateString('tr-TR')}</td>
                                        <td className="p-3 font-mono text-xs text-slate-600">{t.documentNo || '-'}</td>
                                        <td className="p-3 font-mono text-xs text-slate-600">{product?.code}</td>
                                        <td className="p-3 font-bold text-slate-800">{product?.name}</td>
                                        <td className={`p-3 text-right font-bold ${isStockIn ? 'text-blue-700' : 'text-orange-700'}`}>
                                            {t.quantity}
                                        </td>
                                        <td className="p-3 text-center text-xs text-slate-600">{unit}</td>
                                        <td className="p-3 text-right text-slate-600">
                                            {price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="p-3 text-right font-medium text-slate-800">
                                            {total.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="p-3 text-xs text-slate-600">{entityName}</td>
                                        <td className="p-3 text-center flex justify-center gap-2">
                                            <button onClick={() => startEditTransaction(t)} className="text-blue-600 hover:bg-blue-100 p-1 rounded"><Edit2 size={14} /></button>
                                            <button onClick={() => handleDeleteTransaction(t)} className="text-red-600 hover:bg-red-100 p-1 rounded"><Trash2 size={14} /></button>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Modal */}
            {editingTransaction && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white p-6 rounded shadow-lg w-96">
                        <h3 className="font-bold mb-4 text-slate-900">Miktar Düzenle</h3>
                        <input
                            type="number"
                            className="w-full border border-slate-300 p-2 mb-4 bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none rounded"
                            value={editForm.quantity || ''}
                            onChange={e => setEditForm({ ...editForm, quantity: Number(e.target.value) })}
                        />
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setEditingTransaction(null)} className="px-3 py-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300">İptal</button>
                            <button onClick={saveEditTransaction} className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700">Kaydet</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
