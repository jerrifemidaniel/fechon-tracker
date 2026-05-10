interface LogoProps {
  size?: number;
  withText?: boolean;
  textColor?: string;
}

export default function Logo({ size = 32, withText = true, textColor }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 40 40" width={size} height={size} fill="none">
          <rect x="2" y="2" width="36" height="36" rx="10" fill="#2f9e62" />
          <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#g1)" opacity="0.45" />
          <path
            d="M11 12 H29 V16 H15 V20 H26 V24 H15 V30 H11 Z"
            fill="white"
          />
          <circle cx="29" cy="26" r="4.5" fill="white" />
          <path d="M27 26 L28.5 27.5 L31 24.5" stroke="#2f9e62" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="white" stopOpacity="0.4" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {withText && (
        <div className="leading-none">
          <div className="font-bold text-[1.05rem] tracking-tight" style={{ color: textColor || 'var(--foreground)' }}>
            Fechon Tracker
          </div>
          <div className="text-[0.65rem] uppercase tracking-wider mt-0.5" style={{ color: textColor ? 'rgba(255,255,255,0.75)' : 'var(--muted)' }}>
            Inventory Management
          </div>
        </div>
      )}
    </div>
  );
}
