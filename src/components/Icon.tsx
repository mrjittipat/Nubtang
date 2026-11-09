import {
  Banknote,
  BookOpen,
  Briefcase,
  Camera,
  Car,
  Coins,
  CreditCard,
  Ellipsis,
  Gamepad2,
  Gift,
  Headphones,
  Heart,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  ReceiptText,
  ShoppingBag,
  Smartphone,
  Soup,
  Target,
  TrendingUp,
  Umbrella,
  Wallet,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'

/** ไอคอนที่ใช้กับหมวด กระเป๋า และกระปุก (อ้างด้วยชื่อที่เก็บในฐานข้อมูล) */
export const ICONS: Record<string, LucideIcon> = {
  Banknote,
  BookOpen,
  Briefcase,
  Camera,
  Car,
  Coins,
  CreditCard,
  Ellipsis,
  Gamepad2,
  Gift,
  Headphones,
  Heart,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  ReceiptText,
  ShoppingBag,
  Smartphone,
  Soup,
  Target,
  TrendingUp,
  Umbrella,
  Wallet,
}

export const GOAL_ICONS = ['Umbrella', 'Headphones', 'Plane', 'Laptop', 'Smartphone', 'Camera', 'Gift', 'Target', 'PiggyBank']

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Ellipsis
  return <C aria-hidden {...props} />
}
