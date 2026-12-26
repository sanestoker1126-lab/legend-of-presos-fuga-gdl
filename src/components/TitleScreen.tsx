import { useEffect } from 'react';
import { Code2, Flame, Play, Sparkles, Trophy } from 'lucide-react';
import { getPilotSpec, PILOT_ROSTER } from '../engine/pilotAnimationLogic';
import { CareerProfile, formatRaceClock, MedalTier } from '../engine/progression';
import { getTrackList } from '../engine/trackMath';
import { TrackId } from '../engine/types';
import { PilotSpriteAvatar } from './PilotSpriteAvatar';

interface TitleScreenProps {
  selectedTrack: TrackId;
  selectedPilot: string;
  career: CareerProfile;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectPilot: (pilotId: string) => void;
  onStartRace: () => void;
  onOpenCodeStudio: () => void;
  onOpenPilotFrames: () => void;
  codeStudioOpen: boolean;
}

function getMedalMeta(medal: MedalTier): { label: string; colorClass: string } | null {
  if (medal === 'gold') return { label: 'ORO', colorClass: 'text-amber-300 border-amber-400/50 bg-amber-500/15' };
  if (medal === 'silver') return { label: 'PLATA', colorClass: 'text-slate-200 border-slate-300/40 bg-slate-400/15' };
  if (medal === 'bronze') return { label: 'BRONCE', colorClass: 'text-orange-300 border-orange-400/40 bg-orange-500/15' };
  return null;
}

