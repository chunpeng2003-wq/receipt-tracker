import React from 'react';
import {
  Car,
  HeartPulse,
  Receipt as ReceiptIcon,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Tag,
  Ticket,
  Utensils,
} from 'lucide-react-native';

interface CategoryIconProps {
  name: string;
  color: string;
  size?: number;
}

export function CategoryIcon({ name, color, size = 18 }: CategoryIconProps) {
  switch (name) {
    case 'Utensils':
      return <Utensils size={size} color={color} />;
    case 'ShoppingBasket':
      return <ShoppingBasket size={size} color={color} />;
    case 'Car':
      return <Car size={size} color={color} />;
    case 'ShoppingBag':
      return <ShoppingBag size={size} color={color} />;
    case 'Receipt':
      return <ReceiptIcon size={size} color={color} />;
    case 'HeartPulse':
      return <HeartPulse size={size} color={color} />;
    case 'Ticket':
      return <Ticket size={size} color={color} />;
    case 'Sparkles':
      return <Sparkles size={size} color={color} />;
    default:
      return <Tag size={size} color={color} />;
  }
}
