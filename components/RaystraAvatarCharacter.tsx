"use client";

import React from "react";
import { RAYSTRA_AVATARS, type AvatarAction, type AvatarId, type AvatarMood } from "@/lib/raystra-ai/avatars";

type RaystraAvatarCharacterProps = {
  avatarId?: AvatarId;
  mood?: AvatarMood;
  action?: AvatarAction;
  taskActive?: boolean;
  speaking?: boolean;
  scale?: number;
  selected?: boolean;
  onClick?: () => void;
};

export default function RaystraAvatarCharacter({
  avatarId = "maruti",
  mood = "happy",
  action = "idle",
  taskActive = false,
  speaking = false,
  scale = 1,
  selected = false,
  onClick,
}: RaystraAvatarCharacterProps) {
  const profile = RAYSTRA_AVATARS[avatarId] || RAYSTRA_AVATARS.maruti;
  const moving = Boolean(
    taskActive || speaking || action === "walk" || action === "point" || action === "talk" || action === "celebrate"
  );

  const legLeftAnim = moving ? "marutiLegL 0.78s ease-in-out infinite" : "none";
  const legRightAnim = moving ? "marutiLegR 0.78s ease-in-out infinite" : "none";
  const armRightAnim = moving ? "marutiArmGada 0.78s ease-in-out infinite" : "none";
  const tailAnim = moving ? "marutiTailWag 0.9s ease-in-out infinite" : "none";
  const bodyAnim =
    !moving
      ? "none"
      : speaking || action === "talk"
      ? "marutiTalk 0.45s ease-in-out infinite"
      : action === "celebrate"
      ? "marutiJump 0.8s ease-in-out infinite"
      : "marutiStride 0.78s ease-in-out infinite";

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
        @keyframes marutiStride {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25% { transform: translateY(-5px) rotate(-1.4deg); }
          75% { transform: translateY(-5px) rotate(1.4deg); }
        }
        @keyframes marutiTalk {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-3px) scale(1.02); }
        }
        @keyframes marutiJump {
          0%, 100% { transform: translateY(0px); }
          45% { transform: translateY(-12px); }
        }
        @keyframes marutiLegL {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(16deg); }
          75% { transform: rotate(-16deg); }
        }
        @keyframes marutiLegR {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-16deg); }
          75% { transform: rotate(16deg); }
        }
        @keyframes marutiArmGada {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-7deg); }
        }
        @keyframes marutiTailWag {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(10deg); }
        }
      `}</style>

      <div
        style={{
          animation: bodyAnim,
          filter: selected
            ? "drop-shadow(0 0 18px rgba(251,146,60,0.65))"
            : "drop-shadow(0 16px 24px rgba(0,0,0,0.6))",
        }}
      >
        <svg width="236" height="332" viewBox="0 0 240 340" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="mSkin" x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#fbd3b4" />
              <stop offset="55%" stopColor="#eeb084" />
              <stop offset="100%" stopColor="#cb8355" />
            </linearGradient>
            <linearGradient id="mHoodie" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e67e22" />
              <stop offset="55%" stopColor="#c86419" />
              <stop offset="100%" stopColor="#94430c" />
            </linearGradient>
            <linearGradient id="mCargo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6b6e58" />
              <stop offset="60%" stopColor="#525543" />
              <stop offset="100%" stopColor="#3a3d2f" />
            </linearGradient>
            <linearGradient id="mGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#a16207" />
            </linearGradient>
            <linearGradient id="mShirt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#faf5eb" />
              <stop offset="100%" stopColor="#dfd5c5" />
            </linearGradient>
          </defs>

          {/* Ground Contact Shadow */}
          <ellipse cx="122" cy="324" rx="64" ry="10" fill="rgba(0,0,0,0.45)" />

          {/* Curved Monkey Tail on Left-Back */}
          <g style={{ transformOrigin: "88px 232px", animation: tailAnim }}>
            <path
              d="M 88 232 C 46 238, 36 196, 56 184 C 70 176, 78 193, 65 201"
              stroke="#8c5432"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 88 232 C 47 237, 38 197, 56 185 C 68 178, 75 193, 64 200"
              stroke="#c98557"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Back Leg (Character's Right Leg - Left side in view) */}
          <g style={{ transformOrigin: "100px 218px", animation: legLeftAnim }}>
            <path d="M 85 216 L 114 216 L 111 286 L 83 286 Z" fill="url(#mCargo)" stroke="#23251d" strokeWidth="2.2" />
            {/* Side Cargo Pocket */}
            <rect x="78" y="236" width="11" height="26" rx="3.5" fill="#464939" stroke="#23251d" strokeWidth="1.8" />
            <path d="M 78 243 L 89 243" stroke="#23251d" strokeWidth="1.6" />
            {/* Back Sneaker */}
            <rect x="76" y="283" width="38" height="22" rx="9" fill="#f8fafc" stroke="#1e293b" strokeWidth="2" />
            <path d="M 79 293 Q 95 288 112 293" stroke="#d97706" strokeWidth="3.5" fill="none" />
            <rect x="74" y="300" width="42" height="8" rx="4" fill="#334155" />
          </g>

          {/* Front Stepping Leg (Character's Left Leg - Right side in view) */}
          <g style={{ transformOrigin: "138px 218px", animation: legRightAnim }}>
            <path d="M 121 216 L 154 216 L 157 290 L 122 290 Z" fill="url(#mCargo)" stroke="#23251d" strokeWidth="2.2" />
            {/* Knee Fold Lines */}
            <path d="M 126 254 Q 140 258 151 252" stroke="#2f3226" strokeWidth="2" strokeLinecap="round" fill="none" />
            {/* Right Cargo Pocket */}
            <rect x="150" y="236" width="11" height="27" rx="3.5" fill="#464939" stroke="#23251d" strokeWidth="1.8" />
            {/* Chunky Foreground Streetwear Sneaker */}
            <rect x="117" y="286" width="46" height="26" rx="11" fill="#fafaf9" stroke="#1e293b" strokeWidth="2.2" />
            <path d="M 121 297 Q 140 290 159 298" stroke="#d97706" strokeWidth="4.5" fill="none" />
            <line x1="132" y1="290" x2="148" y2="290" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="131" y1="294" x2="149" y2="294" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="115" y="306" width="50" height="10" rx="5" fill="#1e293b" />
          </g>

          {/* Inner Cream T-Shirt & Gold Pendant Necklace */}
          <path d="M 84 142 L 156 142 L 160 220 L 80 220 Z" fill="url(#mShirt)" stroke="#292524" strokeWidth="2" />
          <path d="M 96 184 Q 120 190 144 182" stroke="#b8ae9e" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Necklace & Medallion */}
          <path d="M 103 142 Q 120 166 137 142" stroke="#eab308" strokeWidth="2.4" fill="none" />
          <circle cx="120" cy="166" r="6.5" fill="url(#mGold)" stroke="#78350f" strokeWidth="1.6" />

          {/* Open Burnt-Orange Zip Hoodie */}
          <path d="M 79 140 L 106 142 L 104 222 L 75 222 Z" fill="url(#mHoodie)" stroke="#3b1a06" strokeWidth="2.2" />
          <path d="M 134 142 L 161 140 L 165 222 L 136 222 Z" fill="url(#mHoodie)" stroke="#3b1a06" strokeWidth="2.2" />
          {/* Hoodie Collar Lapels */}
          <path d="M 95 136 L 107 154 L 97 160 Z" fill="#b45309" stroke="#3b1a06" strokeWidth="1.8" />
          <path d="M 145 136 L 133 154 L 143 160 Z" fill="#b45309" stroke="#3b1a06" strokeWidth="1.8" />

          {/* Left Arm (Right side in view) with Hand in Cargo Pocket */}
          <path d="M 155 144 C 172 154, 174 186, 156 216 L 143 212 C 154 190, 152 168, 146 156 Z" fill="url(#mHoodie)" stroke="#3b1a06" strokeWidth="2.2" />
          <ellipse cx="149" cy="215" rx="7" ry="5.5" fill="url(#mSkin)" stroke="#431407" strokeWidth="1.6" />

          {/* Golden Gada + Right Arm Resting on Shoulder (Left side in view) */}
          <g style={{ transformOrigin: "86px 150px", animation: armRightAnim }}>
            {/* Gada Shaft */}
            <line x1="64" y1="138" x2="115" y2="180" stroke="url(#mGold)" strokeWidth="7.5" strokeLinecap="round" />
            <line x1="64" y1="138" x2="115" y2="180" stroke="#713f12" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="116" cy="181" r="4.5" fill="url(#mGold)" stroke="#713f12" strokeWidth="1.5" />

            {/* Gada Ornate Dome Head */}
            <g transform="rotate(-38 56 131)">
              <ellipse cx="56" cy="131" rx="25" ry="22" fill="url(#mGold)" stroke="#713f12" strokeWidth="2.4" />
              <ellipse cx="56" cy="131" rx="14" ry="21" fill="none" stroke="#a16207" strokeWidth="1.8" />
              <line x1="31" y1="131" x2="81" y2="131" stroke="#713f12" strokeWidth="2.2" />
              <path d="M 56 105 L 52 110 L 60 110 Z" fill="#fef08a" stroke="#713f12" strokeWidth="1.4" />
            </g>

            {/* Hoodie Sleeve Holding Gada */}
            <path d="M 82 144 C 62 156, 62 184, 88 182 L 95 168 C 80 168, 80 158, 90 152 Z" fill="url(#mHoodie)" stroke="#3b1a06" strokeWidth="2.2" />
            {/* Gripping Hand */}
            <circle cx="93" cy="164" r="9" fill="url(#mSkin)" stroke="#431407" strokeWidth="1.8" />
            <path d="M 88 161 L 97 161 M 88 165 L 97 165" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" />
          </g>

          {/* Neck */}
          <rect x="110" y="126" width="20" height="18" rx="7" fill="#d48c5e" />

          {/* Back Hair Volume */}
          <path d="M 74 86 C 64 106, 68 126, 82 132 L 158 132 C 172 126, 176 106, 166 86 Z" fill="#171b24" />

          {/* Ears & Gold Hoop Earrings */}
          <ellipse cx="77" cy="100" rx="9" ry="11" fill="url(#mSkin)" stroke="#431407" strokeWidth="1.8" />
          <ellipse cx="163" cy="100" rx="9" ry="11" fill="url(#mSkin)" stroke="#431407" strokeWidth="1.8" />
          <circle cx="77" cy="111" r="4" stroke="#eab308" strokeWidth="2.4" fill="none" />
          <circle cx="163" cy="111" r="4" stroke="#eab308" strokeWidth="2.4" fill="none" />

          {/* Cute Rounded Chibi Face */}
          <rect x="79" y="54" width="82" height="76" rx="36" fill="url(#mSkin)" stroke="#431407" strokeWidth="2" />

          {/* Top Hair Bun & Front Hair Locks */}
          <circle cx="120" cy="34" r="17" fill="#171b24" stroke="#090d16" strokeWidth="2" />
          <path d="M 105 43 Q 120 47 135 43" stroke="#eab308" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <path d="M 78 84 C 76 52, 164 52, 162 84 C 148 68, 92 68, 78 84 Z" fill="#171b24" />
          <path d="M 82 72 Q 74 82 79 92" stroke="#171b24" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M 158 72 Q 166 82 161 92" stroke="#171b24" strokeWidth="5" strokeLinecap="round" fill="none" />

          {/* Ornate Golden Mukut Crown with Red Jewel */}
          <path
            d="M 81 66 Q 100 56 120 42 Q 140 56 159 66 L 154 73 Q 120 62 86 73 Z"
            fill="url(#mGold)"
            stroke="#713f12"
            strokeWidth="2"
          />
          <circle cx="120" cy="56" r="5.5" fill="#dc2626" stroke="#fef08a" strokeWidth="1.8" />
          <circle cx="102" cy="63" r="2.6" fill="#fef08a" />
          <circle cx="138" cy="63" r="2.6" fill="#fef08a" />

          {/* Sacred Tilak on Forehead */}
          <path d="M 116 68 L 116 82 Q 120 85 124 82 L 124 68" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <line x1="120" y1="70" x2="120" y2="82" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />

          {/* Confident Cute Eyebrows */}
          <path
            d={mood === "focused" ? "M 91 88 L 109 92" : "M 91 89 Q 100 84 109 90"}
            stroke="#171b24"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={mood === "focused" ? "M 131 92 L 149 88" : "M 131 90 Q 140 84 149 89"}
            stroke="#171b24"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Large Expressive Eyes with Warm Amber Iris & Highlights */}
          <ellipse cx="100" cy="99" rx="7.5" ry="8.5" fill="#1c1917" />
          <circle cx="100" cy="100" r="5" fill="#5c2d16" />
          <circle cx="100" cy="99" r="3.4" fill="#090d16" />
          <circle cx="97.5" cy="96" r="2.8" fill="#ffffff" />
          <circle cx="102.5" cy="102.5" r="1.3" fill="#fde68a" />

          <ellipse cx="140" cy="99" rx="7.5" ry="8.5" fill="#1c1917" />
          <circle cx="140" cy="100" r="5" fill="#5c2d16" />
          <circle cx="140" cy="99" r="3.4" fill="#090d16" />
          <circle cx="137.5" cy="96" r="2.8" fill="#ffffff" />
          <circle cx="142.5" cy="102.5" r="1.3" fill="#fde68a" />

          {/* Cute Nose & Soft Blush */}
          <path d="M 118 105 Q 120 107 122 105" stroke="#8c4a27" strokeWidth="2" strokeLinecap="round" fill="none" />
          <ellipse cx="89" cy="108" rx="5.5" ry="3" fill="rgba(244,63,94,0.34)" />
          <ellipse cx="151" cy="108" rx="5.5" ry="3" fill="rgba(244,63,94,0.34)" />

          {/* Cute Confident Smile / Speaking Mouth */}
          {speaking || action === "talk" ? (
            <path d="M 110 114 Q 120 126 130 114 Q 120 118 110 114 Z" fill="#e11d48" stroke="#3b1a06" strokeWidth="2" />
          ) : (
            <path d="M 109 114 Q 120 122 131 113" stroke="#3b1a06" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          )}
        </svg>
      </div>

      <div
        style={{
          marginTop: -6,
          padding: "5px 15px",
          borderRadius: 999,
          background: "rgba(234, 88, 12, 0.22)",
          color: "#ffedd5",
          border: `1px solid ${profile.accentColor}`,
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: "0.04em",
        }}
      >
        Maruti
      </div>
    </div>
  );
}