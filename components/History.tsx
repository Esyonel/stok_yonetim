
import React, { useState } from 'react';
import { AppData, TransactionType } from '../types';
import { ArrowDownToLine, ArrowUpFromLine, Search, Filter, Calendar } from 'lucide-react';

interface HistoryProps {
  data: AppData;
}

export const History: React.FC<HistoryProps> = ({ data }) => {
  const [filterType, setFilterType] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTransactions = data.transactions
    .filter(t => {
      // Type Filter
      if (filterType === 'IN' && t.type !== TransactionType.IN) return false;
      if (filterType === 'OUT' && t.type !== TransactionType.OUT) return false;
      
      // Search Filter
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const product = data.products.find(p => p.id === t.productId);
        const supplier = data.suppliers.find(s => s.id === t.supplierId);
        const costCenter = data.costCenters.find(c => c.id === t.costCenterId);
        const requester = t.requester || '';
        const receiver = t.receiver || '';
        
        return (
          (t.documentNo && t.documentNo.toLowerCase().includes(term)) ||
          (product && (product.name.toLowerCase().includes(term) || product.code.toLowerCase().includes(term))) ||
          (supplier && supplier.name.toLowerCase().includes(term)) ||
          (costCenter && costCenter.name.toLowerCase().includes(term)) ||
          (requester.toLowerCase().includes(term)) ||
          (receiver.toLowerCase().includes(term))
        );
      }
      
      return true;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">İşlem Geçmişi</h2>
          <p className="text-slate-500">Tüm stok giriş ve çıkış hareketlerini, maliyet ve tutar detaylarıyla görüntüleyin.</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-lg w-full md:w-auto">
          <button
            onClick={() => setFilterType('ALL')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-md text-sm font-medium transition-colors ${filterType === 'ALL' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Tümü
          </button>
          <button
            onClick={() => setFilterType('IN')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${filterType === 'IN' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-blue-600'}`}
          >
            <ArrowDownToLine size={16} />
            Girişler
          </button>
          <button
            onClick={() => setFilterType('OUT')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${filterType === 'OUT' ? 'bg-white text-orange-700 shadow-sm' : 'text-slate-500 hover:text-orange-600'}`}
          >
            <ArrowUpFromLine size={16} />
            Çıkışlar
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="BELGE, KOD, ÜRÜN, KİŞİ..."
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-900 uppercase"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.toLocaleUpperCase('tr-TR'))}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-100">
              <tr>
                <th className="p-4">Tarih</th>
                <th className="p-4">Tür</th>
                <th className="p-4">Belge No</th>
                <th className="p-4">Stok Kodu</th>
                <th className="p-4">Stok Adı</th>
                <th className="p-4 text-right">Miktar</th>
                <th className="p-4 text-center">Birim</th>
                <th className="p-4 text-right">Birim Fiyat</th>
                <th className="p-4 text-right">Tutar</th>
                <th className="p-4">Kaynak / Hedef</th>
                <th className="p-4">Talep Eden / İlgili</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <Filter size={32} className="opacity-20" />
                      <p>Kriterlere uygun kayıt bulunamadı.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map(t => {
                  const product = data.products.find(p => p.id === t.productId);
                  const unit = data.units.find(u => u.id === product?.unitId)?.name;
                  const supplier = data.suppliers.find(s => s.id === t.supplierId);
                  const costCenter = data.costCenters.find(c => c.id === t.costCenterId);
                  
                  const isStockIn = t.type === TransactionType.IN;
                  const entityName = isStockIn ? supplier?.name : costCenter?.name;
                  
                  const price = t.price || product?.purchasePrice || 0;
                  const total = t.quantity * price;

                  return (
                    <tr key={t.id} className="hover:bg-slate-50 group">
                      <td className="p-4 text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-slate-400" />
                          {new Date(t.date).toLocaleDateString('tr-TR')}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${isStockIn ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'}`}>
                          {isStockIn ? <ArrowDownToLine size={12}/> : <ArrowUpFromLine size={12}/>}
                          {isStockIn ? 'Giriş' : 'Çıkış'}
                        </span>
                      </td>
                      <td className="p-4 text-slate-600 font-mono text-xs">
                        {t.documentNo || '-'}
                      </td>
                       <td className="p-4 font-mono text-slate-600 text-xs">
                        {product?.code}
                      </td>
                      <td className="p-4 font-medium text-slate-800">
                        {product?.name || <span className="text-red-400 italic">Silinmiş Ürün</span>}
                      </td>
                      <td className={`p-4 text-right font-bold ${isStockIn ? 'text-green-600' : 'text-red-600'}`}>
                        {isStockIn ? '+' : '-'}{t.quantity}
                      </td>
                      <td className="p-4 text-center text-xs text-slate-600">
                          {unit}
                      </td>
                      <td className="p-4 text-right text-slate-600">
                          {price.toLocaleString('tr-TR', {minimumFractionDigits: 2})}
                      </td>
                      <td className="p-4 text-right font-medium text-slate-800">
                          {total.toLocaleString('tr-TR', {minimumFractionDigits: 2})}
                      </td>
                      <td className="p-4">
                        <div className="text-slate-800 text-sm font-medium">{entityName || '-'}</div>
                      </td>
                      <td className="p-4 text-slate-600 font-medium">
                        {t.requester || '-'}
                        {t.receiver && (
                            <div className="text-xs text-slate-400 mt-0.5">
                                Teslim Alan: {t.receiver}
                            </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
