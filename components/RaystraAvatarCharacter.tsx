"use client";

import React from "react";
import { RAYSTRA_AVATARS, type AvatarAction, type AvatarId, type AvatarMood } from "@/lib/raystra-ai/avatars";

type RaystraAvatarCharacterProps = {
  avatarId: AvatarId;
  mood?: AvatarMood;
  action?: AvatarAction;
  speaking?: boolean;
  scale?: number;
  selected?: boolean;
  onClick?: () => void;
};

export default function RaystraAvatarCharacter({
  avatarId,
  mood = "happy",
  action = "walk",
  speaking = false,
  scale = 1,
  selected = false,
  onClick,
}: RaystraAvatarCharacterProps) {
  const profile = RAYSTRA_AVATARS[avatarId];
  const isBlue = avatarId === "cuba" || avatarId === "chiku";
  const skinMain = isBlue ? "#89c4e1" : "#f2ad7e";
  const skinShade = isBlue ? "#67a8c9" : "#d88d5d";
  const skinHighlight = isBlue ? "#bce3f5" : "#fbd0b0";

  const animClass =
    speaking || action === "talk"
      ? "raystra-char-talk"
      : action === "point"
      ? "raystra-char-point"
      : action === "celebrate"
      ? "raystra-char-celebrate"
      : action === "walk"
      ? "raystra-char-walk"
      : "raystra-char-breathe";

  const mouthSvg =
    speaking || action === "talk"
      ? '<path d="M 91 93 Q 100 105 109 93 Q 100 97 91 93 Z" fill="#e11d48" stroke="#1e293b" stroke-width="2" />'
      : mood === "curious"
      ? '<ellipse cx="100" cy="95" rx="4.2" ry="5" fill="#fb7185" stroke="#1e293b" stroke-width="2" />'
      : mood === "focused"
      ? '<path d="M 93 95 Q 100 93 107 95" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round" fill="none" />'
      : '<path d="M 90 92 Q 100 101 110 92" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round" fill="none" />';

  const browLeft =
    mood === "focused"
      ? "M 77 73 L 92 77"
      : mood === "curious"
      ? "M 77 71 Q 85 66 92 72"
      : mood === "teaching"
      ? "M 77 70 Q 85 67 92 73"
      : "M 77 73 Q 85 69 92 73";

  const browRight =
    mood === "focused"
      ? "M 108 77 L 123 73"
      : mood === "curious"
      ? "M 108 73 Q 115 69 123 74"
      : mood === "teaching"
      ? "M 108 73 Q 115 67 123 70"
      : "M 108 73 Q 115 69 123 73";

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "center",
        cursor: onClick ? "pointer" : "default",
        transform: `scale(${scale})`,
        transformOrigin: "bottom center",
        userSelect: "none",
      }}
    >
      <style>{`
        @keyframes raystraCharBreathe {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes raystraCharWalk {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
          25% { transform: translateY(-6px) rotate(1.2deg); }
          50% { transform: translateY(0px) rotate(1.5deg); }
          75% { transform: translateY(-6px) rotate(-1.2deg); }
        }
        @keyframes raystraCharTalk {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-4px) scale(1.025); }
        }
        @keyframes raystraCharPoint {
          0%, 100% { transform: translateX(0px) rotate(0deg); }
          50% { transform: translateX(7px) rotate(2.5deg); }
        }
        @keyframes raystraCharCelebrate {
          0%, 100% { transform: translateY(0px) scale(1); }
          45% { transform: translateY(-12px) scale(1.03); }
        }
        .raystra-char-breathe { animation: raystraCharBreathe 2.6s ease-in-out infinite; }
        .raystra-char-walk { animation: raystraCharWalk 0.85s ease-in-out infinite; }
        .raystra-char-talk { animation: raystraCharTalk 0.48s ease-in-out infinite; }
        .raystra-char-point { animation: raystraCharPoint 1.1s ease-in-out infinite; }
        .raystra-char-celebrate { animation: raystraCharCelebrate 0.85s ease-in-out infinite; }
      `}</style>

      <div
        className={animClass}
        style={{
          filter: selected
            ? `drop-shadow(0 0 14px ${profile.accentColor})`
            : "drop-shadow(0 12px 18px rgba(0,0,0,0.5))",
        }}
      >
        <svg width="186" height="264" viewBox="0 0 200 284" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id={`skinGrad-${avatarId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skinHighlight} />
              <stop offset="55%" stopColor={skinMain} />
              <stop offset="100%" stopColor={skinShade} />
            </linearGradient>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          <ellipse cx="100" cy="272" rx="46" ry="7.5" fill="rgba(0,0,0,0.38)" />

          {/* Maruti Tail */}
          {avatarId === "maruti" && (
            <path
              d="M 74 198 C 36 198, 30 158, 52 152 C 65 148, 68 164, 56 168"
              stroke="#b87344"
              strokeWidth="7.5"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* Cuba Long Hair Back */}
          {avatarId === "cuba" && (
            <path
              d="M 58 64 C 44 100, 48 138, 66 152 L 134 152 C 152 138, 156 100, 142 64 Z"
              fill="#171d29"
            />
          )}

          {/* Cargo Pants & Shaded Legs */}
          <path d="M 71 180 L 96 180 L 94 242 L 70 242 Z" fill={avatarId === "maruti" ? "#545b47" : "#222733"} />
          <path d="M 104 180 L 129 180 L 130 242 L 106 242 Z" fill={avatarId === "maruti" ? "#545b47" : "#222733"} />
          <rect x="65" y="198" width="10" height="24" rx="3.5" fill={avatarId === "maruti" ? "#434938" : "#181c26"} />
          <rect x="125" y="198" width="10" height="24" rx="3.5" fill={avatarId === "maruti" ? "#434938" : "#181c26"} />
          {avatarId === "cuba" && <rect x="67" y="205" width="4" height="15" rx="2" fill="#f97316" />}

          {/* Sneakers */}
          <rect x="63" y="239" width="34" height="19" rx="8.5" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
          <rect x="62" y="252" width="36" height="7" rx="3.5" fill="#ffffff" />
          <rect x="103" y="239" width="34" height="19" rx="8.5" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
          <rect x="102" y="252" width="36" height="7" rx="3.5" fill="#ffffff" />

          {/* Outfits */}
          {avatarId === "cuba" && (
            <g>
              <path d="M 64 118 L 136 118 L 142 186 L 58 186 Z" fill="#171b24" />
              <rect x="49" y="122" width="18" height="38" rx="8.5" fill="#171b24" />
              <rect x="133" y="122" width="18" height="38" rx="8.5" fill="#171b24" />
              <path d="M 80 118 Q 100 148 120 118" stroke="#7c2d12" strokeWidth="4.2" strokeDasharray="3 3" fill="none" />
              <rect x="73" y="112" width="13" height="14" rx="5" fill="#334155" />
              <rect x="114" y="112" width="13" height="14" rx="5" fill="#334155" />
              <path d="M 116 142 L 116 156 M 111 146 Q 116 151 121 146" stroke="url(#goldGrad)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 62 176 L 73 200" stroke="#f97316" strokeWidth="6.5" strokeLinecap="round" />
            </g>
          )}

          {avatarId === "maruti" && (
            <g>
              <path d="M 66 118 L 134 118 L 138 186 L 62 186 Z" fill="#f7f1e5" />
              <path d="M 62 118 L 88 118 L 88 186 L 58 186 Z" fill="#ea580c" />
              <path d="M 112 118 L 138 118 L 142 186 L 112 186 Z" fill="#ea580c" />
              <rect x="48" y="122" width="18" height="38" rx="8.5" fill="#ea580c" />
              <rect x="134" y="122" width="18" height="38" rx="8.5" fill="#ea580c" />
              <circle cx="100" cy="144" r="5.5" fill="url(#goldGrad)" />
            </g>
          )}

          {avatarId === "chiku" && (
            <g>
              <path d="M 65 118 L 135 118 L 139 186 L 61 186 Z" fill="#faf7f0" />
              <rect x="50" y="122" width="18" height="35" rx="8.5" fill="#faf7f0" />
              <rect x="132" y="122" width="18" height="35" rx="8.5" fill="#faf7f0" />
              <path d="M 75 118 L 129 166" stroke="#1e293b" strokeWidth="7.5" strokeLinecap="round" />
              <rect x="106" y="148" width="27" height="17" rx="6" fill="#0f172a" />
            </g>
          )}

          {/* Hands */}
          <circle cx="58" cy="166" r="7.5" fill={`url(#skinGrad-${avatarId})`} />
          <circle cx="142" cy="166" r="7.5" fill={`url(#skinGrad-${avatarId})`} />

          {/* Props */}
          {avatarId === "cuba" && (
            <g>
              <line x1="42" y1="52" x2="42" y2="264" stroke="url(#goldGrad)" strokeWidth="4.8" strokeLinecap="round" />
              <path d="M 42 28 L 42 56 M 30 39 Q 30 55 42 55 Q 54 55 54 39" stroke="#fbbf24" strokeWidth="4.2" strokeLinecap="round" fill="none" />
            </g>
          )}
          {avatarId === "maruti" && (
            <g>
              <line x1="54" y1="116" x2="96" y2="152" stroke="url(#goldGrad)" strokeWidth="5.2" strokeLinecap="round" />
              <circle cx="48" cy="106" r="19" fill="url(#goldGrad)" stroke="#fef08a" strokeWidth="2" />
            </g>
          )}
          {avatarId === "chiku" && (
            <g>
              <line x1="126" y1="164" x2="176" y2="182" stroke="url(#goldGrad)" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="144" cy="170.5" r="1.5" fill="#78350f" />
              <circle cx="152" cy="173.5" r="1.5" fill="#78350f" />
              <circle cx="160" cy="176.5" r="1.5" fill="#78350f" />
            </g>
          )}

          {/* Cute Chibi Head */}
          <rect x="91" y="104" width="18" height="16" rx="7" fill={skinShade} />
          <circle cx="62" cy="84" r="8.5" fill={`url(#skinGrad-${avatarId})`} />
          <circle cx="138" cy="84" r="8.5" fill={`url(#skinGrad-${avatarId})`} />
          <circle cx="62" cy="92.5" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />
          <circle cx="138" cy="92.5" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />

          <rect x="64" y="42" width="72" height="67" rx="32" fill={`url(#skinGrad-${avatarId})`} />

          {avatarId === "cuba" && (
            <g>
              <circle cx="100" cy="27" r="16" fill="#171d29" />
              <path d="M 64 64 C 64 38, 136 38, 136 64 C 122 51, 78 51, 64 64 Z" fill="#171d29" />
              <path d="M 74 32 A 10.5 10.5 0 1 0 87 44 A 8.5 8.5 0 1 1 74 32 Z" fill="#f8fafc" />
              <line x1="90" y1="55" x2="110" y2="55" stroke="#f8fafc" strokeWidth="2.1" strokeLinecap="round" />
              <line x1="90" y1="59.5" x2="110" y2="59.5" stroke="#f8fafc" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="100" cy="64" r="2.3" fill="#ef4444" />
            </g>
          )}

          {avatarId === "maruti" && (
            <g>
              <path d="M 64 64 C 64 38, 136 38, 136 64 C 120 52, 80 52, 64 64 Z" fill="#1b202b" />
              <path d="M 72 45 L 100 21 L 128 45 Z" fill="url(#goldGrad)" stroke="#fef08a" strokeWidth="1.8" />
              <circle cx="100" cy="36" r="4.2" fill="#dc2626" />
              <path d="M 97 53 L 97 65 M 103 53 L 103 65 M 100 55 L 100 65" stroke="#f8fafc" strokeWidth="2.1" strokeLinecap="round" />
            </g>
          )}

          {avatarId === "chiku" && (
            <g>
              <path d="M 62 66 C 58 36, 142 36, 138 66 C 122 51, 78 51, 62 66 Z" fill="#171d29" />
              <circle cx="70" cy="54" r="8.5" fill="#171d29" />
              <circle cx="130" cy="54" r="8.5" fill="#171d29" />
              <ellipse cx="128" cy="32" rx="10.5" ry="14.5" transform="rotate(24 128 32)" fill="#10b981" />
              <ellipse cx="128" cy="32" rx="5.2" ry="8.5" transform="rotate(24 128 32)" fill="#1d4ed8" />
              <circle cx="128" cy="32" r="2.6" fill="#fbbf24" />
              <path d="M 98 54 L 100 65 L 102 54" stroke="#f8fafc" strokeWidth="2.1" fill="none" />
            </g>
          )}

          {/* Cute Anime Eyes & Brows */}
          <path d={browLeft} stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          <path d={browRight} stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />

          <ellipse cx="85" cy="82" rx="6.2" ry="7" fill="#0f172a" />
          <circle cx="82.8" cy="79.5" r="2.4" fill="#ffffff" />
          <circle cx="87.2" cy="84.5" r="1.2" fill="#bae6fd" />

          <ellipse cx="115" cy="82" rx="6.2" ry="7" fill="#0f172a" />
          <circle cx="112.8" cy="79.5" r="2.4" fill="#ffffff" />
          <circle cx="117.2" cy="84.5" r="1.2" fill="#bae6fd" />

          <ellipse cx="75" cy="90" rx="5" ry="2.8" fill="rgba(251,113,133,0.42)" />
          <ellipse cx="125" cy="90" rx="5" ry="2.8" fill="rgba(251,113,133,0.42)" />

          <g dangerouslySetInnerHTML={{ __html: mouthSvg }} />
        </svg>
      </div>

      <div
        style={{
          marginTop: -4,
          padding: "4px 12px",
          borderRadius: 999,
          background: selected ? profile.accentColor : "rgba(15, 23, 42, 0.9)",
          color: selected ? "#06101d" : "#f8fafc",
          border: `1px solid ${profile.accentColor}`,
          fontSize: 11.5,
          fontWeight: 800,
        }}
      >
        {profile.name}
      </div>
    </div>
  );
}