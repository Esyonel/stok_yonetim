
import React, { useState } from 'react';
import { AppData } from '../types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { AlertTriangle, DollarSign, Package, TrendingUp } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

interface DashboardProps {
  data: AppData;
}

export const Dashboard: React.FC<DashboardProps> = ({ data }) => {
  const { t } = useTranslation();
  const totalProducts = data.products.length;
  const totalStock = data.products.reduce((sum, p) => sum + p.currentStock, 0);
  const totalValue = data.products.reduce((sum, p) => sum + (p.currentStock * p.purchasePrice), 0);
  const lowStockCount = data.products.filter(p => p.currentStock <= p.minStockLevel).length;

  // Chart Data: Group by Root Cost Center (Ana Gruplar)
  const categoryData = React.useMemo(() => {
    const groups: { [key: string]: number } = {};

    data.products.forEach(p => {
      if (p.categoryId) {
        // Find the Cost Center
        let cc = data.costCenters.find(c => c.id === p.categoryId);

        if (cc) {
          // Traverse up to find Root Parent
          while (cc.parentId) {
            const parent = data.costCenters.find(c => c.id === cc!.parentId);
            if (parent) {
              cc = parent;
            } else {
              break;
            }
          }
          const rootName = cc.name;
          groups[rootName] = (groups[rootName] || 0) + p.currentStock;
        } else {
          groups['Diğer'] = (groups['Diğer'] || 0) + p.currentStock;
        }
      } else {
        groups['Tanımsız'] = (groups['Tanımsız'] || 0) + p.currentStock;
      }
    });

    return Object.entries(groups)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value); // Sort highest first
  }, [data.products, data.costCenters]);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">{t('common.product')}</p>
              <h3 className="text-2xl font-bold text-slate-800">{totalProducts}</h3>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
              <Package size={24} />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">{t('dashboard.totalStockValue')}</p>
              <h3 className="text-2xl font-bold text-slate-800">
                {totalValue.toLocaleString('tr-TR')} {data.settings.currency}
              </h3>
            </div>
            <div className="p-3 bg-green-50 text-green-600 rounded-lg">
              <DollarSign size={24} />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">{t('dashboard.totalStockValue')}</p>
              <h3 className="text-2xl font-bold text-slate-800">{totalStock}</h3>
            </div>
            <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
              <TrendingUp size={24} />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">{t('dashboard.criticalStock')}</p>
              <h3 className={`text-2xl font-bold ${lowStockCount > 0 ? 'text-red-600' : 'text-slate-800'}`}>
                {lowStockCount}
              </h3>
            </div>
            <div className="p-3 bg-red-50 text-red-600 rounded-lg">
              <AlertTriangle size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-80">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Ana Kategorilere Göre Stok</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#4F46E5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-80">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Stok Dağılımı</h3>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categoryData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                fill="#8884d8"
                paddingAngle={5}
                dataKey="value"
              >
                {categoryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
