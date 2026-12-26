import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ENGINE_TUNING } from '../engine/types';
import { buildUnifiedCSharpBundle, generateCSharpEngineFiles } from './engineFiles';

test('C# engine generator produces 8 modular .cs files synced with live tuning', () => {
  const customTuning = {
    ...DEFAULT_ENGINE_TUNING,
    maxBaseSpeed: 72.5,
    nitroSpeedMultiplier: 1.55,
    takedownImpulseThreshold: 11.25,
    totalLaps: 5,
  };

  const files = generateCSharpEngineFiles(customTuning);
  assert.equal(files.length, 8);
  assert.ok(files.every((f) => f.fileName.endsWith('.cs')));
  assert.ok(files.every((f) => f.code.includes('namespace ApexBurnoutKart.Core')));

  const tuningFile = files.find((f) => f.fileName === 'EngineTuningConfig.cs');
  assert.ok(tuningFile, 'EngineTuningConfig.cs must exist');
  assert.ok(tuningFile.code.includes('72.50f'), 'MaxBaseSpeed must reflect live slider');
  assert.ok(tuningFile.code.includes('1.55f'), 'NitroSpeedMultiplier must reflect live slider');
  assert.ok(tuningFile.code.includes('11.25f'), 'TakedownImpulseThreshold must reflect live slider');
  assert.ok(tuningFile.code.includes('TotalLaps { get; set; } = 5;'));

  const bundle = buildUnifiedCSharpBundle(customTuning);
  assert.ok(bundle.includes('HybridRacingEngine.cs'));
  assert.ok(bundle.includes('BurnoutBoostAndTakedown.cs'));
  assert.ok(bundle.includes('KartDriftController.cs'));
  assert.ok(bundle.includes('CreateCalzadaOlimpicaGuadalajara'));
  assert.ok(bundle.includes('SweptIntervalHitsTarget'));
  assert.ok(bundle.includes('UpdateSlipstreamDrafting'));
  assert.ok(bundle.includes('DERRIBO POR ALCANCE'));
  assert.ok(bundle.includes('ComputeGearAndTorque'));
  assert.ok(bundle.includes('StepUrbanTraffic'));
  assert.ok(bundle.includes('StepAftertouchWreck'));
  assert.ok(bundle.includes('BoostLevel'));
  assert.ok(bundle.includes('BankedRight'));
  assert.ok(bundle.includes('BankedUp'));
  assert.ok(bundle.includes('bankAssist'));
  assert.ok(bundle.includes('CameraDirectorMode'));
  assert.ok(bundle.includes('SteerAxis'));
  assert.ok(bundle.includes('SmashCrystalBox'));
  assert.ok(bundle.includes('TurboSpool'));
  assert.ok(bundle.includes('trailBrakeTurnIn'));
  assert.ok(bundle.includes('TireSlip'));
  assert.ok(bundle.includes('DodgeOncoming'));
  assert.ok(bundle.includes('PilotAnimationStateMachine.cs'));
  assert.ok(bundle.includes('GetAtlasUvRect'));
});
