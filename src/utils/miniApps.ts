export type MiniAppCategory =
  | 'Ride & Travel'
  | 'Food & Grocery'
  | 'Shopping'
  | 'Games'
  | 'Health & Edu'
  | 'Govt & Utility';

export interface MiniAppItem {
  id: string;
  name: string;
  banglaName: string;
  category: MiniAppCategory;
  url: string;
  tagline: string;
  icon: string;
  color: string;
  keywords: string[];
}

export const MINI_APPS: MiniAppItem[] = [
  // Ride & Travel
  {
    id: 'pathao',
    name: 'Pathao',
    banglaName: 'পাঠাও',
    category: 'Ride & Travel',
    url: 'https://pathao.com',
    tagline: 'Ride, Food & Parcel Delivery',
    icon: 'bicycle',
    color: '#E11D48',
    keywords: ['pathao', 'পাঠাও', 'ride', 'bike', 'car', 'parcel', 'food'],
  },
  {
    id: 'shohoz',
    name: 'Shohoz',
    banglaName: 'সহজ',
    category: 'Ride & Travel',
    url: 'https://www.shohoz.com',
    tagline: 'Bus, Launch, Air & Train Tickets',
    icon: 'bus',
    color: '#16A34A',
    keywords: ['shohoz', 'সহজ', 'bus', 'ticket', 'launch', 'train', 'travel'],
  },
  {
    id: 'bd-railway',
    name: 'BD Railway E-Ticket',
    banglaName: 'বাংলাদেশ রেলওয়ে টিকেট',
    category: 'Ride & Travel',
    url: 'https://eticket.railway.gov.bd',
    tagline: 'Official Train Ticket Booking',
    icon: 'train',
    color: '#059669',
    keywords: ['railway', 'train', 'eticket', 'রেল', 'ট্রেন', 'টিকেট'],
  },
  {
    id: 'bdtickets',
    name: 'bdtickets',
    banglaName: 'বিডিটিকেটস',
    category: 'Ride & Travel',
    url: 'https://bdtickets.com',
    tagline: 'Online Bus & Launch Tickets',
    icon: 'ticket',
    color: '#DC2626',
    keywords: ['bdtickets', 'bus', 'ticket', 'বাস', 'টিকেট'],
  },
  {
    id: 'sharetrip',
    name: 'ShareTrip',
    banglaName: 'শেয়ারট্রিপ',
    category: 'Ride & Travel',
    url: 'https://sharetrip.net',
    tagline: 'Flights, Hotels & Holidays',
    icon: 'airplane',
    color: '#2563EB',
    keywords: ['sharetrip', 'flight', 'hotel', 'travel', 'ফ্লাইট', 'হোটেল'],
  },

  // Food & Grocery
  {
    id: 'foodpanda',
    name: 'foodpanda',
    banglaName: 'ফুডপান্ডা',
    category: 'Food & Grocery',
    url: 'https://www.foodpanda.com.bd',
    tagline: 'Food & Grocery Delivery in Minutes',
    icon: 'fast-food',
    color: '#D70F64',
    keywords: ['foodpanda', 'ফুডপান্ডা', 'food', 'restaurant', 'খাবার', 'delivery'],
  },
  {
    id: 'chaldal',
    name: 'Chaldal',
    banglaName: 'চালডাল',
    category: 'Food & Grocery',
    url: 'https://chaldal.com',
    tagline: 'Online Grocery & Daily Needs',
    icon: 'basket',
    color: '#EA580C',
    keywords: ['chaldal', 'চালডাল', 'grocery', 'বাজার', 'মুদি'],
  },
  {
    id: 'shwapno',
    name: 'Shwapno',
    banglaName: 'স্বপ্ন',
    category: 'Food & Grocery',
    url: 'https://www.shwapno.com',
    tagline: 'Supermarket & Fresh Groceries',
    icon: 'cart',
    color: '#DC2626',
    keywords: ['shwapno', 'স্বপ্ন', 'grocery', 'supermarket'],
  },

  // Shopping
  {
    id: 'daraz',
    name: 'Daraz',
    banglaName: 'দারাজ',
    category: 'Shopping',
    url: 'https://www.daraz.com.bd',
    tagline: 'Online Shopping Marketplace',
    icon: 'bag-handle',
    color: '#F97316',
    keywords: ['daraz', 'দারাজ', 'shopping', 'buy', 'কেনাকাটা'],
  },
  {
    id: 'rokomari',
    name: 'Rokomari',
    banglaName: 'রকমারি',
    category: 'Shopping',
    url: 'https://www.rokomari.com',
    tagline: 'Books & Electronics Store',
    icon: 'book',
    color: '#0284C7',
    keywords: ['rokomari', 'রকমারি', 'book', 'বই'],
  },
  {
    id: 'bikroy',
    name: 'Bikroy',
    banglaName: 'বিক্রয়',
    category: 'Shopping',
    url: 'https://bikroy.com',
    tagline: 'Buy & Sell Classifieds',
    icon: 'pricetag',
    color: '#0D9488',
    keywords: ['bikroy', 'বিক্রয়', 'classified', 'secondhand'],
  },

  // Games (WeChat Mini-Games Model)
  {
    id: 'poki-games',
    name: 'Poki Mini Games',
    banglaName: 'পোকি গেমস',
    category: 'Games',
    url: 'https://poki.com',
    tagline: 'Instant Play Free Online Games',
    icon: 'game-controller',
    color: '#7C3AED',
    keywords: ['poki', 'game', 'games', 'গেম', 'গেমস', 'play'],
  },
  {
    id: 'crazygames',
    name: 'CrazyGames',
    banglaName: 'ক্রেজি গেমস',
    category: 'Games',
    url: 'https://www.crazygames.com',
    tagline: 'Action, Puzzle & Arcade Games',
    icon: 'rocket',
    color: '#6366F1',
    keywords: ['crazygames', 'game', 'games', 'গেম', 'গেমস', 'arcade'],
  },
  {
    id: 'chess-lichess',
    name: 'Lichess',
    banglaName: 'দাবা (Chess)',
    category: 'Games',
    url: 'https://lichess.org',
    tagline: 'Play Free Online Chess',
    icon: 'trophy',
    color: '#1E293B',
    keywords: ['chess', 'lichess', 'দাবা', 'game', 'games'],
  },
  {
    id: 'game-2048',
    name: '2048 Puzzle',
    banglaName: '২০৪৮ পাজল',
    category: 'Games',
    url: 'https://play2048.co',
    tagline: 'Classic Number Puzzle Game',
    icon: 'grid',
    color: '#D97706',
    keywords: ['2048', 'puzzle', 'game', 'games', 'গেম'],
  },

  // Health & Edu
  {
    id: 'arogga',
    name: 'Arogga',
    banglaName: 'আরোগ্য',
    category: 'Health & Edu',
    url: 'https://www.arogga.com',
    tagline: 'Online Pharmacy & Medicine',
    icon: 'medkit',
    color: '#0D9488',
    keywords: ['arogga', 'আরোগ্য', 'medicine', 'pharmacy', 'ওষুধ'],
  },
  {
    id: '10ms',
    name: '10 Minute School',
    banglaName: '১০ মিনিট স্কুল',
    category: 'Health & Edu',
    url: 'https://10minuteschool.com',
    tagline: 'Online Learning & Courses',
    icon: 'school',
    color: '#E11D48',
    keywords: ['10ms', '10 minute school', 'school', 'education', 'শিক্ষা'],
  },

  // Govt & Utility
  {
    id: 'epassport',
    name: 'BD e-Passport',
    banglaName: 'ই-পাসপোর্ট',
    category: 'Govt & Utility',
    url: 'https://www.epassport.gov.bd',
    tagline: 'Bangladesh e-Passport Portal',
    icon: 'document-text',
    color: '#047857',
    keywords: ['passport', 'epassport', 'পাসপোর্ট', 'govt'],
  },
  {
    id: 'bdris',
    name: 'Birth Registration',
    banglaName: 'জন্ম নিবন্ধন',
    category: 'Govt & Utility',
    url: 'https://bdris.gov.bd',
    tagline: 'Birth & Death Registration BD',
    icon: 'shield-checkmark',
    color: '#1D4ED8',
    keywords: ['birth', 'bdris', 'জন্ম নিবন্ধন', 'nid'],
  },
];

export function matchMiniApps(query: string): MiniAppItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return MINI_APPS.filter(
    (app) =>
      app.name.toLowerCase().includes(q) ||
      app.banglaName.toLowerCase().includes(q) ||
      app.category.toLowerCase().includes(q) ||
      app.tagline.toLowerCase().includes(q) ||
      app.keywords.some((k) => k.toLowerCase().includes(q) || q.includes(k.toLowerCase()))
  );
}
