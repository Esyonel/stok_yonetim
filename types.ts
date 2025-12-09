
export enum ViewState {
  DASHBOARD = 'DASHBOARD',
  STOCKS = 'STOCKS',
  REQUESTS = 'REQUESTS',
  STOCK_IN = 'STOCK_IN',
  STOCK_OUT = 'STOCK_OUT',
  PAYMENTS = 'PAYMENTS',
  HISTORY = 'HISTORY',
  SUPPLIERS = 'SUPPLIERS',
  COST_CENTERS = 'COST_CENTERS',
  UNITS = 'UNITS',
  SETTINGS = 'SETTINGS',
  AI_REPORTS = 'AI_REPORTS'
}

export interface Category {
  id: string;
  name: string;
}

export interface UnitSet {
  id: string;
  name: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
}

export enum CostCenterType {
  MACHINERY = 'MACHINERY',
  PLANT = 'PLANT',
  DEPARTMENT = 'DEPARTMENT',
  PROJECT = 'PROJECT'
}

export interface CostCenter {
  id: string;
  name: string;
  parentId?: string | null;
  isGroup: boolean;
  type: CostCenterType;
  description?: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  unitId: string;
  supplierId: string;
  currentStock: number;
  minStockLevel: number;
  purchasePrice: number;
  salePrice: number;
}

export enum TransactionType {
  IN = 'IN',
  OUT = 'OUT',
}

export interface Transaction {
  id: string;
  productId: string;
  type: TransactionType;
  quantity: number;
  price?: number;
  date: string;
  documentNo?: string;
  costCenterId?: string;
  supplierId?: string;
  requester?: string;
  receiver?: string;
  requestId?: string;
  notes?: string;
}

export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  COMPLETED = 'COMPLETED',
  REJECTED = 'REJECTED'
}

export interface Request {
  id: string;
  costCenterId?: string;
  productId?: string;
  productName: string;
  quantity: number;
  unit: string;
  requester: string;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
  status: RequestStatus;
  date: string;
  notes?: string;
}

// Yeni Ödeme Arayüzü
export interface Payment {
  id: string;
  supplierId: string;
  date: string;
  amount: number;
  type: 'CASH' | 'BANK' | 'CHECK';
  documentNo?: string; // Dekont no vb.
  notes?: string;
}

export interface AppData {
  categories: Category[];
  units: UnitSet[];
  suppliers: Supplier[];
  costCenters: CostCenter[];
  products: Product[];
  transactions: Transaction[];
  requests: Request[];
  payments: Payment[]; // Yeni
  settings: {
    companyName: string;
    currency: string;
  };
}
