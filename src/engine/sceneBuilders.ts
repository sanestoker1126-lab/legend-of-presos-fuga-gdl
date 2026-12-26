import * as THREE from 'three';
import { sampleTrackAt, trackToWorld } from './trackMath';
import { TrackDefinition, TrackId } from './types';
import { TrackTextureBundle } from './textures';

import { getPilotSpec, PilotVisualSpec } from './pilotAnimationLogic';

export interface Pilot3DRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  steeringWheel: THREE.Group;
  dizzyStarsGroup: THREE.Group;
}

export interface KartRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  pilotRig: Pilot3DRig;
  frontWheels: THREE.Group[];
  allTireMeshes: THREE.Mesh[];
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  hullMaterial: THREE.MeshPhysicalMaterial;
  tailBarMat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
}

function buildPilot3DRig(pilot: PilotVisualSpec): Pilot3DRig {
  const root = new THREE.Group();
  root.position.set(0, 0.56, -0.06);

  const suitMat = new THREE.MeshStandardMaterial({
    color: pilot.suitNum,
    roughness: 0.62,
    metalness: 0.08,
  });
  const overallMat = new THREE.MeshStandardMaterial({
    color: pilot.overallNum,
    roughness: 0.72,
    metalness: 0.05,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: pilot.capNum,
    roughness: 0.48,
    metalness: 0.12,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: pilot.skinNum,
    roughness: 0.68,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: pilot.hairNum,
    roughness: 0.75,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.7,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.4,
  });

  // 1. Articulated Steering Wheel mounted inside open cockpit
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.34, 0.48);
  steeringWheel.rotation.x = 0.45;
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), darkMat);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), goldMat);
  wheelHub.rotation.x = Math.PI * 0.5;
  steeringWheel.add(wheelRing, wheelHub);
  root.add(steeringWheel);

  // 2. Torso Group (bounces, leans into turns, jumps off seat on tricks)
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.30), suitMat);
  chest.position.set(0, 0.26, 0);
  chest.castShadow = true;
  torsoGroup.add(chest);

  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), overallMat);
  bib.position.set(0, 0.23, 0.01);
  torsoGroup.add(bib);

  // Iconic Mario golden overall buttons (front) + racing number stripe (back visible from chase cam)
  for (const sx of [-0.09, 0.09]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), goldMat);
    btn.position.set(sx, 0.31, 0.17);
    torsoGroup.add(btn);
  }
  const backEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12), gloveMat);
  backEmblem.rotation.x = Math.PI * 0.5;
  backEmblem.position.set(0, 0.30, -0.16);
  torsoGroup.add(backEmblem);

  // 3. Head + Classic Mario Peaked Racing Cap (very readable from rear Mario Kart chase camera!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.54, 0.02);
  torsoGroup.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  headSphere.position.y = 0.12;
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Back hair band + side hair
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.16), hairMat);
  hairBack.position.set(0, 0.08, -0.12);
  headGroup.add(hairBack);

  // Legend of Presos Headgear & Gritty Street Accessories
  if (pilot.accessory === 'bandana') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), capMat);
    band.position.set(0, 0.22, 0);
    headGroup.add(band);
    for (const sx of [-0.07, 0.07]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.04), capMat);
      tail.position.set(sx, 0.14, -0.25);
      tail.rotation.x = 0.4;
      headGroup.add(tail);
    }
  } else if (pilot.accessory === 'garras_scar') {
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), hairMat);
    hairTop.position.set(0, 0.29, -0.01);
    headGroup.add(hairTop);
    const scarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.4 });
    const scar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), scarMat);
    scar.position.set(0.09, 0.12, 0.21);
    scar.rotation.z = -0.35;
    headGroup.add(scar);
  } else if (pilot.accessory === 'tactical_helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      capMat,
    );
    helmet.position.set(0, 0.19, 0);
    helmet.castShadow = true;
    headGroup.add(helmet);
    const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.12), darkMat);
    hazardBar.position.set(0, 0.22, 0.20);
    headGroup.add(hazardBar);
  } else if (pilot.accessory === 'headband') {
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.09, 14), capMat);
    headband.position.set(0, 0.21, 0);
    headGroup.add(headband);
    const hairSpikes = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 7), hairMat);
    hairSpikes.position.set(0, 0.34, -0.02);
    headGroup.add(hairSpikes);
  } else if (pilot.accessory === 'skull_mask') {
    const skullMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.15 });
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skullMat);
    skull.position.set(0, 0.15, 0.01);
    headGroup.add(skull);
    const eyeGlow = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.0 });
    for (const sx of [-0.08, 0.08]) {
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.06), darkMat);
      socket.position.set(sx, 0.16, 0.21);
      headGroup.add(socket);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), eyeGlow);
      pupil.position.set(sx, 0.16, 0.24);
      headGroup.add(pupil);
    }
  } else if (pilot.accessory === 'patron_shades') {
    const fedoraCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.16, 12), capMat);
    fedoraCrown.position.set(0, 0.30, 0);
    headGroup.add(fedoraCrown);
    const fedoraBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.03, 16), capMat);
    fedoraBrim.position.set(0, 0.23, 0);
    headGroup.add(fedoraBrim);
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.035, 14), goldMat);
    goldBand.position.set(0, 0.25, 0);
    headGroup.add(goldBand);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.09), darkMat);
    shades.position.set(0, 0.13, 0.19);
    headGroup.add(shades);
  }

  // 4. Articulated Left & Right Arms with Classic Plump White Mario Gloves
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.29, 0.42, 0.02);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.34, 8), suitMat);
    sleeve.rotation.x = Math.PI * 0.5;
    sleeve.position.set(0, -0.02, 0.16);
    pivot.add(sleeve);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), gloveMat);
    glove.position.set(0, -0.02, 0.35);
    pivot.add(glove);

    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  torsoGroup.add(leftArmPivot, rightArmPivot);

  // 5. Orbiting Golden Mario Dizzy Stars (visible during spin-out / hit_spin!)
  const dizzyStarsGroup = new THREE.Group();
  dizzyStarsGroup.position.set(0, 0.98, 0);
  dizzyStarsGroup.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.085, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(starGeo, goldMat);
    star.position.set(Math.cos(angle) * 0.36, 0, Math.sin(angle) * 0.36);
    dizzyStarsGroup.add(star);
  }
  root.add(dizzyStarsGroup);

  return {
    root,
    torsoGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    steeringWheel,
    dizzyStarsGroup,
  };
}

/**
 * Builds an open-cockpit GT-Kart Spyder supercar (Burnout 3 bodywork + Mario Kart open driver cockpit)
 * with articulated 3D Mario-style pilot, metallic clearcoat, racing stripe, carbon splitter/diffuser,
 * wrap-around LED tailbar, and twin titanium nitro thrusters.
 * Bottom-center pivot sits strictly flush on road surface (y = 0).
 */
