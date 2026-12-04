"use client";

import React from "react";
import { RAYSTRA_AVATARS, type AvatarAction, type AvatarId, type AvatarMood } from "@/lib/raystra-ai/avatars";

type RaystraAvatarCharacterProps = {
  avatarId: AvatarId;
  mood?: AvatarMood;
  action?: AvatarAction;
  taskActive?: boolean;
  speaking?: boolean;
  scale?: number;
  selected?: boolean;
  onClick?: () => void;
};

export default function RaystraAvatarCharacter({
  avatarId,
  mood = "happy",
  action = "idle",
  taskActive = false,
  speaking = false,
  scale = 1,
  selected = false,
  onClick,
}: RaystraAvatarCharacterProps) {
  const profile = RAYSTRA_AVATARS[avatarId];
  const isBlue = avatarId === "cuba" || avatarId === "chiku";
  const skinMain = isBlue ? "#89c4e1" : "#f2ad7e";
  const skinShade = isBlue ? "#5f9ec0" : "#cf8253";
  const skinLight = isBlue ? "#c4e8f8" : "#fdd5b8";

  const moving = Boolean(taskActive || speaking || action === "walk" || action === "point" || action === "talk" || action === "celebrate");

  const legLeftAnim = moving ? "raystraLegLeft 0.78s ease-in-out infinite" : "none";
  const legRightAnim = moving ? "raystraLegRight 0.78s ease-in-out infinite" : "none";
  const armLeftAnim =
    action === "point" && moving
      ? "raystraArmPoint 0.9s ease-in-out infinite"
      : moving
      ? "raystraArmSwingA 0.78s ease-in-out infinite"
      : "none";
  const armRightAnim = moving ? "raystraArmSwingB 0.78s ease-in-out infinite" : "none";
  const bodyAnim =
    !moving
      ? "none"
      : speaking || action === "talk"
      ? "raystraBodyTalk 0.45s ease-in-out infinite"
      : action === "celebrate"
      ? "raystraBodyJump 0.8s ease-in-out infinite"
      : "raystraBodyStride 0.78s ease-in-out infinite";

  const mouthEl =
    speaking || action === "talk" ? (
      <path d="M 91 93 Q 100 105 109 93 Q 100 97 91 93 Z" fill="#e11d48" stroke="#1e293b" strokeWidth="2" />
    ) : mood === "curious" ? (
      <ellipse cx="100" cy="95" rx="4" ry="4.8" fill="#fb7185" stroke="#1e293b" strokeWidth="2" />
    ) : mood === "focused" ? (
      <path d="M 93 95 Q 100 93 107 95" stroke="#1e293b" strokeWidth="2.3" strokeLinecap="round" fill="none" />
    ) : (
      <path d="M 90 92 Q 100 100 110 92" stroke="#1e293b" strokeWidth="2.3" strokeLinecap="round" fill="none" />
    );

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
        @keyframes raystraBodyStride {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25% { transform: translateY(-5px) rotate(-1.5deg); }
          75% { transform: translateY(-5px) rotate(1.5deg); }
        }
        @keyframes raystraBodyTalk {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-3px) scale(1.02); }
        }
        @keyframes raystraBodyJump {
          0%, 100% { transform: translateY(0px); }
          45% { transform: translateY(-11px); }
        }
        @keyframes raystraLegLeft {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(18deg); }
          75% { transform: rotate(-18deg); }
        }
        @keyframes raystraLegRight {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-18deg); }
          75% { transform: rotate(18deg); }
        }
        @keyframes raystraArmSwingA {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-22deg); }
          75% { transform: rotate(20deg); }
        }
        @keyframes raystraArmSwingB {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(20deg); }
          75% { transform: rotate(-22deg); }
        }
        @keyframes raystraArmPoint {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-34deg); }
        }
      `}</style>

      <div
        style={{
          animation: bodyAnim,
          filter: selected
            ? `drop-shadow(0 0 14px ${profile.accentColor})`
            : "drop-shadow(0 14px 20px rgba(0,0,0,0.55))",
        }}
      >
        <svg width="190" height="268" viewBox="0 0 200 284" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id={`avSkin-${avatarId}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={skinLight} />
              <stop offset="50%" stopColor={skinMain} />
              <stop offset="100%" stopColor={skinShade} />
            </linearGradient>
            <linearGradient id={`avCloth-${avatarId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="avGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          <ellipse cx="100" cy="272" rx="48" ry="8" fill="rgba(0,0,0,0.42)" />

          {/* Maruti Monkey Tail */}
          {avatarId === "maruti" && (
            <path
              d="M 74 196 C 36 196, 30 156, 52 150 C 65 147, 68 163, 56 167"
              stroke="#b87344"
              strokeWidth="7.5"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {/* Cuba Long Flowing Hair */}
          {avatarId === "cuba" && (
            <path
              d="M 58 64 C 44 100, 48 138, 66 152 L 134 152 C 152 138, 156 100, 142 64 Z"
              fill="#171d29"
            />
          )}

          {/* Articulated Left Leg */}
          <g style={{ transformOrigin: "83px 182px", animation: legLeftAnim }}>
            <rect x="72" y="182" width="22" height="58" rx="8" fill={avatarId === "maruti" ? "#545b47" : "#222733"} />
            <rect x="66" y="198" width="9" height="23" rx="3" fill={avatarId === "maruti" ? "#434938" : "#181c26"} />
            {avatarId === "cuba" && <rect x="68" y="204" width="4" height="15" rx="2" fill="#f97316" />}
            <rect x="64" y="238" width="34" height="19" rx="8.5" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
            <rect x="63" y="251" width="36" height="7" rx="3.5" fill="#ffffff" />
          </g>

          {/* Articulated Right Leg */}
          <g style={{ transformOrigin: "117px 182px", animation: legRightAnim }}>
            <rect x="106" y="182" width="22" height="58" rx="8" fill={avatarId === "maruti" ? "#545b47" : "#222733"} />
            <rect x="125" y="198" width="9" height="23" rx="3" fill={avatarId === "maruti" ? "#434938" : "#181c26"} />
            <rect x="102" y="238" width="34" height="19" rx="8.5" fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#f8fafc" : "#1e293b"} />
            <rect x="101" y="251" width="36" height="7" rx="3.5" fill="#ffffff" />
          </g>

          {/* Torso Outfits */}
          {avatarId === "cuba" && (
            <g>
              <path d="M 64 118 L 136 118 L 142 186 L 58 186 Z" fill="#171b24" />
              <path d="M 64 118 L 136 118 L 142 186 L 58 186 Z" fill={`url(#avCloth-${avatarId})`} />
              <path d="M 80 118 Q 100 148 120 118" stroke="#7c2d12" strokeWidth="4.2" strokeDasharray="3 3" fill="none" />
              <rect x="73" y="112" width="13" height="14" rx="5" fill="#334155" />
              <rect x="114" y="112" width="13" height="14" rx="5" fill="#334155" />
              <path d="M 116 142 L 116 156 M 111 146 Q 116 151 121 146" stroke="url(#avGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 62 176 L 73 200" stroke="#f97316" strokeWidth="6.5" strokeLinecap="round" />
            </g>
          )}

          {avatarId === "maruti" && (
            <g>
              <path d="M 66 118 L 134 118 L 138 186 L 62 186 Z" fill="#f7f1e5" />
              <path d="M 62 118 L 88 118 L 88 186 L 58 186 Z" fill="#ea580c" />
              <path d="M 112 118 L 138 118 L 142 186 L 112 186 Z" fill="#ea580c" />
              <circle cx="100" cy="144" r="5.5" fill="url(#avGold)" />
            </g>
          )}

          {avatarId === "chiku" && (
            <g>
              <path d="M 65 118 L 135 118 L 139 186 L 61 186 Z" fill="#faf7f0" />
              <path d="M 75 118 L 129 166" stroke="#1e293b" strokeWidth="7.5" strokeLinecap="round" />
              <rect x="106" y="148" width="27" height="17" rx="6" fill="#0f172a" />
            </g>
          )}

          {/* Articulated Left Arm & Prop */}
          <g style={{ transformOrigin: "58px 124px", animation: armLeftAnim }}>
            <rect
              x="49"
              y="122"
              width="18"
              height="38"
              rx="8.5"
              fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#faf7f0" : "#171b24"}
            />
            <circle cx="58" cy="166" r="7.5" fill={`url(#avSkin-${avatarId})`} />
            {avatarId === "cuba" && (
              <g>
                <line x1="42" y1="52" x2="42" y2="264" stroke="url(#avGold)" strokeWidth="4.8" strokeLinecap="round" />
                <path d="M 42 28 L 42 56 M 30 39 Q 30 55 42 55 Q 54 55 54 39" stroke="#fbbf24" strokeWidth="4.2" strokeLinecap="round" fill="none" />
              </g>
            )}
            {avatarId === "maruti" && (
              <g>
                <line x1="54" y1="116" x2="96" y2="152" stroke="url(#avGold)" strokeWidth="5.2" strokeLinecap="round" />
                <circle cx="48" cy="106" r="19" fill="url(#avGold)" stroke="#fef08a" strokeWidth="2" />
              </g>
            )}
          </g>

          {/* Articulated Right Arm & Bansuri */}
          <g style={{ transformOrigin: "142px 124px", animation: armRightAnim }}>
            <rect
              x="133"
              y="122"
              width="18"
              height="38"
              rx="8.5"
              fill={avatarId === "maruti" ? "#ea580c" : avatarId === "chiku" ? "#faf7f0" : "#171b24"}
            />
            <circle cx="142" cy="166" r="7.5" fill={`url(#avSkin-${avatarId})`} />
            {avatarId === "chiku" && (
              <g>
                <line x1="126" y1="164" x2="176" y2="182" stroke="url(#avGold)" strokeWidth="4.8" strokeLinecap="round" />
                <circle cx="144" cy="170.5" r="1.5" fill="#78350f" />
                <circle cx="152" cy="173.5" r="1.5" fill="#78350f" />
                <circle cx="160" cy="176.5" r="1.5" fill="#78350f" />
              </g>
            )}
          </g>

          {/* Head & Details */}
          <rect x="91" y="104" width="18" height="16" rx="7" fill={skinShade} />
          <circle cx="62" cy="84" r="8.5" fill={`url(#avSkin-${avatarId})`} />
          <circle cx="138" cy="84" r="8.5" fill={`url(#avSkin-${avatarId})`} />
          <circle cx="62" cy="92.5" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />
          <circle cx="138" cy="92.5" r="3" stroke="#fbbf24" strokeWidth="2" fill="none" />
          <rect x="64" y="42" width="72" height="67" rx="32" fill={`url(#avSkin-${avatarId})`} />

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
              <path d="M 72 45 L 100 21 L 128 45 Z" fill="url(#avGold)" stroke="#fef08a" strokeWidth="1.8" />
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

          <path d="M 77 73 Q 85 69 92 73" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 108 73 Q 115 69 123 73" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />

          <ellipse cx="85" cy="82" rx="6.2" ry="7" fill="#0f172a" />
          <circle cx="82.8" cy="79.5" r="2.4" fill="#ffffff" />
          <circle cx="87.2" cy="84.5" r="1.2" fill="#bae6fd" />

          <ellipse cx="115" cy="82" rx="6.2" ry="7" fill="#0f172a" />
          <circle cx="112.8" cy="79.5" r="2.4" fill="#ffffff" />
          <circle cx="117.2" cy="84.5" r="1.2" fill="#bae6fd" />

          <ellipse cx="75" cy="90" rx="5" ry="2.8" fill="rgba(251,113,133,0.42)" />
          <ellipse cx="125" cy="90" rx="5" ry="2.8" fill="rgba(251,113,133,0.42)" />

          {mouthEl}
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