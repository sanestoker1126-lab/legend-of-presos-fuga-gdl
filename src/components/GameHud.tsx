import { useEffect, useState } from 'react';
import {
  Camera,
  Code2,
  Eye,
  Gamepad2,
  Pause,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraTelemetry } from '../engine/RacingViewport';
import { getPilotAnimationSpec } from '../engine/pilotAnimationLogic';
import { HudSnapshot, InputState } from '../engine/types';
import { getItemMeta, ItemSvgIcon } from './ItemIcons';
import { PilotSpriteAvatar } from './PilotSpriteAvatar';
import { ProGamepad } from './ProGamepad';

interface GameHudProps {
  hud: HudSnapshot;
  cameraTelemetry: CameraTelemetry;
  minimapPoints: Array<{ x: number; y: number }>;
  muted: boolean;
  showProGamepad: boolean;
  autoGas: boolean;
  onToggleMute: () => void;
  onToggleProGamepad: () => void;
  onToggleAutoGas: () => void;
  onCycleCamera: () => void;
  onCycleRivalCamera: () => void;
  onRearview: (active: boolean) => void;
  onOpenPause: () => void;
  onOpenCodeStudio: () => void;
  onRestart: () => void;
  onUseItem: () => void;
  onAnalogSteer: (axis: number) => void;
  onTouchControl: (control: keyof InputState, active: boolean) => void;
}

function formatRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function GameHud({
  hud,
  cameraTelemetry,
  minimapPoints,
  muted,
  showProGamepad,
  autoGas,
  onToggleMute,
  onToggleProGamepad,
  onToggleAutoGas,
  onCycleCamera,
  onCycleRivalCamera,
  onRearview,
  onOpenPause,
  onOpenCodeStudio,
  onRestart,
  onUseItem,
  onAnalogSteer,
  onTouchControl,
}: GameHudProps) {
  // Trailing ghost bar for Burnout Nitro drain
  const [ghostNitro, setGhostNitro] = useState(hud.nitro);

  useEffect(() => {
    if (hud.nitro >= ghostNitro) {
      setGhostNitro(hud.nitro);
      return;
    }
    const id = window.setTimeout(() => {
      setGhostNitro((prev) => Math.max(hud.nitro, prev - 4));
    }, 65);
    return () => window.clearTimeout(id);
  }, [hud.nitro, ghostNitro]);

  const activeItemForDisplay = hud.itemRouletteActive ? hud.roulettePreviewItem : hud.heldItem;
  const itemMeta = getItemMeta(activeItemForDisplay);
  const pilotAnimMeta = getPilotAnimationSpec(hud.pilotAnimState);
  const nitroPct = Math.min(100, Math.max(0, (hud.nitro / hud.nitroMax) * 100));
  const ghostPct = Math.min(100, Math.max(0, (ghostNitro / hud.nitroMax) * 100));

  const minimapPolyline = minimapPoints
    .map((p) => `${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`)
    .join(' ');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-2.5 sm:p-5">
      {/* Visceral Burnout 3 Screen-Edge Boost Speed Vignette */}
      {(hud.isBoosting || hud.overdriveActive) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow: hud.overdriveActive
              ? 'inset 0 0 110px 26px rgba(250, 204, 21, 0.34)'
              : 'inset 0 0 95px 22px rgba(249, 115, 22, 0.32)',
          }}
        />
      )}

      {/* Raw Burnout Impact / Wreck Crimson Vignette Flash */}
      {(hud.hitFlashTimer > 0 || hud.wrecking) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 130px 36px rgba(220, 38, 38, 0.55)',
            backgroundColor: hud.wrecking ? 'rgba(127, 29, 29, 0.14)' : 'rgba(220, 38, 38, 0.08)',
          }}
        />
      )}

      {/* TOP ROW: Compact Left Race Cluster + Right Item, Camera & Utility Cluster */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* Top-Left: Live Legend of Presos Pilot Frame + Position, Lap, Takedowns & Streak */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div
            className="flex items-center gap-1.5 sm:gap-3 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/15 shrink-0"
            style={{ backgroundColor: 'rgba(10, 13, 21, 0.88)' }}
          >
            {/* Live Legend of Presos Pixel-Art Pilot Animation Frame */}
            <div
              className="flex items-center gap-1.5 shrink-0"
              data-testid="hud-pilot-frame"
              data-pilot={hud.pilotId}
              data-anim={hud.pilotAnimState}
            >
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded border border-amber-400/60 overflow-hidden bg-[#080b12] shrink-0">
                <PilotSpriteAvatar
                  pilotId={hud.pilotId}
                  animState={hud.pilotAnimState}
                  size={36}
                  includeBackdrop
                  className="block w-full h-full"
                />
              </div>
              <div className="hidden xl:flex flex-col leading-none">
                <span className="font-display text-[11px] font-bold text-white uppercase">
                  {hud.pilotName}
                </span>
                <span className="font-mono-code text-[9px] font-bold tracking-wider text-amber-400 mt-0.5">
                  {pilotAnimMeta.shortLabel}
                </span>
              </div>
            </div>

            <div className="h-5 sm:h-7 w-px bg-white/15" />

            <div className="flex items-baseline gap-0.5 sm:gap-1">
              <span
                className="font-display text-lg sm:text-4xl font-bold leading-none text-amber-400 tabular-nums hud-stroke"
                data-testid="hud-rank"
              >
                {hud.rank}º
              </span>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-400 tabular-nums">
                /{hud.totalRacers}
              </span>
            </div>

            <div className="h-5 sm:h-7 w-px bg-white/15" />

            <div className="flex flex-col">
              <span className="text-[8px] sm:text-[10px] font-semibold tracking-wider text-slate-400">
                VUELTA
              </span>
              <span
                className="font-display text-xs sm:text-lg font-bold leading-tight text-white tabular-nums"
                data-testid="hud-lap"
              >
                {hud.lap}/{hud.totalLaps}
              </span>
            </div>

            <div className="hidden sm:block h-7 w-px bg-white/15" />

            <div className="hidden sm:flex flex-col">
              <span className="text-[10px] font-semibold tracking-wider text-red-400">
                KO{hud.takedownStreak >= 2 ? ` x${hud.takedownStreak}` : ''}
              </span>
              <span
                className="font-display text-lg font-bold leading-tight text-white tabular-nums"
                data-testid="hud-takedowns"
              >
                {hud.takedowns}
              </span>
            </div>

            <div className="hidden md:block h-7 w-px bg-white/15" />

            <div className="hidden md:flex flex-col">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400">
                TIEMPO
              </span>
              <span className="font-mono-code text-sm font-semibold leading-tight text-slate-200 tabular-nums">
                {formatRaceTime(hud.raceTime)}
              </span>
            </div>
          </div>

          {/* Inline Guadalajara Live Sector GPS Badge + perimeter camera & event ticker */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className="px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-mono-code font-bold tracking-wider text-emerald-200 border border-emerald-500/45 flex items-center gap-1.5"
              style={{ backgroundColor: 'rgba(6, 78, 59, 0.78)' }}
              data-testid="hud-gdl-sector"
            >
              <span className="px-1 py-px rounded bg-white text-slate-950 text-[8px] font-extrabold">
                GDL
              </span>
              <span className="truncate max-w-[230px] sm:max-w-[340px]">{hud.sectorName}</span>
            </div>

            {cameraTelemetry.spectatingRivalName && (
              <div
                className="px-2.5 py-1 rounded text-[10px] sm:text-xs font-display font-bold tracking-wide text-cyan-200 border border-cyan-400/45 flex items-center gap-1.5"
                style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
                data-testid="hud-rival-cam"
              >
                <Users className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  CÁMARA RIVAL: {cameraTelemetry.spectatingRivalRank}º {cameraTelemetry.spectatingRivalName}
                </span>
              </div>
            )}

            {cameraTelemetry.rearview && (
              <div
                className="px-2.5 py-1 rounded text-[10px] sm:text-xs font-display font-bold tracking-wide text-amber-200 border border-amber-400/50"
                style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
              >
                RETROVISOR
              </div>
            )}

            {hud.statusTag && (
              <div
                className="px-2.5 sm:px-3 py-1 rounded text-[11px] sm:text-xs font-display font-bold tracking-wide text-white w-fit"
                style={{
                  backgroundColor:
                    hud.statusTone === 'takedown'
                      ? 'rgba(220, 38, 38, 0.9)'
                      : hud.statusTone === 'nitro'
                        ? 'rgba(2, 132, 199, 0.9)'
                        : 'rgba(217, 119, 6, 0.9)',
                }}
              >
                {hud.statusTag}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Mario Kart Crystal Roulette Socket + Camera & Pro Gamepad Controls */}
        <div className="flex items-start gap-1.5 sm:gap-2 shrink-0">
          {/* Clickable Mario Kart Crystal Item / Roulette Slot */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onUseItem();
            }}
            aria-label={
              hud.itemRouletteActive
                ? 'Detener ruleta de poder'
                : `Usar ítem: ${itemMeta.name}`
            }
            data-testid="hud-item-slot"
            className="pointer-events-auto flex items-center gap-2 px-2 sm:px-3 h-9 sm:h-10 rounded-lg border transition-transform active:scale-95"
            style={{
              backgroundColor: 'rgba(10, 14, 24, 0.88)',
              borderColor: hud.itemRouletteActive
                ? '#f472b6'
                : hud.heldItem !== 'none'
                  ? itemMeta.accent
                  : 'rgba(255,255,255,0.16)',
            }}
          >
            <ItemSvgIcon item={activeItemForDisplay} className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <div className="hidden md:flex flex-col text-left leading-tight">
              <span className="text-xs font-semibold text-white whitespace-nowrap">
                {hud.itemRouletteActive ? 'RULETA CRISTAL...' : itemMeta.name}
              </span>
              <span className="text-[10px] text-slate-400 whitespace-nowrap">
                {hud.itemRouletteActive
                  ? '[E] Detener ya'
                  : hud.heldItem !== 'none'
                    ? '[E] Activar poder'
                    : itemMeta.hint}
              </span>
            </div>
          </button>

          {/* Multi-Camera + Rival Cam + Pro Gamepad Utility Bar */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            {/* Switch Camera Distance / Style (Mario Kart Far, Burnout Close, Helicopter, Rival, Battle) */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label={`Cambiar cámara: ${cameraTelemetry.label}`}
              data-testid="btn-camera-mode"
              className="h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg border border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/20 flex items-center gap-1 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap transition-colors"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
            >
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300" />
              <span className="hidden sm:inline">{cameraTelemetry.shortLabel}</span>
            </button>

            {/* Switch Directly to Other Cars / Rival Cam */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleRivalCamera();
              }}
              aria-label="Ver cámara de otros autos rivales"
              data-testid="btn-rival-cam"
              className={`h-9 sm:h-10 px-2 rounded-lg border flex items-center justify-center gap-1 text-[10px] sm:text-xs font-display font-bold transition-colors ${
                cameraTelemetry.mode === 'rival_cam'
                  ? 'border-amber-400 text-amber-300'
                  : 'border-white/15 text-slate-200 hover:text-white hover:border-white/30'
              }`}
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden lg:inline">AUTOS</span>
            </button>

            {/* Hold Rearview Mirror */}
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                onRearview(true);
              }}
              onPointerUp={() => onRearview(false)}
              onPointerLeave={() => onRearview(false)}
              onPointerCancel={() => onRearview(false)}
              aria-label="Retrovisor (mantener para mirar atrás)"
              className={`hidden md:flex w-10 h-10 rounded-lg border items-center justify-center transition-colors ${
                cameraTelemetry.rearview
                  ? 'border-amber-400 text-amber-300'
                  : 'border-white/15 text-slate-200 hover:text-white hover:border-white/30'
              }`}
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <Eye className="w-4 h-4" />
            </button>

            {/* Toggle Pro Auto-Scaling Virtual Gamepad (Desktop/Tablet toggle; always active on mobile) */}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleProGamepad();
              }}
              aria-label={showProGamepad ? 'Ocultar mando en pantalla' : 'Mostrar mando pro en pantalla'}
              data-testid="btn-toggle-gamepad"
              className={`hidden sm:flex h-10 px-2 rounded-lg border items-center justify-center gap-1 text-xs font-display font-bold transition-colors ${
                showProGamepad
                  ? 'border-emerald-400/70 text-emerald-300'
                  : 'border-white/15 text-slate-200 hover:text-white hover:border-white/30'
              }`}
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
            >
              <Gamepad2 className="w-4 h-4" />
              <span className="hidden lg:inline">MANDO</span>
            </button>

            {/* Auto-Gas Quick Toggle when Pro Gamepad is visible */}
            {showProGamepad && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAutoGas();
                }}
                aria-label={autoGas ? 'Desactivar aceleración automática' : 'Activar aceleración automática'}
                className={`hidden sm:flex h-10 px-2 rounded-lg border items-center justify-center text-[10px] font-display font-bold whitespace-nowrap transition-colors ${
                  autoGas
                    ? 'border-amber-400 text-amber-300'
                    : 'border-white/15 text-slate-400 hover:text-white'
                }`}
                style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
              >
                AUTO-GAS
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCodeStudio();
              }}
              aria-label="Abrir código fuente C#"
              className="h-9 sm:h-10 px-2 sm:px-2.5 rounded-lg border border-amber-500/50 text-amber-300 hover:bg-amber-500/20 flex items-center gap-1 text-xs font-display font-bold whitespace-nowrap transition-colors"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
            >
              <Code2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>C#</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="hidden sm:flex w-10 h-10 rounded-lg border border-white/15 text-slate-200 hover:text-white hover:border-white/30 items-center justify-center transition-colors"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Reiniciar carrera"
              className="hidden sm:flex w-10 h-10 rounded-lg border border-white/15 text-slate-200 hover:text-white hover:border-white/30 items-center justify-center transition-colors"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPause();
              }}
              aria-label="Pausar carrera"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/15 text-slate-200 hover:text-white hover:border-white/30 flex items-center justify-center transition-colors"
              style={{ backgroundColor: 'rgba(10, 14, 24, 0.86)' }}
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: Minimap (Left) + Speedometer / Drift / Burnout Nitro (Right) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Real Spline Track Minimap (lifted cleanly above joystick when Pro Gamepad is shown on desktop) */}
        <div
          className="hidden sm:block w-24 h-24 sm:w-28 sm:h-28 rounded-lg border border-white/15 p-1.5 transition-all"
          style={{
            backgroundColor: 'rgba(10, 14, 24, 0.82)',
            marginBottom: showProGamepad ? '148px' : '0px',
          }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-full" aria-label="Minimapa del circuito">
            <polygon
              points={minimapPolyline}
              fill="none"
              stroke="#334155"
              strokeWidth="7"
              strokeLinejoin="round"
            />
            <polygon
              points={minimapPolyline}
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {hud.kartsMinimap.map((k, idx) => (
              <circle
                key={idx}
                cx={k.x * 100}
                cy={k.y * 100}
                r={k.isPlayer ? 4.8 : 3.2}
                fill={k.isPlayer ? '#facc15' : k.color}
                stroke="#090d16"
                strokeWidth="1.2"
              />
            ))}
          </svg>
        </div>

        {/* Bottom-Right: Burnout Nitro + Mario Kart Drift Tiers + Speedometer */}
        <div className="ml-auto flex flex-col items-end gap-2">
          <div
            className="w-52 sm:w-68 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-lg border border-white/15 flex flex-col gap-1.5"
            style={{ backgroundColor: 'rgba(10, 14, 24, 0.88)' }}
          >
            {/* Speedometer, 6-Speed Gear Box & Drift Mini-Turbo Pips */}
            <div className="flex items-end justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-display text-2xl sm:text-4xl font-bold leading-none tabular-nums hud-stroke ${
                    hud.isBoosting ? 'text-cyan-300' : 'text-white'
                  }`}
                  data-testid="hud-speed"
                >
                  {hud.speedKmh}
                </span>
                <span className="text-[10px] font-semibold text-slate-400">KM/H</span>
                <span
                  className="ml-0.5 px-1.5 py-0.5 rounded-xs border border-amber-400/45 text-amber-300 font-display text-xs font-bold leading-none tabular-nums"
                  style={{ backgroundColor: 'rgba(245, 158, 11, 0.14)' }}
                  data-testid="hud-gear"
                >
                  {hud.gear}ª
                </span>
              </div>

              {/* 3-Tier Mario Kart Drift Sockets */}
              <div className="flex flex-col items-end gap-0.5">
                <span className="text-[9px] font-semibold tracking-wider text-slate-400">
                  DRIFT
                </span>
                <div className="flex items-center gap-1" aria-label={`Nivel de derrape ${hud.driftTier}`}>
                  {[1, 2, 3].map((tier) => {
                    const lit = hud.driftTier >= tier;
                    const color =
                      tier === 1 ? '#38bdf8' : tier === 2 ? '#f97316' : '#c084fc';
                    return (
                      <span
                        key={tier}
                        className="w-3.5 h-2 rounded-xs border transition-colors"
                        style={{
                          backgroundColor: lit ? color : 'rgba(30,41,59,0.7)',
                          borderColor: lit ? color : 'rgba(148,163,184,0.35)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact RPM Tachometer Strip */}
            <div className="h-1.5 w-full rounded-xs bg-slate-800/90 overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, Math.max(8, Math.round(hud.rpm * 100)))}%`,
                  backgroundColor:
                    hud.rpm > 0.87 ? '#ef4444' : hud.rpm > 0.68 ? '#f59e0b' : '#38bdf8',
                }}
              />
            </div>

            {/* Burnout 3 Segmented BOOST x1..x4 Gauge with Trailing Drain Ghost Bar */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={hud.isBoosting ? 'text-cyan-300' : 'text-amber-400'}>
                    BOOST x{hud.boostLevel}
                  </span>
                  {hud.aftertouchActive ? (
                    <span className="px-1.5 py-0.5 rounded-xs bg-red-500/30 border border-red-400/60 text-red-200 text-[9px] font-bold leading-none">
                      AFTERTOUCH
                    </span>
                  ) : hud.isOncoming ? (
                    <span className="px-1.5 py-0.5 rounded-xs bg-amber-500/25 border border-amber-400/60 text-amber-200 text-[9px] font-bold leading-none">
                      CONTRAMANO
                    </span>
                  ) : hud.isDrafting ? (
                    <span className="px-1.5 py-0.5 rounded-xs bg-sky-500/25 border border-sky-400/50 text-sky-200 text-[9px] font-bold leading-none">
                      REBUFO
                    </span>
                  ) : null}
                </div>
                <span className="font-mono-code text-slate-300 tabular-nums" data-testid="hud-nitro">
                  {hud.nitro}/{hud.nitroMax}
                </span>
              </div>
              <div className="relative h-2.5 sm:h-3 w-full rounded-xs bg-slate-800 overflow-hidden border border-white/15">
                {/* Delayed trailing drain ghost bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-white/35 transition-all duration-150"
                  style={{ width: `${ghostPct}%` }}
                />
                {/* Live Burnout 3 Boost fill */}
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-75"
                  style={{
                    width: `${nitroPct}%`,
                    backgroundColor: hud.isBoosting ? '#38bdf8' : '#f97316',
                  }}
                />
                {/* Burnout 3 x1..x4 segment dividers */}
                {hud.boostLevel > 1 &&
                  Array.from({ length: hud.boostLevel - 1 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="absolute inset-y-0 w-0.5 bg-slate-950/85"
                      style={{ left: `${((idx + 1) / hud.boostLevel) * 100}%` }}
                    />
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Scaling Pro Racing Gamepad (Analog Joystick + Ergonomic Buttons) */}
      {showProGamepad && (
        <ProGamepad
          hud={hud}
          autoGas={autoGas}
          onAnalogSteer={onAnalogSteer}
          onTouchControl={onTouchControl}
          onUseItem={onUseItem}
        />
      )}
    </div>
  );
}