export function createKartRig(
  primaryColor: number,
  accentColor: number,
  contactShadowMap: THREE.CanvasTexture,
  kartId = 'player',
): KartRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const baseColor = new THREE.Color(primaryColor);

  const hullMaterial = new THREE.MeshPhysicalMaterial({
    color: primaryColor,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    roughness: 0.22,
    metalness: 0.52,
    clearcoat: 0.85,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x11151f,
    roughness: 0.72,
    metalness: 0.2,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.94,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0f1218,
    roughness: 0.92,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    metalness: 0.4,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: 0xff1a2b,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });

  // 1. Carbon Underbody Floor Pan + Aggressive Front Splitter + Rear Diffuser
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 3.65), carbonMat);
  floorPan.position.set(0, 0.24, 0.04);
  floorPan.castShadow = true;
  bodyGroup.add(floorPan);

  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.52), carbonMat);
  frontSplitter.position.set(0, 0.19, 1.72);
  bodyGroup.add(frontSplitter);

  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.22, 0.34), carbonMat);
  rearDiffuser.position.set(0, 0.28, -1.72);
  bodyGroup.add(rearDiffuser);

  // 2. Sculpted Widebody GT Lower Hull + Sloped Aerodynamic Hood
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 3.38), hullMaterial);
  mainBody.position.set(0, 0.50, 0.02);
  mainBody.castShadow = true;
  bodyGroup.add(mainBody);

  const slopedHood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.22, 1.32), hullMaterial);
  slopedHood.position.set(0, 0.68, 1.04);
  slopedHood.rotation.x = 0.14;
  slopedHood.castShadow = true;
  bodyGroup.add(slopedHood);

  // Center GT Racing Livery Stripe across hood
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 1.34), accentMat);
  hoodStripe.position.set(0, 0.80, 1.04);
  hoodStripe.rotation.x = 0.14;
  bodyGroup.add(hoodStripe);

  // 3. Open-Cockpit Spyder Cockpit Tub, Low Aero Windscreen, Bucket Seat & Twin Roll Hoops
  const cockpitTub = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 1.12), carbonMat);
  cockpitTub.position.set(0, 0.68, -0.02);
  bodyGroup.add(cockpitTub);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.14), carbonMat);
  seatBack.position.set(0, 0.86, -0.44);
  seatBack.rotation.x = -0.18;
  bodyGroup.add(seatBack);

  const lowWindscreen = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.38), glassMat);
  lowWindscreen.position.set(0, 0.84, 0.62);
  lowWindscreen.rotation.x = 0.72;
  bodyGroup.add(lowWindscreen);

  // Rear fastback engine deck behind cockpit (leaves pilot 100% visible from Mario Kart chase cam!)
  const fastback = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.24, 0.86), carbonMat);
  fastback.position.set(0, 0.78, -1.08);
  fastback.rotation.x = -0.24;
  bodyGroup.add(fastback);

  // Twin chrome spyder roll hoops + welded prison-bar street combat cage
  for (const side of [-0.42, 0.42]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 12, Math.PI), chromeMat);
    hoop.position.set(side, 0.90, -0.58);
    bodyGroup.add(hoop);
  }

  // Heavy front Burnout 3 steel ramming bullbar for brutal Takedowns
  const bullbarBeam = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 0.14), chromeMat);
  bullbarBeam.position.set(0, 0.44, 1.88);
  bodyGroup.add(bullbarBeam);
  for (const sx of [-0.62, 0, 0.62]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.18), carbonMat);
    tooth.position.set(sx, 0.48, 1.92);
    bodyGroup.add(tooth);
  }

  // Forward glowing asphalt headlight beams (reads strongly on night & sunset Guadalajara streets)
  const beamGeo = new THREE.PlaneGeometry(1.35, 8.5);
  beamGeo.rotateX(-Math.PI * 0.5);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const side of [-0.62, 0.62]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side, 0.08, 6.0);
    bodyGroup.add(beam);
  }

  // 3B. Articulated 3D Legend of Presos Pilot Seated Inside Open Cockpit
  const pilotSpec = getPilotSpec(kartId);
  const pilotRig = buildPilot3DRig(pilotSpec);
  bodyGroup.add(pilotRig.root);

  // 4. Sculpted Widebody Side Skirts, Fender Flares & Air Intakes
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 1.86), accentMat);
    skirt.position.set(side * 0.96, 0.34, 0.02);
    bodyGroup.add(skirt);

    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.72), carbonMat);
    sideIntake.position.set(side * 0.94, 0.56, -0.35);
    bodyGroup.add(sideIntake);

    // Sleek wing mirrors
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), hullMaterial);
    mirror.position.set(side * 0.82, 0.82, 0.42);
    bodyGroup.add(mirror);
  }

  // 5. High-Downforce Dual-Plane Carbon GT Wing + Endplates
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.07, 0.38), carbonMat);
  wingBlade.position.set(0, 1.12, -1.58);
  wingBlade.rotation.x = 0.14;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  const wingTrim = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.03, 0.12), accentMat);
  wingTrim.position.set(0, 1.16, -1.66);
  wingTrim.rotation.x = 0.14;
  bodyGroup.add(wingTrim);

  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.40, 0.28), carbonMat);
    pylon.position.set(side * 0.52, 0.90, -1.52);
    bodyGroup.add(pylon);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.46), accentMat);
    endplate.position.set(side * 0.98, 1.10, -1.58);
    bodyGroup.add(endplate);
  }

  // 6. Twin Titanium Nitro Exhausts + Vivid Burnout 3 Afterburner Cones
  const flameGeo = new THREE.ConeGeometry(0.19, 1.35, 10);
  flameGeo.rotateX(-Math.PI * 0.5);
  flameGeo.translate(0, 0, -0.68);

  const flameMatL = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.94,
  });
  const flameMatR = flameMatL.clone();

  const flameLeft = new THREE.Mesh(flameGeo, flameMatL);
  const flameRight = new THREE.Mesh(flameGeo, flameMatR);

  for (const [idx, side] of [-1, 1].entries()) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.42, 12), chromeMat);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(side * 0.44, 0.38, -1.78);
    bodyGroup.add(pipe);

    const flame = idx === 0 ? flameLeft : flameRight;
    flame.position.set(side * 0.44, 0.38, -1.96);
    flame.scale.set(0.001, 0.001, 0.001);
    bodyGroup.add(flame);
  }

  // 7. Aggressive Xenon Headlight Blades & Full-Width LED Rear Tail Light Bar
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.14), headlightMat);
    hl.position.set(side * 0.58, 0.56, 1.72);
    bodyGroup.add(hl);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.09), taillightMat);
  tailBar.position.set(0, 0.66, -1.70);
  bodyGroup.add(tailBar);

  // 8. 4 Deep-Dish Performance Slick Tires + Metallic Alloy Rims + Red Calipers
  const wheelGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.34, 16);
  wheelGeo.rotateZ(Math.PI * 0.5);
  const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.36, 12);
  rimGeo.rotateZ(Math.PI * 0.5);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.38, 8);
  hubGeo.rotateZ(Math.PI * 0.5);

  const frontWheels: THREE.Group[] = [];
  const allTireMeshes: THREE.Mesh[] = [];

  const wheelPositions: Array<{ x: number; z: number; front: boolean }> = [
    { x: -0.94, z: 1.12, front: true },
    { x: 0.94, z: 1.12, front: true },
    { x: -0.98, z: -1.06, front: false },
    { x: 0.98, z: -1.06, front: false },
  ];

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, 0.39, wp.z);

    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const hub = new THREE.Mesh(hubGeo, caliperMat);
    tire.add(rim, hub);
    tire.castShadow = true;
    pivot.add(tire);
    root.add(pivot);

    allTireMeshes.push(tire);
    if (wp.front) frontWheels.push(pivot);
  }

  // 9. Ground Contact Shadow Disc (y = +0.035 flush with banked road normal)
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 4.35),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI * 0.5;
  shadowPlane.position.y = 0.035;
  root.add(shadowPlane);

  // 10. Translucent Armor Shield / Overdrive Energy Shell
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 0.75;
  shieldMesh.visible = false;
  bodyGroup.add(shieldMesh);

  return {
    root,
    bodyGroup,
    pilotRig,
    frontWheels,
    allTireMeshes,
    flameLeft,
    flameRight,
    shieldMesh,
    hullMaterial,
    tailBarMat: taillightMat,
    baseColor,
  };
}

/**
 * Builds lightweight, clearly readable urban boulevard traffic vehicles
 * (Guadalajara yellow-white Taxis, sedans, and delivery vans) for Burnout 3
 * Near Misses, Traffic Checks, and Oncoming risks.
 */
