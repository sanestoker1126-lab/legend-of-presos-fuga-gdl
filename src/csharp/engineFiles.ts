import { EngineTuning } from '../engine/types';

export interface CSharpModuleFile {
  id: string;
  fileName: string;
  title: string;
  summary: string;
  category: 'Núcleo' | 'Mario Kart' | 'Burnout' | 'Pista e IA';
  code: string;
}

function fmtF(val: number): string {
  return `${val.toFixed(2)}f`;
}

export function generateCSharpEngineFiles(tuning: EngineTuning): CSharpModuleFile[] {
  return [
    {
      id: 'tuning',
      fileName: 'EngineTuningConfig.cs',
      title: 'Configuración Física Sincronizada',
      summary: 'Parámetros live del motor híbrido (se actualiza en tiempo real con los controles).',
      category: 'Núcleo',
      code: `using System;

namespace ApexBurnoutKart.Core
{
    /// <summary>
    /// Configuración serializable del motor híbrido Mario Kart + Burnout.
    /// Compatible con Unity (ScriptableObject/Inspector), Godot C# y .NET 8.
    /// </summary>
    [Serializable]
    public sealed class EngineTuningConfig
    {
        // Velocidad y aceleración base (m/s)
        public float MaxBaseSpeed { get; set; } = ${fmtF(tuning.maxBaseSpeed)};
        public float NitroSpeedMultiplier { get; set; } = ${fmtF(tuning.nitroSpeedMultiplier)};
        public float MiniTurboBonus { get; set; } = ${fmtF(tuning.miniTurboBonus)};

        // Dinámica de derrape estilo Mario Kart
        public float DriftGripFactor { get; set; } = ${fmtF(tuning.driftGripFactor)};
        public float DriftTier1Seconds { get; set; } = 0.75f; // Mini-Turbo Azul
        public float DriftTier2Seconds { get; set; } = 1.65f; // Super Mini-Turbo Naranja
        public float DriftTier3Seconds { get; set; } = 2.65f; // Ultra Mini-Turbo Morado

        // Combate, riesgo y derribos estilo Burnout
        public float TakedownImpulseThreshold { get; set; } = ${fmtF(tuning.takedownImpulseThreshold)};
        public float NitroChargeRate { get; set; } = ${fmtF(tuning.nitroChargeRate)};
        public float TakedownNitroReward { get; set; } = 50.0f;
        public float TakedownMaxBarExtension { get; set; } = 12.5f;
        public float MaxExtendedNitroCapacity { get; set; } = 150.0f;

        // Carrera e Inteligencia Artificial
        public float AiAggression { get; set; } = ${fmtF(tuning.aiAggression)};
        public int TotalLaps { get; set; } = ${tuning.totalLaps};
    }
}`,
    },
    {
      id: 'core',
      fileName: 'HybridRacingEngine.cs',
      title: 'Motor Principal Fixed-Timestep',
      summary: 'Bucle determinista, hitstop de impacto, cámara lenta Takedown y bus de eventos.',
      category: 'Núcleo',
      code: `using System;
using System.Collections.Generic;
using System.Numerics;

namespace ApexBurnoutKart.Core
{
    public enum RacePhase { Title, Playing, Paused, Finished }

    public enum CameraDirectorMode { MarioKartFar, BurnoutClose, Helicopter, RivalCam, PackBattle }

    public struct DriverInput
    {
        public bool Throttle;
        public bool Brake;
        public bool SteerLeft;
        public bool SteerRight;
        /// <summary>Eje analógico continuo [-1..+1] desde Joystick táctil o Gamepad físico.</summary>
        public float SteerAxis;
        public bool DriftHop;
        public bool BurnoutNitro;
        public bool UseItem;
    }

    /// <summary>
    /// Orquestador central que fusiona derrape arcade + ítems (Mario Kart)
    /// con nitro por riesgo + derribos físicos con hitstop (Burnout).
    /// </summary>
    public sealed class HybridRacingEngine
    {
        public EngineTuningConfig Config { get; }
        public SplineCircuitTrack Track { get; }
        public List<KartEntity> Karts { get; } = new();
        public PowerUpCombatSystem Combat { get; }
        public BurnoutBoostAndTakedown TakedownSystem { get; }
        public KartDriftController DriftController { get; }
        public RivalAIBrain AiBrain { get; }

        public float RaceTime { get; private set; }
        public float HitstopTimer { get; private set; }
        public float SlowMoTimer { get; private set; }
        public float CameraTrauma { get; private set; }
        public RacePhase Phase { get; private set; } = RacePhase.Playing;

        public event Action<KartEntity, KartEntity, string>? OnTakedown;
        public event Action<KartEntity, DriftTier>? OnMiniTurbo;
        public event Action<KartEntity>? OnNearMiss;
        public event Action<KartEntity, int>? OnLapCompleted;

        public HybridRacingEngine(SplineCircuitTrack track, EngineTuningConfig config)
        {
            Track = track;
            Config = config;
            DriftController = new KartDriftController(config);
            TakedownSystem = new BurnoutBoostAndTakedown(config);
            Combat = new PowerUpCombatSystem(track, config);
            AiBrain = new RivalAIBrain(track, config);

            DriftController.OnMiniTurboReleased += (k, tier) =>
            {
                if (k.IsPlayer) CameraTrauma = MathF.Min(1f, CameraTrauma + 0.18f + (int)tier * 0.08f);
                OnMiniTurbo?.Invoke(k, tier);
            };

            TakedownSystem.OnTakedownTriggered += (attacker, victim, label) =>
            {
                if (attacker.IsPlayer)
                {
                    HitstopTimer = 0.065f; // Congelación táctil estilo Burnout
                    SlowMoTimer = 0.32f;   // Impact-Time en cámara lenta
                    CameraTrauma = MathF.Min(1f, CameraTrauma + 0.88f);
                }
                OnTakedown?.Invoke(attacker, victim, label);
            };

            TakedownSystem.OnNearMissScored += (k) => OnNearMiss?.Invoke(k);
        }

        public void FixedStep(DriverInput playerInput, float rawDeltaTime)
        {
            if (Phase != RacePhase.Playing) return;

            float dt = Math.Clamp(rawDeltaTime, 0f, 0.05f);
            CameraTrauma = MathF.Max(0f, CameraTrauma - dt * 1.9f);

            // Hitstop congela la física pero mantiene vivo el render y la vibración de cámara
            if (HitstopTimer > 0f)
            {
                HitstopTimer = MathF.Max(0f, HitstopTimer - dt);
                return;
            }

            float timeScale = 1f;
            if (SlowMoTimer > 0f)
            {
                SlowMoTimer = MathF.Max(0f, SlowMoTimer - dt);
                timeScale = 0.42f;
            }

            float simDt = dt * timeScale;
            RaceTime += simDt;

            for (int i = 0; i < Karts.Count; i++)
            {
                var kart = Karts[i];
                DriverInput input = kart.IsPlayer && !kart.Finished
                    ? playerInput
                    : AiBrain.Evaluate(kart, Karts, Combat.ItemBoxes, RaceTime, simDt);

                if (input.UseItem)
                    Combat.UseHeldItem(kart, Karts, RaceTime);

                DriftController.StepKartKinematics(kart, input, Track, simDt);
                TakedownSystem.StepNitroAndGuardrail(kart, input, Track, simDt);
                CheckLapAndPads(kart, simDt);
            }

            // Resolver choques kart-vs-kart, roces Near-Miss y derribos Takedown
            TakedownSystem.ResolvePackCollisions(Karts, Track);

            // Actualizar proyectiles buscadores y minas de chatarra
            Combat.StepProjectilesAndHazards(Karts, TakedownSystem, simDt);

            UpdateLeaderboardRanks();
        }

        private void CheckLapAndPads(KartEntity kart, float dt)
        {
            float prevS = kart.TrackS;
            float ds = kart.Speed * dt;
            kart.TrackS = Track.WrapS(kart.TrackS + ds);
            kart.TotalDistance += ds;

            if (prevS > Track.TotalLength * 0.75f && kart.TrackS < Track.TotalLength * 0.25f)
            {
                kart.Lap++;
                if (kart.Lap > Config.TotalLaps && !kart.Finished)
                {
                    kart.Finished = true;
                    kart.FinishTime = RaceTime;
                    if (kart.IsPlayer) Phase = RacePhase.Finished;
                }
                else
                {
                    OnLapCompleted?.Invoke(kart, kart.Lap);
                }
            }
        }

        private void UpdateLeaderboardRanks()
        {
            Karts.Sort((a, b) => b.TotalDistance.CompareTo(a.TotalDistance));
            for (int i = 0; i < Karts.Count; i++) Karts[i].Rank = i + 1;
        }
    }
}`,
    },
    {
      id: 'drift',
      fileName: 'KartDriftController.cs',
      title: 'Derrape y Mini-Turbo (Mario Kart)',
      summary: 'Salto hop, contra-volanteo en curva, 3 niveles de chispas y recarga simultánea de Nitro.',
      category: 'Mario Kart',
      code: `using System;

namespace ApexBurnoutKart.Core
{
    public enum DriftTier { None = 0, Blue = 1, Orange = 2, Purple = 3 }

    /// <summary>
    /// Controlador de conducción arcade con salto Hop y derrape de 3 niveles.
    /// Fusiona la liberación de Mini-Turbo con recarga directa a la barra Burnout.
    /// </summary>
    public sealed class KartDriftController
    {
        private readonly EngineTuningConfig _cfg;

        public event Action<KartEntity, DriftTier>? OnMiniTurboReleased;

        public KartDriftController(EngineTuningConfig config) => _cfg = config;

        public void StepKartKinematics(
            KartEntity kart,
            DriverInput input,
            SplineCircuitTrack track,
            float dt)
        {
            if (kart.WreckTimer > 0f)
            {
                kart.StepWreckRecovery(dt);
                return;
            }

            // 1. Dirección analógica real (Joystick/Gamepad) + counter-steer snap y autocentrante
            bool hasAnalog = MathF.Abs(input.SteerAxis) > 0.001f;
            float rawSteer = hasAnalog
                ? Math.Clamp(input.SteerAxis, -1f, 1f)
                : (input.SteerRight ? 1f : 0f) - (input.SteerLeft ? 1f : 0f);
            if (rawSteer != 0f)
            {
                bool isCounterSteer = kart.SteerSmoothed != 0f && MathF.Sign(rawSteer) != MathF.Sign(kart.SteerSmoothed);
                float steerRate = hasAnalog ? 26.0f : (isCounterSteer ? 22.5f : 14.2f);
                kart.SteerSmoothed += (rawSteer - kart.SteerSmoothed) * MathF.Min(1f, dt * steerRate);
            }
            else
            {
                kart.SteerSmoothed += (0f - kart.SteerSmoothed) * MathF.Min(1f, dt * 15.5f);
            }
            float steer = kart.SteerSmoothed;
            TrackSample sample = track.SampleAt(kart.TrackS);

            // 2. Iniciar salto Hop + bloqueo de dirección de derrape
            bool canDrift = input.DriftHop && kart.Speed > 18f;
            if (canDrift && !kart.IsDrifting)
            {
                kart.HopVelocity = 5.6f;
                kart.IsDrifting = true;
                kart.DriftDirection = rawSteer != 0f
                    ? MathF.Sign(rawSteer)
                    : (sample.Curvature >= 0f ? 1 : -1);
                kart.DriftChargeSeconds = 0f;
                kart.CurrentDriftTier = DriftTier.None;
            }
            else if (!canDrift && kart.IsDrifting)
            {
                ReleaseDriftAndTriggerMiniTurbo(kart);
            }

            // 3. Física vertical del salto Hop + rebote elástico de suspensión
            if (kart.HopHeight > 0f || kart.HopVelocity != 0f)
            {
                kart.HopHeight += kart.HopVelocity * dt;
                kart.HopVelocity -= 28f * dt;
                if (kart.HopHeight <= 0f)
                {
                    kart.HopHeight = 0f;
                    kart.HopVelocity = 0f;
                    kart.SuspensionBounce = -0.22f; // Compresión al aterrizar
                }
            }
            kart.SuspensionBounce *= MathF.Max(0f, 1f - 9.5f * dt);

            // 4. Carga progresiva de 3 niveles + alimentación a barra Burnout
            if (kart.IsDrifting)
            {
                float apexBonus = MathF.Sign(rawSteer) == kart.DriftDirection ? 1.38f
                    : (rawSteer == 0f ? 1.0f : 0.68f);

                kart.DriftChargeSeconds += dt * apexBonus;
                kart.CurrentDriftTier = EvaluateTier(kart.DriftChargeSeconds);

                // Fusión Burnout: mantener un derrape limpio llena el Boost
                kart.AddNitro(14.0f * _cfg.NitroChargeRate * dt);
            }

            // 5. Curva asistida por peralte real + Trail-Braking Turn-In y cálculo de TireSlip
            float lowSpeedRamp = MathF.Min(1f, kart.Speed / 12f);
            float highSpeedStability = 1.0f - MathF.Min(0.14f, MathF.Max(0f, (kart.Speed - 48f) * 0.0035f));
            float trailBrakeTurnIn = (input.Brake && kart.Speed > 20f && !kart.IsDrifting) ? 1.18f : 1.0f;
            float targetLatVel = kart.IsDrifting
                ? (kart.DriftDirection * 13.8f + steer * 12.0f) * _cfg.DriftGripFactor * lowSpeedRamp
                : steer * 22.0f * lowSpeedRamp * highSpeedStability * trailBrakeTurnIn;

            float rawCentrifugal = -sample.Curvature * kart.Speed * 0.62f;
            float bankAssist = -MathF.Sin(sample.BankAngle) * 14.0f;
            float netCentrifugal = Math.Clamp(rawCentrifugal + bankAssist, -7.2f, 7.2f);
            float lateralGripRate = kart.IsDrifting ? 9.8f : 15.0f;
            kart.LateralVelocity += ((targetLatVel + netCentrifugal) - kart.LateralVelocity) * MathF.Min(1f, dt * lateralGripRate);
            kart.LateralOffset += kart.LateralVelocity * dt;
            float targetRoll = Math.Clamp(-(kart.LateralVelocity * 0.0034f + steer * 0.022f), -0.078f, 0.078f);
            kart.BodyRoll += (targetRoll - kart.BodyRoll) * MathF.Min(1f, dt * 14.0f);

            // Deslizamiento de llantas (para marcas 3D de caucho y chirrido bandpass)
            float rawSlip = kart.IsDrifting
                ? 0.68f + MathF.Min(0.32f, MathF.Abs(steer) * 0.35f)
                : (input.Brake && kart.Speed > 24f ? 0.58f : MathF.Max(0f, (MathF.Abs(kart.LateralVelocity) - 10.5f) * 0.07f));
            kart.TireSlip = Math.Clamp(rawSlip, 0f, 1f);

            // Presión de turbocompresor progresiva (TurboSpool) al acelerar
            float targetSpool = (input.Throttle || kart.IsBoosting) ? 1f : 0f;
            kart.TurboSpool += (targetSpool - kart.TurboSpool) * MathF.Min(1f, dt * (targetSpool > kart.TurboSpool ? 2.4f : 4.2f));
        }

        /// <summary>
        /// Caja de 6 velocidades con curva de torque progresiva realista (0-100 km/h suave) y cálculo de RPM.
        /// </summary>
        public (int Gear, float Rpm, float TorqueMult) ComputeGearAndTorque(float speed)
        {
            ReadOnlySpan<float> bounds = stackalloc float[] { 0f, 0.19f, 0.35f, 0.53f, 0.73f, 0.94f, 1.55f };
            ReadOnlySpan<float> torque = stackalloc float[] { 1.38f, 1.24f, 1.12f, 1.00f, 0.90f, 0.82f };
            float ratio = MathF.Max(0f, speed / MathF.Max(30f, _cfg.MaxBaseSpeed * 1.38f));
            int gear = 1;
            for (int g = 1; g <= 6; g++)
                if (ratio >= bounds[g - 1]) gear = g;

            float norm = Math.Clamp((ratio - bounds[gear - 1]) / MathF.Max(0.05f, bounds[gear] - bounds[gear - 1]), 0f, 1f);
            float rpm = MathF.Min(1f, gear == 1 ? 0.22f + norm * 0.78f : 0.44f + norm * 0.56f);
            return (gear, rpm, torque[gear - 1]);
        }

        /// <summary>
        /// Succión aerodinámica (Rebufo): seguir entre 4.5 m y 27 m detrás de un rival
        /// dentro de un corredor lateral de 2.45 m acelera y recarga Nitro Burnout.
        /// </summary>
        public void UpdateSlipstreamDrafting(KartEntity kart, List<KartEntity> karts, SplineCircuitTrack track, float dt)
        {
            if (kart.WreckTimer > 0f || kart.Speed < 24f)
            {
                kart.SlipstreamCharge = MathF.Max(0f, kart.SlipstreamCharge - dt * 2.2f);
                kart.IsDrafting = false;
                return;
            }

            bool inSlipstream = false;
            foreach (var other in karts)
            {
                if (other == kart || other.WreckTimer > 0f) continue;
                float ds = track.SignedDeltaS(kart.TrackS, other.TrackS);
                if (ds > 4.5f && ds < 27f && MathF.Abs(other.LateralOffset - kart.LateralOffset) < 2.45f)
                {
                    inSlipstream = true;
                    break;
                }
            }

            kart.SlipstreamCharge = inSlipstream
                ? MathF.Min(1f, kart.SlipstreamCharge + dt * 0.95f)
                : MathF.Max(0f, kart.SlipstreamCharge - dt * 1.45f);
            kart.IsDrafting = kart.SlipstreamCharge > 0.35f;

            if (kart.IsDrafting)
                kart.AddNitro(10.5f * _cfg.NitroChargeRate * dt);
        }

        private void ReleaseDriftAndTriggerMiniTurbo(KartEntity kart)
        {
            DriftTier tier = kart.CurrentDriftTier;
            if (tier != DriftTier.None)
            {
                float mult = tier switch
                {
                    DriftTier.Blue => 0.60f,
                    DriftTier.Orange => 1.00f,
                    DriftTier.Purple => 1.45f,
                    _ => 0f
                };

                kart.MiniTurboTimer = 0.70f + (int)tier * 0.45f;
                kart.MiniTurboPower = _cfg.MiniTurboBonus * mult;
                kart.AddNitro((8f + (int)tier * 7f) * _cfg.NitroChargeRate);
                OnMiniTurboReleased?.Invoke(kart, tier);
            }

            kart.IsDrifting = false;
            kart.DriftDirection = 0;
            kart.DriftChargeSeconds = 0f;
            kart.CurrentDriftTier = DriftTier.None;
        }

        public DriftTier EvaluateTier(float seconds)
        {
            if (seconds >= _cfg.DriftTier3Seconds) return DriftTier.Purple;
            if (seconds >= _cfg.DriftTier2Seconds) return DriftTier.Orange;
            if (seconds >= _cfg.DriftTier1Seconds) return DriftTier.Blue;
            return DriftTier.None;
        }
    }
}`,
    },
    {
      id: 'takedown',
      fileName: 'BurnoutBoostAndTakedown.cs',
      title: 'Nitro Burnout y Sistema Takedown',
      summary: 'Impulso cinético lateral, Wall Takedowns, roces Near-Miss y expansión de barra de Nitro.',
      category: 'Burnout',
      code: `using System;
using System.Collections.Generic;

namespace ApexBurnoutKart.Core
{
    /// <summary>
    /// Gestiona la barra de Nitro de riesgo/recompensa, detección de Near-Miss,
    /// rozamiento contra guardarraíles y resolución física de Derribos (Takedowns).
    /// </summary>
    public sealed class BurnoutBoostAndTakedown
    {
        private readonly EngineTuningConfig _cfg;

        public event Action<KartEntity, KartEntity, string>? OnTakedownTriggered;
        public event Action<KartEntity>? OnNearMissScored;

        public BurnoutBoostAndTakedown(EngineTuningConfig config) => _cfg = config;

        public void StepNitroAndGuardrail(
            KartEntity kart,
            DriverInput input,
            SplineCircuitTrack track,
            float dt)
        {
            if (kart.WreckTimer > 0f) return;

            // Quema de Nitro Burnout (permite superar la velocidad máxima base)
            kart.IsBoosting = input.BurnoutNitro && kart.Nitro > 1.5f && (input.Throttle || kart.Speed > 12f);
            if (kart.IsBoosting)
                kart.Nitro = MathF.Max(0f, kart.Nitro - 22f * dt);

            float topSpeed = _cfg.MaxBaseSpeed;
            if (kart.IsBoosting) topSpeed *= _cfg.NitroSpeedMultiplier;
            if (kart.OverdriveTimer > 0f) topSpeed *= 1.32f;
            if (kart.MiniTurboTimer > 0f) topSpeed += kart.MiniTurboPower;
            if (kart.IsDrafting) topSpeed += 12f * kart.SlipstreamCharge;

            // Aceleración progresiva realista con fricción sutil de llanta en curva y empuje Burnout Boost
            float launchCurve = kart.Speed < 12f ? 0.78f + (kart.Speed / 12f) * 0.22f : 1.0f;
            float cornerScrub = MathF.Abs(kart.SteerSmoothed) * (kart.IsDrifting ? 0.06f : 0.04f);
            float baseAccel = (kart.IsBoosting || kart.OverdriveTimer > 0f) ? 56f : 27.5f;
            float accel = baseAccel * launchCurve * (1f - cornerScrub);
            if (input.Throttle || kart.IsBoosting || kart.OverdriveTimer > 0f)
                kart.Speed = kart.Speed < topSpeed
                    ? MathF.Min(topSpeed, kart.Speed + accel * dt)
                    : MathF.Max(topSpeed, kart.Speed - 22f * dt);
            else if (input.Brake)
                kart.Speed = MathF.Max(0f, kart.Speed - 46f * dt);
            else
                kart.Speed = MathF.Max(0f, kart.Speed - 9.5f * dt);

            // Guarnición de Calzada: roce suave vs impacto fuerte con chispa y rebote elástico
            float halfRoad = track.RoadWidth * 0.5f - 1.35f;
            if (MathF.Abs(kart.LateralOffset) > halfRoad)
            {
                float side = MathF.Sign(kart.LateralOffset);
                float impactLat = MathF.Abs(kart.LateralVelocity);
                kart.LateralOffset = side * halfRoad;

                if (impactLat > 9.5f)
                {
                    kart.LateralVelocity = -side * MathF.Min(9.5f, impactLat * 0.52f);
                    kart.Speed = MathF.Max(14f, kart.Speed * (1f - MathF.Min(0.18f, impactLat * 0.012f)));
                    kart.SuspensionBounce = -0.20f;
                }
                else
                {
                    kart.LateralVelocity = -side * MathF.Min(3.5f, impactLat * 0.25f);
                    kart.Speed = MathF.Max(16f, kart.Speed * (1f - 0.32f * dt));
                }
            }
        }

        /// <summary>
        /// Solver de colisiones 2D con separación por ejes normalizados (SAT):
        /// distingue alcances traseros longitudinales (sin teletransporte lateral)
        /// de embestidas laterales Slam y derribos contra guarnición.
        /// </summary>
        public void ResolvePackCollisions(List<KartEntity> karts, SplineCircuitTrack track)
        {
            const float KartLength = 3.55f;
            const float KartWidth = 2.15f;
            float halfRoad = track.RoadWidth * 0.5f - 1.35f;

            for (int i = 0; i < karts.Count; i++)
            {
                for (int j = i + 1; j < karts.Count; j++)
                {
                    var a = karts[i];
                    var b = karts[j];
                    if (a.WreckTimer > 0f || b.WreckTimer > 0f) continue;

                    float ds = track.SignedDeltaS(a.TrackS, b.TrackS);
                    float absDs = MathF.Abs(ds);
                    float dl = b.LateralOffset - a.LateralOffset;
                    float absDl = MathF.Abs(dl);

                    // 1. Detección de Near-Miss (Roce al límite estilo Burnout)
                    if (absDs < 3.8f && absDl >= 2.25f && absDl < 4.5f)
                    {
                        TryAwardNearMiss(a);
                        TryAwardNearMiss(b);
                    }

                    // 2. Resolución física normalizada (Alcance Trasero vs Slam Lateral)
                    if (absDs < KartLength && absDl < KartWidth)
                    {
                        float penS = KartLength - absDs;
                        float penL = KartWidth - absDl;

                        // Normalizar por aspecto (Largo vs Ancho) evita clasificar un alcance
                        // centrado a alta velocidad como choque lateral.
                        bool isLongitudinalShunt = (penS / KartLength) < (penL / KartWidth);

                        if (isLongitudinalShunt)
                        {
                            var rear = ds >= 0f ? a : b;
                            var front = ds >= 0f ? b : a;
                            float closingSpeed = rear.Speed - front.Speed;

                            rear.TrackS = track.WrapS(rear.TrackS - penS * 0.52f);
                            front.TrackS = track.WrapS(front.TrackS + penS * 0.52f);

                            if (closingSpeed > 18f && (rear.IsBoosting || rear.OverdriveTimer > 0f || closingSpeed > 26f))
                            {
                                ApplyTakedown(attacker: rear, victim: front, label: "DERRIBO POR ALCANCE");
                            }
                            else if (closingSpeed > 1.5f)
                            {
                                float transfer = closingSpeed * 0.55f;
                                rear.Speed = MathF.Max(10f, rear.Speed - transfer * 0.65f);
                                front.Speed = MathF.Min(_cfg.MaxBaseSpeed * 1.45f, front.Speed + transfer * 0.72f);
                            }
                        }
                        else
                        {
                            float pushDir = dl >= 0f ? 1f : -1f;
                            float sep = penL * 0.54f;
                            a.LateralOffset = Math.Clamp(a.LateralOffset - pushDir * sep, -halfRoad, halfRoad);
                            b.LateralOffset = Math.Clamp(b.LateralOffset + pushDir * sep, -halfRoad, halfRoad);

                            float powerA = ComputeSlamPower(a, b);
                            float powerB = ComputeSlamPower(b, a);
                            float impulse = Math.Clamp(6.5f + MathF.Abs(a.LateralVelocity - b.LateralVelocity) * 0.45f, 6.5f, 15.5f);

                            a.LateralVelocity -= pushDir * impulse;
                            b.LateralVelocity += pushDir * impulse;

                            if (powerA >= _cfg.TakedownImpulseThreshold && powerA > powerB + 3.2f)
                            {
                                string tag = MathF.Abs(b.LateralOffset) > halfRoad - 1.6f
                                    ? "DERRIBO CONTRA GUARNICIÓN"
                                    : "DERRIBO SLAM LATERAL";
                                ApplyTakedown(attacker: a, victim: b, label: tag);
                            }
                            else if (powerB >= _cfg.TakedownImpulseThreshold && powerB > powerA + 3.2f)
                            {
                                string tag = MathF.Abs(a.LateralOffset) > halfRoad - 1.6f
                                    ? "DERRIBO CONTRA GUARNICIÓN"
                                    : "DERRIBO SLAM LATERAL";
                                ApplyTakedown(attacker: b, victim: a, label: tag);
                            }
                        }
                    }
                }
            }
        }

        public void ApplyTakedown(KartEntity attacker, KartEntity victim, string label)
        {
            if (victim.InvulnTimer > 0f || victim.OverdriveTimer > 0f) return;

            if (victim.ShieldTimer > 0f)
            {
                victim.ShieldTimer = 0f;
                victim.InvulnTimer = 0.8f;
                return;
            }

            victim.EnterWreckState(1.45f);
            victim.AftertouchActive = victim.IsPlayer;
            if (victim.BoostLevel > 1)
            {
                victim.BoostLevel--;
                victim.NitroMax = 100f + (victim.BoostLevel - 1) * 50f;
                victim.Nitro = MathF.Min(victim.Nitro, victim.NitroMax);
            }

            attacker.Takedowns++;
            // Estilo Burnout 3: cada Derribo extiende la barra Boost hasta x4 (250) y la recarga
            attacker.BoostLevel = Math.Min(4, attacker.BoostLevel + 1);
            attacker.NitroMax = 100f + (attacker.BoostLevel - 1) * 50f;
            attacker.AddNitro(MathF.Max(55f, attacker.NitroMax * 0.45f));

            OnTakedownTriggered?.Invoke(attacker, victim, label);
        }

        /// <summary>
        /// Estilo Burnout 3: en Contramano (carriles izquierdos) recarga Boost rápidamente,
        /// y Traffic Check permite proyectar vehículos del mismo sentido contra rivales.
        /// </summary>
        public void StepUrbanTraffic(KartEntity kart, float dt)
        {
            kart.IsOncoming = kart.LateralOffset < -1.1f && kart.Speed > 26f;
            if (kart.IsOncoming && !kart.IsBoosting)
                kart.AddNitro(16.5f * _cfg.NitroChargeRate * dt);
        }

        /// <summary>
        /// Burnout 3 Aftertouch: permite dirigir el chasis en cámara lenta tras un accidente
        /// para impactar a un rival y lograr un DERRIBO AFTERTOUCH.
        /// </summary>
        public void StepAftertouchWreck(KartEntity wrecked, DriverInput input, List<KartEntity> karts, SplineCircuitTrack track, float dt)
        {
            if (!wrecked.AftertouchActive || wrecked.WreckTimer <= 0f) return;
            float steer = (input.SteerRight ? 1f : 0f) - (input.SteerLeft ? 1f : 0f);
            wrecked.LateralVelocity = Math.Clamp(wrecked.LateralVelocity + steer * 42f * dt, -18f, 18f);

            foreach (var rival in karts)
            {
                if (rival == wrecked || rival.WreckTimer > 0f) continue;
                if (MathF.Abs(track.SignedDeltaS(wrecked.TrackS, rival.TrackS)) < 4.15f &&
                    MathF.Abs(wrecked.LateralOffset - rival.LateralOffset) < 2.65f)
                {
                    ApplyTakedown(wrecked, rival, "DERRIBO AFTERTOUCH");
                    wrecked.AftertouchActive = false;
                    break;
                }
            }
        }

        private float ComputeSlamPower(KartEntity attacker, KartEntity target)
        {
            float relLat = MathF.Abs(attacker.LateralVelocity - target.LateralVelocity);
            float relFwd = MathF.Abs(attacker.Speed - target.Speed);
            return relLat
                + relFwd * 0.65f
                + (attacker.IsBoosting ? 12f : 0f)
                + (attacker.MiniTurboTimer > 0f ? 7f : 0f)
                + (attacker.ShieldTimer > 0f ? 10f : 0f)
                + (attacker.OverdriveTimer > 0f ? 25f : 0f);
        }

        private void TryAwardNearMiss(KartEntity kart)
        {
            if (!kart.IsPlayer || kart.NearMissCooldown > 0f || kart.Speed < 34f) return;
            kart.NearMissCooldown = 1.6f;
            kart.AddNitro(18f * _cfg.NitroChargeRate);
            OnNearMissScored?.Invoke(kart);
        }
    }
}`,
    },
    {
      id: 'items',
      fileName: 'PowerUpCombatSystem.cs',
      title: 'Ítems de Combate Híbrido',
      summary: 'Ruleta balanceada por posición, Caparazón Buscador, Mina de Chatarra, Escudo y Sobrevoltaje.',
      category: 'Mario Kart',
      code: `using System;
using System.Collections.Generic;

namespace ApexBurnoutKart.Core
{
    public enum PowerUpType { None, HomingShell, ScrapMine, ArmorShield, StarOverdrive }

    public sealed class ItemBoxNode
    {
        public float TrackS { get; init; }
        public float LateralOffset { get; init; }
        public float RespawnTimer { get; set; }
    }

    public sealed class HomingShellProjectile
    {
        public KartEntity Owner { get; init; } = null!;
        public KartEntity? Target { get; set; }
        public float TrackS { get; set; }
        public float LateralOffset { get; set; }
        public float Speed { get; init; }
        public float Lifetime { get; set; } = 6.5f;
    }

    public sealed class ScrapMineHazard
    {
        public KartEntity Owner { get; init; } = null!;
        public float TrackS { get; init; }
        public float LateralOffset { get; init; }
        public float Lifetime { get; set; } = 24f;
    }

    /// <summary>
    /// Sistema de power-ups de Mario Kart integrados con el sistema de Derribos Burnout:
    /// cada impacto de proyectil o mina cuenta como Derribo y recarga Nitro al atacante.
    /// </summary>
    public sealed class PowerUpCombatSystem
    {
        private readonly SplineCircuitTrack _track;
        private readonly EngineTuningConfig _cfg;
        private readonly Random _rng = new();

        public List<ItemBoxNode> ItemBoxes { get; } = new();
        public List<HomingShellProjectile> Projectiles { get; } = new();
        public List<ScrapMineHazard> Hazards { get; } = new();

        public event Action<KartEntity, PowerUpType>? OnCrystalBoxShattered;

        public PowerUpCombatSystem(SplineCircuitTrack track, EngineTuningConfig config)
        {
            _track = track;
            _cfg = config;
        }

        /// <summary>
        /// Rompe un cristal prismático en pista, genera resonancia +5 Nitro y activa la ruleta Mario Kart.
        /// </summary>
        public PowerUpType SmashCrystalBox(KartEntity kart, int totalRacers)
        {
            kart.AddNitro(5f * _cfg.NitroChargeRate);
            PowerUpType rolled = RollItemByRank(kart.Rank, totalRacers);
            if (kart.HeldItem == PowerUpType.None)
                kart.HeldItem = rolled;
            OnCrystalBoxShattered?.Invoke(kart, rolled);
            return rolled;
        }

        public PowerUpType RollItemByRank(int rank, int totalRacers)
        {
            double roll = _rng.NextDouble();
            if (rank == 1)
                return roll < 0.55 ? PowerUpType.ScrapMine
                     : roll < 0.88 ? PowerUpType.ArmorShield
                     : PowerUpType.HomingShell;

            if (rank >= totalRacers - 1)
                return roll < 0.45 ? PowerUpType.StarOverdrive
                     : roll < 0.82 ? PowerUpType.HomingShell
                     : PowerUpType.ArmorShield;

            return roll < 0.42 ? PowerUpType.HomingShell
                 : roll < 0.68 ? PowerUpType.ArmorShield
                 : roll < 0.86 ? PowerUpType.ScrapMine
                 : PowerUpType.StarOverdrive;
        }

        public void UseHeldItem(KartEntity user, List<KartEntity> karts, float raceTime)
        {
            if (user.HeldItem == PowerUpType.None || user.WreckTimer > 0f) return;

            PowerUpType item = user.HeldItem;
            user.HeldItem = PowerUpType.None;

            switch (item)
            {
                case PowerUpType.ArmorShield:
                    user.ShieldTimer = 6.5f;
                    break;

                case PowerUpType.StarOverdrive:
                    user.OverdriveTimer = 5.5f;
                    user.AddNitro(35f);
                    break;

                case PowerUpType.ScrapMine:
                    Hazards.Add(new ScrapMineHazard
                    {
                        Owner = user,
                        TrackS = _track.WrapS(user.TrackS - 4.5f),
                        LateralOffset = user.LateralOffset
                    });
                    break;

                case PowerUpType.HomingShell:
                    KartEntity? target = FindNearestAhead(user, karts, maxDistance: 180f);
                    Projectiles.Add(new HomingShellProjectile
                    {
                        Owner = user,
                        Target = target,
                        TrackS = _track.WrapS(user.TrackS + 4.2f),
                        LateralOffset = user.LateralOffset,
                        Speed = MathF.Max(user.Speed + 36f, _cfg.MaxBaseSpeed * 1.65f)
                    });
                    break;
            }
        }

        public void StepProjectilesAndHazards(
            List<KartEntity> karts,
            BurnoutBoostAndTakedown takedowns,
            float dt)
        {
            for (int i = Projectiles.Count - 1; i >= 0; i--)
            {
                var p = Projectiles[i];
                p.Lifetime -= dt;
                if (p.Lifetime <= 0f) { Projectiles.RemoveAt(i); continue; }

                p.TrackS = _track.WrapS(p.TrackS + p.Speed * dt);
                if (p.Target is { WreckTimer: <= 0f })
                    p.LateralOffset += (p.Target.LateralOffset - p.LateralOffset) * MathF.Min(1f, dt * 7.5f);

                foreach (var k in karts)
                {
                    if (k == p.Owner || k.WreckTimer > 0f) continue;
                    if (MathF.Abs(_track.SignedDeltaS(p.TrackS, k.TrackS)) < 2.8f &&
                        MathF.Abs(p.LateralOffset - k.LateralOffset) < 2.2f)
                    {
                        takedowns.ApplyTakedown(p.Owner, k, "DERRIBO POR CAPARAZÓN");
                        Projectiles.RemoveAt(i);
                        break;
                    }
                }
            }
        }

        private KartEntity? FindNearestAhead(KartEntity user, List<KartEntity> karts, float maxDistance)
        {
            KartEntity? best = null;
            float bestDist = maxDistance;
            foreach (var other in karts)
            {
                if (other == user || other.WreckTimer > 0f) continue;
                float ds = _track.SignedDeltaS(user.TrackS, other.TrackS);
                if (ds > 2f && ds < bestDist)
                {
                    bestDist = ds;
                    best = other;
                }
            }
            return best;
        }
    }
}`,
    },
    {
      id: 'spline',
      fileName: 'SplineCircuitTrack.cs',
      title: 'Pista 3D Catmull-Rom y Peralte',
      summary: 'Muestreo uniforme por longitud de arco, marcos Frenet, curvatura y peralte de curvas.',
      category: 'Pista e IA',
      code: `using System;
using System.Collections.Generic;
using System.Numerics;

namespace ApexBurnoutKart.Core
{
    public readonly struct TrackSample
    {
        public float DistanceS { get; init; }
        public Vector3 Position { get; init; }
        public Vector3 Tangent { get; init; }
        public Vector3 Right { get; init; }
        public Vector3 Up { get; init; }
        public Vector3 BankedRight { get; init; }
        public Vector3 BankedUp { get; init; }
        public float Curvature { get; init; }
        public float BankAngle { get; init; }
    }

    /// <summary>
    /// Circuito cerrado 3D basado en spline Catmull-Rom remuestreado por longitud de arco.
    /// Usa marco ortonormal con peralte (BankedRight/BankedUp) para que los autos jamás se hundan en curvas.
    /// </summary>
    public sealed class SplineCircuitTrack
    {
        public string TrackName { get; }
        public float RoadWidth { get; }
        public float TotalLength { get; }
        private readonly TrackSample[] _samples;

        public SplineCircuitTrack(string name, float roadWidth, IReadOnlyList<Vector3> controlPoints, int resolution = 360)
        {
            TrackName = name;
            RoadWidth = roadWidth;
            _samples = new TrackSample[resolution];

            var raw = new Vector3[resolution];
            for (int i = 0; i < resolution; i++)
                raw[i] = EvaluateCatmullRom(controlPoints, (float)i / resolution);

            var cumDist = new float[resolution + 1];
            for (int i = 1; i <= resolution; i++)
                cumDist[i] = cumDist[i - 1] + Vector3.Distance(raw[i - 1], raw[i % resolution]);

            TotalLength = cumDist[resolution];

            // Curvatura con signo verificado (+ derecha, - izquierda) suavizada en ventana de 7 muestras
            var rawCurv = new float[resolution];
            for (int i = 0; i < resolution; i++)
            {
                Vector3 prev = raw[(i - 1 + resolution) % resolution];
                Vector3 curr = raw[i];
                Vector3 next = raw[(i + 1) % resolution];
                Vector3 dPrev = Vector3.Normalize(curr - prev);
                Vector3 dNext = Vector3.Normalize(next - curr);
                float turnRight = dPrev.X * dNext.Z - dPrev.Z * dNext.X;
                rawCurv[i] = Math.Clamp(turnRight * 5.2f, -0.15f, 0.15f);
            }

            for (int i = 0; i < resolution; i++)
            {
                Vector3 prev = raw[(i - 1 + resolution) % resolution];
                Vector3 curr = raw[i];
                Vector3 next = raw[(i + 1) % resolution];

                Vector3 tangent = Vector3.Normalize(next - prev);
                Vector3 right = Vector3.Normalize(Vector3.Cross(tangent, Vector3.UnitY));
                Vector3 up = Vector3.Normalize(Vector3.Cross(right, tangent));

                float curv = 0f;
                for (int k = -3; k <= 3; k++)
                    curv += rawCurv[(i + k + resolution) % resolution];
                curv /= 7f;

                // Peralte interior real: en curva a la derecha sube el borde izquierdo (exterior)
                float bank = Math.Clamp(-curv * 0.72f, -0.105f, 0.105f);
                float cosB = MathF.Cos(bank);
                float sinB = MathF.Sin(bank);
                Vector3 bankedRight = Vector3.Normalize(right * cosB + up * sinB);
                Vector3 bankedUp = Vector3.Normalize(up * cosB - right * sinB);

                _samples[i] = new TrackSample
                {
                    DistanceS = (float)i / resolution * TotalLength,
                    Position = curr,
                    Tangent = tangent,
                    Right = right,
                    Up = up,
                    BankedRight = bankedRight,
                    BankedUp = bankedUp,
                    Curvature = curv,
                    BankAngle = bank
                };
            }
        }

        public float WrapS(float s)
        {
            float m = s % TotalLength;
            return m < 0f ? m + TotalLength : m;
        }

        public float SignedDeltaS(float fromS, float toS)
        {
            float d = WrapS(toS) - WrapS(fromS);
            if (d > TotalLength * 0.5f) d -= TotalLength;
            if (d < -TotalLength * 0.5f) d += TotalLength;
            return d;
        }

        public TrackSample SampleAt(float s)
        {
            float wrapped = WrapS(s);
            int idx = (int)(wrapped / TotalLength * _samples.Length) % _samples.Length;
            return _samples[idx];
        }

        public Vector3 TrackToWorld(float s, float lateralOffset, float heightOffset = 0f)
        {
            TrackSample sample = SampleAt(s);
            return sample.Position + sample.BankedRight * lateralOffset + sample.BankedUp * heightOffset;
        }

        /// <summary>
        /// Detección por intervalo barrido (anti-túnel): evita que proyectiles o karts
        /// a 250+ km/h atraviesen cajas de ítems, rampas o rivales entre dos ticks.
        /// </summary>
        public bool SweptIntervalHitsTarget(float prevS, float currS, float targetS, float radius)
        {
            float travel = SignedDeltaS(prevS, currS);
            float relTarget = SignedDeltaS(prevS, targetS);
            if (travel >= 0f)
                return relTarget >= -radius && relTarget <= travel + radius;
            return relTarget <= radius && relTarget >= travel - radius;
        }

        /// <summary>
        /// Circuito insignia inspirado en Calzada Olímpica, Guadalajara, Jalisco, México:
        /// recta del Estadio Tecnológico / Olímpico UdeG, Campus CUCEI, Velódromo CODE y Viaducto Línea 3.
        /// </summary>
        public static SplineCircuitTrack CreateCalzadaOlimpicaGuadalajara()
        {
            var controlPoints = new List<Vector3>
            {
                new(0, 0, 0),       // Recta principal Calzada Olímpica · Estadio Olímpico UdeG
                new(0, 0, -165),    // Campus CUCEI UdeG
                new(46, 0.8f, -275),// Glorieta Marcelino García Barragán
                new(165, 1.4f, -315),
                new(268, 3.2f, -250),// Paso elevado Viaducto Línea 3 Mi Tren
                new(300, 1.8f, -120),
                new(245, 0.4f, 15),  // Recta Velódromo CODE Jalisco
                new(262, 0.2f, 145),
                new(178, 0.6f, 232), // Chicana Revolución
                new(64, 0.3f, 210),
                new(-6, 0, 118),     // Reincorporación a Calzada Olímpica
            };
            return new SplineCircuitTrack("Calzada Olímpica · Guadalajara", roadWidth: 23f, controlPoints);
        }

        private static Vector3 EvaluateCatmullRom(IReadOnlyList<Vector3> pts, float t)
        {
            int n = pts.Count;
            float scaled = ((t % 1f) + 1f) % 1f * n;
            int idx = (int)MathF.Floor(scaled);
            float f = scaled - idx;
            float f2 = f * f;
            float f3 = f2 * f;

            Vector3 p0 = pts[(idx - 1 + n) % n];
            Vector3 p1 = pts[idx % n];
            Vector3 p2 = pts[(idx + 1) % n];
            Vector3 p3 = pts[(idx + 2) % n];

            return 0.5f * ((2f * p1) + (-p0 + p2) * f +
                (2f * p0 - 5f * p1 + 4f * p2 - p3) * f2 +
                (-p0 + 3f * p1 - 3f * p2 + p3) * f3);
        }
    }
}`,
    },
    {
      id: 'ai',
      fileName: 'RivalAIBrain.cs',
      title: 'IA con 4 Arquetipos Tácticos',
      summary: 'Agresor Burnout, Trazador Drift, Saboteador de Ítems y Cazador de Rebufo con rubber-banding.',
      category: 'Pista e IA',
      code: `using System;
using System.Collections.Generic;

namespace ApexBurnoutKart.Core
{
    public enum RivalArchetype { Aggressor, Drifter, Saboteur, Drafter }

    /// <summary>
    /// Cerebro táctico para rivales IA: cada arquetipo toma decisiones distintas
    /// sobre carril, derrape, búsqueda de ítems y embestidas Takedown.
    /// </summary>
    public sealed class RivalAIBrain
    {
        private readonly SplineCircuitTrack _track;
        private readonly EngineTuningConfig _cfg;

        public RivalAIBrain(SplineCircuitTrack track, EngineTuningConfig config)
        {
            _track = track;
            _cfg = config;
        }

        public DriverInput Evaluate(
            KartEntity self,
            List<KartEntity> karts,
            List<ItemBoxNode> boxes,
            float raceTime,
            float dt)
        {
            float halfRoad = _track.RoadWidth * 0.5f - 1.8f;
            // Doble horizonte de anticipación (corto 22m + largo 50m)
            TrackSample nearAhead = _track.SampleAt(self.TrackS + 22f);
            TrackSample farAhead = _track.SampleAt(self.TrackS + 50f);

            self.AiLaneDecisionTimer -= dt;
            if (self.AiLaneDecisionTimer <= 0f)
            {
                self.AiLaneDecisionTimer = 0.65f;
                float? itemLane = self.HeldItem == PowerUpType.None ? AimAtNextItemBox(self, boxes) : null;
                self.AiTargetLane = itemLane ?? self.Archetype switch
                {
                    RivalArchetype.Aggressor => HuntNearestRivalLane(self, karts, halfRoad),
                    RivalArchetype.Drifter => farAhead.Curvature > 0.015f ? halfRoad * 0.62f
                        : (farAhead.Curvature < -0.015f ? -halfRoad * 0.62f : 0f),
                    RivalArchetype.Saboteur => 0f,
                    _ => FindDraftLeaderLane(self, karts)
                };
            }

            float targetLane = DodgeOncoming(self, self.AiTargetLane, halfRoad);
            float laneError = targetLane - self.LateralOffset;
            float steerAxis = Math.Clamp(laneError * 0.36f, -1f, 1f);
            bool sharpTurn = MathF.Abs(nearAhead.Curvature) > 0.028f || MathF.Abs(farAhead.Curvature) > 0.036f;

            return new DriverInput
            {
                Throttle = true,
                Brake = false,
                SteerAxis = steerAxis,
                SteerLeft = steerAxis < -0.25f,
                SteerRight = steerAxis > 0.25f,
                DriftHop = (self.Archetype == RivalArchetype.Drifter || MathF.Abs(nearAhead.Curvature) > 0.036f) && sharpTurn && self.Speed > 32f,
                BurnoutNitro = self.Nitro > 32f && !sharpTurn && _cfg.AiAggression >= 0.75f,
                UseItem = EvaluateTacticalItemUse(self, karts, raceTime)
            };
        }

        private float DodgeOncoming(KartEntity self, float desiredLane, float halfRoad)
        {
            // Evita tráfico en sentido contrario manteniendo margen seguro de carril
            if (desiredLane < -1.2f && self.Speed > 44f)
                return Math.Clamp(desiredLane + 3.4f, -halfRoad, halfRoad);
            return Math.Clamp(desiredLane, -halfRoad, halfRoad);
        }

        private bool EvaluateTacticalItemUse(KartEntity self, List<KartEntity> karts, float raceTime)
        {
            if (self.HeldItem == PowerUpType.None || raceTime < 2.2f) return false;
            return self.HeldItem switch
            {
                PowerUpType.ScrapMine => HasChaserBehind(self, karts, 28f),
                PowerUpType.HomingShell => HasTargetAhead(self, karts, 150f),
                PowerUpType.ArmorShield => HasChaserBehind(self, karts, 22f) || HasTargetAhead(self, karts, 18f),
                _ => true
            };
        }

        private bool HasChaserBehind(KartEntity self, List<KartEntity> karts, float range)
        {
            foreach (var other in karts)
            {
                if (other == self || other.WreckTimer > 0f) continue;
                float ds = _track.SignedDeltaS(other.TrackS, self.TrackS);
                if (ds > 2f && ds < range) return true;
            }
            return false;
        }

        private bool HasTargetAhead(KartEntity self, List<KartEntity> karts, float range)
        {
            foreach (var other in karts)
            {
                if (other == self || other.WreckTimer > 0f) continue;
                float ds = _track.SignedDeltaS(self.TrackS, other.TrackS);
                if (ds > 8f && ds < range) return true;
            }
            return false;
        }

        private float HuntNearestRivalLane(KartEntity self, List<KartEntity> karts, float halfRoad)
        {
            foreach (var other in karts)
            {
                if (other == self || other.WreckTimer > 0f) continue;
                if (MathF.Abs(_track.SignedDeltaS(self.TrackS, other.TrackS)) < 14f)
                    return Math.Clamp(other.LateralOffset, -halfRoad, halfRoad);
            }
            return 0f;
        }

        private float? AimAtNextItemBox(KartEntity self, List<ItemBoxNode> boxes)
        {
            foreach (var box in boxes)
            {
                if (box.RespawnTimer > 0f) continue;
                float ds = _track.SignedDeltaS(self.TrackS, box.TrackS);
                if (ds > 6f && ds < 56f) return box.LateralOffset;
            }
            return null;
        }

        private float FindDraftLeaderLane(KartEntity self, List<KartEntity> karts)
        {
            float bestDist = 45f;
            float lane = 0f;
            foreach (var other in karts)
            {
                if (other == self) continue;
                float ds = _track.SignedDeltaS(self.TrackS, other.TrackS);
                if (ds > 4f && ds < bestDist)
                {
                    bestDist = ds;
                    lane = other.LateralOffset;
                }
            }
            return lane;
        }
    }
}`,
    },
    {
      id: 'pilot-anim',
      fileName: 'PilotAnimationStateMachine.cs',
      title: 'Frames de Pilotos (Estilo Mario Bros)',
      summary: 'Máquina de estados de 8 animaciones × 4 frames (hoja 4×8) para pilotos 2D/3D.',
      category: 'Mario Kart',
      code: `using System;

namespace ApexBurnoutKart.Core
{
    public enum PilotAnimState
    {
        IdleDrive = 0,
        TurnLeft = 1,
        TurnRight = 2,
        BoostFist = 3,
        JumpTrick = 4,
        ItemThrow = 5,
        HitSpin = 6,
        VictoryCheer = 7
    }

    public readonly struct SpriteFrameRect
    {
        public float U { get; }
        public float V { get; }
        public float Width { get; }
        public float Height { get; }

        public SpriteFrameRect(float u, float v, float width, float height)
        {
            U = u;
            V = v;
            Width = width;
            Height = height;
        }
    }

    /// <summary>
    /// Máquina de estados determinista estilo Mario Bros / Mario Kart para
    /// seleccionar el estado y el frame (0..3) en un sprite sheet 4x8 (32 frames por piloto).
    /// </summary>
    public sealed class PilotAnimationStateMachine
    {
        public const int FramesPerState = 4;
        public const int TotalStates = 8;

        public PilotAnimState ResolveState(
            float wreckTimer,
            bool finished,
            int rank,
            float celebrateTimer,
            float hopHeight,
            float itemThrowTimer,
            bool isBoosting,
            float miniTurboTimer,
            float overdriveTimer,
            float steerSmoothed,
            int driftDir)
        {
            if (wreckTimer > 0f) return PilotAnimState.HitSpin;
            if ((finished && rank <= 3) || celebrateTimer > 0f) return PilotAnimState.VictoryCheer;
            if (hopHeight > 0.08f) return PilotAnimState.JumpTrick;
            if (itemThrowTimer > 0f) return PilotAnimState.ItemThrow;
            if (isBoosting || miniTurboTimer > 0f || overdriveTimer > 0f) return PilotAnimState.BoostFist;
            if (driftDir < 0 || steerSmoothed < -0.22f) return PilotAnimState.TurnLeft;
            if (driftDir > 0 || steerSmoothed > 0.22f) return PilotAnimState.TurnRight;
            return PilotAnimState.IdleDrive;
        }

        public int ComputeFrameIndex(float elapsedSeconds, float fps)
        {
            int raw = (int)MathF.Floor(MathF.Max(0f, elapsedSeconds) * MathF.Max(1f, fps));
            return raw % FramesPerState;
        }

        public SpriteFrameRect GetAtlasUvRect(PilotAnimState state, int frameIndex)
        {
            int col = ((frameIndex % FramesPerState) + FramesPerState) % FramesPerState;
            int row = (int)state;
            float cellW = 1f / FramesPerState;
            float cellH = 1f / TotalStates;
            return new SpriteFrameRect(col * cellW, 1f - (row + 1) * cellH, cellW, cellH);
        }
    }
}`,
    },
  ];
}

export function buildUnifiedCSharpBundle(tuning: EngineTuning): string {
  const files = generateCSharpEngineFiles(tuning);
  const header = `// ============================================================================
// APEX BURNOUT KART — MOTOR HÍBRIDO MARIO KART + BURNOUT (C# 12 / .NET / Unity)
// Generado con configuración física sincronizada en tiempo real.
// ============================================================================

`;
  return (
    header +
    files
      .map(
        (f) =>
          `// ----------------------------------------------------------------------------\n` +
          `// ARCHIVO: ${f.fileName} (${f.title})\n` +
          `// ----------------------------------------------------------------------------\n\n` +
          f.code,
      )
      .join('\n\n')
  );
}
