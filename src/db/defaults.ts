import type { Category } from './types'

type Def = Omit<Category, 'id' | 'userId'>

export const DEFAULT_CATEGORIES: Def[] = [
  { name: 'อาหาร', kind: 'expense', icon: 'Soup', color: '#4A2511' },
  { name: 'เดินทาง', kind: 'expense', icon: 'Car', color: '#2F7A4A' },
  { name: 'ช้อปปิ้ง', kind: 'expense', icon: 'ShoppingBag', color: '#F5C518' },
  { name: 'บิล/ค่าน้ำไฟ', kind: 'expense', icon: 'ReceiptText', color: '#E8862E' },
  { name: 'บันเทิง', kind: 'expense', icon: 'Gamepad2', color: '#B5531A' },
  { name: 'สุขภาพ', kind: 'expense', icon: 'Heart', color: '#C0392B' },
  { name: 'การเรียน', kind: 'expense', icon: 'BookOpen', color: '#7A5C46' },
  { name: 'อื่นๆ', kind: 'expense', icon: 'Ellipsis', color: '#A88B6F' },
  { name: 'เงินเดือน', kind: 'income', icon: 'Briefcase', color: '#2F7A4A' },
  { name: 'รายได้เสริม', kind: 'income', icon: 'TrendingUp', color: '#F5C518' },
  { name: 'อั่งเปา/ของขวัญ', kind: 'income', icon: 'Gift', color: '#E8862E' },
  { name: 'อื่นๆ', kind: 'income', icon: 'Coins', color: '#7A5C46' },
]

/** สีของกราฟโดนัทตามลำดับ */
export const CHART_COLORS = ['#4A2511', '#2F7A4A', '#F5C518', '#E8862E', '#B5531A', '#7A5C46', '#C0392B', '#A88B6F']

export const WALLET_STYLE: Record<string, { label: string; icon: string; bg: string; fg: string }> = {
  cash: { label: 'เงินสด', icon: 'Banknote', bg: '#E1F0E5', fg: '#2F7A4A' },
  bank: { label: 'บัญชีธนาคาร', icon: 'Landmark', bg: '#DCE7F5', fg: '#1F5AA6' },
  ewallet: { label: 'e-Wallet', icon: 'Smartphone', bg: '#ECE3F5', fg: '#6B46A8' },
  credit: { label: 'บัตรเครดิต', icon: 'CreditCard', bg: '#FDE6CF', fg: '#B5531A' },
}

const SOFT: Record<string, string> = {
  '#4A2511': '#FCE3CF',
  '#2F7A4A': '#E1F0E5',
  '#F5C518': '#FDF0C4',
  '#E8862E': '#FDE6CF',
  '#B5531A': '#F8DCCB',
  '#C0392B': '#F8DFDB',
  '#7A5C46': '#EFE4DA',
  '#A88B6F': '#F1E8DE',
}

/** สีพื้นอ่อนของหมวด */
export function softColor(color: string): string {
  return SOFT[color.toUpperCase()] ?? color + '2E'
}
