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
  action = "idle",
  speaking = false,
  scale = 1,
  selected = false,
  onClick,
}: RaystraAvatarCharacterProps) {
  const profile = RAYSTRA_AVATARS[avatarId];
  const isBlueSkin = avatarId === "cuba" || avatarId === "chiku";
  const skinColor = isBlueSkin ? "#8ecae6" : "#f4b183";
  const skinShadow = isBlueSkin ? "#6aaed1" : "#df9464";

  const animClass =
    action === "walk"
      ? "raystra-av-walk"
      : action === "point"
      ? "raystra-av-point"
      : action === "celebrate"
      ? "raystra-av-celebrate"
      : speaking || action === "talk"
      ? "raystra-av-talk"
      : "raystra-av-idle";

  const mouthPath =
    speaking || action === "talk"
      ? "M 92 92 Q 100 103 108 92 Q 100 96 92 92 Z"
      : mood === "excited" || mood === "happy"
      ? "M 91 91 Q 100 100 109 91"
      : mood === "curious"
      ? "M 96 93 A 4 4 0 1 0 104 93 A 4 4 0 1 0 96 93"
      : mood === "focused"
      ? "M 93 93 L 107 93"
      : "M 92 92 Q 100 97 108 92";

  const leftBrow =
    mood === "focused"
      ? "M 80 73 L 92 76"
      : mood === "curious"
      ? "M 80 71 Q 86 68 92 72"
      : "M 80 73 Q 86 70 92 73";
  const rightBrow =
    mood === "focused"
      ? "M 108 76 L 120 73"
      : mood === "curious"
      ? "M 108 73 Q 114 71 120 74"
      : "M 108 73 Q 114 70 120 73";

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
        @keyframes raystraFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes raystraWalk {
          0%, 100% { transform: translateY(0px) rotate(-2deg); }
          25% { transform: translateY(-7px) rotate(1deg); }
          50% { transform: translateY(0px) rotate(2deg); }
          75% { transform: translateY(-7px) rotate(-1deg); }
        }
        @keyframes raystraTalk {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-4px) scale(1.02); }
        }
        @keyframes raystraPoint {
          0%, 100% { transform: translateX(0px) rotate(0deg); }
          50% { transform: translateX(6px) rotate(3deg); }
        }
        @keyframes raystraCelebrate {
          0%, 100% { transform: translateY(0px) scale(1); }
          40% { transform: translateY(-14px) scale(1.04); }
        }
        .raystra-av-idle { animation: raystraFloat 2.8s ease-in-out infinite; }
        .raystra-av-walk { animation: raystraWalk 0.85s ease-in-out infinite; }
        .raystra-av-talk { animation: raystraTalk 0.55s ease-in-out infinite; }
        .raystra-av-point { animation: raystraPoint 1.2s ease-in-out infinite; }
        .raystra-av-celebrate { animation: raystraCelebrate 0.9s ease-in-out infinite; }
      `}</style>

      <div
        className={animClass}
        style={{
          position: "relative",
          filter: selected
            ? `drop-shadow(0 0 14px ${profile.accentColor})`
            : "drop-shadow(0 10px 16px rgba(0,0,0,0.45))",
        }}
      >
        <svg width="176" height="248" viewBox="0 0 200 280" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Ground Shadow */}
          <ellipse cx="100" cy="268" rx="44" ry="8" fill="rgba(0,0,0,0.35)" />

          {/* Maruti Monkey Tail */}
          {avatarId === "maruti" && (
            <path
              d="M 76 196 C 44 196, 38 164, 54 156 C 64 151, 68 164, 58 169"
              stroke="#c67d4e"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* Cuba Back Flowing Hair */}
          {avatarId === "cuba" && (
            <path
              d="M 62 66 C 50 96, 52 132, 66 146 L 134 146 C 148 132, 150 96, 138 66 Z"
              fill="#1b2230"
            />
          )}

          {/* Legs & Cargo Pants */}
          <g>
            {/* Left Leg */}
            <rect x="74" y="182" width="22" height="58" rx="8" fill={avatarId === "maruti" ? "#575c4b" : "#252a34"} />
            {/* Right Leg */}
            <rect x="104" y="182" width="22" height="58" rx="8" fill={avatarId === "maruti" ? "#575c4b" : "#252a34"} />
            {/* Cargo Pockets */}
            <rect x="69" y="198" width="9" height="22" rx="3" fill={avatarId === "maruti" ? "#474c3d" : "#1c2028"} />
            <rect x="122" y="198" width="9" height="22" rx="3" fill={avatarId === "maruti" ? "#474c3d" : "#1c2028"} />
            {avatarId === "cuba" && <rect x="71" y="204" width="4" height="14" rx="2" fill="#f97316" />}
          </g>

          {/* Chunky Streetwear Sneakers */}
          <g>
            <rect x="66" y="236" width="32" height="18" rx="8" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
            <rect x="65" y="248" width="34" height="7" rx="3.5" fill="#f8fafc" />
            <rect x="102" y="236" width="32" height="18" rx="8" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
            <rect x="101" y="248" width="34" height="7" rx="3.5" fill="#f8fafc" />
          </g>

          {/* Torso & Streetwear Outfits */}
          {avatarId === "cuba" && (
            <g>
              {/* Black Oversized Tee + Gold Trishul Emblem + Rudraksha + Headphones */}
              <path d="M 66 118 L 134 118 L 140 186 L 60 186 Z" fill="#181c24" />
              <rect x="52" y="122" width="18" height="36" rx="8" fill="#181c24" />
              <rect x="130" y="122" width="18" height="36" rx="8" fill="#181c24" />
              {/* Rudraksha Necklace */}
              <path d="M 82 118 Q 100 144 118 118" stroke="#92400e" strokeWidth="4" strokeDasharray="3 3" fill="none" />
              {/* Neck Headphones */}
              <rect x="75" y="112" width="12" height="14" rx="5" fill="#475569" />
              <rect x="113" y="112" width="12" height="14" rx="5" fill="#475569" />
              {/* Gold Chest Emblem */}
              <path d="M 114 140 L 114 154 M 109 144 Q 114 149 119 144" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
              {/* Orange Waist Sash */}
              <path d="M 64 176 L 74 198" stroke="#f97316" strokeWidth="6" strokeLinecap="round" />
            </g>
          )}

          {avatarId === "maruti" && (
            <g>
              {/* Cream Inner Tee + Orange Zip Hoodie + Gold Pendant */}
              <path d="M 68 118 L 132 118 L 136 186 L 64 186 Z" fill="#f5efe6" />
              <path d="M 64 118 L 88 118 L 88 186 L 60 186 Z" fill="#ea580c" />
              <path d="M 112 118 L 136 118 L 140 186 L 112 186 Z" fill="#ea580c" />
              <rect x="50" y="122" width="18" height="38" rx="8" fill="#ea580c" />
              <rect x="132" y="122" width="18" height="38" rx="8" fill="#ea580c" />
              <circle cx="100" cy="142" r="5" fill="#facc15" />
            </g>
          )}

          {avatarId === "chiku" && (
            <g>
              {/* Boxy Cream Tee + Black Crossbody Sling Bag */}
              <path d="M 66 118 L 134 118 L 138 186 L 62 186 Z" fill="#f8f5ee" />
              <rect x="52" y="122" width="18" height="34" rx="8" fill="#f8f5ee" />
              <rect x="130" y="122" width="18" height="34" rx="8" fill="#f8f5ee" />
              {/* Crossbody Strap & Pouch */}
              <path d="M 76 118 L 128 164" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" />
              <rect x="106" y="146" width="26" height="16" rx="6" fill="#0f172a" />
            </g>
          )}

          {/* Arms & Hands */}
          <rect x="54" y="152" width="13" height="24" rx="6.5" fill={skinColor} />
          <rect x="133" y="152" width="13" height="24" rx="6.5" fill={skinColor} />

          {/* Signature Sacred Props */}
          {avatarId === "cuba" && (
            <g>
              {/* Tall Golden Trishul on Left */}
              <line x1="44" y1="54" x2="44" y2="262" stroke="#d97706" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M 44 32 L 44 58 M 33 42 Q 33 56 44 56 Q 55 56 55 42" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" fill="none" />
            </g>
          )}
          {avatarId === "maruti" && (
            <g>
              {/* Golden Gada Resting on Shoulder */}
              <line x1="56" y1="116" x2="96" y2="152" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />
              <circle cx="50" cy="108" r="18" fill="#f59e0b" stroke="#fde047" strokeWidth="2.5" />
            </g>
          )}
          {avatarId === "chiku" && (
            <g>
              {/* Golden Bansuri Flute in Right Hand */}
              <line x1="126" y1="162" x2="174" y2="180" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" />
              <circle cx="144" cy="168.5" r="1.4" fill="#78350f" />
              <circle cx="152" cy="171.5" r="1.4" fill="#78350f" />
              <circle cx="160" cy="174.5" r="1.4" fill="#78350f" />
            </g>
          )}

          {/* Neck & Cute Chibi Head */}
          <rect x="92" y="104" width="16" height="16" rx="6" fill={skinShadow} />
          <circle cx="64" cy="84" r="8" fill={skinColor} />
          <circle cx="136" cy="84" r="8" fill={skinColor} />
          {/* Gold Earrings */}
          <circle cx="64" cy="92" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />
          <circle cx="136" cy="92" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />

          <rect x="66" y="44" width="68" height="64" rx="30" fill={skinColor} />

          {/* Hair & Headgear per Character */}
          {avatarId === "cuba" && (
            <g>
              {/* Top Jata Bun + Crescent Moon + Tripundra Tilak */}
              <circle cx="100" cy="30" r="15" fill="#1b2230" />
              <path d="M 66 64 C 66 40, 134 40, 134 64 C 122 52, 78 52, 66 64 Z" fill="#1b2230" />
              <path d="M 76 34 A 10 10 0 1 0 88 45 A 8 8 0 1 1 76 34 Z" fill="#f8fafc" />
              <line x1="91" y1="56" x2="109" y2="56" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
              <line x1="91" y1="60" x2="109" y2="60" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
              <circle cx="100" cy="64" r="2.2" fill="#ef4444" />
            </g>
          )}

          {avatarId === "maruti" && (
            <g>
              {/* Golden Crown + Dark Hair + Vertical Tilak */}
              <path d="M 66 64 C 66 40, 134 40, 134 64 C 120 53, 80 53, 66 64 Z" fill="#1f242d" />
              <path d="M 74 46 L 100 24 L 126 46 Z" fill="#f59e0b" stroke="#fde047" strokeWidth="2" />
              <circle cx="100" cy="38" r="4" fill="#dc2626" />
              <path d="M 97 54 L 97 65 M 103 54 L 103 65 M 100 56 L 100 65" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}

          {avatarId === "chiku" && (
            <g>
              {/* Curly Hair + Peacock Feather + Tilak */}
              <path d="M 64 66 C 60 38, 140 38, 136 66 C 122 52, 78 52, 64 66 Z" fill="#181e29" />
              <circle cx="72" cy="54" r="8" fill="#181e29" />
              <circle cx="128" cy="54" r="8" fill="#181e29" />
              {/* Mor Pankh (Peacock Feather) */}
              <ellipse cx="126" cy="34" rx="10" ry="14" transform="rotate(24 126 34)" fill="#10b981" />
              <ellipse cx="126" cy="34" rx="5" ry="8" transform="rotate(24 126 34)" fill="#1d4ed8" />
              <circle cx="126" cy="34" r="2.5" fill="#fbbf24" />
              <path d="M 98 55 L 100 65 L 102 55" stroke="#f8fafc" strokeWidth="2" fill="none" />
            </g>
          )}

          {/* Expressive Eyes, Eyebrows & Cheek Blush */}
          <path d={leftBrow} stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />
          <path d={rightBrow} stroke="#1e293b" strokeWidth="2.6" strokeLinecap="round" />

          <circle cx="86" cy="82" r="5.5" fill="#0f172a" />
          <circle cx="84.2" cy="80.2" r="2" fill="#ffffff" />
          <circle cx="114" cy="82" r="5.5" fill="#0f172a" />
          <circle cx="112.2" cy="80.2" r="2" fill="#ffffff" />

          <ellipse cx="77" cy="89" rx="4.5" ry="2.5" fill="rgba(244,63,94,0.35)" />
          <ellipse cx="123" cy="89" rx="4.5" ry="2.5" fill="rgba(244,63,94,0.35)" />

          {/* Mouth & Expressions */}
          <path
            d={mouthPath}
            stroke="#1e293b"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill={speaking || action === "talk" ? "#ef4444" : "none"}
          />
        </svg>
      </div>

      {/* Name & Mood Pill */}
      <div
        style={{
          marginTop: -4,
          padding: "4px 12px",
          borderRadius: 999,
          background: selected ? profile.accentColor : "rgba(15, 23, 42, 0.88)",
          color: selected ? "#06101d" : "#f8fafc",
          border: `1px solid ${profile.accentColor}`,
          fontSize: 11.5,
          fontWeight: 800,
          letterSpacing: "0.03em",
        }}
      >
        {profile.name} · {mood.toUpperCase()}
      </div>
    </div>
  );
}