export type UserRole = 'cliente' | 'mesero' | 'cocina' | 'admin';

export type OrderType = 'mesa' | 'delivery' | 'pos';

export type OrderStatus = 'pendiente' | 'preparando' | 'listo' | 'entregado' | 'cancelado';

export type PaymentMethod = 'pendiente' | 'efectivo' | 'tarjeta' | 'yape_plin';

export type TableStatus = 'libre' | 'ocupada' | 'cuenta_pedida' | 'llamando';

export interface StaffUser {
  id: string;
  name: string;
  role: Exclude<UserRole, 'cliente'>;
  pin: string;
  avatarColor: string;
  active: boolean;
}

export interface MenuExtraOption {
  id: string;
  label: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  section: 'Bebidas Frías' | 'Bebidas Calientes' | 'Cocina & Brunch';
  price: number;
  description: string;
  image?: string;
  badge?: string;
  available: boolean;
  allowMilkOptions?: boolean;
  allowBaseChoice?: boolean; // Pancakes vs Waffles
  featured?: boolean;
}

export interface CartItem {
  cartId: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  baseChoice?: 'Pancakes' | 'Waffles';
  extras: MenuExtraOption[];
  notes?: string;
  category: string;
}

export interface DeliveryInfo {
  customerName: string;
  phone: string;
  address: string;
  reference?: string;
}

export interface Order {
  id: string;
  code: string;
  type: OrderType;
  tableNumber?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryInfo?: DeliveryInfo;
  items: CartItem[];
  subtotal: number;
  discountPercent: number;
  total: number;
  status: OrderStatus;
  paymentStatus: 'pendiente' | 'pagado';
  paymentMethod: PaymentMethod;
  paymentCode?: string;
  paidAmount?: number;
  changeAmount?: number;
  waiterName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TableInfo {
  number: number;
  name: string;
  zone: 'Salón' | 'Terraza' | 'Barra';
  seats: number;
  status: TableStatus;
  qrCode?: string;
  currentOrderId?: string;
  lastActivityAt?: number;
}

export interface BusinessSettings {
  businessName: string;
  whatsappPhone: string;
  yapeNumber: string;
  plinNumber: string;
  accountHolder: string;
}

export interface AppStoreState {
  menu: MenuItem[];
  tables: TableInfo[];
  orders: Order[];
  staff: StaffUser[];
  settings?: BusinessSettings;
  updatedAt: number;
}
