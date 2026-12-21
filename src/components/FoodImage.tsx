import React, { useEffect, useState } from 'react';
import { Coffee, UtensilsCrossed } from 'lucide-react';

interface FoodImageProps {
  src?: string;
  alt: string;
  category: string;
  className?: string;
}

export const FoodImage: React.FC<FoodImageProps> = ({ src, alt, category, className = '' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    const isDrink = ['Fit Frappés', 'Matcha', 'Smoothies', 'Iced & Refrescos', 'Café de Especialidad', 'Infusiones'].includes(category);
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E8E6E0] to-[#DFDCD3] text-[#3D6B35] dark:from-[#26211D] dark:to-[#1B1815] dark:text-[#74A86B] p-4 text-center ${className}`}
      >
        {isDrink ? <Coffee className="w-7 h-7 mb-1.5 opacity-85" /> : <UtensilsCrossed className="w-7 h-7 mb-1.5 opacity-85" />}
        <span className="text-[11px] font-medium text-[#525651] dark:text-[#A99F91] line-clamp-1">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
