import type { Category } from '@/types/receipt';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: 'Food & Dining', icon: 'Utensils', color: '#EA580C', isDefault: true },
  { id: 'groceries', name: 'Groceries', icon: 'ShoppingBasket', color: '#16A34A', isDefault: true },
  { id: 'transport', name: 'Transport & Fuel', icon: 'Car', color: '#2563EB', isDefault: true },
  { id: 'shopping', name: 'Shopping', icon: 'ShoppingBag', color: '#9333EA', isDefault: true },
  { id: 'utilities', name: 'Utilities & Bills', icon: 'Receipt', color: '#0891B2', isDefault: true },
  { id: 'healthcare', name: 'Healthcare', icon: 'HeartPulse', color: '#DC2626', isDefault: true },
  { id: 'entertainment', name: 'Entertainment', icon: 'Ticket', color: '#D97706', isDefault: true },
  { id: 'personal', name: 'Personal Care', icon: 'Sparkles', color: '#DB2777', isDefault: true },
  { id: 'other', name: 'Other', icon: 'Tag', color: '#64748B', isDefault: true },
];

export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  food: [
    'restaurant', 'cafe', 'coffee', 'kopitiam', 'kopi', 'tea', 'bistro', 'bakery',
    'mamak', 'nasi', 'laksa', 'noodle', 'ramen', 'sushi', 'pizza', 'burger',
    'mcdonald', 'kfc', 'starbucks', 'zus', 'tealive', 'chichasanchen', 'chagee',
    'secret recipe', 'subway', 'domino', 'grabfood', 'foodpanda', 'dining', 'kitchen',
    '餐厅', '餐馆', '茶室', '咖啡', '美食', '火锅', '烧烤', '奶茶', '面包', '餐饮', '食堂',
  ],
  groceries: [
    'grocer', 'supermarket', 'mart', 'minimart', 'speedmart', '99 speedmart',
    'jaya grocer', 'village grocer', 'lotus', 'tesco', 'mydin', 'aeon', 'giant',
    'cold storage', 'ntuc', 'fairprice', 'sheng siong', 'don don donki', 'familymart',
    '7-eleven', '7 eleven', 'kk mart', 'mynews', 'fresh', 'market', 'produce',
    '超市', '便利店', '百货', '菜市场', '生鲜', '杂货',
  ],
  transport: [
    'petronas', 'shell', 'petron', 'caltex', 'bhp', 'petrol', 'fuel', 'diesel',
    'grab', 'uber', 'taxi', 'mrt', 'lrt', 'ktm', 'rapidkl', 'tng', 'touch n go',
    'toll', 'parking', 'park', 'car wash', 'workshop', 'service center', 'airline',
    'airasia', '加油', '油站', '停车', '打车', '地铁', '公交', '过路费', '交通',
  ],
  shopping: [
    'uniqlo', 'h&m', 'zara', 'ikea', 'mr diy', 'daiso', 'miniso', 'decathlon',
    'harvey norman', 'courts', 'popular', 'kinokuniya', 'shopee', 'lazada', 'mall',
    'department', 'apparel', 'electronics', 'hardware', 'boutique', 'store',
    '购物', '商场', '服装', '电器', '家居', '书店', '五金',
  ],
  utilities: [
    'tenaga', 'tnb', 'syabas', 'air selangor', 'unifi', 'maxis', 'celcom', 'digi',
    'u mobile', 'yes', 'singtel', 'starhub', 'water', 'electric', 'electricity',
    'internet', 'broadband', 'mobile', 'telco', 'bill', 'postpaid', 'prepaid',
    '水费', '电费', '网费', '话费', '宽带', '账单',
  ],
  healthcare: [
    'clinic', 'hospital', 'pharmacy', 'watsons', 'guardian', 'caring', 'big pharmacy',
    'alpro', 'aa pharmacy', 'dental', 'dentist', 'optical', 'medical', 'health',
    'doctor', 'lab', 'medicine', 'vitamin',
    '医院', '诊所', '药房', '药店', '牙科', '体检', '医疗',
  ],
  entertainment: [
    'cinema', 'gsc', 'tgv', 'movie', 'imax', 'karaoke', 'ktv', 'bowling', 'arcade',
    'netflix', 'spotify', 'steam', 'playstation', 'nintendo', 'ticket', 'theme park',
    '电影', '影院', '游戏', '娱乐', '门票', 'KTV',
  ],
  personal: [
    'salon', 'barber', 'hair', 'spa', 'massage', 'skincare', 'cosmetic', 'sephora',
    'innisfree', 'laundry', 'dobi', 'dry clean', 'gym', 'fitness',
    '理发', '美发', '美容', '洗衣', '护肤', '健身',
  ],
};

export function getCategoryById(id: string | null | undefined): Category {
  return DEFAULT_CATEGORIES.find((cat) => cat.id === id) ?? DEFAULT_CATEGORIES[DEFAULT_CATEGORIES.length - 1];
}