export function createTrafficRig(
  kind: 'taxi' | 'sedan' | 'van' | 'bus' | 'patrol',
  color: number,
  contactShadowMap: THREE.CanvasTexture,
): THREE.Group {
  const root = new THREE.Group();

  const isPatrol = kind === 'patrol';
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isPatrol ? 0x0f172a : color,
    roughness: kind === 'bus' ? 0.52 : 0.34,
    metalness: isPatrol ? 0.42 : 0.24,
    clearcoat: kind === 'bus' ? 0.25 : 0.68,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: kind === 'taxi' || kind === 'bus' || isPatrol ? 0xf8fafc : color,
    roughness: 0.42,
    metalness: 0.18,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.9,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1e2d,
    emissiveIntensity: 2.3,
    roughness: 0.18,
  });

  const isBus = kind === 'bus';
  const isVan = kind === 'van';
  const length = isBus ? 7.6 : isVan ? 4.4 : isPatrol ? 4.3 : 3.95;
  const width = isBus ? 2.38 : isVan ? 1.92 : isPatrol ? 1.88 : 1.78;
  const lowerH = isBus ? 1.45 : isVan ? 1.15 : 0.72;

  // Lower chassis body
  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, length), bodyMat);
  lower.position.y = 0.35 + lowerH * 0.5;
  root.add(lower);

  // Upper cabin
  const cabinH = isBus ? 1.35 : isVan ? 0.68 : 0.6;
  const cabinL = isBus ? 7.35 : isVan ? 3.55 : 2.15;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * (isBus ? 0.98 : 0.88), cabinH, cabinL), cabinMat);
  cabin.position.set(0, 0.35 + lowerH + cabinH * 0.45, isBus ? 0 : isVan ? -0.18 : -0.14);
  root.add(cabin);

  // Tinted wrap-around windshield / passenger window band
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width * (isBus ? 1.0 : 0.91), cabinH * 0.66, cabinL * (isBus ? 0.94 : 0.88)),
    glassMat,
  );
  glass.position.set(0, 0.35 + lowerH + cabinH * 0.48, isBus ? 0.04 : -0.11);
  root.add(glass);

  // Guadalajara Police Patrol Cruiser ("POLICÍA DE GUADALAJARA") dual red/blue strobe lightbar + bullbar
  if (isPatrol) {
    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.14, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }),
    );
    barBase.position.set(0, 0.35 + lowerH + cabinH + 0.04, 0.05);
    root.add(barBase);

    const redLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.16, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0xff2233,
        emissive: 0xef4444,
        emissiveIntensity: 3.4,
      }),
    );
    redLamp.position.set(-0.34, 0.35 + lowerH + cabinH + 0.09, 0.05);
    redLamp.name = 'siren_red';
    root.add(redLamp);

    const blueLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.16, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x2563eb,
        emissiveIntensity: 3.4,
      }),
    );
    blueLamp.position.set(0.34, 0.35 + lowerH + cabinH + 0.09, 0.05);
    blueLamp.name = 'siren_blue';
    root.add(blueLamp);

    // Police white/gold side door stripes
    const doorStripe = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 0.24, 1.55),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    );
    doorStripe.position.set(0, 0.68, -0.05);
    root.add(doorStripe);
  }

  // Guadalajara Urban Bus illuminated LED route marquee ("RUTA 380 / 622")
  if (isBus) {
    const routeBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.28, 0.14),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.2,
      }),
    );
    routeBoard.position.set(0, 0.35 + lowerH + cabinH * 0.82, length * 0.5 - 0.02);
    root.add(routeBoard);
  }

  // Guadalajara Taxi luminous roof sign
  if (kind === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.22, 0.28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.6,
      }),
    );
    sign.position.set(0, 0.35 + lowerH + cabinH + 0.08, 0.05);
    root.add(sign);
  }

  // Bright front headlights (+Z) & red taillights (-Z) + forward road beam for oncoming visibility
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.12), headMat);
    hl.position.set(side * (width * 0.34), 0.72, length * 0.5 + 0.02);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.12), tailMat);
    tl.position.set(side * (width * 0.34), 0.74, -length * 0.5 - 0.02);
    root.add(tl);
  }

  const headBeam = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.15, 7.2),
    new THREE.MeshBasicMaterial({
      color: isPatrol ? 0x93c5fd : 0xfef3c7,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  headBeam.rotation.x = -Math.PI * 0.5;
  headBeam.position.set(0, 0.08, length * 0.5 + 3.5);
  root.add(headBeam);

  // 4 wheels
  const wheelR = isBus ? 0.46 : 0.36;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.32, 10);
  wheelGeo.rotateZ(Math.PI * 0.5);
  for (const [wx, wz] of [
    [-width * 0.48, length * 0.31],
    [width * 0.48, length * 0.31],
    [-width * 0.48, -length * 0.31],
    [width * 0.48, -length * 0.31],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wheelR, wz);
    root.add(w);
  }

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.8, length + 0.8),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.03;
  root.add(shadow);

  return root;
}

/**
 * Builds the 3D spline ribbon asphalt road, raised side guardrails,
 * Start/Finish Gantry Arch, Boost Pads, and natural coastal/volcanic scenery.
 */
