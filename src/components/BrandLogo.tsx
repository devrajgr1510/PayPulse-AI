import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  inverted?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showTagline = false,
  inverted = false,
  className = '',
}) => {
  const iconDims =
    size === 'sm' ? 'h-8 w-8 rounded-xl' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const titleSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const svgSize = size === 'sm' ? 20 : size === 'lg' ? 30 : 24;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`relative flex shrink-0 items-center justify-center shadow-[0_6px_18px_-4px_rgba(40,120,255,0.45)] ${iconDims}`}
        style={{
          background: 'linear-gradient(135deg, #2878FF 0%, #7955E8 58%, #24C7D9 100%)',
        }}
        aria-hidden="true"
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Abstract rounded wallet / card frame */}
          <rect
            x="4"
            y="7"
            width="24"
            height="18"
            rx="5"
            stroke="white"
            strokeOpacity="0.38"
            strokeWidth="2"
          />
          {/* Crisp PayPulse heartbeat / instant payment arc */}
          <path
            d="M6.5 16.5H11.5L14.2 10.5L17.8 21.5L20.8 14.5L22.4 16.5H25.5"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Bright spark dot */}
          <circle cx="24" cy="10" r="1.8" fill="#FFBE3D" />
        </svg>
      </div>
      <div className="min-w-0 leading-tight">
        <div className={`font-display font-extrabold tracking-tight ${titleSize} flex items-center gap-1.5`}>
          <span className={inverted ? 'text-white' : 'text-[#18243A] dark:text-white'}>
            PayPulse
          </span>
          <span
            className="bg-clip-text text-transparent font-extrabold"
            style={{
              backgroundImage: inverted
                ? 'linear-gradient(90deg, #FFBE3D 0%, #24C7D9 100%)'
                : 'linear-gradient(90deg, #2878FF 0%, #7955E8 55%, #24C7D9 100%)',
            }}
          >
            AI
          </span>
        </div>
        {showTagline && (
          <p
            className={`text-[11px] font-medium truncate ${
              inverted ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Accept More. Engage More. Grow More.
          </p>
        )}
      </div>
    </div>
  );
};
