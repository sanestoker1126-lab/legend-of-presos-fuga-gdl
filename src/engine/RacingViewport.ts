import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createSimulation,
  extractHudSnapshot,
  extractRaceResult,
  stepSimulation,
} from './hybridPhysics';
import { buildTrackWorld, createKartRig, createTrafficRig, KartRig } from './sceneBuilders';
import { RacingSoundEngine } from './soundEngine';
import { createTrackTextures } from './textures';
import { sampleTrackAt } from './trackMath';
import {
  CameraMode,
  computeAnalogStickResponse,
  getCameraModeMeta,
  getNextCameraMode,
  getNextRivalIndex,
} from './cameraAndControls';
import {
  EngineTuning,
  GamePhase,
  HudSnapshot,
  InputState,
  RaceResult,
  SimulationState,
  TrackId,
} from './types';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

interface ShardSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  active: boolean;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

export interface CameraTelemetry {
  mode: CameraMode;
  label: string;
  shortLabel: string;
  spectatingRivalName: string | null;
  spectatingRivalRank: number | null;
  rearview: boolean;
}

export interface RacingViewportCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRaceFinish: (result: RaceResult) => void;
  onTogglePause: () => void;
  onCameraChange?: (telemetry: CameraTelemetry) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RacingViewportController {
  private container: HTMLElement;
  private callbacks: RacingViewportCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sound = new RacingSoundEngine();

  private sim: SimulationState;
  private phase: GamePhase = 'title';
  private trackId: TrackId = 'calzada-olimpica';
  private selectedPilotId = 'el_prisionero';
  private tuning: EngineTuning;

  private worldGroup: THREE.Group | null = null;
  private itemBoxMeshes: THREE.Mesh[] = [];
  private movingTrain: THREE.Object3D | null = null;
  private sirenPairs: Array<{ red: THREE.MeshStandardMaterial; blue: THREE.MeshStandardMaterial }> = [];
  private playerNitroLight: THREE.PointLight | null = null;
  private kartRigs = new Map<string, KartRig>();
  private trafficRigs = new Map<string, THREE.Group>();
  private projectileMeshes = new Map<string, THREE.Mesh>();
  private hazardMeshes = new Map<string, THREE.Mesh>();

  // Pooled zero-GC particle ring buffer
  private readonly MAX_PARTICLES = 220;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private particleInstMesh: THREE.InstancedMesh;

  // Pooled 3D Crystal Shatter Shards + Expanding Chromatic Shockwave Rings
  private readonly MAX_SHARDS = 120;
  private shards: ShardSlot[] = [];
  private shardCursor = 0;
  private shardInstMesh: THREE.InstancedMesh;
  private shockwaves: ShockwaveSlot[] = [];

  // Pooled 3D Banked Asphalt Tire Skid-Marks (zero-GC ring buffer)
  private readonly MAX_SKIDS = 240;
  private skidCursor = 0;
  private skidInstMesh: THREE.InstancedMesh;
  private skidStampAccum = 0;

  private readonly _dummy = new THREE.Object3D();
  private readonly _camDesired = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3();
  private readonly _camCurrentLook = new THREE.Vector3();
  private readonly _colorTmp = new THREE.Color();
  private readonly _basisMat = new THREE.Matrix4();
  private readonly _basisX = new THREE.Vector3();
  private readonly _basisY = new THREE.Vector3();
  private readonly _basisZ = new THREE.Vector3();
  private readonly _localQuat = new THREE.Quaternion();
  private readonly _localEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Shared projectile / mine geometries
  private shellGeo = new THREE.SphereGeometry(0.65, 12, 10);
  private shellMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.4,
  });
  private mineGeo = new THREE.OctahedronGeometry(0.75, 0);
  private mineMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.8,
    roughness: 0.3,
    metalness: 0.65,
  });

  // Key, Analog Virtual Gamepad & Hardware Gamepad input state
  private keys = new Set<string>();
  private touchInput: Partial<InputState> = {};
  private analogSteer = 0;
  private autoGas = false;
  private itemEdgePending = false;
  private prevGamepadItemBtn = false;
  private prevGamepadCamBtn = false;

  // Multi-Camera Director (Mario Kart Far, Burnout Close, Helicopter, Rival Cam, Pack Battle + Rearview)
  private cameraMode: CameraMode = 'mario_far';
  private rivalCamIndex = 1;
  private rearviewHeld = false;

  // Loop state
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private hudThrottleAccum = 0;
  private attractOrbitT = 0;

  private resizeObserver: ResizeObserver;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private contactShadowMap: THREE.CanvasTexture | null = null;

  constructor(
    container: HTMLElement,
    initialTrack: TrackId,
    initialTuning: EngineTuning,
    callbacks: RacingViewportCallbacks,
  ) {
    this.container = container;
    this.trackId = initialTrack;
    this.tuning = { ...initialTuning };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory studio environment reflection via RoomEnvironment on EVERY device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.3, 1200);

    // Warm key directional light + cool hemisphere sky/ground contrast
    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.dirLight.position.set(110, 160, 80);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 420;
    const d = 140;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    this.hemiLight = new THREE.HemisphereLight(0x9bd7ff, 0x2c3547, 1.05);
    this.scene.add(this.hemiLight);

    // Dynamic player Nitro / Headlight asphalt glow light (single lightweight PointLight)
    this.playerNitroLight = new THREE.PointLight(0xf97316, 0, 22, 1.6);
    this.scene.add(this.playerNitroLight);

    // Pooled InstancedMesh Particles (sparks, drift flames, takedown shards)
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.65);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleInstMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.4,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xf59e0b),
      });
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.set(0.0001, 0.0001, 0.0001);
      this._dummy.updateMatrix();
      this.particleInstMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleInstMesh.setColorAt(i, this._colorTmp.setHex(0xf59e0b));
    }
    this.scene.add(this.particleInstMesh);

    // Pooled Prismatic Crystal Shatter Shards (faceted glassy fragments)
    const shardGeo = new THREE.OctahedronGeometry(0.32, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.92,
    });
    this.shardInstMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.MAX_SHARDS);
    this.shardInstMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_SHARDS; i++) {
      this.shards.push({
        active: false,
        life: 0,
        maxLife: 0.75,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scale: 0,
        color: new THREE.Color(0x38bdf8),
      });
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.set(0.0001, 0.0001, 0.0001);
      this._dummy.updateMatrix();
      this.shardInstMesh.setMatrixAt(i, this._dummy.matrix);
      this.shardInstMesh.setColorAt(i, this._colorTmp.setHex(0x38bdf8));
    }
    this.scene.add(this.shardInstMesh);

    // Pooled Chromatic Shockwave Rings (crystal smash + takedown pulse)
    const waveGeo = new THREE.TorusGeometry(1.0, 0.14, 8, 28);
    for (let i = 0; i < 4; i++) {
      const waveMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(waveGeo, waveMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ active: false, life: 0, maxLife: 0.44, mesh });
    }

    // Pooled 3D Tire Skid-Marks flush on banked asphalt
    const skidGeo = new THREE.PlaneGeometry(0.36, 1.48);
    skidGeo.rotateX(-Math.PI * 0.5);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b1120,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.skidInstMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.MAX_SKIDS);
    this.skidInstMesh.frustumCulled = false;
    this.clearSkidMarks();
    this.scene.add(this.skidInstMesh);

    this.sim = createSimulation(this.trackId, this.tuning, this.selectedPilotId);
    this.rebuildWorldAndRigs();
    this.emitCameraTelemetry();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Listeners
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Kick off loop
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private rebuildWorldAndRigs(): void {
    if (this.worldGroup) {
      this.scene.remove(this.worldGroup);
      this.worldGroup = null;
    }
    for (const rig of this.kartRigs.values()) {
      this.scene.remove(rig.root);
    }
    this.kartRigs.clear();
    for (const tMesh of this.trafficRigs.values()) {
      this.scene.remove(tMesh);
    }
    this.trafficRigs.clear();

    for (const m of this.projectileMeshes.values()) this.scene.remove(m);
    this.projectileMeshes.clear();
    for (const m of this.hazardMeshes.values()) this.scene.remove(m);
    this.hazardMeshes.clear();
    this.clearSkidMarks();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const textures = createTrackTextures(this.trackId, maxAniso);
    this.contactShadowMap = textures.contactShadowMap;

    const built = buildTrackWorld(this.sim.track, textures);
    this.worldGroup = built.worldGroup;
    this.itemBoxMeshes = built.itemBoxMeshes;
    this.movingTrain = built.movingTrain;
    this.sirenPairs = [...built.sirenPairs];
    this.scene.add(this.worldGroup);

    this.scene.background = new THREE.Color(built.skyColor);
    this.scene.fog = new THREE.FogExp2(
      built.fogColor,
      this.trackId === 'volcanic-overpass'
        ? 0.00185
        : this.trackId === 'calzada-olimpica'
          ? 0.00115
          : 0.00135,
    );

    // Gritty Guadalajara lighting moods: Night Rain (Minerva), Golden Sunset (Calzada), Industrial Haze (Puente Grande)
    if (this.trackId === 'volcanic-overpass') {
      this.dirLight.color.setHex(0x93c5fd);
      this.dirLight.intensity = 1.6;
      this.hemiLight.color.setHex(0x38bdf8);
      this.hemiLight.groundColor.setHex(0x281812);
      this.hemiLight.intensity = 1.05;
    } else if (this.trackId === 'calzada-olimpica') {
      this.dirLight.color.setHex(0xffb370);
      this.dirLight.intensity = 2.6;
      this.dirLight.position.set(140, 88, -160);
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x3b2f2a);
      this.hemiLight.intensity = 1.18;
    } else {
      this.dirLight.color.setHex(0xffe4bd);
      this.dirLight.intensity = 2.45;
      this.hemiLight.color.setHex(0xd6bfa3);
      this.hemiLight.groundColor.setHex(0x3b3834);
      this.hemiLight.intensity = 1.12;
    }

    for (const kart of this.sim.karts) {
      const rig = createKartRig(
        kart.primaryColor,
        kart.accentColor,
        this.contactShadowMap,
        kart.pilotId,
      );
      this.scene.add(rig.root);
      this.kartRigs.set(kart.id, rig);
    }

    for (const tv of this.sim.traffic) {
      const tRig = createTrafficRig(tv.kind, tv.color, this.contactShadowMap);
      this.scene.add(tRig);
      this.trafficRigs.set(tv.id, tRig);
      if (tv.kind === 'patrol') {
        const redMesh = tRig.getObjectByName('siren_red') as THREE.Mesh | undefined;
        const blueMesh = tRig.getObjectByName('siren_blue') as THREE.Mesh | undefined;
        if (redMesh && blueMesh) {
          this.sirenPairs.push({
            red: redMesh.material as THREE.MeshStandardMaterial,
            blue: blueMesh.material as THREE.MeshStandardMaterial,
          });
        }
      }
    }

    this.syncMeshesToSim(0);
    this.snapCameraToPlayer();
    this.callbacks.onHudUpdate(extractHudSnapshot(this.sim));
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    if (phase === 'playing') {
      this.sound.unlock();
      if (prev === 'title' || prev === 'gameover') {
        this.resetRace();
      }
      this.keys.clear();
      this.touchInput = {};
    } else {
      this.keys.clear();
      this.touchInput = {};
      this.sound.updateContinuous(0, 0.2, 1, false, false, false);
    }
  }

  public setTrack(trackId: TrackId): void {
    if (this.trackId === trackId) return;
    this.trackId = trackId;
    this.sim = createSimulation(this.trackId, this.tuning, this.selectedPilotId);
    this.rebuildWorldAndRigs();
  }

  public setPilot(pilotId: string): void {
    if (this.selectedPilotId === pilotId) return;
    this.selectedPilotId = pilotId;
    this.sim = createSimulation(this.trackId, this.tuning, this.selectedPilotId);
    this.rebuildWorldAndRigs();
  }

  public updateTuning(tuning: EngineTuning): void {
    this.tuning = { ...tuning };
    this.sim.tuning = { ...tuning };
  }

  public resetRace(): void {
    this.sim = createSimulation(this.trackId, this.tuning, this.selectedPilotId);
    this.rebuildWorldAndRigs();
  }

  public setTouchControl(control: keyof InputState, active: boolean): void {
    if (control === 'useItem' && active) {
      this.itemEdgePending = true;
      return;
    }
    if (control === 'steerAxis') return;
    this.touchInput[control] = active;
  }

  public setAnalogSteer(axis: number): void {
    this.analogSteer = Math.max(-1, Math.min(1, axis));
  }

  public setAutoGas(enabled: boolean): void {
    this.autoGas = enabled;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitCameraTelemetry();
  }

  public cycleCameraMode(): CameraMode {
    this.cameraMode = getNextCameraMode(this.cameraMode);
    this.emitCameraTelemetry();
    return this.cameraMode;
  }

  public cycleRivalCameraTarget(): void {
    this.rivalCamIndex = getNextRivalIndex(this.rivalCamIndex, this.sim.karts.length);
    if (this.cameraMode !== 'rival_cam') {
      this.cameraMode = 'rival_cam';
    }
    this.emitCameraTelemetry();
  }

  public setRearview(active: boolean): void {
    if (this.rearviewHeld === active) return;
    this.rearviewHeld = active;
    this.emitCameraTelemetry();
  }

  public getCameraTelemetry(): CameraTelemetry {
    const meta = getCameraModeMeta(this.cameraMode);
    const rival =
      this.cameraMode === 'rival_cam' ? this.sim.karts[this.rivalCamIndex] ?? this.sim.karts[1] : null;
    return {
      mode: this.cameraMode,
      label: meta.label,
      shortLabel: meta.shortLabel,
      spectatingRivalName: rival ? rival.name : null,
      spectatingRivalRank: rival ? rival.rank : null,
      rearview: this.rearviewHeld,
    };
  }

  private emitCameraTelemetry(): void {
    this.callbacks.onCameraChange?.(this.getCameraTelemetry());
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    return next;
  }

  public getTrackMinimapPoints(): Array<{ x: number; y: number }> {
    return this.sim.track.minimapPoints;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Tab'
    ) {
      if (this.phase === 'playing') e.preventDefault();
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      }
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }
    if (code === 'KeyC' && !e.repeat && this.phase === 'playing') {
      this.cycleCameraMode();
      return;
    }
    if ((code === 'KeyV' || code === 'Tab') && !e.repeat && this.phase === 'playing') {
      this.cycleRivalCameraTarget();
      return;
    }
    if ((code === 'KeyB' || code === 'KeyR') && this.phase === 'playing') {
      this.setRearview(true);
    }
    if ((code === 'KeyE' || code === 'KeyX') && !e.repeat && this.phase === 'playing') {
      this.itemEdgePending = true;
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyB' || e.code === 'KeyR') {
      this.setRearview(false);
    }
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.touchInput = {};
    this.analogSteer = 0;
    this.setRearview(false);
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.touchInput = {};
      this.analogSteer = 0;
      this.setRearview(false);
    }
  };

  private pollHardwareGamepad(): Partial<InputState> & { rearview?: boolean } {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return {};
    }
    const pads = navigator.getGamepads();
    const gp = pads?.find((p) => p && p.connected);
    if (!gp) return {};

    const stick = computeAnalogStickResponse(gp.axes[0] ?? 0, gp.axes[1] ?? 0, 1, 0.12);
    const rt = gp.buttons[7]?.value ?? 0;
    const lt = gp.buttons[6]?.value ?? 0;
    const throttle = rt > 0.15 || Boolean(gp.buttons[0]?.pressed);
    const brake = lt > 0.15 || Boolean(gp.buttons[1]?.pressed);
    const drift = Boolean(gp.buttons[5]?.pressed || gp.buttons[2]?.pressed);
    const nitro = Boolean(gp.buttons[4]?.pressed || gp.buttons[3]?.pressed);
    const itemBtn = Boolean(gp.buttons[2]?.pressed && gp.buttons[4]?.pressed) || Boolean(gp.buttons[9]?.pressed);
    const camBtn = Boolean(gp.buttons[8]?.pressed);
    const rearview = Boolean(gp.buttons[10]?.pressed || gp.buttons[11]?.pressed);

    if (itemBtn && !this.prevGamepadItemBtn) {
      this.itemEdgePending = true;
    }
    this.prevGamepadItemBtn = itemBtn;

    if (camBtn && !this.prevGamepadCamBtn) {
      this.cycleCameraMode();
    }
    this.prevGamepadCamBtn = camBtn;

    return {
      throttle,
      brake,
      left: Boolean(gp.buttons[14]?.pressed),
      right: Boolean(gp.buttons[15]?.pressed),
      drift,
      nitro,
      steerAxis: Math.abs(stick.steerAxis) > 0.001 ? stick.steerAxis : undefined,
      rearview,
    };
  }

  private collectPlayerInput(): InputState {
    const useItem = this.itemEdgePending;
    this.itemEdgePending = false;
    const hw = this.pollHardwareGamepad();

    const brake =
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      Boolean(this.touchInput.brake) ||
      Boolean(hw.brake);

    const throttle =
      (this.autoGas && !brake) ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      Boolean(this.touchInput.throttle) ||
      Boolean(hw.throttle);

    const combinedAnalog =
      Math.abs(this.analogSteer) > 0.001
        ? this.analogSteer
        : hw.steerAxis !== undefined && Math.abs(hw.steerAxis) > 0.001
          ? hw.steerAxis
          : undefined;

    return {
      throttle,
      brake,
      left:
        this.keys.has('KeyA') ||
        this.keys.has('ArrowLeft') ||
        Boolean(this.touchInput.left) ||
        Boolean(hw.left),
      right:
        this.keys.has('KeyD') ||
        this.keys.has('ArrowRight') ||
        Boolean(this.touchInput.right) ||
        Boolean(hw.right),
      drift:
        this.keys.has('Space') ||
        Boolean(this.touchInput.drift) ||
        Boolean(hw.drift),
      nitro:
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.keys.has('KeyF') ||
        Boolean(this.touchInput.nitro) ||
        Boolean(hw.nitro),
      useItem,
      steerAxis: combinedAnalog,
    };
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    spreadSpeed: number,
    scale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      slot.active = true;
      slot.maxLife = 0.25 + Math.random() * 0.35;
      slot.life = slot.maxLife;
      slot.x = x + (Math.random() - 0.5) * 0.6;
      slot.y = y + Math.random() * 0.4;
      slot.z = z + (Math.random() - 0.5) * 0.6;
      slot.vx = (Math.random() - 0.5) * spreadSpeed;
      slot.vy = 2.5 + Math.random() * spreadSpeed * 0.6;
      slot.vz = (Math.random() - 0.5) * spreadSpeed;
      slot.scale = scale * (0.7 + Math.random() * 0.7);
      slot.color.setHex(colorHex);
    }
  }

  private stepParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.set(0.0001, 0.0001, 0.0001);
        this._dummy.updateMatrix();
        this.particleInstMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.life * 8, p.life * 5, 0);
      this._dummy.scale.setScalar(p.scale * ratio);
      this._dummy.updateMatrix();
      this.particleInstMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleInstMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleInstMesh.instanceMatrix.needsUpdate = true;
      if (this.particleInstMesh.instanceColor) {
        this.particleInstMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private clearSkidMarks(): void {
    this.skidCursor = 0;
    for (let i = 0; i < this.MAX_SKIDS; i++) {
      this._dummy.position.set(0, -999, 0);
      this._dummy.scale.set(0.0001, 0.0001, 0.0001);
      this._dummy.updateMatrix();
      this.skidInstMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.skidInstMesh.instanceMatrix.needsUpdate = true;
  }

  private stampRearTireSkids(
    kartWorld: { x: number; y: number; z: number },
    bankedRight: { x: number; y: number; z: number },
    bankedUp: { x: number; y: number; z: number },
    tangent: { x: number; y: number; z: number },
    headingOffset: number,
  ): void {
    this._basisX.set(-bankedRight.x, -bankedRight.y, -bankedRight.z);
    this._basisY.set(bankedUp.x, bankedUp.y, bankedUp.z);
    this._basisZ.set(tangent.x, tangent.y, tangent.z);
    this._basisMat.makeBasis(this._basisX, this._basisY, this._basisZ);
    this._dummy.quaternion.setFromRotationMatrix(this._basisMat);
    this._localEuler.set(0, -headingOffset, 0, 'YXZ');
    this._localQuat.setFromEuler(this._localEuler);
    this._dummy.quaternion.multiply(this._localQuat);

    for (const wheelSide of [-0.74, 0.74]) {
      this._dummy.position.set(
        kartWorld.x + bankedRight.x * wheelSide - tangent.x * 1.15 + bankedUp.x * 0.055,
        kartWorld.y + bankedRight.y * wheelSide - tangent.y * 1.15 + bankedUp.y * 0.055,
        kartWorld.z + bankedRight.z * wheelSide - tangent.z * 1.15 + bankedUp.z * 0.055,
      );
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this.skidInstMesh.setMatrixAt(this.skidCursor, this._dummy.matrix);
      this.skidCursor = (this.skidCursor + 1) % this.MAX_SKIDS;
    }
    this.skidInstMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnCrystalShatter(x: number, y: number, z: number): void {
    const rainbow = [0x38bdf8, 0xf472b6, 0xfacc15, 0xa855f7, 0x34d399, 0xffffff];
    for (let i = 0; i < 28; i++) {
      const slot = this.shards[this.shardCursor];
      this.shardCursor = (this.shardCursor + 1) % this.MAX_SHARDS;
      const theta = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 6.5 + Math.random() * 14.5;
      slot.active = true;
      slot.maxLife = 0.58 + Math.random() * 0.42;
      slot.life = slot.maxLife;
      slot.x = x + (Math.random() - 0.5) * 0.85;
      slot.y = y + (Math.random() - 0.5) * 0.85;
      slot.z = z + (Math.random() - 0.5) * 0.85;
      slot.vx = Math.cos(theta) * speed;
      slot.vy = 4.2 + Math.random() * 9.5;
      slot.vz = Math.sin(theta) * speed;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.vrx = (Math.random() - 0.5) * 18;
      slot.vry = (Math.random() - 0.5) * 18;
      slot.vrz = (Math.random() - 0.5) * 18;
      slot.scale = 0.65 + Math.random() * 0.95;
      slot.color.setHex(rainbow[i % rainbow.length]);
    }
    this.spawnShockwave(x, y, z, 0x38bdf8);
    this.spawnParticles(x, y, z, 14, 0xfef08a, 14, 1.15);
  }

  private spawnShockwave(x: number, y: number, z: number, colorHex: number): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.maxLife = 0.42;
    slot.life = slot.maxLife;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(Math.PI * 0.5, 0, 0);
    slot.mesh.scale.setScalar(0.5);
    const mat = slot.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.92;
  }

  private stepCrystalEffects(dt: number): void {
    let dirtyShards = false;
    for (let i = 0; i < this.MAX_SHARDS; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      dirtyShards = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this._dummy.position.set(0, -999, 0);
        this._dummy.scale.set(0.0001, 0.0001, 0.0001);
        this._dummy.updateMatrix();
        this.shardInstMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      s.vy -= 21 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;
      const ratio = s.life / s.maxLife;
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(s.rx, s.ry, s.rz);
      this._dummy.scale.set(s.scale * ratio * 1.15, s.scale * ratio * 0.68, s.scale * ratio);
      this._dummy.updateMatrix();
      this.shardInstMesh.setMatrixAt(i, this._dummy.matrix);
      this.shardInstMesh.setColorAt(i, s.color);
    }
    if (dirtyShards) {
      this.shardInstMesh.instanceMatrix.needsUpdate = true;
      if (this.shardInstMesh.instanceColor) {
        this.shardInstMesh.instanceColor.needsUpdate = true;
      }
    }

    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(0.7 + progress * 4.4);
      const mat = sw.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - progress) * 0.85;
    }
  }

  private snapCameraToPlayer(): void {
    const p = this.sim.karts[0];
    const smp = sampleTrackAt(this.sim.track, p.s);
    const meta = getCameraModeMeta(this.cameraMode);
    this.camera.position.set(
      p.worldPos.x - smp.tangent.x * meta.followDist,
      p.worldPos.y + meta.followHeight,
      p.worldPos.z - smp.tangent.z * meta.followDist,
    );
    this._camCurrentLook.set(
      p.worldPos.x + smp.tangent.x * meta.lookAhead,
      p.worldPos.y + 1.8,
      p.worldPos.z + smp.tangent.z * meta.lookAhead,
    );
    this.camera.lookAt(this._camCurrentLook);
  }

  private syncMeshesToSim(dt: number): void {
    // Rotate, bob, & iridescently shimmer Mario Kart Rainbow Crystal Item Boxes
    const t = this.sim.raceTime;

    // Animate Guadalajara Mi Tren Línea 3 smoothly gliding across the elevated viaduct
    if (this.movingTrain) {
      this.movingTrain.position.z = Math.sin(t * 0.28) * 46;
    }

    // Flash red/blue Guadalajara Police Patrol & Puente Grande Watchtower Sirens
    if (this.sirenPairs.length > 0) {
      const flash = Math.floor(t * 9.0) % 2 === 0;
      for (let i = 0; i < this.sirenPairs.length; i++) {
        const alt = i % 2 === 0 ? flash : !flash;
        this.sirenPairs[i].red.emissiveIntensity = alt ? 4.2 : 0.25;
        this.sirenPairs[i].blue.emissiveIntensity = alt ? 0.25 : 4.2;
      }
    }

    // Dynamic Nitro / Headlight asphalt glow tracking player kart
    if (this.playerNitroLight && this.sim.karts[0]) {
      const p = this.sim.karts[0];
      const isNight = this.trackId === 'volcanic-overpass';
      const boosting = p.isBoosting || p.miniTurboTimer > 0 || p.overdriveTimer > 0;
      this.playerNitroLight.position.set(p.worldPos.x, p.worldPos.y + 1.4, p.worldPos.z);
      if (boosting) {
        this.playerNitroLight.color.setHex(p.overdriveTimer > 0 ? 0xfacc15 : 0x38bdf8);
        this.playerNitroLight.intensity = 5.5;
      } else if (isNight) {
        this.playerNitroLight.color.setHex(0xfef3c7);
        this.playerNitroLight.intensity = 2.4;
      } else {
        this.playerNitroLight.intensity = 0;
      }
    }
    for (let i = 0; i < this.sim.itemBoxes.length; i++) {
      const box = this.sim.itemBoxes[i];
      const mesh = this.itemBoxMeshes[i];
      if (!mesh) continue;
      mesh.visible = box.respawnTimer <= 0;
      if (mesh.visible) {
        mesh.rotation.y += dt * 2.1;
        mesh.rotation.x += dt * 1.25;
        const baseY = (mesh.userData.baseY as number | undefined) ?? mesh.position.y;
        mesh.position.y = baseY + Math.sin(t * 3.4 + i * 0.9) * 0.24;
        const mat = mesh.material as THREE.MeshPhysicalMaterial;
        const hue = (t * 0.26 + i * 0.11) % 1;
        mat.color.setHSL(hue, 0.92, 0.62);
        mat.emissive.setHSL((hue + 0.15) % 1, 0.95, 0.5);
      }
    }

    // Update Kart Rigs with EXACT orthonormal banked road-surface quaternion alignment (zero sinking!)
    for (const kart of this.sim.karts) {
      const rig = this.kartRigs.get(kart.id);
      if (!rig) continue;

      const smp = sampleTrackAt(this.sim.track, kart.s);
      rig.root.position.set(kart.worldPos.x, kart.worldPos.y, kart.worldPos.z);
      this._basisX.set(-smp.bankedRight.x, -smp.bankedRight.y, -smp.bankedRight.z);
      this._basisY.set(smp.bankedUp.x, smp.bankedUp.y, smp.bankedUp.z);
      this._basisZ.set(smp.tangent.x, smp.tangent.y, smp.tangent.z);
      this._basisMat.makeBasis(this._basisX, this._basisY, this._basisZ);
      rig.root.quaternion.setFromRotationMatrix(this._basisMat);
      // Apply drift/steering yaw & wreck pitch cleanly in local road-surface frame
      this._localEuler.set(-kart.wreckPitch, -kart.headingOffset, 0, 'YXZ');
      this._localQuat.setFromEuler(this._localEuler);
      rig.root.quaternion.multiply(this._localQuat);

      rig.bodyGroup.rotation.z = kart.bodyRoll;
      rig.bodyGroup.rotation.x = kart.bodyPitch;
      rig.bodyGroup.position.y = kart.suspensionBounce * 0.45;
      const squashY = 1 + kart.suspensionBounce * 0.45;
      const squashXZ = 1 - kart.suspensionBounce * 0.22;
      rig.bodyGroup.scale.set(squashXZ, squashY, squashXZ);

      // Dynamic rear brake lights
      rig.tailBarMat.emissiveIntensity = kart.isBraking ? 4.2 : 1.4;

      for (const fw of rig.frontWheels) {
        fw.rotation.y = -kart.steerAngle;
      }
      for (const tire of rig.allTireMeshes) {
        tire.rotation.x = kart.wheelSpin;
      }

      // Articulated 3D Mario-Bros-Style Pilot Animation inside Open Cockpit
      const pr = rig.pilotRig;
      const pState = kart.pilotAnimState;
      const animDt = Math.max(dt, 0.016);
      const dampA = 1 - Math.exp(-14 * animDt);
      const waveFast = Math.sin(t * 16 + kart.primaryColor * 0.01);
      const waveBounce = Math.abs(Math.sin(t * 11));

      // Steering wheel spins directly with steering
      pr.steeringWheel.rotation.z = THREE.MathUtils.lerp(
        pr.steeringWheel.rotation.z,
        kart.steerSmoothed * 0.95,
        dampA,
      );

      let targetTorsoY = waveBounce * 0.035;
      let targetTorsoRoll = -kart.steerSmoothed * 0.24;
      let targetTorsoYaw = 0;
      let targetHeadYaw = -kart.steerSmoothed * 0.36;
      let targetHeadPitch = 0;
      let leftArmX = 0.08 + kart.steerSmoothed * 0.22;
      let leftArmZ = 0.16;
      let rightArmX = 0.08 - kart.steerSmoothed * 0.22;
      let rightArmZ = -0.16;

      if (pState === 'hit_spin') {
        targetTorsoYaw = t * 14;
        targetTorsoY = 0.06 + Math.abs(waveFast) * 0.06;
        leftArmX = -0.9 + waveFast * 0.4;
        leftArmZ = 0.85;
        rightArmX = -0.9 - waveFast * 0.4;
        rightArmZ = -0.85;
        pr.dizzyStarsGroup.visible = true;
        pr.dizzyStarsGroup.rotation.y = t * 7.5;
      } else {
        pr.dizzyStarsGroup.visible = false;
        if (pState === 'victory_cheer') {
          // Double white-gloved fists pumping skyward (Mario Bros celebration!)
          targetTorsoY = 0.07 + waveBounce * 0.12;
          targetHeadPitch = -0.14;
          leftArmX = -2.25 + waveFast * 0.28;
          leftArmZ = 0.34;
          rightArmX = -2.25 - waveFast * 0.28;
          rightArmZ = -0.34;
        } else if (pState === 'jump_trick') {
          // Classic Super Mario Bros jump pose: right fist straight up, left arm back!
          targetTorsoY = 0.16 + Math.min(0.18, kart.hopHeight * 0.35);
          targetHeadPitch = -0.18;
          rightArmX = -2.55;
          rightArmZ = -0.18;
          leftArmX = 0.72;
          leftArmZ = 0.42;
        } else if (pState === 'boost_fist') {
          // Mario Kart / Mario Bros "WAHOO!" right fist pump on Nitro / Mini-Turbo!
          targetTorsoY = 0.04 + waveBounce * 0.06;
          targetHeadPitch = -0.10;
          rightArmX = -2.35 + waveFast * 0.24;
          rightArmZ = -0.22;
          leftArmX = 0.05;
          leftArmZ = 0.15;
        } else if (pState === 'item_throw') {
          // Forward right-arm power-up throw!
          targetTorsoYaw = -0.22;
          rightArmX = -0.65 + waveFast * 0.35;
          rightArmZ = -0.05;
        } else if (pState === 'turn_left') {
          targetTorsoRoll = 0.32;
          targetHeadYaw = 0.42;
          leftArmX = 0.26;
          rightArmX = -0.18;
        } else if (pState === 'turn_right') {
          targetTorsoRoll = -0.32;
          targetHeadYaw = -0.42;
          leftArmX = -0.18;
          rightArmX = 0.26;
        }
      }

      pr.torsoGroup.position.y = THREE.MathUtils.lerp(pr.torsoGroup.position.y, targetTorsoY, dampA);
      pr.torsoGroup.rotation.z = THREE.MathUtils.lerp(pr.torsoGroup.rotation.z, targetTorsoRoll, dampA);
      pr.torsoGroup.rotation.y =
        pState === 'hit_spin'
          ? targetTorsoYaw
          : THREE.MathUtils.lerp(pr.torsoGroup.rotation.y, targetTorsoYaw, dampA);
      pr.headGroup.rotation.y = THREE.MathUtils.lerp(pr.headGroup.rotation.y, targetHeadYaw, dampA);
      pr.headGroup.rotation.x = THREE.MathUtils.lerp(pr.headGroup.rotation.x, targetHeadPitch, dampA);
      pr.leftArmPivot.rotation.x = THREE.MathUtils.lerp(pr.leftArmPivot.rotation.x, leftArmX, dampA);
      pr.leftArmPivot.rotation.z = THREE.MathUtils.lerp(pr.leftArmPivot.rotation.z, leftArmZ, dampA);
      pr.rightArmPivot.rotation.x = THREE.MathUtils.lerp(pr.rightArmPivot.rotation.x, rightArmX, dampA);
      pr.rightArmPivot.rotation.z = THREE.MathUtils.lerp(pr.rightArmPivot.rotation.z, rightArmZ, dampA);

      // Hit flash feedback
      if (kart.hitFlashTimer > 0) {
        rig.hullMaterial.emissive.setHex(0xffffff);
        rig.hullMaterial.emissiveIntensity = 0.85;
      } else if (kart.overdriveTimer > 0) {
        const hue = (this.sim.raceTime * 2.2) % 1;
        rig.hullMaterial.emissive.setHSL(hue, 0.95, 0.55);
        rig.hullMaterial.emissiveIntensity = 0.7;
      } else {
        rig.hullMaterial.emissive.setHex(0x000000);
        rig.hullMaterial.emissiveIntensity = 0;
      }

      // Shield bubble visibility
      rig.shieldMesh.visible = kart.shieldTimer > 0 || kart.overdriveTimer > 0;
      if (rig.shieldMesh.visible) {
        const mat = rig.shieldMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(kart.overdriveTimer > 0 ? 0xfacc15 : 0x38bdf8);
        mat.emissive.setHex(kart.overdriveTimer > 0 ? 0xf59e0b : 0x0ea5e9);
        rig.shieldMesh.rotation.y += dt * 3.0;
      }

      // Dynamic Burnout 3 Exhaust Flames (Shift pop / Nitro / Mini-Turbo / Drift Tier)
      const isTurbo = kart.isBoosting || kart.miniTurboTimer > 0 || kart.overdriveTimer > 0;
      const flameScale = isTurbo
        ? 1.28 + Math.sin(this.sim.raceTime * 46) * 0.32
        : kart.shiftKickTimer > 0
          ? 0.92
          : kart.isDrifting && kart.driftTier > 0
            ? 0.55 + kart.driftTier * 0.22
            : 0.001;

      const flameColor = kart.overdriveTimer > 0
        ? 0xfef08a
        : kart.isBoosting
          ? 0x38bdf8
          : kart.shiftKickTimer > 0
            ? 0xfb923c
            : kart.driftTier === 3
              ? 0xc084fc
              : kart.driftTier === 2
                ? 0xf97316
                : 0x38bdf8;

      rig.flameLeft.scale.set(flameScale, flameScale, flameScale);
      rig.flameRight.scale.set(flameScale, flameScale, flameScale);
      (rig.flameLeft.material as THREE.MeshBasicMaterial).color.setHex(flameColor);
      (rig.flameRight.material as THREE.MeshBasicMaterial).color.setHex(flameColor);

      // Stamp 3D asphalt rubber skid-marks & emit sparks/airflow streaks
      if (dt > 0 && kart.wreckTimer <= 0) {
        if (kart.tireSlip > 0.36 && kart.hopHeight <= 0.05 && kart.speed > 16) {
          this.skidStampAccum += dt;
          if (this.skidStampAccum >= 0.024) {
            this.skidStampAccum = 0;
            this.stampRearTireSkids(
              kart.worldPos,
              smp.bankedRight,
              smp.bankedUp,
              smp.tangent,
              kart.headingOffset,
            );
          }
        }
        if (kart.isDrifting && Math.random() < 0.78) {
          if (kart.driftTier > 0) {
            const sparkHex =
              kart.driftTier === 3 ? 0xc084fc : kart.driftTier === 2 ? 0xf97316 : 0x38bdf8;
            this.spawnParticles(kart.worldPos.x, kart.worldPos.y + 0.22, kart.worldPos.z, 2, sparkHex, 7.5, 0.85);
          }
          this.spawnParticles(kart.worldPos.x, kart.worldPos.y + 0.2, kart.worldPos.z, 1, 0xcbd5e1, 3.2, 0.75);
        } else if (kart.isBraking && kart.speed > 26 && Math.random() < 0.5) {
          this.spawnParticles(kart.worldPos.x, kart.worldPos.y + 0.18, kart.worldPos.z, 1, 0x94a3b8, 3.0, 0.65);
        } else if (kart.isBoosting && Math.random() < 0.65) {
          this.spawnParticles(kart.worldPos.x, kart.worldPos.y + 0.5, kart.worldPos.z, 2, 0x38bdf8, 6.2, 0.95);
        } else if ((kart.isDrafting || kart.isOncoming) && Math.random() < 0.45) {
          this.spawnParticles(
            kart.worldPos.x,
            kart.worldPos.y + 0.85,
            kart.worldPos.z,
            1,
            kart.isOncoming ? 0xfde047 : 0xe0f2fe,
            4.2,
            0.65,
          );
        }

        // Subtle outer-flank high-speed airflow streaks for Burnout speed sensation (never obscures center)
        if (kart.isPlayer && (kart.speed > 55 || kart.isBoosting) && Math.random() < 0.38) {
          const flank = Math.random() < 0.5 ? -3.4 : 3.4;
          this.spawnParticles(
            kart.worldPos.x + smp.bankedRight.x * flank + smp.tangent.x * 5,
            kart.worldPos.y + 1.15 + Math.random() * 0.6,
            kart.worldPos.z + smp.bankedRight.z * flank + smp.tangent.z * 5,
            1,
            kart.isBoosting ? 0x7dd3fc : 0xe2e8f0,
            2.1,
            0.48,
          );
        }
      }
    }

    // Sync Burnout 3 Urban Boulevard Traffic Rigs flush to exact banked surface
    for (const tv of this.sim.traffic) {
      const tRig = this.trafficRigs.get(tv.id);
      if (!tRig) continue;
      const tSmp = sampleTrackAt(this.sim.track, tv.s);
      tRig.position.set(tv.worldPos.x, tv.worldPos.y, tv.worldPos.z);
      this._basisX.set(-tSmp.bankedRight.x, -tSmp.bankedRight.y, -tSmp.bankedRight.z);
      this._basisY.set(tSmp.bankedUp.x, tSmp.bankedUp.y, tSmp.bankedUp.z);
      this._basisZ.set(tSmp.tangent.x, tSmp.tangent.y, tSmp.tangent.z);
      this._basisMat.makeBasis(this._basisX, this._basisY, this._basisZ);
      tRig.quaternion.setFromRotationMatrix(this._basisMat);
      this._localEuler.set(0, (tv.isOncoming ? Math.PI : 0) + tv.spinAngle, 0, 'YXZ');
      this._localQuat.setFromEuler(this._localEuler);
      tRig.quaternion.multiply(this._localQuat);

      if (tv.checkedTimer > 0 && dt > 0 && Math.random() < 0.55) {
        this.spawnParticles(tv.worldPos.x, tv.worldPos.y + 0.6, tv.worldPos.z, 1, 0xf97316, 9, 0.9);
      }
    }

    // Sync Projectiles
    const activeProjIds = new Set<string>();
    for (const p of this.sim.projectiles) {
      activeProjIds.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.shellGeo, this.shellMat);
        this.scene.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      mesh.position.set(p.worldPos.x, p.worldPos.y, p.worldPos.z);
      mesh.rotation.y += dt * 14;
    }
    for (const [id, mesh] of this.projectileMeshes) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    // Sync Scrap Mine Hazards
    const activeHazIds = new Set<string>();
    for (const h of this.sim.hazards) {
      activeHazIds.add(h.id);
      let mesh = this.hazardMeshes.get(h.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.mineGeo, this.mineMat);
        this.scene.add(mesh);
        this.hazardMeshes.set(h.id, mesh);
      }
      mesh.position.set(h.worldPos.x, h.worldPos.y + 0.25, h.worldPos.z);
      mesh.rotation.y += dt * 4;
    }
    for (const [id, mesh] of this.hazardMeshes) {
      if (!activeHazIds.has(id)) {
        this.scene.remove(mesh);
        this.hazardMeshes.delete(id);
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      // Live World Camera Tour / Flyover over the racing karts & Start Gantry!
      this.attractOrbitT += dt * 0.14;
      const leader = this.sim.karts[0];
      const smp = sampleTrackAt(this.sim.track, leader.s + 14);
      const angle = Math.sin(this.attractOrbitT) * 0.72;
      const radius = 15.5;
      this._camDesired.set(
        leader.worldPos.x - smp.tangent.x * Math.cos(angle) * radius + smp.right.x * Math.sin(angle) * radius,
        leader.worldPos.y + 7.2 + Math.sin(this.attractOrbitT * 1.4) * 1.4,
        leader.worldPos.z - smp.tangent.z * Math.cos(angle) * radius + smp.right.z * Math.sin(angle) * radius,
      );
      this._camLook.set(
        leader.worldPos.x + smp.tangent.x * 12,
        leader.worldPos.y + 1.6,
        leader.worldPos.z + smp.tangent.z * 12,
      );
      const k = 1 - Math.exp(-3.5 * dt);
      this.camera.position.lerp(this._camDesired, k);
      this._camCurrentLook.lerp(this._camLook, k);
      this.camera.lookAt(this._camCurrentLook);
      return;
    }

    const player = this.sim.karts[0];
    const meta = getCameraModeMeta(this.cameraMode);

    // Determine camera subject (player or targeted rival for Mario Kart TV Rival Cam)
    const subject =
      this.cameraMode === 'rival_cam'
        ? this.sim.karts[this.rivalCamIndex] ?? this.sim.karts[1] ?? player
        : player;

    const smp = sampleTrackAt(this.sim.track, subject.s);
    const boosting = subject.isBoosting || subject.miniTurboTimer > 0 || subject.overdriveTimer > 0;
    const speedWarp = Math.min(7.5, (subject.speed / 65) * 6.0);

    // Instant Mario Kart Rearview Mirror look-back
    if (this.rearviewHeld) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 66, 12, dt);
      this.camera.updateProjectionMatrix();
      this._camDesired.set(
        player.worldPos.x + smp.tangent.x * 8.2,
        player.worldPos.y + 3.8,
        player.worldPos.z + smp.tangent.z * 8.2,
      );
      this._camLook.set(
        player.worldPos.x - smp.tangent.x * 24,
        player.worldPos.y + 1.5,
        player.worldPos.z - smp.tangent.z * 24,
      );
      const rk = 1 - Math.exp(-20 * dt);
      this.camera.position.lerp(this._camDesired, rk);
      this._camCurrentLook.lerp(this._camLook, rk);
      this.camera.lookAt(this._camCurrentLook);
      return;
    }

    const targetFov = subject.aftertouchActive
      ? 56
      : boosting
        ? meta.baseFov + 15
        : subject.isDrifting
          ? meta.baseFov + 5 + speedWarp * 0.35
          : meta.baseFov + speedWarp * 0.8;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7.5, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'pack_battle') {
      // Dynamic Mario Kart TV Battle Cam: frames both player and nearest rival simultaneously!
      let nearest = this.sim.karts[1] ?? player;
      let bestDistSq = Infinity;
      for (let i = 1; i < this.sim.karts.length; i++) {
        const k = this.sim.karts[i];
        const dx = k.worldPos.x - player.worldPos.x;
        const dz = k.worldPos.z - player.worldPos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = k;
        }
      }
      const midX = player.worldPos.x * 0.65 + nearest.worldPos.x * 0.35;
      const midY = player.worldPos.y * 0.65 + nearest.worldPos.y * 0.35;
      const midZ = player.worldPos.z * 0.65 + nearest.worldPos.z * 0.35;
      const sideOffset = nearest.lateral >= player.lateral ? -4.2 : 4.2;

      this._camDesired.set(
        midX - smp.tangent.x * meta.followDist + smp.right.x * sideOffset,
        midY + meta.followHeight,
        midZ - smp.tangent.z * meta.followDist + smp.right.z * sideOffset,
      );
      this._camLook.set(
        midX + smp.tangent.x * 16,
        midY + 1.7,
        midZ + smp.tangent.z * 16,
      );
    } else {
      const followDist = subject.aftertouchActive
        ? meta.followDist + 2.2
        : boosting
          ? meta.followDist - 1.1
          : meta.followDist;
      const followHeight = subject.aftertouchActive
        ? meta.followHeight + 1.1
        : boosting
          ? meta.followHeight - 0.35
          : meta.followHeight;
      const lateralSwing = subject.isDrifting
        ? subject.driftDir * 1.55 + subject.steerSmoothed * 0.45
        : subject.steerSmoothed * 0.78;
      // Curve preview lead for Mario Kart wide visibility
      const curveLead = smp.curvature * (this.cameraMode === 'mario_far' || this.cameraMode === 'helicopter' ? 32 : 16);

      this._camDesired.set(
        subject.worldPos.x - smp.tangent.x * followDist + smp.right.x * lateralSwing,
        subject.worldPos.y + followHeight,
        subject.worldPos.z - smp.tangent.z * followDist + smp.right.z * lateralSwing,
      );
      this._camLook.set(
        subject.worldPos.x + smp.tangent.x * meta.lookAhead + smp.right.x * (subject.steerSmoothed * 1.1 + curveLead),
        subject.worldPos.y + (this.cameraMode === 'helicopter' ? 1.1 : 1.7),
        subject.worldPos.z + smp.tangent.z * meta.lookAhead + smp.right.z * (subject.steerSmoothed * 1.1 + curveLead),
      );
    }

    const posAlpha = 1 - Math.exp(-(this.cameraMode === 'helicopter' ? 7.5 : 10.5) * dt);
    const lookAlpha = 1 - Math.exp(-13.5 * dt);
    this.camera.position.lerp(this._camDesired, posAlpha);
    this._camCurrentLook.lerp(this._camLook, lookAlpha);

    // Trauma-squared Burnout 3 camera shake (subtle in helicopter/rival cams)
    const shakeScale = this.cameraMode === 'helicopter' || this.cameraMode === 'rival_cam' ? 0.35 : 1.0;
    const shake = this.sim.cameraTrauma * this.sim.cameraTrauma * shakeScale;
    if (shake > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * shake * 0.95;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.72;
    }

    this.camera.lookAt(this._camCurrentLook);
  }

  private processSimEvents(): void {
    for (const evt of this.sim.events) {
      if (this.phase === 'playing') {
        this.sound.handleEvent(evt);
      }
      if (evt.type === 'item_pickup') {
        this.spawnCrystalShatter(evt.worldPos.x, evt.worldPos.y, evt.worldPos.z);
      } else if (evt.type === 'item_ready') {
        this.spawnShockwave(evt.worldPos.x, evt.worldPos.y + 0.8, evt.worldPos.z, 0xfacc15);
      } else if (evt.type === 'takedown' || evt.type === 'wreck') {
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.9, evt.worldPos.z, 26, 0xf97316, 17, 1.5);
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 1.1, evt.worldPos.z, 12, 0xfef08a, 13, 1.1);
        this.spawnShockwave(evt.worldPos.x, evt.worldPos.y + 0.8, evt.worldPos.z, 0xf97316);
      } else if (evt.type === 'traffic_check') {
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.8, evt.worldPos.z, 18, 0xf97316, 15, 1.3);
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.7, evt.worldPos.z, 10, 0x38bdf8, 12, 1.0);
      } else if (evt.type === 'kart_bump') {
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.6, evt.worldPos.z, 14, 0xfef08a, 12, 1.0);
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.5, evt.worldPos.z, 6, 0xf97316, 10, 0.85);
      } else if (evt.type === 'wall_scrape') {
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.5, evt.worldPos.z, 9, 0xfacc15, 11, 0.9);
      } else if (evt.type === 'miniturbo' || evt.type === 'boost_pad') {
        this.spawnParticles(evt.worldPos.x, evt.worldPos.y + 0.4, evt.worldPos.z, 12, 0x38bdf8, 10, 1.0);
      } else if (evt.type === 'race_finish' && this.phase === 'playing') {
        this.phase = 'gameover';
        this.callbacks.onRaceFinish(extractRaceResult(this.sim));
      }
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min((now - this.lastTimeMs) / 1000, 0.05);
    this.lastTimeMs = now;

    if (this.phase === 'playing') {
      const input = this.collectPlayerInput();
      stepSimulation(this.sim, input, rawDt, false);
      this.processSimEvents();
      const p = this.sim.karts[0];
      this.sound.updateContinuous(
        p.speed * 3.6,
        p.rpm,
        p.gear,
        p.isBoosting || p.miniTurboTimer > 0,
        p.isDrifting,
        true,
        p.tireSlip,
        p.turboSpool,
      );
    } else if (this.phase === 'title') {
      stepSimulation(
        this.sim,
        {
          throttle: true,
          brake: false,
          left: false,
          right: false,
          drift: false,
          nitro: false,
          useItem: false,
        },
        rawDt,
        true,
      );
      this.processSimEvents();
    }

    if (this.phase !== 'paused') {
      this.syncMeshesToSim(rawDt);
      this.stepParticles(rawDt);
      this.stepCrystalEffects(rawDt);
      this.updateCamera(rawDt);
    }

    this.renderer.render(this.scene, this.camera);

    // Throttle React HUD updates to <= 12Hz so React never thrashes the 60fps loop
    this.hudThrottleAccum += rawDt;
    if (this.hudThrottleAccum >= 0.085 && this.phase === 'playing') {
      this.hudThrottleAccum = 0;
      const snap = extractHudSnapshot(this.sim);
      if (this.cameraMode === 'rival_cam') {
        const specKart = this.sim.karts[this.rivalCamIndex];
        if (specKart) {
          snap.pilotId = specKart.id;
          snap.pilotAnimState = specKart.pilotAnimState;
        }
        this.emitCameraTelemetry();
      }
      this.callbacks.onHudUpdate(snap);
    }

    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver.disconnect();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