export function buildTrackWorld(
  track: TrackDefinition,
  textures: TrackTextureBundle,
): {
  worldGroup: THREE.Group;
  itemBoxMeshes: THREE.Mesh[];
  movingTrain: THREE.Object3D | null;
  sirenPairs: Array<{ red: THREE.MeshStandardMaterial; blue: THREE.MeshStandardMaterial }>;
  skyColor: number;
  fogColor: number;
} {
  const isVolcanic = track.id === 'volcanic-overpass';
  const isGuadalajara = track.id === 'calzada-olimpica';
  const isNight = isVolcanic;
  const worldGroup = new THREE.Group();
  const sirenPairs: Array<{ red: THREE.MeshStandardMaterial; blue: THREE.MeshStandardMaterial }> = [];
  let movingTrain: THREE.Object3D | null = null;

  const samples = track.samples;
  const n = samples.length;
  const halfW = track.roadWidth * 0.5;

  // 0. Atmospheric Gradient Guadalajara SkyDome (Sunset / Industrial Haze / Nocturnal City Glow + Stars)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(980, 32, 20),
    new THREE.MeshBasicMaterial({
      map: textures.skyDomeMap,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  worldGroup.add(skyDome);

  // 1. Continuous Ribbon Road Geometry (locked 100% to smp.bankedRight & smp.bankedUp!)
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const smp = samples[i % n];
    const rx = smp.bankedRight.x;
    const ry = smp.bankedRight.y;
    const rz = smp.bankedRight.z;

    const leftX = smp.pos.x - rx * halfW;
    const leftY = smp.pos.y - ry * halfW;
    const leftZ = smp.pos.z - rz * halfW;

    const rightX = smp.pos.x + rx * halfW;
    const rightY = smp.pos.y + ry * halfW;
    const rightZ = smp.pos.z + rz * halfW;

    roadVerts.push(leftX, leftY, leftZ, rightX, rightY, rightZ);
    const vCoord = i / n;
    roadUvs.push(0, vCoord, 1, vCoord);

    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      roadIndices.push(a, b, c, b, d, c);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadAlbedo,
    bumpMap: textures.roadBump,
    bumpScale: 0.11,
    roughnessMap: textures.roadRoughness,
    roughness: isNight ? 0.54 : 0.85,
    metalness: isNight ? 0.28 : 0.08,
    side: THREE.DoubleSide,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  // Solid underside concrete bridge deck following exact banked surface (-0.55m along bankedUp)
  const deckVerts: number[] = [];
  const deckIndices: number[] = [];
  for (let i = 0; i <= n; i++) {
    const smp = samples[i % n];
    const hw = halfW + 3.5;
    const ux = smp.bankedUp.x * 0.55;
    const uy = smp.bankedUp.y * 0.55;
    const uz = smp.bankedUp.z * 0.55;
    deckVerts.push(
      smp.pos.x - smp.bankedRight.x * hw - ux,
      smp.pos.y - smp.bankedRight.y * hw - uy,
      smp.pos.z - smp.bankedRight.z * hw - uz,
      smp.pos.x + smp.bankedRight.x * hw - ux,
      smp.pos.y + smp.bankedRight.y * hw - uy,
      smp.pos.z + smp.bankedRight.z * hw - uz,
    );
    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      deckIndices.push(a, c, b, b, c, d);
    }
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckVerts, 3));
  deckGeo.setIndex(deckIndices);
  deckGeo.computeVertexNormals();
  worldGroup.add(
    new THREE.Mesh(
      deckGeo,
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x1e2433 : 0x7b8391,
        roughness: 0.88,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    ),
  );

  // Authentic Guadalajara concrete banquetas (sidewalks) on ALL 3 city boulevards!
  {
    const buildSidewalk = (side: -1 | 1) => {
      const swVerts: number[] = [];
      const swIndices: number[] = [];
      const inner = halfW + 0.1;
      const outer = halfW + 3.5;
      for (let i = 0; i <= n; i++) {
        const smp = samples[i % n];
        const liftX = smp.bankedUp.x * 0.24;
        const liftY = smp.bankedUp.y * 0.24;
        const liftZ = smp.bankedUp.z * 0.24;
        swVerts.push(
          smp.pos.x + smp.bankedRight.x * side * inner + liftX,
          smp.pos.y + smp.bankedRight.y * side * inner + liftY,
          smp.pos.z + smp.bankedRight.z * side * inner + liftZ,
          smp.pos.x + smp.bankedRight.x * side * outer + liftX,
          smp.pos.y + smp.bankedRight.y * side * outer + liftY,
          smp.pos.z + smp.bankedRight.z * side * outer + liftZ,
        );
        if (i < n) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (side === 1) swIndices.push(a, b, c, b, d, c);
          else swIndices.push(a, c, b, b, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(swVerts, 3));
      g.setIndex(swIndices);
      g.computeVertexNormals();
      return new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({
          color: 0xd8d5ce,
          roughness: 0.88,
          metalness: 0.02,
          side: THREE.DoubleSide,
        }),
      );
    };
    worldGroup.add(buildSidewalk(-1));
    worldGroup.add(buildSidewalk(1));
  }

  // 2. Left/right Burnout metallic guardrails / avenue curb barriers locked strictly to banked surface
  const buildRailRibbon = (side: -1 | 1) => {
    const verts: number[] = [];
    const indices: number[] = [];
    const railH = isGuadalajara ? 0.88 : 1.05;
    const edgeOffset = halfW + 0.18;

    for (let i = 0; i <= n; i++) {
      const smp = samples[i % n];
      const bx = smp.pos.x + smp.bankedRight.x * side * edgeOffset - smp.bankedUp.x * 0.45;
      const by = smp.pos.y + smp.bankedRight.y * side * edgeOffset - smp.bankedUp.y * 0.45;
      const bz = smp.pos.z + smp.bankedRight.z * side * edgeOffset - smp.bankedUp.z * 0.45;

      const tx = bx + smp.bankedUp.x * (railH + 0.45);
      const ty = by + smp.bankedUp.y * (railH + 0.45);
      const tz = bz + smp.bankedUp.z * (railH + 0.45);

      verts.push(bx, by, bz, tx, ty, tz);
      if (i < n) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (side === 1) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: isVolcanic ? 0xf59e0b : isGuadalajara ? 0xcbd5e1 : 0xe2e8f0,
      roughness: isGuadalajara ? 0.58 : 0.34,
      metalness: isGuadalajara ? 0.32 : 0.68,
      side: THREE.DoubleSide,
    });
    return new THREE.Mesh(geo, mat);
  };

  worldGroup.add(buildRailRibbon(-1));
  worldGroup.add(buildRailRibbon(1));

  // Support viaduct piers under elevated segments (InstancedMesh)
  const pierGeo = new THREE.CylinderGeometry(1.15, 1.45, 22, 10);
  const pierMat = new THREE.MeshStandardMaterial({
    color: isVolcanic ? 0x2a2f3d : 0x94a3b8,
    roughness: 0.85,
    metalness: 0.08,
  });
  const pierPositions: THREE.Vector3[] = [];
  for (let i = 0; i < n; i += 10) {
    const smp = samples[i];
    if (smp.pos.y > 0.8) {
      pierPositions.push(new THREE.Vector3(smp.pos.x, smp.pos.y - 11.4, smp.pos.z));
    }
  }
  if (pierPositions.length > 0) {
    const piers = new THREE.InstancedMesh(pierGeo, pierMat, pierPositions.length);
    const dummy = new THREE.Object3D();
    pierPositions.forEach((p, idx) => {
      dummy.position.copy(p);
      dummy.updateMatrix();
      piers.setMatrixAt(idx, dummy.matrix);
    });
    piers.computeBoundingSphere();
    worldGroup.add(piers);
  }

  // 3. Tall Iconic Start/Finish Gantry Arch (framed cleanly in initial spawn view!)
  const startSample = sampleTrackAt(track, 30);
  const gantry = new THREE.Group();
  gantry.position.set(startSample.pos.x, startSample.pos.y, startSample.pos.z);
  gantry.rotation.y = Math.atan2(startSample.tangent.x, startSample.tangent.z);

  const pillarMat = new THREE.MeshStandardMaterial({
    color: isVolcanic ? 0x334155 : isGuadalajara ? 0x64748b : 0xcbd5e1,
    roughness: 0.42,
    metalness: 0.68,
  });
  const pillarGeo = new THREE.BoxGeometry(1.25, 11.5, 1.4);
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(side * (halfW + 1.3), 5.75, 0);
    p.castShadow = true;
    gantry.add(p);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(track.roadWidth + 3.6, 2.8, 0.85),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.gantryBannerMap,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  banner.position.set(0, 9.8, 0);
  gantry.add(banner);

  for (let i = -1; i <= 1; i++) {
    const pod = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    );
    pod.position.set(i * 2.4, 8.1, -0.46);
    gantry.add(pod);
  }
  worldGroup.add(gantry);

  // 4. Boost Pads embedded slightly above road (+0.06m, zero Z-fighting)
  const padGeo = new THREE.PlaneGeometry(4.6, 12.0);
  padGeo.rotateX(-Math.PI * 0.5);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.boostPadMap,
    emissive: isVolcanic ? 0xf59e0b : 0x0ea5e9,
    emissiveMap: textures.boostPadMap,
    emissiveIntensity: 1.15,
    roughness: 0.28,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const padBasis = new THREE.Matrix4();
  const padX = new THREE.Vector3();
  const padY = new THREE.Vector3();
  const padZ = new THREE.Vector3();

  for (const pad of track.boostPads) {
    const w = trackToWorld(track, pad.s, pad.lateralOffset, 0.06);
    const mesh = new THREE.Mesh(padGeo, padMat);
    mesh.position.set(w.pos.x, w.pos.y, w.pos.z);
    padX.set(-w.sample.bankedRight.x, -w.sample.bankedRight.y, -w.sample.bankedRight.z);
    padY.set(w.sample.bankedUp.x, w.sample.bankedUp.y, w.sample.bankedUp.z);
    padZ.set(w.sample.tangent.x, w.sample.tangent.y, w.sample.tangent.z);
    padBasis.makeBasis(padX, padY, padZ);
    mesh.quaternion.setFromRotationMatrix(padBasis);
    worldGroup.add(mesh);
  }

  // 5. Mario Kart Prismatic Rainbow Crystal Item Boxes (faceted shell + crystal edge cage + golden core)
  const boxGeo = new THREE.OctahedronGeometry(1.18, 0);
  const boxEdgeGeo = new THREE.EdgesGeometry(boxGeo);
  const boxEdgeMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
  });
  const boxMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0xa855f7,
    emissiveIntensity: 0.62,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.84,
  });
  const coreGeo = new THREE.IcosahedronGeometry(0.56, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.65,
    roughness: 0.15,
    metalness: 0.45,
  });
  const haloGeo = new THREE.RingGeometry(0.95, 1.32, 16);
  haloGeo.rotateX(-Math.PI * 0.5);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  const itemBoxMeshes: THREE.Mesh[] = [];
  for (const sp of track.itemBoxSpawns) {
    const w = trackToWorld(track, sp.s, sp.lateralOffset, 1.65);
    const mesh = new THREE.Mesh(boxGeo, boxMat.clone());
    mesh.position.set(w.pos.x, w.pos.y, w.pos.z);
    mesh.userData.baseY = w.pos.y;
    const edgeWire = new THREE.LineSegments(boxEdgeGeo, boxEdgeMat);
    const core = new THREE.Mesh(coreGeo, coreMat);
    mesh.add(edgeWire, core);

    // Subtle ground crystal reflection ring on the banked asphalt
    const groundW = trackToWorld(track, sp.s, sp.lateralOffset, 0.08);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(groundW.pos.x, groundW.pos.y, groundW.pos.z);
    padX.set(-groundW.sample.bankedRight.x, -groundW.sample.bankedRight.y, -groundW.sample.bankedRight.z);
    padY.set(groundW.sample.bankedUp.x, groundW.sample.bankedUp.y, groundW.sample.bankedUp.z);
    padZ.set(groundW.sample.tangent.x, groundW.sample.tangent.y, groundW.sample.tangent.z);
    padBasis.makeBasis(padX, padY, padZ);
    halo.quaternion.setFromRotationMatrix(padBasis);
    worldGroup.add(halo);

    worldGroup.add(mesh);
    itemBoxMeshes.push(mesh);
  }

  // Clearance helper so no building, rock, or tree ever intrudes onto any loop of the road
  const isClearOfTrack = (px: number, pz: number, minDist: number): boolean => {
    const minSq = minDist * minDist;
    for (let k = 0; k < n; k += 4) {
      const sp = samples[k].pos;
      const dx = px - sp.x;
      const dz = pz - sp.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  if (isGuadalajara) {
    // =========================================================================
    // CALZADA OLÍMPICA · GUADALAJARA, JALISCO, MÉXICO — RECOGNIZABLE LANDMARKS
    // =========================================================================
    // Urban Guadalajara terrain ground plane (warm Jalisco park grass & urban concrete base)
    const groundPlane = new THREE.Mesh(
      new THREE.CircleGeometry(1050, 48),
      new THREE.MeshStandardMaterial({
        color: 0x5c7c48, // Urban park turf of Unidad Deportiva Revolución & Olímpica
        roughness: 0.92,
        metalness: 0.02,
      }),
    );
    groundPlane.rotation.x = -Math.PI * 0.5;
    groundPlane.position.y = -0.75;
    worldGroup.add(groundPlane);

    // 1. ESTADIO TECNOLÓGICO / ESTADIO OLÍMPICO UdeG (right alongside start straight!)
    const stadium = new THREE.Group();
    stadium.position.set(58, -0.7, -85);
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe5e0d8, roughness: 0.82, metalness: 0.05 });
    const seatingMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 }); // Classic red-gold UdeG stands
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45, metalness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.72 });
    const floodLightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    const outerBowl = new THREE.Mesh(new THREE.CylinderGeometry(36, 31, 14, 24, 1, true), concreteMat);
    outerBowl.position.y = 7;
    outerBowl.material.side = THREE.DoubleSide;
    stadium.add(outerBowl);

    const upperRim = new THREE.Mesh(new THREE.TorusGeometry(35.5, 2.2, 8, 28), roofTrimMat);
    upperRim.rotation.x = Math.PI * 0.5;
    upperRim.position.y = 14.2;
    stadium.add(upperRim);

    const innerTier = new THREE.Mesh(new THREE.CylinderGeometry(31, 24, 9, 24, 1, true), seatingMat);
    innerTier.position.y = 6;
    innerTier.material.side = THREE.DoubleSide;
    stadium.add(innerTier);

    const pitch = new THREE.Mesh(
      new THREE.CircleGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.88 }),
    );
    pitch.rotation.x = -Math.PI * 0.5;
    pitch.position.y = 0.6;
    stadium.add(pitch);

    // 4 Iconic Stadium Floodlight Towers framing the Guadalajara skyline
    for (const [tx, tz] of [
      [-28, -24],
      [28, -24],
      [-28, 24],
      [28, 24],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 29, 8), steelMat);
      pole.position.set(tx, 14.5, tz);
      stadium.add(pole);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.8, 1.4), floodLightMat);
      bank.position.set(tx, 29.2, tz);
      bank.lookAt(58, 10, -85);
      stadium.add(bank);
    }
    worldGroup.add(stadium);

    // 2. CAMPUS CUCEI UdeG & MODERNIST JALISCO TERRACOTTA/CONCRETE PAVILIONS (West flank)
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xb4533c, roughness: 0.85, metalness: 0.04 });
    const glassBandMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a5f,
      roughness: 0.14,
      metalness: 0.6,
      clearcoat: 0.9,
    });
    const cuceiBuildings: Array<{ x: number; z: number; w: number; h: number; d: number; ry: number; brick: boolean }> = [
      { x: -42, z: -25, w: 22, h: 13, d: 34, ry: 0.04, brick: true },
      { x: -45, z: -95, w: 24, h: 17, d: 30, ry: -0.02, brick: false },
      { x: -48, z: -165, w: 26, h: 12, d: 28, ry: 0.12, brick: true },
      { x: -42, z: 65, w: 20, h: 14, d: 26, ry: -0.05, brick: false },
      { x: 112, z: 75, w: 28, h: 15, d: 24, ry: 0.22, brick: true },
      { x: 120, z: -175, w: 30, h: 19, d: 22, ry: -0.15, brick: false },
    ];
    for (const b of cuceiBuildings) {
      if (!isClearOfTrack(b.x, b.z, halfW + Math.max(b.w, b.d) * 0.52 + 4)) continue;
      const bGroup = new THREE.Group();
      bGroup.position.set(b.x, -0.75, b.z);
      bGroup.rotation.y = b.ry;

      const core = new THREE.Mesh(
        new THREE.BoxGeometry(b.w, b.h, b.d),
        b.brick ? brickMat : concreteMat,
      );
      core.position.y = b.h * 0.5;
      bGroup.add(core);

      // Horizontal modernist window bands + concrete sun-breakers (parasoles típicos de CUCEI)
      const floors = Math.max(2, Math.floor(b.h / 4.2));
      for (let fl = 0; fl < floors; fl++) {
        const wy = 2.6 + fl * 3.8;
        const winBand = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.35, 1.35, b.d + 0.35),
          glassBandMat,
        );
        winBand.position.y = wy;
        bGroup.add(winBand);

        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 1.1, 0.35, b.d + 1.1),
          concreteMat,
        );
        slab.position.y = wy + 0.95;
        bGroup.add(slab);
      }
      worldGroup.add(bGroup);
    }

    // 3. VELÓDROMO / COMPLEJO CODE JALISCO (Curved Metallic Arch Pavilion)
    const velodrome = new THREE.Group();
    velodrome.position.set(162, -0.75, -135);
    velodrome.rotation.y = 0.4;
    const domeShell = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 44, 16, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.32, metalness: 0.65 }),
    );
    domeShell.rotation.z = Math.PI * 0.5;
    domeShell.scale.set(0.62, 1, 1);
    domeShell.position.y = 3.5;
    velodrome.add(domeShell);
    const domeBase = new THREE.Mesh(new THREE.BoxGeometry(45, 5, 48), concreteMat);
    domeBase.position.y = 2.5;
    velodrome.add(domeBase);
    worldGroup.add(velodrome);

    // 4. VIADUCTO LÍNEA 3 · MI TREN GUADALAJARA crossing OVER the northern curve!
    const crossSample = sampleTrackAt(track, track.totalLength * 0.16);
    const viaduct = new THREE.Group();
    viaduct.position.set(crossSample.pos.x, crossSample.pos.y, crossSample.pos.z);
    // Cross roughly perpendicular to Calzada Olímpica like Av. Revolución / Blvd. Marcelino
    viaduct.rotation.y = Math.atan2(crossSample.tangent.x, crossSample.tangent.z) + Math.PI * 0.48;

    const viaductDeck = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 2.2, 155),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, metalness: 0.12 }),
    );
    viaductDeck.position.y = 13.5;
    viaduct.add(viaductDeck);

    // Signature Mi Tren cobalt blue accent rail along the viaduct parapet
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 1.35, 155),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.35 }),
      );
      stripe.position.set(side * 5.8, 14.8, 0);
      viaduct.add(stripe);
    }

    // Heavy cylindrical concrete viaduct columns standing cleanly outside the boulevard
    for (const zOff of [-58, -28, 28, 58]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.0, 14, 12), concreteMat);
      col.position.set(0, 6.5, zOff);
      viaduct.add(col);
    }

    // Sleek Guadalajara Línea 3 light-rail train gliding smoothly atop the viaduct!
    const trainGroup = new THREE.Group();
    const trainBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.4, 38),
      new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2, clearcoat: 0.8 }),
    );
    trainGroup.add(trainBody);
    const trainStripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 0.95, 38.1),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.3 }),
    );
    trainStripe.position.y = -0.8;
    trainGroup.add(trainStripe);
    const trainWindows = new THREE.Mesh(
      new THREE.BoxGeometry(3.48, 1.05, 34),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.8 }),
    );
    trainWindows.position.y = 0.4;
    trainGroup.add(trainWindows);
    trainGroup.position.set(-2.2, 16.4, -6);
    viaduct.add(trainGroup);
    movingTrain = trainGroup;
    worldGroup.add(viaduct);

    // 5. ALUMBRADO PÚBLICO TAPATÍO (Boulevard Streetlamps along sidewalks via InstancedMesh)
    const lampSpots: Array<{ x: number; y: number; z: number; yaw: number; side: number }> = [];
    for (let i = 0; i < n; i += 9) {
      const smp = samples[i];
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      for (const side of [-1, 1]) {
        const dist = halfW + 2.3;
        lampSpots.push({
          x: smp.pos.x + smp.right.x * side * dist,
          y: smp.pos.y,
          z: smp.pos.z + smp.right.z * side * dist,
          yaw,
          side,
        });
      }
    }
    const lampPoleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.14, 0.2, 8.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 }),
      lampSpots.length,
    );
    const lampHeadInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, 0.26, 0.48),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfde68a,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
      lampSpots.length,
    );
    lampSpots.forEach((l, idx) => {
      dummy.position.set(l.x, l.y + 4.1, l.z);
      dummy.rotation.set(0, l.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampPoleInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(l.x - Math.cos(l.yaw) * l.side * 0.7, l.y + 8.15, l.z + Math.sin(l.yaw) * l.side * 0.7);
      dummy.updateMatrix();
      lampHeadInst.setMatrixAt(idx, dummy.matrix);
    });
    lampPoleInst.computeBoundingSphere();
    lampHeadInst.computeBoundingSphere();
    worldGroup.add(lampPoleInst, lampHeadInst);

    // 6. JACARANDAS MORADAS & FRESNOS VERDES lining Calzada Olímpica!
    const validTrees: Array<{ x: number; y: number; z: number; s: number; ry: number; isJacaranda: boolean; shade: number }> = [];
    for (let i = 0; i < 150; i++) {
      const smp = samples[(i * 2) % n];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 6.8 + ((i * 11) % 18);
      const px = smp.pos.x + smp.right.x * side * dist;
      const pz = smp.pos.z + smp.right.z * side * dist;
      if (!isClearOfTrack(px, pz, halfW + 5.0)) continue;
      validTrees.push({
        x: px,
        y: Math.max(-0.75, smp.pos.y - 0.6),
        z: pz,
        s: 0.85 + ((i * 17) % 32) / 100,
        ry: i * 1.3,
        isJacaranda: i % 3 === 0,
        shade: 0.88 + ((i * 9) % 24) / 100,
      });
    }

    if (validTrees.length > 0) {
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.3, 0.5, 5.2, 7),
        new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 }),
        validTrees.length,
      );
      const canopyMain = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(3.4, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
        validTrees.length,
      );
      const canopyTop = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.3, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74 }),
        validTrees.length,
      );

      validTrees.forEach((t, idx) => {
        dummy.position.set(t.x, t.y + 2.5 * t.s, t.z);
        dummy.rotation.set(0, t.ry, 0);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(t.x, t.y + 6.2 * t.s, t.z);
        dummy.scale.set(t.s * 1.15, t.s * 0.85, t.s * 1.15);
        dummy.updateMatrix();
        canopyMain.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(t.x + 0.6 * t.s, t.y + 8.1 * t.s, t.z - 0.4 * t.s);
        dummy.scale.set(t.s * 0.95, t.s * 0.78, t.s * 0.95);
        dummy.updateMatrix();
        canopyTop.setMatrixAt(idx, dummy.matrix);

        const baseHex = t.isJacaranda ? 0x8b5cf6 : 0x15803d;
        const topHex = t.isJacaranda ? 0xa78bfa : 0x22c55e;
        tint.setHex(baseHex).multiplyScalar(t.shade);
        canopyMain.setColorAt(idx, tint);
        tint.setHex(topHex).multiplyScalar(t.shade);
        canopyTop.setColorAt(idx, tint);
      });

      trunkInst.computeBoundingSphere();
      canopyMain.computeBoundingSphere();
      canopyTop.computeBoundingSphere();
      worldGroup.add(trunkInst, canopyMain, canopyTop);
    }

    // 7. Distant Cerro del Cuatro / Barranca silhouette hills framing the Guadalajara horizon
    const hillGeo = new THREE.ConeGeometry(95, 42, 7);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x5c4f49, roughness: 0.95 });
    for (const [hx, hz, s] of [
      [-320, -420, 1.4],
      [90, -490, 1.7],
      [440, -320, 1.3],
      [480, 160, 1.5],
      [-280, 390, 1.6],
    ]) {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.position.set(hx, 18 * s - 4, hz);
      hill.scale.set(s * 1.6, s, s * 1.3);
      worldGroup.add(hill);
    }
  } else {
    // =========================================================================
    // PERIFÉRICO SUR · PUENTE GRANDE  &  AV. LÓPEZ MATEOS · LA MINERVA (NOCHE)
    // =========================================================================
    const groundPlane = new THREE.Mesh(
      new THREE.CircleGeometry(980, 48),
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x090d16 : 0x3f3c37,
        roughness: isNight ? 0.42 : 0.92,
        metalness: isNight ? 0.28 : 0.05,
      }),
    );
    groundPlane.rotation.x = -Math.PI * 0.5;
    groundPlane.position.y = -10.5;
    worldGroup.add(groundPlane);

    // Authentic Textured Guadalajara Concrete/Stucco Buildings with Lit Windows & Ground-Floor Shops!
    const blockGeo = new THREE.BoxGeometry(1, 1, 1);
    const blockMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xb8c4d9 : 0xe7e2dc,
      map: textures.buildingFacadeMap,
      emissiveMap: textures.buildingEmissiveMap,
      emissive: 0xffffff,
      emissiveIntensity: isNight ? 1.35 : 0.25,
      roughness: isNight ? 0.55 : 0.82,
      metalness: isNight ? 0.25 : 0.06,
    });

    const validBuildings: Array<{
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      ry: number;
      tintHex: number;
    }> = [];
    const mexicanTintPalette = isNight
      ? [0xdbeafe, 0xe2e8f0, 0xfef3c7, 0xcbd5e1, 0xf1f5f9]
      : [0xe7d8c9, 0xd6cfc7, 0xe8c5a5, 0xcbd5e1, 0xd4a373];

    for (let i = 0; i < 165; i++) {
      const smp = samples[(i * 2) % n];
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfW + 19 + ((i * 27) % 52);
      const px = smp.pos.x + smp.right.x * side * dist;
      const pz = smp.pos.z + smp.right.z * side * dist;
      const scaleW = isNight ? 11 + ((i * 11) % 13) : 12 + ((i * 13) % 15);
      const scaleH = isNight ? 20 + ((i * 19) % 42) : 11 + ((i * 17) % 19);
      if (!isClearOfTrack(px, pz, halfW + scaleW * 0.72 + 5.5)) continue;
      validBuildings.push({
        x: px,
        y: -10.5 + scaleH * 0.5,
        z: pz,
        sx: scaleW,
        sy: scaleH,
        sz: scaleW * 0.86,
        ry: Math.atan2(smp.tangent.x, smp.tangent.z),
        tintHex: mexicanTintPalette[i % mexicanTintPalette.length],
      });
    }

    if (validBuildings.length > 0) {
      const bInst = new THREE.InstancedMesh(blockGeo, blockMat, validBuildings.length);
      // Iconic black Mexican rooftop water tanks (tinacos Rotoplas) on rooftops!
      const tinacoInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.85, 0.95, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 }),
        validBuildings.length,
      );
      validBuildings.forEach((b, idx) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, b.ry, 0);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        bInst.setMatrixAt(idx, dummy.matrix);
        tint.setHex(b.tintHex);
        bInst.setColorAt(idx, tint);

        dummy.position.set(b.x + 1.8, b.y + b.sy * 0.5 + 0.75, b.z - 1.2);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tinacoInst.setMatrixAt(idx, dummy.matrix);
      });
      bInst.computeBoundingSphere();
      tinacoInst.computeBoundingSphere();
      worldGroup.add(bInst, tinacoInst);
    }

    // Urban Jacarandas & Boulevard Trees lining Periférico & López Mateos
    const cityTrees: Array<{ x: number; y: number; z: number; s: number; jacaranda: boolean }> = [];
    for (let i = 0; i < 85; i++) {
      const smp = samples[(i * 4) % n];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 5.6;
      const px = smp.pos.x + smp.right.x * side * dist;
      const pz = smp.pos.z + smp.right.z * side * dist;
      if (!isClearOfTrack(px, pz, halfW + 4.2)) continue;
      cityTrees.push({
        x: px,
        y: smp.pos.y - 0.3,
        z: pz,
        s: 0.82 + ((i * 13) % 24) / 100,
        jacaranda: i % 3 === 0,
      });
    }
    if (cityTrees.length > 0) {
      const tTrunk = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.38, 4.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 }),
        cityTrees.length,
      );
      const tCrown = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.6, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
        cityTrees.length,
      );
      cityTrees.forEach((tr, idx) => {
        dummy.position.set(tr.x, tr.y + 2.1 * tr.s, tr.z);
        dummy.rotation.set(0, idx, 0);
        dummy.scale.set(tr.s, tr.s, tr.s);
        dummy.updateMatrix();
        tTrunk.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tr.x, tr.y + 5.1 * tr.s, tr.z);
        dummy.scale.set(tr.s * 1.1, tr.s * 0.85, tr.s * 1.1);
        dummy.updateMatrix();
        tCrown.setMatrixAt(idx, dummy.matrix);

        tint.setHex(tr.jacaranda ? (isNight ? 0x5b21b6 : 0x8b5cf6) : isNight ? 0x14532d : 0x15803d);
        tCrown.setColorAt(idx, tint);
      });
      tTrunk.computeBoundingSphere();
      tCrown.computeBoundingSphere();
      worldGroup.add(tTrunk, tCrown);
    }

    if (!isNight) {
      // PERIFÉRICO SUR · PENAL DE PUENTE GRANDE: Concrete Prison Walls & Watchtowers with Strobe Sirens!
      const towerConcrete = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });
      const towerCabMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.72 });
      const searchlightMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.5,
      });

      for (let i = 0; i < 6; i++) {
        const smp = samples[(i * 58 + 18) % n];
        const side = i % 2 === 0 ? -1 : 1;
        const dist = halfW + 15;
        const tx = smp.pos.x + smp.right.x * side * dist;
        const tz = smp.pos.z + smp.right.z * side * dist;
        if (!isClearOfTrack(tx, tz, halfW + 8)) continue;

        const tower = new THREE.Group();
        tower.position.set(tx, smp.pos.y - 3, tz);

        const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 23, 4.2), towerConcrete);
        shaft.position.y = 11.5;
        tower.add(shaft);

        const cab = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.5, 6.8), towerCabMat);
        cab.position.y = 24.5;
        tower.add(cab);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.4, 4), towerConcrete);
        roof.position.y = 27.9;
        roof.rotation.y = Math.PI * 0.25;
        tower.add(roof);

        const redMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 3.2,
        });
        const blueMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x2563eb,
          emissiveIntensity: 0.4,
        });
        sirenPairs.push({ red: redMat, blue: blueMat });

        const sirenR = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), redMat);
        sirenR.position.set(-0.9, 29.2, 0);
        tower.add(sirenR);
        const sirenB = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), blueMat);
        sirenB.position.set(0.9, 29.2, 0);
        tower.add(sirenB);

        const spotlight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.5), searchlightMat);
        spotlight.position.set(-side * 3.5, 24.0, 0);
        tower.add(spotlight);

        // Concrete prison perimeter wall flanking watchtower
        const pWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 7.5, 28), towerConcrete);
        pWall.position.set(0, 3.75, 0);
        pWall.rotation.y = Math.atan2(smp.tangent.x, smp.tangent.z);
        tower.add(pWall);

        worldGroup.add(tower);
      }
    } else {
      // AV. LÓPEZ MATEOS & LA MINERVA · NOCHE CRUDA:
      // 1. Iconic PUENTE MATUTE REMUS — Massive illuminated twin inclined cable-stayed arches!
      const archMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.72,
        roughness: 0.24,
        metalness: 0.55,
      });
      const goldTrimMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
      });
      const cableMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.78,
      });

      for (const frac of [0.14, 0.54]) {
        const smp = samples[Math.floor(frac * n) % n];
        const bridge = new THREE.Group();
        bridge.position.set(smp.pos.x, smp.pos.y, smp.pos.z);
        bridge.rotation.y = Math.atan2(smp.tangent.x, smp.tangent.z);

        for (const tilt of [-0.28, 0.28]) {
          const arch = new THREE.Mesh(
            new THREE.TorusGeometry(halfW + 5.8, 1.05, 12, 32, Math.PI),
            archMat,
          );
          arch.rotation.x = tilt;
          arch.position.y = 0.6;
          bridge.add(arch);

          const ledRib = new THREE.Mesh(
            new THREE.TorusGeometry(halfW + 4.8, 0.22, 8, 32, Math.PI),
            goldTrimMat,
          );
          ledRib.rotation.x = tilt;
          ledRib.position.y = 0.6;
          bridge.add(ledRib);
        }

        // Dense vertical luminous steel suspension cables
        for (let c = -5; c <= 5; c++) {
          const cx = c * 2.4;
          const h = Math.max(4, Math.sqrt(Math.max(1, (halfW + 5.6) ** 2 - cx * cx)));
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 6), cableMat);
          cable.position.set(cx, h * 0.5, 0);
          bridge.add(cable);
        }
        worldGroup.add(bridge);
      }

      // 2. GLORIETA DE LA MINERVA — Illuminated Monument, Turquoise Fountain Jets & Golden Statue!
      const minervaSmp = samples[Math.floor(0.32 * n) % n];
      const mx = minervaSmp.pos.x + minervaSmp.right.x * (halfW + 25);
      const mz = minervaSmp.pos.z + minervaSmp.right.z * (halfW + 25);
      if (isClearOfTrack(mx, mz, halfW + 14)) {
        const minerva = new THREE.Group();
        minerva.position.set(mx, minervaSmp.pos.y - 2, mz);
        minerva.rotation.y = Math.atan2(minervaSmp.tangent.x, minervaSmp.tangent.z) + Math.PI * 0.5;

        // Concentric illuminated turquoise water fountain pool
        const poolOuter = new THREE.Mesh(
          new THREE.CylinderGeometry(16, 17, 2.0, 28),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 }),
        );
        minerva.add(poolOuter);
        const waterDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(14.5, 14.5, 2.25, 28),
          new THREE.MeshStandardMaterial({
            color: 0x06b6d4,
            emissive: 0x0284c7,
            emissiveIntensity: 1.6,
            roughness: 0.12,
          }),
        );
        minerva.add(waterDisc);

        // Neoclassical semicircular stone inscription arch behind Minerva
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72 });
        const archWall = new THREE.Mesh(
          new THREE.CylinderGeometry(9.5, 9.5, 9.5, 16, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
          stoneMat,
        );
        archWall.material.side = THREE.DoubleSide;
        archWall.position.set(0, 6.2, -3);
        minerva.add(archWall);

        // Central stone pedestal + Golden Minerva Statue with Spear & Shield
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(5.2, 11.5, 5.2), stoneMat);
        pedestal.position.y = 6.8;
        minerva.add(pedestal);

        const bronzeGoldMat = new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xd97706,
          emissiveIntensity: 1.35,
          metalness: 0.75,
          roughness: 0.25,
        });
        const statueBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.65, 9.5, 10), bronzeGoldMat);
        statueBody.position.set(0, 17.2, 0);
        minerva.add(statueBody);

        const statueHead = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), bronzeGoldMat);
        statueHead.position.set(0, 22.8, 0);
        minerva.add(statueHead);

        const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 15, 6), bronzeGoldMat);
        spear.position.set(1.9, 19.8, 0.4);
        minerva.add(spear);

        const shield = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.35, 14), bronzeGoldMat);
        shield.rotation.x = Math.PI * 0.5;
        shield.position.set(-1.9, 16.5, 0.8);
        minerva.add(shield);

        worldGroup.add(minerva);
      }
    }

    // Guadalajara Avenue Sodium Streetlamps (InstancedMesh)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.6 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xfbbf24 : 0xfef3c7,
      emissive: isNight ? 0xf59e0b : 0xfde68a,
      emissiveIntensity: isNight ? 2.6 : 0.85,
    });

    const validPoles: Array<{ x: number; y: number; z: number; ry: number; side: number }> = [];
    for (let i = 0; i < 68; i++) {
      const smp = samples[(i * 5) % n];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 2.8;
      const px = smp.pos.x + smp.right.x * side * dist;
      const pz = smp.pos.z + smp.right.z * side * dist;
      if (!isClearOfTrack(px, pz, halfW + 1.6)) continue;
      validPoles.push({
        x: px,
        y: smp.pos.y,
        z: pz,
        ry: Math.atan2(smp.tangent.x, smp.tangent.z),
        side,
      });
    }

    if (validPoles.length > 0) {
      const poleInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.14, 0.2, 9.5, 6),
        poleMat,
        validPoles.length,
      );
      const bulbInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.3, 0.32, 0.48),
        lampGlowMat,
        validPoles.length,
      );

      validPoles.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 4.75, p.z);
        dummy.rotation.set(0, p.ry, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poleInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 9.4, p.z);
        dummy.updateMatrix();
        bulbInst.setMatrixAt(idx, dummy.matrix);
      });

      poleInst.computeBoundingSphere();
      bulbInst.computeBoundingSphere();
      worldGroup.add(poleInst, bulbInst);
    }
  }

  // =========================================================================
  // SHARED ICONIC GUADALAJARA, JALISCO SKYLINE & STREET ARCHITECTURE (ALL 3 CIRCUITS!)
  // =========================================================================

  // A. LOS ARCOS DE GUADALAJARA (Monumental Sandstone Triumphal Arches spanning OVER the boulevard!)
  {
    const arcosFrac = isNight ? 0.78 : isGuadalajara ? 0.62 : 0.44;
    const smp = samples[Math.floor(arcosFrac * n) % n];
    const arcos = new THREE.Group();
    arcos.position.set(smp.pos.x, smp.pos.y, smp.pos.z);
    arcos.rotation.y = Math.atan2(smp.tangent.x, smp.tangent.z);

    const canteraMat = new THREE.MeshStandardMaterial({
      color: 0xd9c2a3,
      roughness: 0.78,
      metalness: 0.05,
    });
    const crestGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: isNight ? 1.4 : 0.35,
      metalness: 0.65,
    });
    const upLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: isNight ? 2.8 : 0.6,
    });

    // Twin massive cantera pillars flanking the boulevard
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(4.4, 15.5, 4.8), canteraMat);
      pier.position.set(side * (halfW + 3.2), 7.75, 0);
      arcos.add(pier);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 5.4), canteraMat);
      cap.position.set(side * (halfW + 3.2), 15.8, 0);
      arcos.add(cap);

      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.9), upLightMat);
      lantern.position.set(side * (halfW + 0.8), 11.2, 0);
      arcos.add(lantern);
    }

    // Monumental neoclassical entablature & top balustrade spanning above traffic
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 11.4, 3.8, 4.2), canteraMat);
    lintel.position.set(0, 14.5, 0);
    arcos.add(lintel);

    const pediment = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 12.2, 1.2, 4.8), canteraMat);
    pediment.position.set(0, 16.8, 0);
    arcos.add(pediment);

    // Golden Guadalajara Crest Emblem mounted center-front & center-back
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 4.5, 12), crestGoldMat);
    crest.rotation.x = Math.PI * 0.5;
    crest.position.set(0, 14.6, 0);
    arcos.add(crest);

    worldGroup.add(arcos);
  }

  // B. CATEDRAL DE GUADALAJARA (Iconic Twin Golden-Yellow Neo-Gothic Spires on the Centro Skyline!)
  {
    const catedral = new THREE.Group();
    // Placed clearly on the distant skyline visible down the opening straight
    const catX = isNight ? -125 : 145;
    const catZ = isNight ? -340 : -375;
    catedral.position.set(catX, -2, catZ);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.8 });
    const spireGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: isNight ? 1.05 : 0.25,
      roughness: 0.35,
      metalness: 0.25,
    });

    const nave = new THREE.Mesh(new THREE.BoxGeometry(44, 24, 52), stoneMat);
    nave.position.y = 12;
    catedral.add(nave);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), stoneMat);
    dome.position.set(0, 24, -6);
    catedral.add(dome);

    // The two unmistakable yellow pyramidal spires of Guadalajara Cathedral!
    for (const sx of [-13.5, 13.5]) {
      const baseTower = new THREE.Mesh(new THREE.BoxGeometry(9.5, 32, 9.5), stoneMat);
      baseTower.position.set(sx, 26, 20);
      catedral.add(baseTower);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(6.8, 36, 4), spireGoldMat);
      spire.position.set(sx, 60, 20);
      spire.rotation.y = Math.PI * 0.25;
      catedral.add(spire);
    }
    worldGroup.add(catedral);
  }

  // C. MODERN GUADALAJARA SKYSCRAPERS (Torre Hotel Riu Plaza Guadalajara & Zona Financiera Towers!)
  {
    const skyMat = new THREE.MeshPhysicalMaterial({
      color: isNight ? 0xdbeafe : 0xbae6fd,
      map: textures.skyscraperMap,
      emissiveMap: textures.skyscraperMap,
      emissive: isNight ? 0x93c5fd : 0x1e3a8a,
      emissiveIntensity: isNight ? 0.95 : 0.22,
      roughness: 0.22,
      metalness: 0.62,
      clearcoat: 0.85,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 3.2,
    });

    const towers: Array<[number, number, number, number, number]> = [
      [-155, -245, 22, 108, 22], // Torre Hotel Riu Plaza Guadalajara (tallest silhouette)
      [-115, -275, 18, 82, 18],
      [215, -285, 20, 92, 20],
      [275, -245, 17, 74, 17],
      [340, 65, 21, 86, 21],
      [-235, 140, 19, 78, 19],
    ];
    for (const [tx, tz, tw, th, td] of towers) {
      if (!isClearOfTrack(tx, tz, halfW + tw + 16)) continue;
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, -6, tz);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), skyMat);
      shaft.position.y = th * 0.5;
      tGroup.add(shaft);

      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 1.1, 16, 6),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 }),
      );
      spire.position.y = th + 8;
      tGroup.add(spire);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), beaconMat);
      beacon.position.y = th + 16.5;
      tGroup.add(beacon);

      worldGroup.add(tGroup);
    }
  }

  // D. MID-TRACK OVERHEAD MEXICAN VIALIDAD HIGHWAY GANTRY (SCT Emerald Green Sign with JAL GDL Shield!)
  for (const signFrac of [0.36, 0.72]) {
    const sSmp = samples[Math.floor(signFrac * n) % n];
    const signGantry = new THREE.Group();
    signGantry.position.set(sSmp.pos.x, sSmp.pos.y, sSmp.pos.z);
    signGantry.rotation.y = Math.atan2(sSmp.tangent.x, sSmp.tangent.z);

    const gSteel = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.7 });
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 10.6, 8), gSteel);
      col.position.set(side * (halfW + 1.5), 5.3, 0);
      signGantry.add(col);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(track.roadWidth + 3.4, 0.6, 0.6), gSteel);
    truss.position.set(0, 10.1, 0);
    signGantry.add(truss);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(track.roadWidth - 1.5, 19), 3.4, 0.45),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.vialidadSignMap,
        emissiveMap: textures.vialidadSignMap,
        emissive: 0xffffff,
        emissiveIntensity: isNight ? 0.48 : 0.12,
        roughness: 0.45,
      }),
    );
    board.position.set(0, 9.5, 0);
    signGantry.add(board);
    worldGroup.add(signGantry);
  }

  // E. AUTHENTIC GUADALAJARA ESPECTACULARES (Urban Street Billboards on Steel Monopoles!)
  {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.72 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 });
    const bbFracs = [0.09, 0.24, 0.42, 0.58, 0.76, 0.91];
    bbFracs.forEach((frac, idx) => {
      const smp = samples[Math.floor(frac * n) % n];
      const side = idx % 2 === 0 ? 1 : -1;
      const dist = halfW + 8.5;
      const bx = smp.pos.x + smp.right.x * side * dist;
      const bz = smp.pos.z + smp.right.z * side * dist;
      if (!isClearOfTrack(bx, bz, halfW + 5.2)) return;

      const bb = new THREE.Group();
      bb.position.set(bx, smp.pos.y, bz);
      // Angle slightly toward oncoming racers so it's super readable at 220+ km/h!
      bb.rotation.y = Math.atan2(smp.tangent.x, smp.tangent.z) + side * 0.35;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 11.5, 8), poleMat);
      pole.position.y = 5.75;
      bb.add(pole);

      const backing = new THREE.Mesh(new THREE.BoxGeometry(10.8, 5.6, 0.5), frameMat);
      backing.position.y = 12.6;
      bb.add(backing);

      const tex = textures.billboardMaps[idx % textures.billboardMaps.length];
      const faceMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: isNight ? 0.78 : 0.24,
        roughness: 0.38,
      });
      const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 5.2), faceMat);
      faceFront.position.set(0, 12.6, 0.28);
      bb.add(faceFront);

      const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 5.2), faceMat);
      faceBack.rotation.y = Math.PI;
      faceBack.position.set(0, 12.6, -0.28);
      bb.add(faceBack);

      worldGroup.add(bb);
    });
  }

  const skyColor = isNight ? 0x070c1a : isGuadalajara ? 0xc97b4b : 0xb89470;
  const fogColor = isNight ? 0x10182b : isGuadalajara ? 0xc07e54 : 0xae8d6c;

  return { worldGroup, itemBoxMeshes, movingTrain, sirenPairs, skyColor, fogColor };
}
