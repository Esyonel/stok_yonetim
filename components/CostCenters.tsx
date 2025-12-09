
import React, { useState, useMemo, useEffect } from 'react';
import { AppData, CostCenter, CostCenterType, TransactionType } from '../types';
import { StorageService } from '../services/storage';
import {
  Plus,
  Trash2,
  Activity,
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  PieChart,
  Wallet,
  X,
  Edit2,
  Settings,
  Box,
  Tags
} from 'lucide-react';
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { useTranslation } from '../hooks/useTranslation';

interface CostCentersProps {
  data: AppData;
  onUpdate: () => void;
}

// Recursive Tree Item Component
const CostCenterTreeItem = ({
  item,
  level,
  data,
  expandedIds,
  toggleExpand,
  selectedId,
  onSelect,
  onAddChild,
  onEdit,
  onDelete
}: {
  item: CostCenter;
  level: number;
  data: AppData;
  expandedIds: Set<string>;
  toggleExpand: (id: string) => void;
  selectedId: string | null;
  onSelect: (item: CostCenter) => void;
  onAddChild: (parentId: string) => void;
  onEdit: (item: CostCenter) => void;
  onDelete: (id: string) => void;
}) => {
  const children = data.costCenters.filter(c => c.parentId === item.id);
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(item.id);
  const isSelected = selectedId === item.id;

  return (
    <div className="select-none">
      <div
        className={`flex items-center justify-between p-2 hover:bg-slate-50 cursor-pointer transition-colors border-l-4 ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-transparent'}`}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => onSelect(item)}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          {/* Expand/Collapse Icon */}
          <div
            className="p-1 rounded hover:bg-slate-200 text-slate-400"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(item.id);
            }}
          >
            {item.isGroup ? (
              isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />
            ) : (
              <div className="w-4 h-4" /> // Spacer
            )}
          </div>

          {/* Type Icon */}
          <div className={`text-slate-500 ${item.isGroup ? 'text-yellow-600' : ''}`}>
            {item.isGroup ? (isExpanded ? <FolderOpen size={18} /> : <Folder size={18} />) : <Tags size={18} />}
          </div>

          {/* Name */}
          <div className="truncate font-medium text-slate-700 text-sm">
            {item.name}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {item.isGroup && (
            <button
              onClick={(e) => { e.stopPropagation(); onAddChild(item.id); }}
              className="p-1.5 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded"
              title="Alt Kategori Ekle"
            >
              <Plus size={14} />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(item); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
            title="Düzenle"
          >
            <Edit2 size={14} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
            title="Sil"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Recursive Children */}
      {isExpanded && hasChildren && (
        <div>
          {children.map(child => (
            <CostCenterTreeItem
              key={child.id}
              item={child}
              level={level + 1}
              data={data}
              expandedIds={expandedIds}
              toggleExpand={toggleExpand}
              selectedId={selectedId}
              onSelect={onSelect}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const CostCenters: React.FC<CostCentersProps> = ({ data, onUpdate }) => {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCenter, setSelectedCenter] = useState<CostCenter | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formParentId, setFormParentId] = useState<string | null>(null);
  const [formData, setFormData] = useState<{ name: string; description: string; isGroup: boolean }>({
    name: '',
    description: '',
    isGroup: false
  });

  // Auto expand root items on load
  useEffect(() => {
    const roots = data.costCenters.filter(c => c.parentId === null).map(c => c.id);
    setExpandedIds(new Set(roots));
  }, []);

  const toggleExpand = (id: string) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setExpandedIds(newSet);
  };

  const handleAddRoot = () => {
    setEditingId(null);
    setFormParentId(null);
    setFormData({ name: '', description: '', isGroup: true });
    setIsModalOpen(true);
  };

  const handleAddChild = (parentId: string) => {
    setEditingId(null);
    setFormParentId(parentId);
    setFormData({ name: '', description: '', isGroup: false });
    setIsModalOpen(true);

    // Ensure parent is expanded
    const newSet = new Set(expandedIds);
    newSet.add(parentId);
    setExpandedIds(newSet);
  };

  const handleEdit = (item: CostCenter) => {
    setEditingId(item.id);
    setFormParentId(item.parentId || null);
    setFormData({
      name: item.name,
      description: item.description || '',
      isGroup: item.isGroup
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    const hasChildren = data.costCenters.some(c => c.parentId === id);
    if (hasChildren) {
      alert(t('costCenters.hasChildrenError'));
      return;
    }

    if (confirm(t('common.confirmDelete'))) {
      try {
        const filtered = data.costCenters.filter(c => c.id !== id);
        await StorageService.save({ ...data, costCenters: filtered });
        if (selectedCenter?.id === id) setSelectedCenter(null);
        await onUpdate();
        console.log('✅ Masraf merkezi başarıyla silindi');
      } catch (error) {
        console.error('❌ Masraf merkezi silme hatası:', error);
        alert('Masraf merkezi silinemedi. Lütfen tekrar deneyin.');
      }
    }
  };

  const handleSave = async () => {
    if (!formData.name) return;

    try {
      if (editingId) {
        // Update
        const updated = data.costCenters.map(c => c.id === editingId ? {
          ...c,
          name: formData.name,
          description: formData.description,
          isGroup: formData.isGroup
        } : c);
        await StorageService.save({ ...data, costCenters: updated });

        if (selectedCenter?.id === editingId) {
          setSelectedCenter({ ...selectedCenter, name: formData.name, description: formData.description });
        }

      } else {
        // Create
        const newId = StorageService.generateId();
        const newItem: CostCenter = {
          id: newId,
          name: formData.name,
          description: formData.description,
          parentId: formParentId,
          isGroup: formData.isGroup,
          type: CostCenterType.PLANT
        };
        await StorageService.save({ ...data, costCenters: [...data.costCenters, newItem] });
        if (formParentId) {
          const newSet = new Set(expandedIds);
          newSet.add(formParentId);
          setExpandedIds(newSet);
        }
      }
      await onUpdate();
      setIsModalOpen(false);
      console.log('✅ Masraf merkezi başarıyla kaydedildi');
    } catch (error) {
      console.error('❌ Masraf merkezi kaydetme hatası:', error);
      alert('Masraf merkezi kaydedilemedi. Lütfen tekrar deneyin.');
    }
  };

  const getParentName = (pid: string | null) => {
    if (!pid) return t('costCenters.rootCategory');
    return data.costCenters.find(c => c.id === pid)?.name || t('common.unknown');
  };

  const selectedCenterStats = useMemo(() => {
    if (!selectedCenter) return null;

    const getAllDescendantIds = (id: string): string[] => {
      const children = data.costCenters.filter(c => c.parentId === id);
      let ids = [id];
      children.forEach(child => {
        ids = [...ids, ...getAllDescendantIds(child.id)];
      });
      return ids;
    };

    const relatedIds = getAllDescendantIds(selectedCenter.id);

    const transactions = data.transactions.filter(
      t => t.type === TransactionType.OUT && t.costCenterId && relatedIds.includes(t.costCenterId)
    );

    const totalCost = transactions.reduce((acc, t) => {
      const p = data.products.find(prod => prod.id === t.productId);
      const price = t.price || p?.purchasePrice || 0;
      return acc + (t.quantity * price);
    }, 0);

    const productBreakdown: { [key: string]: number } = {};

    transactions.forEach(t => {
      const product = data.products.find(p => p.id === t.productId);
      if (product) {
        const price = t.price || product.purchasePrice || 0;
        const total = t.quantity * price;
        productBreakdown[product.name] = (productBreakdown[product.name] || 0) + total;
      }
    });

    const chartData = Object.keys(productBreakdown).map(key => ({
      name: key,
      value: productBreakdown[key]
    })).sort((a, b) => b.value - a.value).slice(0, 6); // Top 6 products

    return { totalCost, transactions, chartData };
  }, [selectedCenter, data]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];
  const rootItems = data.costCenters.filter(c => c.parentId === null);

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">{t('costCenters.title')}</h2>
          <p className="text-slate-500">{t('costCenters.description')}</p>
        </div>
        <button
          onClick={handleAddRoot}
          className="flex items-center gap-2 bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700 transition-colors shadow-sm"
        >
          <Plus size={20} />
          {t('costCenters.newRootCategory')}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row flex-1 gap-6 overflow-hidden">
        {/* Tree Panel */}
        <div className="w-full lg:w-5/12 flex flex-col bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Settings size={18} className="text-yellow-600" />
              {t('costCenters.treeTitle')}
            </h3>
          </div>
          <div className="flex-1 overflow-y-auto p-2 group">
            {rootItems.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                {t('costCenters.noCategories')} <br />
                {t('costCenters.startAdding')}
              </div>
            ) : (
              rootItems.map(item => (
                <CostCenterTreeItem
                  key={item.id}
                  item={item}
                  level={0}
                  data={data}
                  expandedIds={expandedIds}
                  toggleExpand={toggleExpand}
                  selectedId={selectedCenter?.id || null}
                  onSelect={setSelectedCenter}
                  onAddChild={handleAddChild}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))
            )}
          </div>
        </div>

        {/* Detail Panel */}
        <div className="w-full lg:w-7/12 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
          {!selectedCenter ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 p-12 text-center bg-slate-50/30">
              <Activity size={64} className="text-slate-300 mb-4" />
              <h4 className="text-xl font-bold text-slate-700 mb-2">{t('costCenters.viewDetails')}</h4>
              <p className="text-slate-500">{t('costCenters.selectCategory')}</p>
            </div>
          ) : (
            <>
              <div className="p-6 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {selectedCenter.isGroup ? <FolderOpen size={16} className="text-yellow-600" /> : <Tags size={16} className="text-blue-600" />}
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      {selectedCenter.isGroup ? t('costCenters.mainCategory') : t('costCenters.subCategory')}
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-slate-800">{selectedCenter.name}</h3>
                  <p className="text-slate-500 text-sm mt-1">{selectedCenter.description || t('common.noDescription')}</p>
                </div>
                <button onClick={() => setSelectedCenter(null)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
                  <div className="absolute right-0 top-0 h-full w-32 bg-white/5 skew-x-12 translate-x-8"></div>
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-2 text-slate-300">
                      <Wallet size={20} />
                      <span className="text-sm font-medium">
                        {selectedCenter.isGroup ? t('costCenters.totalExpenseUnderCategory') : t('costCenters.thisCategoryExpense')}
                      </span>
                    </div>
                    <div className="text-4xl font-bold tracking-tight">
                      {selectedCenterStats?.totalCost.toLocaleString('tr-TR')} <span className="text-lg font-normal text-slate-400">{data.settings.currency}</span>
                    </div>
                    <div className="mt-2 text-xs text-slate-400">
                      {selectedCenterStats?.transactions.length} {t('costCenters.expenseRecords')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm">
                    <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2 text-sm">
                      <PieChart size={16} className="text-slate-400" />
                      {t('costCenters.expenseDistribution')}
                    </h4>
                    {selectedCenterStats?.chartData.length === 0 ? (
                      <div className="h-48 flex items-center justify-center text-slate-400 text-xs italic">{t('common.noData')}</div>
                    ) : (
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <RePieChart>
                            <Pie
                              data={selectedCenterStats?.chartData}
                              cx="50%"
                              cy="50%"
                              innerRadius={40}
                              outerRadius={70}
                              paddingAngle={5}
                              dataKey="value"
                            >
                              {selectedCenterStats?.chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(value: number) => `${value.toLocaleString('tr-TR')} ${data.settings.currency}`} />
                          </RePieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm overflow-y-auto max-h-64">
                    <h4 className="font-bold text-slate-800 mb-4 text-sm">{t('costCenters.productExpenses')}</h4>
                    <div className="space-y-2">
                      {selectedCenterStats?.chartData.map((item, idx) => (
                        <div key={item.name} className="flex justify-between items-center text-sm pb-2 border-b border-slate-50">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                            <span className="text-slate-600">{item.name}</span>
                          </div>
                          <span className="font-bold text-slate-800">{item.value.toLocaleString('tr-TR')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">
                {editingId ? t('common.edit') : t('common.add')}
              </h3>
              <button onClick={() => setIsModalOpen(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 p-3 rounded text-xs text-slate-500">
                <strong>{t('costCenters.parentCategory')}:</strong> {getParentName(formParentId)}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">{t('common.type')}</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setFormData({ ...formData, isGroup: true })}
                    className={`flex-1 py-3 px-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all ${formData.isGroup ? 'bg-yellow-50 border-yellow-400 text-yellow-800 shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <Folder size={18} /> {t('costCenters.groupCategory')}
                    </div>
                    <span className="text-[10px] opacity-75 text-center leading-tight">{t('costCenters.groupCategoryDesc')}</span>
                  </button>
                  <button
                    onClick={() => setFormData({ ...formData, isGroup: false })}
                    className={`flex-1 py-3 px-2 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all ${!formData.isGroup ? 'bg-blue-50 border-blue-400 text-blue-800 shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <Tags size={18} /> {t('costCenters.unitCategory')}
                    </div>
                    <span className="text-[10px] opacity-75 text-center leading-tight">{t('costCenters.unitCategoryDesc')}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">{t('common.name')}</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900"
                  placeholder={t('costCenters.namePlaceholder')}
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value.toLocaleUpperCase('tr-TR') })}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">{t('common.description')}</label>
                <input
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-900"
                  placeholder={t('costCenters.descPlaceholder')}
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value.toLocaleUpperCase('tr-TR') })}
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end gap-2">
              <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded">{t('common.cancel')}</button>
              <button onClick={handleSave} className="px-4 py-2 bg-yellow-600 text-white hover:bg-yellow-700 rounded">{t('common.save')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
