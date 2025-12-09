
import React, { useState, useRef, useEffect } from 'react';
import { AppData, Product, TransactionType, CostCenter } from '../types';
import { Edit2, Trash2, Plus, Search, AlertCircle, History, X, ArrowDownToLine, ArrowUpFromLine, Lock, Save, ShoppingCart } from 'lucide-react';
import { StorageService } from '../services/storage';
import { StocksBulk } from './StocksBulk';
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
  salePrice: number;
}

interface StocksProps {
  data: AppData;
  onUpdate: () => void;
}

export const Stocks: React.FC<StocksProps> = ({ data, onUpdate }) => {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkMode, setIsBulkMode] = useState(false); // Çoklu ekleme modu
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null); // State for history modal

  // Form State
  const [formData, setFormData] = useState<Partial<Product>>({});

  // Bulk Mode States
  const [basket, setBasket] = useState<BasketProduct[]>([]);
  const [bulkFormData, setBulkFormData] = useState<Partial<BasketProduct>>({});
  const searchRef = useRef<HTMLDivElement>(null);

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

  // Yardımcı Fonksiyon: Benzersiz Kod Üretici (Standart STK-XXXX)
  const generateUniqueCode = (existingProducts: Product[]): string => {
    let isUnique = false;
    let newCode = '';

    while (!isUnique) {
      // Örn: STK-482912
      const randomNum = Math.floor(100000 + Math.random() * 900000);
      newCode = `STK-${randomNum}`;

      // Çakışma kontrolü
      const exists = existingProducts.some(p => p.code === newCode);
      if (!exists) {
        isUnique = true;
      }
    }
    return newCode;
  };

  const handleSave = async () => {
    const newProduct: Product = {
      id: editingProduct ? editingProduct.id : StorageService.generateId(),
      code: formData.code || generateUniqueCode(data.products), // Kod yoksa (hacklenirse) yine üret
      name: formData.name || '',
      categoryId: formData.categoryId || data.costCenters[0]?.id || '', // Artık CostCenter ID kullanıyoruz
      unitId: formData.unitId || data.units[0]?.id || '',
      supplierId: formData.supplierId || '', // Tedarikçi ID'si kaydediliyor
      currentStock: formData.currentStock || 0,
      minStockLevel: formData.minStockLevel || 0,
      purchasePrice: formData.purchasePrice || 0,
      salePrice: 0,
    };

    const updatedProducts = editingProduct
      ? data.products.map(p => p.id === editingProduct.id ? newProduct : p)
      : [...data.products, newProduct];

    await StorageService.save({ ...data, products: updatedProducts });
    onUpdate();
    setIsModalOpen(false);
    setEditingProduct(null);
    setFormData({});
  };

  const handleDelete = async (id: string) => {
    if (window.confirm(t('stocks.deleteConfirm'))) {
      const updatedProducts = data.products.filter(p => p.id !== id);
      await StorageService.save({ ...data, products: updatedProducts });
      onUpdate();
    }
  };

  const handleDeleteAll = async () => {
    if (data.products.length === 0) return;

    if (window.confirm(t('stocks.deleteConfirm'))) {
      await StorageService.save({ ...data, products: [] });
      onUpdate();
    }
  };

  const openModal = (product?: Product) => {
    setEditingProduct(product || null);

    if (product) {
      // Düzenleme Modu
      setFormData(product);
    } else {
      // Yeni Ekleme Modu - Otomatik Kod Üret
      const autoCode = generateUniqueCode(data.products);
      setFormData({
        code: autoCode,
        categoryId: data.costCenters[0]?.id, // Default first cost center
        unitId: data.units[0]?.id,
        supplierId: '',
      });
    }
    setIsModalOpen(true);
  };

  const filteredProducts = data.products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder={t('common.search')}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900 uppercase"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'))}
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end">
          {data.products.length > 0 && (
            <button
              onClick={handleDeleteAll}
              className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-lg hover:bg-red-100 transition-colors"
            >
              <Trash2 size={20} />
              <span className="hidden sm:inline">{t('common.deleteAll')}</span>
            </button>
          )}

          <button
            onClick={() => setIsBulkMode(true)}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
          >
            <ShoppingCart size={20} />
            <span className="hidden sm:inline">{t('common.bulkAdd')}</span>
          </button>

          <button
            onClick={() => openModal()}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={20} />
            {t('common.newProduct')}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500">
              <tr>
                <th className="p-4 font-medium text-slate-700">{t('common.stockCode')}</th>
                <th className="p-4 font-medium">{t('common.stockName')}</th>
                <th className="p-4 font-medium">{t('common.category')}</th>
                <th className="p-4 font-medium text-right">{t('common.stock')}</th>
                <th className="p-4 font-medium text-right">{t('common.price')}</th>
                <th className="p-4 font-medium text-center">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    {t('common.noData')}
                  </td>
                </tr>
              ) : (
                filteredProducts.map(product => {
                  const isLowStock = product.currentStock <= product.minStockLevel;

                  // Find Cost Center Name
                  const costCenter = data.costCenters.find(c => c.id === product.categoryId);
                  const categoryName = costCenter ? costCenter.name : '-';

                  const unit = data.units.find(u => u.id === product.unitId)?.name || '';

                  return (
                    <tr key={product.id} className="hover:bg-slate-50">
                      <td className="p-4 font-bold text-slate-700 font-mono">{product.code}</td>
                      <td className="p-4 font-medium text-slate-800 flex items-center gap-2">
                        {product.name}
                        {isLowStock && (
                          <span className="text-red-500" title={t('stocks.criticalStock')}>
                            <AlertCircle size={16} />
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-slate-600">
                        <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs truncate max-w-[150px] inline-block" title={costCenter ? getHierarchyPath(costCenter) : ''}>
                          {categoryName}
                        </span>
                      </td>
                      <td className={`p-4 text-right font-bold ${isLowStock ? 'text-red-600' : 'text-slate-700'}`}>
                        {product.currentStock} {unit}
                      </td>
                      <td className="p-4 text-right text-slate-600">
                        {product.purchasePrice.toFixed(2)} {data.settings.currency}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setHistoryProduct(product)}
                            className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                            title={t('stocks.history')}
                          >
                            <History size={18} />
                          </button>
                          <button
                            onClick={() => openModal(product)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title={t('stocks.edit')}
                          >
                            <Edit2 size={18} />
                          </button>
                          <button
                            onClick={() => handleDelete(product.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title={t('stocks.delete')}
                          >
                            <Trash2 size={18} />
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
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-800">
                {editingProduct ? t('common.editProduct') : t('common.newProduct')}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700 flex items-center gap-1">
                  {t('common.stockCode')} ({t('common.auto')}) <Lock size={12} className="text-slate-400" />
                </label>
                <input
                  type="text"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-slate-100 text-slate-600 font-bold font-mono cursor-not-allowed focus:outline-none"
                  value={formData.code || ''}
                  readOnly
                  title={t('stocks.autoGenerated')}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.stockName')}</label>
                <input
                  type="text"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900 uppercase"
                  value={formData.name || ''}
                  onChange={e => setFormData({ ...formData, name: e.target.value.toLocaleUpperCase('tr-TR') })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.category')}</label>
                <SearchableSelect
                  options={data.costCenters
                    .sort((a, b) => getHierarchyPath(a).localeCompare(getHierarchyPath(b)))
                    .map(cc => ({ value: cc.id, label: getHierarchyPath(cc) }))}
                  value={formData.categoryId || ''}
                  onChange={(val) => setFormData({ ...formData, categoryId: val })}
                  placeholder={t('stocks.selectCategory')}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.unit')}</label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                  value={formData.unitId || ''}
                  onChange={e => setFormData({ ...formData, unitId: e.target.value })}
                >
                  {data.units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.supplier')}</label>
                <select
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                  value={formData.supplierId || ''}
                  onChange={e => setFormData({ ...formData, supplierId: e.target.value })}
                >
                  <option value="">{t('stocks.selectSupplier')}</option>
                  {data.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.minStock')}</label>
                <input
                  type="number"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                  value={formData.minStockLevel || 0}
                  onChange={e => setFormData({ ...formData, minStockLevel: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">{t('common.price')}</label>
                <input
                  type="number"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900"
                  value={formData.purchasePrice || 0}
                  onChange={e => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-end gap-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-slate-700 font-medium hover:bg-slate-200 rounded-lg transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HISTORY MODAL */}
      {historyProduct && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <History size={20} className="text-slate-500" />
                  {t('common.stockHistory')}
                </h3>
                <p className="text-slate-500 text-sm font-mono mt-1">{historyProduct.code} - {historyProduct.name}</p>
              </div>
              <button onClick={() => setHistoryProduct(null)} className="text-slate-400 hover:text-slate-600">
                <X size={24} />
              </button>
            </div>

            {/* Content */}
            <div className="p-0 overflow-auto flex-1">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-100 sticky top-0">
                  <tr>
                    <th className="p-4">{t('common.date')}</th>
                    <th className="p-4">{t('common.type')}</th>
                    <th className="p-4 text-right">{t('common.quantity')}</th>
                    <th className="p-4">{t('common.documentNo')}</th>
                    <th className="p-4">{t('common.supplier')} / {t('common.costCenter')}</th>
                    <th className="p-4">{t('common.notes')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(() => {
                    const history = data.transactions
                      .filter(t => t.productId === historyProduct.id)
                      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

                    if (history.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-slate-400">
                            {t('common.noHistory')}
                          </td>
                        </tr>
                      )
                    }

                    return history.map(t => {
                      const isIn = t.type === TransactionType.IN;
                      const entityName = isIn
                        ? data.suppliers.find(s => s.id === t.supplierId)?.name
                        : data.costCenters.find(c => c.id === t.costCenterId)?.name;

                      return (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="p-4 text-slate-600 whitespace-nowrap">
                            {new Date(t.date).toLocaleDateString('tr-TR')}
                            <div className="text-xs text-slate-400">{new Date(t.date).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</div>
                          </td>
                          <td className="p-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${isIn ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                              {isIn ? <ArrowDownToLine size={12} /> : <ArrowUpFromLine size={12} />}
                              {isIn ? t('common.incoming') : t('common.outgoing')}
                            </span>
                          </td>
                          <td className={`p-4 text-right font-bold ${isIn ? 'text-blue-600' : 'text-orange-600'}`}>
                            {isIn ? '+' : '-'}{t.quantity} {data.units.find(u => u.id === historyProduct.unitId)?.name}
                          </td>
                          <td className="p-4 text-slate-600 font-mono text-xs">{t.documentNo || '-'}</td>
                          <td className="p-4 text-slate-700">{entityName || '-'}</td>
                          <td className="p-4 text-slate-500 text-xs max-w-xs truncate">{t.notes || '-'}</td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-end">
              <button
                onClick={() => setHistoryProduct(null)}
                className="px-4 py-2 bg-white border border-slate-300 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {isBulkMode && (
        <StocksBulk
          data={data}
          onUpdate={onUpdate}
          onClose={() => setIsBulkMode(false)}
        />
      )}
    </div>
  );
};
