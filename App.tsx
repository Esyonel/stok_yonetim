
import React, { useState, useEffect } from 'react';
import { AppData, ViewState, TransactionType } from './types';
import { StorageService } from './services/storage';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Stocks } from './components/Stocks';
import { Transactions } from './components/Transactions';
import { Suppliers } from './components/Suppliers';
import { SettingsView } from './components/Settings';
import { CostCenters } from './components/CostCenters';
import { Requests } from './components/Requests';
import { History } from './components/History';
import { Reports } from './components/Reports';
import { Payments } from './components/Payments';
import { LanguageProvider } from './contexts/LanguageContext';

const App: React.FC = () => {
  const [data, setData] = useState<AppData | null>(null);
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.DASHBOARD);

  // Initial Load
  useEffect(() => {
    const initData = async () => {
      const loadedData = await StorageService.load();
      setData(loadedData);
    };
    initData();
  }, []);

  const handleUpdate = async () => {
    const refreshedData = await StorageService.load();
    setData(refreshedData);
  };

  if (!data) {
    return <div className="flex items-center justify-center h-screen text-slate-500">Yükleniyor...</div>;
  }

  const renderContent = () => {
    switch (currentView) {
      case ViewState.DASHBOARD:
        return <Dashboard data={data} />;
      case ViewState.COST_CENTERS:
        return <CostCenters data={data} onUpdate={handleUpdate} />;
      case ViewState.STOCKS:
        return <Stocks data={data} onUpdate={handleUpdate} />;
      case ViewState.REQUESTS:
        return <Requests data={data} onUpdate={handleUpdate} />;
      case ViewState.STOCK_IN:
        return <Transactions type={TransactionType.IN} data={data} onUpdate={handleUpdate} />;
      case ViewState.STOCK_OUT:
        return <Transactions type={TransactionType.OUT} data={data} onUpdate={handleUpdate} />;
      case ViewState.PAYMENTS:
        return <Payments data={data} onUpdate={handleUpdate} />;
      case ViewState.HISTORY:
        return <History data={data} />;
      case ViewState.SUPPLIERS:
        return <Suppliers data={data} onUpdate={handleUpdate} />;
      case ViewState.AI_REPORTS:
        return <Reports data={data} />;
      case ViewState.UNITS:
        return <SettingsView view="UNITS" data={data} onUpdate={handleUpdate} />;
      case ViewState.SETTINGS:
        return <SettingsView view="SETTINGS" data={data} onUpdate={handleUpdate} />;
      default:
        return <Dashboard data={data} />;
    }
  };

  return (
    <LanguageProvider>
      <Layout currentView={currentView} setCurrentView={setCurrentView}>
        {renderContent()}
      </Layout>
    </LanguageProvider>
  );
};

export default App;
