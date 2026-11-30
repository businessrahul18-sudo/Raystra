import React from "react";

interface RaystraLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export function RaystraLogo({
  size = 40,
  showWordmark = true,
  subtitle = "THE EXCEPTIONAL, CONNECTED",
  className = "",
}: RaystraLogoProps) {
  return (
    <span className={`rs-logo-wrap ${className}`.trim()}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="rs-emblem"
        aria-label="RAYSTRA Trishul and Dhanush Emblem"
      >
        <defs>
          <linearGradient id="rsGold" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FBE9A4" />
            <stop offset="48%" stopColor="#D9AF52" />
            <stop offset="100%" stopColor="#9A7020" />
          </linearGradient>
          <linearGradient id="rsCyan" x1="10" y1="40" x2="54" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#7DD3FC" stopOpacity="1" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
          </linearGradient>
          <filter id="rsGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle
          cx="32"
          cy="32"
          r="28.5"
          stroke="url(#rsGold)"
          strokeOpacity="0.26"
          strokeWidth="0.9"
          strokeDasharray="4 6"
          className="rs-halo"
        />

        <path
          d="M10.5 41.2 L32 52.5 L53.5 41.2"
          stroke="url(#rsCyan)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#rsGlow)"
          className="rs-string"
        />

        <path
          d="M7.5 40.5 C9.2 42.2 11 41.8 12.8 39.2 C17.5 32.2 24.5 29.8 32 32.2 C39.5 29.8 46.5 32.2 51.2 39.2 C53 41.8 54.8 42.2 56.5 40.5"
          stroke="url(#rsGold)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d="M32 28.5 C24.5 28.5 19.5 24 19.8 17 C20 14 21.5 11.4 23.4 9.8 C22.5 14 23.4 18.8 26.5 21.6 C28.2 23.1 30 23.8 32 23.8 C34 23.8 35.8 23.1 37.5 21.6 C40.6 18.8 41.5 14 40.6 9.8 C42.5 11.4 44 14 44.2 17 C44.5 24 39.5 28.5 32 28.5 Z"
          fill="url(#rsGold)"
        />

        <path
          d="M32 5 L35.8 15.2 L32 19 L28.2 15.2 Z"
          fill="url(#rsGold)"
        />

        <path
          d="M32 18 L32 57.5"
          stroke="url(#rsGold)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        <path
          d="M28.8 55.2 L32 58.8 L35.2 55.2"
          stroke="url(#rsGold)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle cx="32" cy="32" r="3.4" fill="#070709" stroke="url(#rsGold)" strokeWidth="1.4" />
        <circle cx="32" cy="32" r="1.5" fill="#7DD3FC" filter="url(#rsGlow)" className="rs-core" />
        <circle cx="32" cy="52.5" r="1.4" fill="#7DD3FC" filter="url(#rsGlow)" className="rs-string" />
      </svg>

      {showWordmark && (
        <span className="rs-wordmark-stack">
          <strong className="rs-wordmark">RAYSTRA</strong>
          {subtitle ? <small className="rs-subtitle">{subtitle}</small> : null}
        </span>
      )}
    </span>
  );
}

export default RaystraLogo;