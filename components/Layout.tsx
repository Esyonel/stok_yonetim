
import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  Users,
  Tags,
  Ruler,
  Settings,
  Menu,
  X,
  Boxes,
  ClipboardList,
  FileClock,
  Wand2,
  ChevronLeft,
  ChevronRight,
  CreditCard
} from 'lucide-react';
import { ViewState } from '../types';
import { useTranslation } from '../hooks/useTranslation';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LayoutProps {
  currentView: ViewState;
  setCurrentView: (view: ViewState) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ currentView, setCurrentView, children }) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { t } = useTranslation();

  const navItems = [
    { id: ViewState.DASHBOARD, label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: ViewState.SUPPLIERS, label: t('nav.suppliers'), icon: Users },
    { id: ViewState.REQUESTS, label: t('nav.requests'), icon: ClipboardList },
    { id: ViewState.STOCK_IN, label: t('nav.stockIn'), icon: ArrowDownToLine },
    { id: ViewState.STOCKS, label: t('nav.stocks'), icon: Package },
    { id: ViewState.STOCK_OUT, label: t('nav.stockOut'), icon: ArrowUpFromLine },
    { id: ViewState.PAYMENTS, label: t('nav.payments'), icon: CreditCard },
    { id: ViewState.AI_REPORTS, label: t('nav.aiReports'), icon: Wand2 },
    { id: ViewState.COST_CENTERS, label: t('nav.categories'), icon: Tags },
    { id: ViewState.UNITS, label: t('nav.units'), icon: Ruler },
    { id: ViewState.HISTORY, label: t('nav.history'), icon: FileClock },
    { id: ViewState.SETTINGS, label: t('nav.settings'), icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-gray-100">
      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 bg-slate-900 text-white transform transition-all duration-300 ease-in-out 
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'} 
        md:relative md:translate-x-0 shadow-xl flex flex-col
        ${isCollapsed ? 'w-20' : 'w-64'}
        `}
      >
        <div className={`h-16 flex items-center px-4 border-b border-slate-700 bg-slate-950 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          <div className="flex items-center gap-2 font-bold text-xl">
            <Boxes className="text-yellow-500 flex-shrink-0" />
            {!isCollapsed && <span>SMS STOK PRO</span>}
          </div>
          <button onClick={() => setIsMobileOpen(false)} className="md:hidden text-slate-400 hover:text-white">
            <X size={24} />
          </button>
        </div>

        <nav className="p-2 space-y-1 flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setCurrentView(item.id);
                setIsMobileOpen(false);
              }}
              className={`flex items-center w-full p-3 rounded-lg transition-colors relative group ${currentView === item.id
                ? 'bg-yellow-600 text-white shadow-md'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                } ${isCollapsed ? 'justify-center' : ''}`}
              title={isCollapsed ? item.label : ''}
            >
              <item.icon size={20} className={`${isCollapsed ? '' : 'mr-3'} flex-shrink-0`} />
              {!isCollapsed && <span className="font-medium truncate">{item.label}</span>}

              {/* Tooltip for collapsed state */}
              {isCollapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 shadow-lg">
                  {item.label}
                </div>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 flex flex-col gap-2">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex items-center justify-center w-full py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors"
          >
            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
          {!isCollapsed && (
            <div className="text-xs text-slate-500 text-center">SINE MIDAS STROI v2.2</div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm h-16 flex items-center justify-between px-6 md:px-8 border-b border-yellow-500">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsMobileOpen(true)} className="md:hidden text-slate-600">
              <Menu size={24} />
            </button>
            <h1 className="text-xl font-semibold text-slate-800">
              {navItems.find(n => n.id === currentView)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <div className="h-8 w-8 rounded-full bg-yellow-100 text-yellow-700 flex items-center justify-center font-bold border border-yellow-200">
              CMC
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>

      {/* Overlay for mobile */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </div>
  );
};