function getTrackMoodBadge(trackId: TrackId): { label: string; cls: string } {
  if (trackId === 'calzada-olimpica') {
    return { label: 'ATARDECER', cls: 'text-amber-300 border-amber-500/40 bg-amber-500/15' };
  }
  if (trackId === 'coastal-solar') {
    return { label: 'PENAL', cls: 'text-orange-300 border-orange-500/40 bg-orange-500/15' };
  }
  return { label: 'NOCHE', cls: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15' };
}

export function TitleScreen({
  selectedTrack,
  selectedPilot,
  career,
  onSelectTrack,
  onSelectPilot,
  onStartRace,
  onOpenCodeStudio,
  onOpenPilotFrames,
  codeStudioOpen,
}: TitleScreenProps) {
  const tracks = getTrackList();
  const activePilot = getPilotSpec(selectedPilot);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (codeStudioOpen) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartRace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartRace, codeStudioOpen]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-3.5 sm:p-6 lg:p-8 overflow-y-auto"
      style={{
        background:
          'linear-gradient(96deg, rgba(6, 8, 13, 0.94) 0%, rgba(9, 12, 19, 0.78) 34%, rgba(9, 12, 19, 0.20) 60%, rgba(9, 12, 19, 0.04) 100%)',
      }}
    >
      {/* Left-Edge Street-Racing Lockup — keeps right 62%+ of live 3D Guadalajara world unobstructed */}
      <div className="my-auto w-full max-w-[408px] flex flex-col gap-3">
        {/* Gritty Legend of Presos Emblem */}
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600/20 border border-red-500/45 text-[10px] font-mono-code font-bold tracking-widest text-red-300 mb-1.5">
            <Flame className="w-3 h-3 text-orange-400" />
            <span>GUADALAJARA, JALISCO · BURNOUT × KART AAA</span>
          </div>
          <svg
            viewBox="0 0 430 88"
            className="w-full max-w-[330px] h-auto"
            role="img"
            aria-label="Legend of Presos — Fuga en Guadalajara"
          >
            <polygon points="0,6 16,6 6,34 0,34" fill="#dc2626" />
            <polygon points="22,6 32,6 22,34 12,34" fill="#f59e0b" />
            <text
              x="40"
              y="30"
              fill="#f8fafc"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontStyle="italic"
              fontSize="29"
              letterSpacing="1.2"
            >
              LEGEND OF PRESOS
            </text>
            <text
              x="2"
              y="68"
              fill="#f59e0b"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontStyle="italic"
              fontSize="31"
              letterSpacing="1.1"
            >
              FUGA EN GUADALAJARA
            </text>
            <line x1="2" y1="80" x2="255" y2="80" stroke="#dc2626" strokeWidth="2.5" />
            <text
              x="265"
              y="84"
              fill="#cbd5e1"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="600"
              fontSize="11.5"
            >
              PUENTE GRANDE · GDL
            </text>
          </svg>
        </div>

        {/* Interactive Legend of Presos Character Selector */}
        <div
          className="rounded-lg border border-white/12 p-2.5 flex flex-col gap-2"
          style={{ backgroundColor: 'rgba(10, 13, 21, 0.86)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold tracking-widest text-amber-400">
              PILOTO · LEGEND OF PRESOS
            </span>
            <span className="text-[10px] font-mono-code text-slate-400 truncate">
              {activePilot.nickname}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-1.5" data-testid="pilot-selector">
            {PILOT_ROSTER.map((pilot) => {
              const selected = pilot.id === activePilot.id;
              return (
                <button
                  key={pilot.id}
                  type="button"
                  data-pilot-option={pilot.id}
                  onClick={() => onSelectPilot(pilot.id)}
                  title={`${pilot.name} — ${pilot.styleTag}`}
                  className={`flex flex-col items-center p-1 rounded-md border transition-all cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/20 scale-[1.03]'
                      : 'border-white/10 bg-slate-900/70 hover:border-white/30'
                  }`}
                >
                  <div className="w-10 h-10 rounded overflow-hidden bg-[#080b12]">
                    <PilotSpriteAvatar
                      pilotId={pilot.id}
                      animState={selected ? 'boost_fist' : 'idle_drive'}
                      size={40}
                      includeBackdrop
                      className="block w-full h-full"
                    />
                  </div>
                  <span className="mt-0.5 text-[8px] font-display font-bold tracking-tight text-slate-200 truncate w-full text-center">
                    {pilot.id === 'don_garras'
                      ? 'GARRAS'
                      : pilot.id === 'diego_cancha'
                        ? 'DIEGO'
                        : pilot.id === 'el_patron'
                          ? 'PATRÓN'
                          : pilot.id === 'cochi_bombis'
                            ? 'COCHI'
                            : pilot.id === 'calavera'
                              ? 'CALAV.'
                              : 'PRESO'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Fighter Stat Readout */}
          <div className="flex flex-col gap-1 pt-0.5 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold text-white">
                {activePilot.name}
              </span>
              <span className="text-[10px] text-amber-300/90 font-semibold truncate">
                {activePilot.styleTag}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {(
                [
                  ['VEL', activePilot.stats.bars.speed, 'bg-amber-400'],
                  ['ACEL', activePilot.stats.bars.accel, 'bg-orange-400'],
                  ['PESO', activePilot.stats.bars.weight, 'bg-red-500'],
                  ['DRIFT', activePilot.stats.bars.drift, 'bg-cyan-400'],
                ] as const
              ).map(([label, val, barColor]) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[8px] font-mono-code text-slate-400">
                    <span>{label}</span>
                    <span className="text-slate-200">{val}</span>
                  </div>
                  <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${val * 10}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Guadalajara Street Circuits Selector */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold tracking-widest text-slate-400">
            CIRCUITO · GUADALAJARA
          </span>
          <div className="flex flex-col gap-1.5">
            {tracks.map((track) => {
              const active = track.id === selectedTrack;
              const rec = career.records[track.id];
              const medal = rec ? getMedalMeta(rec.medal) : null;
              const mood = getTrackMoodBadge(track.id);
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => onSelectTrack(track.id)}
                  className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-400 text-white'
                      : 'border-white/12 text-slate-300 hover:border-white/30'
                  }`}
                  style={{
                    backgroundColor: active
                      ? 'rgba(245, 158, 11, 0.16)'
                      : 'rgba(10, 13, 21, 0.84)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs sm:text-sm font-bold leading-tight truncate">
                      {track.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[8px] font-mono-code font-bold tracking-wider ${mood.cls}`}
                      >
                        {mood.label}
                      </span>
                      {medal && (
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[8px] font-display font-bold tracking-wider ${medal.colorClass}`}
                        >
                          {medal.label}
                        </span>
                      )}
                      {rec?.bestTime !== null && rec?.bestTime !== undefined && (
                        <span className="font-mono-code text-[10px] text-cyan-300 tabular-nums">
                          {formatRaceClock(rec.bestTime)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                    {track.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
          {career.totalRaces > 0 && (
            <div className="flex items-center gap-2 text-[10px] font-mono-code text-slate-300/90 pt-0.5">
              <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
              <span>
                {career.totalWins} VICTORIAS · {career.totalTakedowns} DERRIBOS · {career.totalRaces} CARRERAS
              </span>
            </div>
          )}
        </div>

        {/* Primary & Secondary CTAs */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartRace();
            }}
            className="flex-1 px-4 py-2.5 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-display font-bold text-sm tracking-wide flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-orange-950/50 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>INICIAR FUGA</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPilotFrames();
            }}
            className="px-3 py-2.5 rounded-md border border-amber-400/50 hover:border-amber-300 text-amber-200 font-display font-bold text-xs tracking-wide flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 13, 21, 0.88)' }}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Sprites</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCodeStudio();
            }}
            className="px-3 py-2.5 rounded-md border border-white/25 hover:border-cyan-400 text-white font-display font-bold text-xs tracking-wide flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(10, 13, 21, 0.88)' }}
          >
            <Code2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Motor C#</span>
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin: Compact control hint */}
      <div className="text-[10px] sm:text-[11px] text-slate-300/85 tracking-wide pt-2">
        WASD / Joystick · Espacio Derrape · Shift Nitro x4 · E Arma · C Cámara · V Rivales · B Retrovisor · P Pausa
      </div>
    </div>
  );
}
