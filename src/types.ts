export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  phone?: string;
  address?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  productCount?: number;
  sortOrder?: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  categorySlug?: string;
  brand: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  ratingAvg: number;
  reviewCount: number;
  badge: string;
  isFeatured: boolean;
  isActive: boolean;
  images: string[];
  variants: string[];
  specs: ProductSpec[];
  tags: string[];
  createdAt: string;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: number;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  variant: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  sku: string;
  price: number;
  quantity: number;
  variant: string;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: {
    line1: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus?: string;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  notes?: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  currencySymbol: string;
  freeShippingThreshold: string;
  flatShippingFee: string;
  announcementText: string;
  heroTitle: string;
  heroSubtitle: string;
  [key: string]: string;
}
