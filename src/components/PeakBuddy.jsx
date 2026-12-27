import { useEffect, useRef } from "react";

const W = 800;
const H = 500;

const ACTIVITIES = [
  "desk",
  "coffee",
  "nap",
  "music",
  "plane",
  "moonwalk",
  "pushups",
  "window",
];

function lerp(a, b, t) {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rrect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function shuffledBag(exclude) {
  const arr = [...ACTIVITIES];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (exclude && arr[0] === exclude && arr.length > 1) {
    [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
  }
  return arr;
}

function randomDuration() {
  return 12 + Math.random() * 5;
}

// Perspective depth scale: smaller near back wall (y ~ 325), larger near front (y ~ 445)
function depthScale(y) {
  return lerp(0.76, 1.04, clamp((y - 320) / 125, 0, 1));
}

export default function PeakBuddy({ onVibrate }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const tapTimesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bag = shuffledBag();
    const firstAct = bag.shift();

    const S = {
      time: 0,
      bag,
      activity: firstAct,
      nextActivity: null,
      phase: "walk_spot",
      phaseTime: 0,
      duration: randomDuration(),

      // Cat position & jump altitude (z >= 0)
      x: 445,
      y: 410,
      z: 0,
      fromX: 445,
      fromY: 410,
      targetX: 445,
      targetY: 410,
      jumpDur: 0.48,
      jumpHeight: 42,
      facing: 1,
      walkCycle: 0,
      walkSpeed: 128,
      hurry: 1,

      // Spring squash & stretch (1 = neutral)
      squashX: 1,
      squashY: 1,
      chairTilt: 0,

      // Smooth pose blends
      sitDeskBlend: 0,
      napBlend: 0,
      pushupBlend: 0,
      windowBlend: 0,
      faintBlend: 0,
      sipLift: 0,
      hatScale: 0,
      reachAmt: 0,

      // World prop ownership (zero teleporting!)
      mugOnDesk: true,
      heldMug: false,
      headphonesOnStand: true,
      wearingHeadphones: false,
      planeOnStand: true,
      heldPlane: false,

      // Aerodynamic paper plane
      plane: {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        t: 0,
        cooldown: 0.9,
      },

      // Living micro-animations
      blinkTimer: 2.1,
      blinkProg: 0,
      earTwitchTimer: 3.4,
      earTwitch: 0,
      shootingStar: { active: false, t: 0, timer: 5.5 },

      // Particles
      steam: [],
      zzz: [],
      notes: [],
      dust: Array.from({ length: 16 }, () => ({
        x: 240 + Math.random() * 340,
        y: 90 + Math.random() * 290,
        r: 1.0 + Math.random() * 1.4,
        vx: 4 + Math.random() * 7,
        vy: -2 + Math.random() * 5,
        a: 0.08 + Math.random() * 0.16,
      })),
    };

    const pickNext = () => {
      if (S.bag.length === 0) S.bag = shuffledBag(S.activity);
      return S.bag.shift();
    };

    const triggerSquash = (sx, sy) => {
      S.squashX = sx;
      S.squashY = sy;
    };

    const startJump = (tx, ty, height, dur, nextPhase) => {
      S.fromX = S.x;
      S.fromY = S.y;
      S.targetX = tx;
      S.targetY = ty;
      S.jumpHeight = height;
      S.jumpDur = dur;
      S.phase = nextPhase;
      S.phaseTime = 0;
      if (Math.abs(tx - S.x) > 2) S.facing = tx > S.x ? 1 : -1;
      triggerSquash(0.86, 1.16);
    };

    const getApproachSpot = (act) => {
      switch (act) {
        case "desk":
          return { x: 288, y: 392 };
        case "coffee":
          return { x: 405, y: 412 };
        case "nap":
          return { x: 562, y: 392 };
        case "music":
          return { x: 458, y: 410 };
        case "plane":
          return { x: 355, y: 406 };
        case "moonwalk":
          return { x: 525, y: 414 };
        case "pushups":
          return { x: 448, y: 418 };
        case "window":
          return { x: 396, y: 332 };
        default:
          return { x: 448, y: 410 };
      }
    };

    const routeToActivity = (act) => {
      S.activity = act;
      S.nextActivity = null;
      S.duration = randomDuration();
      S.plane.active = false;
      S.plane.cooldown = 0.8;

      if (act === "coffee" && S.mugOnDesk && !S.heldMug) {
        S.phase = "walk_pickup";
        S.targetX = 278;
        S.targetY = 380;
      } else if (act === "music" && S.headphonesOnStand && !S.wearingHeadphones) {
        S.phase = "walk_pickup";
        S.targetX = 485;
        S.targetY = 346;
      } else if (act === "plane" && S.planeOnStand && !S.heldPlane) {
        S.phase = "walk_pickup";
        S.targetX = 485;
        S.targetY = 346;
      } else {
        const spot = getApproachSpot(act);
        S.phase = "walk_spot";
        S.targetX = spot.x;
        S.targetY = spot.y;
      }
      S.phaseTime = 0;
    };

    const beginCleanupToNext = () => {
      S.nextActivity = pickNext();
      S.phaseTime = 0;

      // Hop off furniture first if currently seated/napping
      if (S.activity === "desk" && S.sitDeskBlend > 0.4) {
        startJump(295, 396, 32, 0.42, "jump_off");
        return;
      }
      if (S.activity === "nap" && S.napBlend > 0.4) {
        startJump(556, 398, 38, 0.46, "jump_off");
        return;
      }

      // Return held props to their logical spots
      if (S.heldMug) {
        S.phase = "walk_putdown";
        S.targetX = 278;
        S.targetY = 380;
        return;
      }
      if (S.wearingHeadphones || S.heldPlane) {
        S.phase = "walk_putdown";
        S.targetX = 485;
        S.targetY = 346;
        return;
      }

      if (
        S.activity === "pushups" ||
        S.activity === "window" ||
        S.activity === "moonwalk"
      ) {
        S.phase = "exit_pose";
        return;
      }

      routeToActivity(S.nextActivity);
    };

    routeToActivity(firstAct);

    stateRef.current = {
      triggerNext: () => {
        if (
          S.phase === "faint_wobble" ||
          S.phase === "fainted" ||
          S.phase === "recover"
        ) {
          return;
        }
        if (S.phase === "doing") {
          S.hurry = 1.28;
          beginCleanupToNext();
        } else {
          S.hurry = 1.6;
        }
      },
      triggerFaint: () => {
        if (S.phase === "fainted") {
          S.phaseTime = Math.min(S.phaseTime, 0.9);
          return;
        }
        // Safely return any held prop so room stays consistent
        if (S.heldMug) {
          S.heldMug = false;
          S.mugOnDesk = true;
        }
        if (S.wearingHeadphones) {
          S.wearingHeadphones = false;
          S.headphonesOnStand = true;
        }
        if (S.heldPlane) {
          S.heldPlane = false;
          S.planeOnStand = true;
        }
        S.plane.active = false;
        S.z = 0;
        S.x = clamp(S.x, 305, 550);
        S.y = clamp(S.y, 385, 422);
        S.phase = "faint_wobble";
        S.phaseTime = 0;
        S.hurry = 1;
      },
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // =========================================================
    // SIMULATION UPDATE
    // =========================================================
    const moveToward = (dt) => {
      const dx = S.targetX - S.x;
      const dy = S.targetY - S.y;
      const dist = Math.hypot(dx, dy);
      const speed = S.walkSpeed * S.hurry;
      if (Math.abs(dx) > 2) S.facing = dx > 0 ? 1 : -1;

      if (dist <= speed * dt + 1.5) {
        S.x = S.targetX;
        S.y = S.targetY;
        return true;
      }
      S.x += (dx / dist) * speed * dt;
      S.y += (dy / dist) * speed * dt;
      S.walkCycle += dt * 10.5 * S.hurry;
      return false;
    };

    const update = (dt) => {
      S.time += dt;
      S.phaseTime += dt;

      // Spring-return squash & chair tilt
      S.squashX = lerp(S.squashX, 1, dt * 10);
      S.squashY = lerp(S.squashY, 1, dt * 10);
      S.chairTilt = lerp(S.chairTilt, 0, dt * 7);

      // Blink & ear twitch
      S.blinkTimer -= dt;
      if (S.blinkTimer <= 0) {
        S.blinkProg += dt * 12;
        if (S.blinkProg >= 2) {
          S.blinkProg = 0;
          S.blinkTimer = 2.3 + Math.random() * 3.5;
        }
      }
      S.earTwitchTimer -= dt;
      if (S.earTwitchTimer <= 0) {
        S.earTwitch =
          Math.sin(-S.earTwitchTimer * 28) * Math.exp(S.earTwitchTimer * 5);
        if (S.earTwitchTimer < -0.35) {
          S.earTwitch = 0;
          S.earTwitchTimer = 2.8 + Math.random() * 4.5;
        }
      }

      // Occasional shooting star outside the window
      if (!S.shootingStar.active) {
        S.shootingStar.timer -= dt;
        if (S.shootingStar.timer <= 0) {
          S.shootingStar.active = true;
          S.shootingStar.t = 0;
        }
      } else {
        S.shootingStar.t += dt;
        if (S.shootingStar.t > 1.1) {
          S.shootingStar.active = false;
          S.shootingStar.timer = 7 + Math.random() * 8;
        }
      }

      // Dust motes in moonlight
      S.dust.forEach((m) => {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > 610) m.x = 240;
        if (m.y < 85) m.y = 370;
        if (m.y > 380) m.y = 95;
      });

      let wantSitDesk = 0;
      let wantNap = 0;
      let wantPushup = 0;
      let wantWindow = 0;
      let wantFaint = 0;
      let wantHat = 0;
      let wantSip = 0;
      let wantReach = 0;

      switch (S.phase) {
        case "walk_pickup": {
          if (moveToward(dt)) {
            S.facing = S.activity === "coffee" ? -1 : 1;
            S.phase = "pickup";
            S.phaseTime = 0;
          }
          break;
        }

        case "pickup": {
          wantReach = Math.sin(Math.min(1, S.phaseTime / 0.5) * Math.PI);
          if (S.phaseTime >= 0.25) {
            if (S.activity === "coffee" && S.mugOnDesk) {
              S.mugOnDesk = false;
              S.heldMug = true;
            }
            if (S.activity === "music" && S.headphonesOnStand) {
              S.headphonesOnStand = false;
              S.wearingHeadphones = true;
            }
            if (S.activity === "plane" && S.planeOnStand) {
              S.planeOnStand = false;
              S.heldPlane = true;
            }
          }
          if (S.phaseTime >= 0.52) {
            const spot = getApproachSpot(S.activity);
            S.phase = "walk_spot";
            S.targetX = spot.x;
            S.targetY = spot.y;
            S.phaseTime = 0;
          }
          break;
        }

        case "walk_spot": {
          if (moveToward(dt)) {
            S.hurry = 1;
            if (S.activity === "desk") {
              startJump(232, 366, 36, 0.44, "jump_on");
            } else if (S.activity === "nap") {
              startJump(666, 344, 48, 0.48, "jump_on");
            } else {
              S.phase = "enter_pose";
              S.phaseTime = 0;
              if (S.activity === "plane") S.facing = 1;
              else if (S.activity === "moonwalk") S.facing = 1;
              else if (S.activity === "pushups") S.facing = -1;
            }
          }
          break;
        }

        case "jump_on": {
          const p = Math.min(1, S.phaseTime / S.jumpDur);
          S.x = lerp(S.fromX, S.targetX, p);
          S.y = lerp(S.fromY, S.targetY, p);
          S.z = Math.sin(p * Math.PI) * S.jumpHeight;
          if (p >= 1) {
            S.z = 0;
            triggerSquash(1.18, 0.84);
            if (S.activity === "desk") {
              S.chairTilt = -0.09;
              S.facing = -1;
            } else if (S.activity === "nap") {
              S.facing = -1;
            }
            S.phase = "doing";
            S.phaseTime = 0;
          }
          break;
        }

        case "jump_off": {
          const p = Math.min(1, S.phaseTime / S.jumpDur);
          S.x = lerp(S.fromX, S.targetX, p);
          S.y = lerp(S.fromY, S.targetY, p);
          S.z = Math.sin(p * Math.PI) * S.jumpHeight;
          if (p >= 1) {
            S.z = 0;
            triggerSquash(1.15, 0.86);
            routeToActivity(S.nextActivity || pickNext());
          }
          break;
        }

        case "enter_pose": {
          if (S.activity === "pushups") wantPushup = 1;
          else if (S.activity === "window") wantWindow = 1;
          else if (S.activity === "moonwalk") wantHat = 1;
          if (S.phaseTime >= 0.48) {
            S.phase = "doing";
            S.phaseTime = 0;
          }
          break;
        }

        case "doing": {
          if (S.activity === "desk") {
            wantSitDesk = 1;
            S.facing = -1;
          } else if (S.activity === "coffee") {
            const cyc = S.phaseTime % 4.2;
            wantSip = cyc > 1.1 && cyc < 2.7 ? 1 : 0;
            S.facing = 1;
          } else if (S.activity === "nap") {
            wantNap = 1;
            S.facing = -1;
            if (Math.random() < dt * 0.85) {
              S.zzz.push({
                x: S.x - 18 + Math.random() * 10,
                y: S.y - 46,
                t: 0,
                size: 11 + Math.random() * 5,
              });
            }
          } else if (S.activity === "pushups") {
            wantPushup = 1;
            S.facing = -1;
          } else if (S.activity === "window") {
            wantWindow = 1;
          } else if (S.activity === "moonwalk") {
            wantHat = 1;
            const seg = S.phaseTime % 5.8;
            if (seg < 2.6) {
              S.facing = 1;
              S.x = lerp(525, 365, seg / 2.6);
              S.walkCycle += dt * 7.8;
            } else if (seg < 2.95) {
              S.facing = -1;
            } else if (seg < 5.45) {
              S.facing = -1;
              S.x = lerp(365, 525, (seg - 2.95) / 2.5);
              S.walkCycle += dt * 7.8;
            } else {
              S.facing = 1;
            }
            if (Math.random() < dt * 1.2) {
              S.notes.push({
                x: S.x + (Math.random() - 0.5) * 48,
                y: S.y - 102,
                t: 0,
                ch: Math.random() > 0.5 ? "♪" : "♫",
              });
            }
          } else if (S.activity === "music") {
            S.facing = Math.sin(S.phaseTime * 0.7) > -0.2 ? 1 : -1;
            if (Math.random() < dt * 1.45) {
              S.notes.push({
                x: S.x + (Math.random() - 0.5) * 52,
                y: S.y - 106,
                t: 0,
                ch: Math.random() > 0.5 ? "♪" : "♫",
              });
            }
          } else if (S.activity === "plane") {
            S.facing = 1;
            if (!S.plane.active) {
              S.plane.cooldown -= dt;
              if (S.plane.cooldown <= 0) {
                S.plane.active = true;
                S.plane.t = 0;
                S.plane.x = S.x + 28;
                S.plane.y = S.y - 72;
                S.plane.vx = 235;
                S.plane.vy = -125;
                triggerSquash(1.1, 0.92);
              }
            }
          }

          if (S.phaseTime >= S.duration) {
            beginCleanupToNext();
          }
          break;
        }

        case "walk_putdown": {
          if (moveToward(dt)) {
            S.facing = S.heldMug ? -1 : 1;
            S.phase = "putdown";
            S.phaseTime = 0;
          }
          break;
        }

        case "putdown": {
          wantReach = Math.sin(Math.min(1, S.phaseTime / 0.48) * Math.PI);
          if (S.phaseTime >= 0.24) {
            if (S.heldMug) {
              S.heldMug = false;
              S.mugOnDesk = true;
            }
            if (S.wearingHeadphones) {
              S.wearingHeadphones = false;
              S.headphonesOnStand = true;
            }
            if (S.heldPlane) {
              S.heldPlane = false;
              S.planeOnStand = true;
            }
          }
          if (S.phaseTime >= 0.5) {
            routeToActivity(S.nextActivity || pickNext());
          }
          break;
        }

        case "exit_pose": {
          if (S.phaseTime >= 0.45) {
            routeToActivity(S.nextActivity || pickNext());
          }
          break;
        }

        case "faint_wobble": {
          if (S.phaseTime >= 0.72) {
            S.phase = "fainted";
            S.phaseTime = 0;
            triggerSquash(1.24, 0.76);
          }
          break;
        }

        case "fainted": {
          wantFaint = 1;
          if (S.phaseTime >= 3.9) {
            S.phase = "recover";
            S.phaseTime = 0;
            triggerSquash(0.9, 1.12);
          }
          break;
        }

        case "recover": {
          if (S.phaseTime >= 0.95) {
            routeToActivity(pickNext());
          }
          break;
        }

        default:
          break;
      }

      // Smooth pose blends
      const k = dt * 8;
      S.sitDeskBlend = lerp(S.sitDeskBlend, wantSitDesk, k);
      S.napBlend = lerp(S.napBlend, wantNap, dt * 6);
      S.pushupBlend = lerp(S.pushupBlend, wantPushup, dt * 7);
      S.windowBlend = lerp(S.windowBlend, wantWindow, dt * 7);
      S.faintBlend = lerp(S.faintBlend, wantFaint, dt * 9);
      S.hatScale = lerp(S.hatScale, wantHat, dt * 9);
      S.sipLift = lerp(S.sipLift, wantSip, dt * 6.5);
      S.reachAmt = lerp(S.reachAmt, wantReach, dt * 12);

      // Aerodynamic paper plane physics (lift + gravity + gentle sine glide)
      if (S.plane.active) {
        S.plane.t += dt;
        S.plane.vy += (115 - S.plane.vx * 0.22) * dt;
        S.plane.vx *= 1 - dt * 0.16;
        S.plane.x += S.plane.vx * dt;
        S.plane.y += S.plane.vy * dt + Math.sin(S.plane.t * 6) * 28 * dt;
        if (S.plane.x > W + 30 || S.plane.y > H - 60 || S.plane.t > 3.0) {
          S.plane.active = false;
          S.plane.cooldown = 1.6;
        }
      }

      // Coffee steam (on desk OR in paw)
      if (Math.random() < dt * 2.6) {
        const sc = depthScale(S.y);
        const mx = S.heldMug ? S.x + S.facing * 26 * sc : 178;
        const my = S.heldMug ? S.y - (52 + S.sipLift * 18) * sc : 272;
        S.steam.push({
          x: mx + (Math.random() - 0.5) * 6,
          y: my,
          t: 0,
          vx: (Math.random() - 0.5) * 8,
        });
      }

      S.steam = S.steam.filter((p) => {
        p.t += dt;
        p.y -= dt * 24;
        p.x += (p.vx + Math.sin(p.t * 5) * 6) * dt;
        return p.t < 1.45;
      });
      S.zzz = S.zzz.filter((p) => {
        p.t += dt;
        p.y -= dt * 22;
        p.x += dt * 10;
        return p.t < 2.2;
      });
      S.notes = S.notes.filter((p) => {
        p.t += dt;
        p.y -= dt * 28;
        p.x += Math.sin(p.t * 5) * dt * 12;
        return p.t < 1.7;
      });
    };

    // =========================================================
    // RENDER: 1-POINT PERSPECTIVE COZY ROOM (MATCHING REFERENCE)
    // =========================================================
    const drawRoomBack = () => {
      // 1. Ceiling
      ctx.fillStyle = "#141d2e";
      ctx.fillRect(0, 0, W, 55);

      // 2. Back Wall (x: 158..642, y: 42..326)
      const backGrad = ctx.createLinearGradient(0, 42, 0, 326);
      backGrad.addColorStop(0, "#1d293e");
      backGrad.addColorStop(1, "#26344b");
      ctx.fillStyle = backGrad;
      ctx.fillRect(158, 42, 484, 284);

      // 3. Left Wall (angled perspective)
      const leftGrad = ctx.createLinearGradient(0, 0, 160, 0);
      leftGrad.addColorStop(0, "#161f30");
      leftGrad.addColorStop(1, "#243146");
      ctx.fillStyle = leftGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(158, 42);
      ctx.lineTo(158, 326);
      ctx.lineTo(0, 430);
      ctx.closePath();
      ctx.fill();

      // 4. Right Wall (angled perspective)
      const rightGrad = ctx.createLinearGradient(642, 0, W, 0);
      rightGrad.addColorStop(0, "#1e2a3f");
      rightGrad.addColorStop(1, "#131b2b");
      ctx.fillStyle = rightGrad;
      ctx.beginPath();
      ctx.moveTo(642, 42);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, 430);
      ctx.lineTo(642, 326);
      ctx.closePath();
      ctx.fill();

      // Wall corner ink seams
      ctx.strokeStyle = "#101521";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(158, 42);
      ctx.lineTo(158, 326);
      ctx.moveTo(642, 42);
      ctx.lineTo(642, 326);
      ctx.moveTo(158, 42);
      ctx.lineTo(642, 42);
      ctx.moveTo(0, 0);
      ctx.lineTo(158, 42);
      ctx.moveTo(W, 0);
      ctx.lineTo(642, 42);
      ctx.stroke();

      // 5. Warm Wooden Plank Floor (converging perspective)
      const floorGrad = ctx.createLinearGradient(0, 326, 0, H);
      floorGrad.addColorStop(0, "#3a2b26");
      floorGrad.addColorStop(0.5, "#4e392f");
      floorGrad.addColorStop(1, "#2d201c");
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.moveTo(0, 430);
      ctx.lineTo(158, 326);
      ctx.lineTo(642, 326);
      ctx.lineTo(W, 430);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Perspective wooden plank lines
      ctx.strokeStyle = "rgba(18, 12, 10, 0.36)";
      ctx.lineWidth = 1.4;
      for (let i = -3; i <= 11; i += 1) {
        const bx = 158 + (i / 8) * 484;
        const fx = 400 + (bx - 400) * 2.1;
        ctx.beginPath();
        ctx.moveTo(bx, 326);
        ctx.lineTo(fx, H);
        ctx.stroke();
      }
      // Baseboard trim
      ctx.fillStyle = "#262026";
      ctx.fillRect(158, 318, 484, 9);
      ctx.strokeStyle = "#12151f";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(158, 318, 484, 9);

      // 6. Center-Back 6-Pane Starry Window + Curtains
      const wx = 316;
      const wy = 78;
      const ww = 168;
      const wh = 152;

      ctx.save();
      ctx.beginPath();
      ctx.rect(wx, wy, ww, wh);
      ctx.clip();

      const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      skyGrad.addColorStop(0, "#101b36");
      skyGrad.addColorStop(0.65, "#233c66");
      skyGrad.addColorStop(1, "#375580");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Twinkling night stars
      const stars = [
        [338, 98, 1.4],
        [362, 114, 1.1],
        [388, 94, 1.5],
        [418, 108, 1.2],
        [462, 134, 1.3],
        [350, 148, 1.0],
        [412, 152, 1.2],
      ];
      stars.forEach(([sx, sy, sr], idx) => {
        const tw = 0.45 + 0.55 * Math.sin(S.time * 2.3 + idx * 1.9);
        ctx.fillStyle = `rgba(254, 249, 195, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      });

      // Crescent Moon
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(452, 106, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#18294c";
      ctx.beginPath();
      ctx.arc(447, 103, 11, 0, Math.PI * 2);
      ctx.fill();

      // Occasional Shooting Star
      if (S.shootingStar.active) {
        const p = S.shootingStar.t / 1.1;
        const sx = lerp(330, 465, p);
        const sy = lerp(92, 165, p);
        ctx.strokeStyle = `rgba(255,255,255,${(1 - p) * 0.85})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 22, sy - 11);
        ctx.stroke();
      }

      // Soft night treeline silhouette
      ctx.fillStyle = "#1a2b44";
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, wy + wh - 28);
      ctx.quadraticCurveTo(wx + 32, wy + wh - 46, wx + 66, wy + wh - 24);
      ctx.quadraticCurveTo(wx + 106, wy + wh - 44, wx + 138, wy + wh - 22);
      ctx.quadraticCurveTo(wx + 156, wy + wh - 34, wx + ww, wy + wh - 24);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Window panes & wood frame
      ctx.strokeStyle = "#141824";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.fillStyle = "#3e465c";
      ctx.fillRect(wx + ww / 2 - 4, wy, 8, wh);
      ctx.fillRect(wx, wy + wh / 3 - 2, ww, 5);
      ctx.fillRect(wx, wy + (wh * 2) / 3 - 2, ww, 5);
      ctx.fillRect(wx + ww / 4 - 2, wy, 4, wh);
      ctx.fillRect(wx + (ww * 3) / 4 - 2, wy, 4, wh);
      // Sill
      ctx.fillStyle = "#52586e";
      rrect(ctx, wx - 10, wy + wh - 2, ww + 20, 10, 3);
      ctx.fill();
      ctx.strokeStyle = "#141824";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Curtain rod & draped curtains
      ctx.fillStyle = "#4b3832";
      rrect(ctx, wx - 36, wy - 12, ww + 72, 6, 3);
      ctx.fill();
      ctx.stroke();

      const drawCurtain = (side) => {
        const cx = side < 0 ? wx - 28 : wx + ww - 8;
        ctx.fillStyle = "#50526a";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, wy - 8);
        ctx.lineTo(cx + 38, wy - 8);
        ctx.quadraticCurveTo(cx + (side < 0 ? 30 : 38), wy + 95, cx + (side < 0 ? 22 : 34), wy + 115);
        ctx.quadraticCurveTo(cx + 34, wy + 150, cx + 34, wy + 178);
        ctx.lineTo(cx + 2, wy + 178);
        ctx.quadraticCurveTo(cx + 8, wy + 115, cx, wy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      drawCurtain(-1);
      drawCurtain(1);

      // Soft Moonlight Shafts across floor
      ctx.save();
      const moonBeam = ctx.createLinearGradient(390, 230, 420, 435);
      moonBeam.addColorStop(0, "rgba(147, 197, 253, 0.13)");
      moonBeam.addColorStop(1, "rgba(147, 197, 253, 0)");
      ctx.fillStyle = moonBeam;
      ctx.beginPath();
      ctx.moveTo(336, 238);
      ctx.lineTo(466, 238);
      ctx.lineTo(525, 435);
      ctx.lineTo(310, 435);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 7. Left-Back Wall Shelf, Hanging Plant & Warm Fairy Lights
      // Shelf
      ctx.fillStyle = "#6b4c3b";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      rrect(ctx, 186, 152, 92, 9, 2);
      ctx.fill();
      ctx.stroke();
      // Books & mini clock on shelf
      const shelfBooks = [
        [204, 130, 9, 22, "#4b6584"],
        [214, 134, 8, 18, "#885454"],
        [223, 128, 9, 24, "#3b6e6c"],
      ];
      shelfBooks.forEach(([bx, by, bw, bh, c]) => {
        ctx.fillStyle = c;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
      });
      // Clock
      ctx.fillStyle = "#7c8ea6";
      ctx.beginPath();
      ctx.arc(246, 141, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(246, 141, 6, 0, Math.PI * 2);
      ctx.fill();

      // Left Wall Art & Corkboard
      ctx.fillStyle = "#22304a";
      ctx.strokeStyle = "#5c4234";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, 62);
      ctx.lineTo(74, 78);
      ctx.lineTo(74, 164);
      ctx.lineTo(22, 154);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Star inside frame
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.arc(48, 112, 3, 0, Math.PI * 2);
      ctx.fill();

      // Corkboard
      ctx.fillStyle = "#7d5c46";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(86, 128);
      ctx.lineTo(138, 138);
      ctx.lineTo(138, 212);
      ctx.lineTo(86, 204);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d9cbb8";
      ctx.fillRect(96, 146, 15, 16);
      ctx.fillRect(116, 154, 14, 18);

      // Fairy Lights Draping Upper-Left
      ctx.strokeStyle = "#1a1f2e";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(82, 92);
      ctx.quadraticCurveTo(135, 118, 178, 52);
      ctx.quadraticCurveTo(235, 86, 302, 58);
      ctx.quadraticCurveTo(318, 122, 308, 188);
      ctx.stroke();

      const bulbs = [
        [98, 96],
        [128, 102],
        [156, 84],
        [178, 54],
        [208, 68],
        [242, 74],
        [274, 68],
        [302, 60],
        [312, 105],
        [312, 150],
      ];
      bulbs.forEach(([bx, by], i) => {
        const tw = 0.65 + 0.35 * Math.sin(S.time * 2.6 + i * 1.3);
        const bg = ctx.createRadialGradient(bx, by, 1, bx, by, 14);
        bg.addColorStop(0, `rgba(253, 224, 71, ${(0.55 * tw).toFixed(2)})`);
        bg.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Hanging Potted Plant (top left)
      ctx.strokeStyle = "#47372e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(192, 42);
      ctx.lineTo(192, 96);
      ctx.stroke();
      ctx.fillStyle = "#8a5a44";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(192, 108, 14, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Trailing leaves
      ctx.fillStyle = "#3b6e4c";
      [
        [182, 104, 8, 5],
        [192, 98, 9, 6],
        [202, 105, 8, 5],
        [178, 118, 6, 4],
        [174, 132, 6, 4],
        [182, 145, 5, 4],
      ].forEach(([lx, ly, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // 8. Center-Right Wooden Nightstand (Headphones + Paper Plane)
      // Tiny trash bin left of nightstand
      ctx.fillStyle = "#4b4b58";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(400, 304);
      ctx.lineTo(426, 304);
      ctx.lineTo(422, 342);
      ctx.lineTo(404, 342);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nightstand body
      ctx.fillStyle = "#6e4e3a";
      rrect(ctx, 438, 266, 94, 82, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#453025";
      ctx.fillRect(444, 274, 82, 30);
      ctx.fillRect(444, 310, 82, 30);
      ctx.strokeRect(444, 274, 82, 30);
      ctx.strokeRect(444, 310, 82, 30);
      // Storage boxes on bottom shelf
      ctx.fillStyle = "#3f5b69";
      ctx.fillRect(450, 318, 28, 22);
      ctx.strokeRect(450, 318, 28, 22);
      ctx.fillStyle = "#6b5040";
      ctx.fillRect(484, 318, 34, 22);
      ctx.strokeRect(484, 318, 34, 22);
      // Small plant on nightstand top-right
      ctx.fillStyle = "#915d44";
      rrect(ctx, 496, 248, 22, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#467d54";
      ctx.beginPath();
      ctx.ellipse(502, 238, 5, 11, -0.35, 0, Math.PI * 2);
      ctx.ellipse(512, 238, 5, 11, 0.35, 0, Math.PI * 2);
      ctx.ellipse(507, 233, 5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Headphone wooden stand
      ctx.fillStyle = "#7a5842";
      ctx.fillRect(455, 262, 22, 4);
      ctx.fillRect(464, 232, 4, 30);
      if (S.headphonesOnStand) {
        ctx.strokeStyle = "#2b4d63";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(466, 244, 13, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#3d6a85";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 1.8;
        rrect(ctx, 450, 242, 7, 15, 3);
        ctx.fill();
        ctx.stroke();
        rrect(ctx, 475, 242, 7, 15, 3);
        ctx.fill();
        ctx.stroke();
      }

      // Paper plane resting on nightstand middle shelf
      if (S.planeOnStand) {
        ctx.fillStyle = "#dce3ec";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(516, 294);
        ctx.lineTo(486, 286);
        ctx.lineTo(494, 296);
        ctx.lineTo(482, 301);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 9. Right Wall Art & Tall Corner Plant
      ctx.fillStyle = "#25344f";
      ctx.strokeStyle = "#5c4234";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(702, 110);
      ctx.lineTo(762, 92);
      ctx.lineTo(762, 186);
      ctx.lineTo(702, 194);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tall leafy plant behind sofa
      ctx.fillStyle = "#356143";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      [
        [606, 226, 12, 34, -0.5],
        [626, 212, 13, 38, -0.15],
        [648, 224, 12, 34, 0.35],
      ].forEach(([px, py, rx, ry, rot]) => {
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // 10. Right Plush Sofa (Warm Taupe/Mauve)
      // Sofa floor shadow
      ctx.fillStyle = "rgba(8, 10, 18, 0.45)";
      ctx.beginPath();
      ctx.ellipse(675, 424, 125, 36, 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Backrest cushions
      const sofaGrad = ctx.createLinearGradient(560, 240, 795, 420);
      sofaGrad.addColorStop(0, "#8f6d5c");
      sofaGrad.addColorStop(0.55, "#6e514a");
      sofaGrad.addColorStop(1, "#4c383a");
      ctx.fillStyle = sofaGrad;
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.4;

      // Back sofa frame
      ctx.beginPath();
      ctx.moveTo(618, 260);
      ctx.quadraticCurveTo(680, 238, 725, 272);
      ctx.quadraticCurveTo(778, 265, 800, 305);
      ctx.lineTo(800, 428);
      ctx.lineTo(665, 462);
      ctx.lineTo(548, 378);
      ctx.lineTo(552, 296);
      ctx.quadraticCurveTo(568, 264, 618, 260);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sofa seat cushion plane
      ctx.fillStyle = "#7c5d51";
      ctx.beginPath();
      ctx.moveTo(570, 336);
      ctx.lineTo(695, 308);
      ctx.lineTo(786, 368);
      ctx.lineTo(676, 408);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Throw pillow (left side of sofa)
      ctx.fillStyle = "#a68065";
      ctx.beginPath();
      ctx.moveTo(598, 286);
      ctx.lineTo(656, 280);
      ctx.lineTo(654, 334);
      ctx.lineTo(596, 338);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Draped cozy blanket over front-right sofa seat
      ctx.fillStyle = "#b58f70";
      ctx.beginPath();
      ctx.moveTo(626, 360);
      ctx.quadraticCurveTo(678, 342, 732, 368);
      ctx.lineTo(705, 442);
      ctx.quadraticCurveTo(666, 446, 636, 424);
      ctx.lineTo(620, 396);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 11. Center Circular Woven Rug (Terracotta / Ochre Rings)
      ctx.save();
      ctx.translate(455, 412);
      ctx.fillStyle = "#8a5a42";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 124, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const rings = [
        [108, 40, "#b8825a"],
        [88, 32, "#7d4e38"],
        [66, 24, "#c9966b"],
        [40, 14, "#966144"],
      ];
      rings.forEach(([rx, ry, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(22, 24, 36, 0.35)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
      ctx.restore();

      // Cozy slippers near rug-right
      ctx.fillStyle = "#a88f79";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(575, 462, 16, 8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(602, 448, 16, 8, 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 12. Left Study Desk + Warm Lamp + Laptop + Coffee Mug
      // Warm amber lamp glow pool across left room
      const lampPulse = 0.26 + Math.sin(S.time * 2.2) * 0.02;
      const lampGlow = ctx.createRadialGradient(84, 218, 8, 128, 255, 195);
      lampGlow.addColorStop(0, `rgba(251, 191, 36, ${lampPulse.toFixed(3)})`);
      lampGlow.addColorStop(0.55, "rgba(251, 191, 36, 0.08)");
      lampGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(128, 255, 195, 0, Math.PI * 2);
      ctx.fill();

      // Desk wooden legs
      ctx.fillStyle = "#4d3529";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.2;
      ctx.fillRect(160, 355, 12, 145);
      ctx.strokeRect(160, 355, 12, 145);
      ctx.fillRect(245, 295, 10, 120);
      ctx.strokeRect(245, 295, 10, 120);

      // Angled Wooden Desktop
      const deskGrad = ctx.createLinearGradient(0, 260, 265, 360);
      deskGrad.addColorStop(0, "#75503b");
      deskGrad.addColorStop(0.5, "#9c6d4e");
      deskGrad.addColorStop(1, "#694735");
      ctx.fillStyle = deskGrad;
      ctx.beginPath();
      ctx.moveTo(0, 298);
      ctx.lineTo(138, 262);
      ctx.lineTo(270, 262);
      ctx.lineTo(175, 360);
      ctx.lineTo(0, 360);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Desk front thickness edge
      ctx.fillStyle = "#52382b";
      ctx.beginPath();
      ctx.moveTo(0, 360);
      ctx.lineTo(175, 360);
      ctx.lineTo(270, 262);
      ctx.lineTo(270, 276);
      ctx.lineTo(175, 375);
      ctx.lineTo(0, 375);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Architect Desk Lamp
      ctx.fillStyle = "#7a5743";
      ctx.beginPath();
      ctx.ellipse(48, 326, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#6e4e3a";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(46, 324);
      ctx.lineTo(22, 248);
      ctx.lineTo(68, 206);
      ctx.stroke();
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      ctx.fillStyle = "#8c6148";
      ctx.beginPath();
      ctx.moveTo(64, 202);
      ctx.lineTo(86, 198);
      ctx.lineTo(106, 224);
      ctx.lineTo(74, 236);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing bulb
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.ellipse(90, 228, 12, 6, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Notebook on desk
      ctx.fillStyle = "#78493d";
      ctx.beginPath();
      ctx.moveTo(68, 336);
      ctx.lineTo(116, 318);
      ctx.lineTo(138, 332);
      ctx.lineTo(90, 352);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing Silver Laptop on Desk
      const laptopGlow = ctx.createRadialGradient(168, 295, 5, 185, 295, 76);
      laptopGlow.addColorStop(
        0,
        S.sitDeskBlend > 0.3
          ? "rgba(56, 189, 248, 0.34)"
          : "rgba(147, 197, 253, 0.16)"
      );
      laptopGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = laptopGlow;
      ctx.beginPath();
      ctx.arc(185, 295, 76, 0, Math.PI * 2);
      ctx.fill();

      // Laptop base
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.moveTo(138, 312);
      ctx.lineTo(176, 298);
      ctx.lineTo(222, 314);
      ctx.lineTo(182, 332);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Laptop lid
      ctx.fillStyle = "#7c8da3";
      ctx.beginPath();
      ctx.moveTo(138, 312);
      ctx.lineTo(106, 260);
      ctx.lineTo(148, 250);
      ctx.lineTo(176, 298);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mini glowing logo on lid
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(138, 282, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Steaming Coffee Mug on Desk (only when not held!)
      if (S.mugOnDesk) {
        drawMug(178, 282, 1, 1);
      }
    };

    // Swivel Office Chair (drawn behind cat so cat sits *inside* it!)
    const drawOfficeChair = () => {
      ctx.save();
      ctx.translate(262, 376);
      ctx.rotate(S.chairTilt);

      // Floor shadow
      ctx.fillStyle = "rgba(8, 10, 18, 0.45)";
      ctx.beginPath();
      ctx.ellipse(-6, 56, 48, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.2;

      // Pedestal & rolling wheels
      ctx.fillStyle = "#2b2f3d";
      ctx.fillRect(-5, 12, 10, 34);
      ctx.strokeRect(-5, 12, 10, 34);
      [
        [-38, 52],
        [-14, 58],
        [18, 56],
        [36, 48],
      ].forEach(([wx, wy]) => {
        ctx.strokeStyle = "#2b2f3d";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 42);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.fillStyle = "#1e222e";
        ctx.strokeStyle = "#12151f";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(wx, wy + 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Seat cushion
      ctx.fillStyle = "#48444e";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-6, 8, 42, 14, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Backrest & Headrest
      ctx.fillStyle = "#5b555f";
      ctx.beginPath();
      ctx.moveTo(8, 6);
      ctx.quadraticCurveTo(22, -45, 24, -104);
      ctx.quadraticCurveTo(46, -106, 56, -94);
      ctx.quadraticCurveTo(54, -36, 36, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Headrest pillow
      ctx.fillStyle = "#524d57";
      rrect(ctx, 26, -138, 38, 22, 7);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const drawMug = (x, y, dir, sc) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.fillStyle = "#efe6d5";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 1.8;
      rrect(ctx, -10, -8, 20, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dir * 10, 1, 5.5, -Math.PI / 2, Math.PI / 2, dir < 0);
      ctx.stroke();
      ctx.fillStyle = "#7c4a2d";
      ctx.fillRect(-7, -5, 14, 4);
      ctx.restore();
    };

    // =========================================================
    // RENDER: 2.5D CEL-SHADED TEAL-HOODIE CAT
    // =========================================================
    const drawCat = () => {
      const sc = depthScale(S.y);
      const isWalking =
        S.phase === "walk_pickup" ||
        S.phase === "walk_spot" ||
        S.phase === "walk_putdown";
      const isJumping = S.phase === "jump_on" || S.phase === "jump_off";
      const isMoonwalking = S.phase === "doing" && S.activity === "moonwalk";
      const isVibing = S.phase === "doing" && S.activity === "music";
      const isGrinding = S.sitDeskBlend > 0.45;
      const isNapping = S.napBlend > 0.45;
      const isPushing = S.pushupBlend > 0.45;
      const isFainted = S.faintBlend > 0.45;
      const isWobbling = S.phase === "faint_wobble";
      const isRecovering = S.phase === "recover";

      // Dynamic contact shadow (shrinks & fades when jumping!)
      const shadowScale = Math.max(0.45, 1 - S.z / 95);
      ctx.fillStyle = `rgba(10, 12, 20, ${(0.44 * shadowScale).toFixed(2)})`;
      ctx.beginPath();
      const sRx =
        (isFainted ? 56 : isPushing ? 52 : isNapping ? 44 : 34) *
        sc *
        shadowScale;
      const sRy = (isFainted ? 13 : 9.5) * sc * shadowScale;
      ctx.ellipse(S.x, S.y + 4 * sc, sRx, sRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic Room-Aware Rim Light Color
      const rimColor =
        S.x < 300
          ? "rgba(251, 191, 36, 0.35)"
          : S.x < 520
            ? "rgba(147, 197, 253, 0.28)"
            : "rgba(253, 211, 173, 0.22)";

      ctx.save();
      ctx.translate(S.x, S.y - S.z);
      ctx.scale(sc * S.squashX, sc * S.squashY);

      // ---------------------------------------------------------
      // POSE 1: CURLED NAPPING ON SOFA
      // ---------------------------------------------------------
      if (isNapping) {
        const breathe = 1 + Math.sin(S.time * 2.1) * 0.028;
        ctx.translate(0, -18);
        ctx.scale(1, breathe);

        // Curled teal hoodie body
        ctx.fillStyle = "#3b6270";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(8, 0, 42, 22, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cel shadow on lower belly
        ctx.fillStyle = "rgba(20, 35, 46, 0.42)";
        ctx.beginPath();
        ctx.ellipse(10, 8, 36, 12, -0.06, 0, Math.PI);
        ctx.fill();

        // Fluffy wrapped tail
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 13;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(42, 4);
        ctx.quadraticCurveTo(58, -10, 34, -14);
        ctx.stroke();
        ctx.strokeStyle = "#c8b59f";
        ctx.lineWidth = 9;
        ctx.stroke();

        drawHead(-22, -6, -1, "sleep", 0, 0, rimColor);
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // POSE 2: PUSHUPS ON RUG
      // ---------------------------------------------------------
      if (isPushing) {
        const dip =
          S.phase === "doing" ? (Math.sin(S.time * 5.2) * 0.5 + 0.5) * 14 : 0;

        // Grounded paws & sneakers
        ctx.fillStyle = "#e8dfd1";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(-34, 0, 9, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#3b6270";
        ctx.beginPath();
        ctx.ellipse(42, 0, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Arm
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 13;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-32, -2);
        ctx.lineTo(-26, -26 + dip);
        ctx.stroke();
        ctx.strokeStyle = "#3b6270";
        ctx.lineWidth = 8.5;
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -28 + dip);
        ctx.fillStyle = "#3b6270";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.4;
        rrect(ctx, -32, -12, 68, 26, 13);
        ctx.fill();
        ctx.stroke();

        // Tail
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(36, 0);
        ctx.quadraticCurveTo(52, -12, 48, -24);
        ctx.stroke();
        ctx.strokeStyle = "#c8b59f";
        ctx.lineWidth = 7.5;
        ctx.stroke();

        drawHead(-44, -8, -1, "effort", 0, 0, rimColor);

        // Sweat drop
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(-18, -32);
        ctx.quadraticCurveTo(-12, -24, -18, -19);
        ctx.quadraticCurveTo(-24, -24, -18, -32);
        ctx.fill();
        ctx.restore();
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // POSE 3: FAINTED (BEHOSH ON FLOOR)
      // ---------------------------------------------------------
      if (isFainted) {
        ctx.save();
        ctx.translate(0, -10);
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.2;

        // Sprawled sneakers
        ctx.fillStyle = "#3b6270";
        ctx.beginPath();
        ctx.ellipse(48, 3, 11, 6, 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(42, 11, 11, 6, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Flat teal hoodie
        ctx.fillStyle = "#3b6270";
        rrect(ctx, -22, -12, 64, 28, 14);
        ctx.fill();
        ctx.stroke();

        // Limp paw
        ctx.fillStyle = "#e8dfd1";
        ctx.beginPath();
        ctx.ellipse(-4, 15, 9, 6, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        drawHead(-36, -4, -1, "fainted", 0, 0, rimColor);

        // Orbiting Dizzy Stars
        for (let i = 0; i < 3; i += 1) {
          const ang = S.time * 4.5 + (i * Math.PI * 2) / 3;
          const sx = -36 + Math.cos(ang) * 28;
          const sy = -42 + Math.sin(ang) * 9;
          ctx.fillStyle = i === 1 ? "#38bdf8" : "#fde047";
          ctx.font = "bold 16px sans-serif";
          ctx.fillText("✦", sx - 6, sy + 5);
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // POSE 4: UPRIGHT / WALKING / DESK / COFFEE / MUSIC / MOONWALK / WINDOW
      // ---------------------------------------------------------
      const stepSin = isWalking || isMoonwalking ? Math.sin(S.walkCycle) : 0;
      const stepCos = isWalking || isMoonwalking ? Math.cos(S.walkCycle) : 0;
      const bobY = isWalking
        ? -Math.abs(stepSin) * 6
        : isVibing
          ? -Math.abs(Math.sin(S.time * 6.4)) * 6.5
          : isMoonwalking
            ? -Math.abs(stepSin) * 2.5
            : Math.sin(S.time * 2.3) * 1.6;

      const rot = isWobbling
        ? Math.sin(S.time * 26) * 0.24
        : isRecovering
          ? Math.sin(S.time * 16) * 0.1 * (1 - S.phaseTime)
          : isVibing
            ? Math.sin(S.time * 3.2) * 0.06
            : isMoonwalking
              ? S.facing * 0.08
              : 0;

      ctx.rotate(rot);
      ctx.translate(0, bobY);

      const dir = S.facing;
      const backView = S.windowBlend > 0.5;

      // 1. Fluffy Tabby Tail with velocity lag
      const tailWag = Math.sin(S.time * (isVibing || isMoonwalking ? 5.2 : 2.3)) * 12;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-dir * 18, -22);
      ctx.bezierCurveTo(
        -dir * 42,
        -24 + tailWag * 0.4,
        -dir * 52,
        -48 + tailWag,
        -dir * 40,
        -62 + tailWag * 0.7
      );
      ctx.stroke();
      ctx.strokeStyle = "#c8b59f";
      ctx.lineWidth = 9.5;
      ctx.stroke();

      // 2. Legs & Teal Sneakers with White Soles
      const lFootX = isWalking || isMoonwalking ? stepSin * 14 : -12;
      const rFootX = isWalking || isMoonwalking ? -stepSin * 14 : 12;
      const lFootY = isWalking ? Math.min(0, stepCos * 6) : 0;
      const rFootY = isWalking ? Math.min(0, -stepCos * 6) : 0;

      const drawSneaker = (fx, fy, shade) => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.fillStyle = shade ? "#2b4752" : "#3b6270";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -5, 13, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Crisp white sole
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-10, -2, 20, 3.2);
        ctx.restore();
      };
      drawSneaker(lFootX, lFootY, true);
      drawSneaker(rFootX, rFootY, false);

      // 3. Oversized Slate-Teal Hoodie Torso (2-Tone Cel Shaded)
      const torsoTop = -62;
      ctx.fillStyle = "#3b6270";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-28, torsoTop + 24);
      ctx.quadraticCurveTo(-30, torsoTop, 0, torsoTop);
      ctx.quadraticCurveTo(30, torsoTop, 28, torsoTop + 24);
      ctx.quadraticCurveTo(31, -8, 0, -8);
      ctx.quadraticCurveTo(-31, -8, -28, torsoTop + 24);
      ctx.closePath();
      ctx.fill();

      // Cel-shaded shadow on side opposite to light
      ctx.fillStyle = "rgba(20, 35, 46, 0.36)";
      ctx.beginPath();
      ctx.moveTo(4, torsoTop + 2);
      ctx.quadraticCurveTo(28, torsoTop + 4, 28, torsoTop + 26);
      ctx.quadraticCurveTo(29, -8, 2, -8);
      ctx.closePath();
      ctx.fill();

      // Re-stroke crisp dark ink outline
      ctx.beginPath();
      ctx.moveTo(-28, torsoTop + 24);
      ctx.quadraticCurveTo(-30, torsoTop, 0, torsoTop);
      ctx.quadraticCurveTo(30, torsoTop, 28, torsoTop + 24);
      ctx.quadraticCurveTo(31, -8, 0, -8);
      ctx.quadraticCurveTo(-31, -8, -28, torsoTop + 24);
      ctx.closePath();
      ctx.stroke();

      // Subtle rim highlight
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-4, torsoTop + 14, 20, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();

      // Hoodie collar & pocket/drawstrings
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2;
      if (!backView) {
        ctx.fillStyle = "#2b4954";
        rrect(ctx, -14, -29, 28, 14, 5);
        ctx.fill();
        ctx.stroke();
        // Drawstrings
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-7, torsoTop + 8);
        ctx.lineTo(-7, torsoTop + 24);
        ctx.moveTo(7, torsoTop + 8);
        ctx.lineTo(7, torsoTop + 24);
        ctx.stroke();
      } else {
        // Folded hood on back
        ctx.fillStyle = "#2c4b57";
        rrect(ctx, -20, torsoTop + 3, 40, 18, 8);
        ctx.fill();
        ctx.stroke();
      }

      // 4. Paws & Held Props
      const swing = isWalking ? stepSin * 9 : 0;
      const reach = S.reachAmt * 18;
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.2;

      if (backView) {
        ctx.fillStyle = "#e8dfd1";
        ctx.beginPath();
        ctx.arc(-26, -86, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(26, -86, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isGrinding) {
        const t1 = Math.sin(S.time * 24) * 4;
        const t2 = Math.sin(S.time * 24 + Math.PI) * 4;
        ctx.fillStyle = "#e8dfd1";
        ctx.beginPath();
        ctx.arc(-34, -46 + t1, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-22, -42 + t2, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Back paw
        ctx.fillStyle = "#d4c3ad";
        ctx.beginPath();
        ctx.arc(-dir * (24 - swing * 0.4), -34, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Front paw
        let pawX = dir * (24 + swing * 0.4 + reach);
        let pawY = -34 - S.sipLift * 20;

        if (S.phase === "doing" && S.activity === "plane" && !S.plane.active) {
          pawX = dir * 16;
          pawY = -54;
        }

        if (S.heldMug) {
          drawMug(pawX + dir * 10, pawY - 4, dir, 0.9);
        }
        if (S.heldPlane && !S.plane.active) {
          ctx.save();
          ctx.translate(pawX + dir * 8, pawY - 6);
          ctx.fillStyle = "#e2e8f0";
          ctx.beginPath();
          ctx.moveTo(18, -4);
          ctx.lineTo(-10, -10);
          ctx.lineTo(-4, -2);
          ctx.lineTo(-10, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = "#e8dfd1";
        ctx.beginPath();
        ctx.arc(pawX, pawY, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 5. Head with Eye Tracking
      let lookX = dir * 3.5;
      let lookY = 0;
      if (S.plane.active) {
        lookX = clamp((S.plane.x - S.x) * 0.025, -5, 6);
        lookY = clamp((S.plane.y - (S.y - 80)) * 0.02, -4, 2);
      } else if (isGrinding) {
        lookX = -5;
        lookY = 2.5;
      }

      let expr = "normal";
      if (isWobbling || isRecovering) expr = "dizzy";
      else if (S.sipLift > 0.5 || isVibing) expr = "happy";
      else if (isMoonwalking || S.hatScale > 0.4) expr = "cool";
      else if (backView) expr = "back";
      else if (isJumping) expr = "happy";

      drawHead(0, torsoTop - 24, dir, expr, lookX, lookY, rimColor);

      ctx.restore();
    };

    const drawHead = (hx, hy, dir, expr, lookX, lookY, rimColor) => {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.4;

      // Ears with independent twitch
      const drawEar = (side) => {
        ctx.save();
        ctx.translate(side * 22, -18);
        ctx.rotate(side === 1 ? S.earTwitch * 0.24 : 0);
        ctx.fillStyle = "#c8b59f";
        ctx.beginPath();
        ctx.moveTo(-side * 10, 4);
        ctx.quadraticCurveTo(side * 4, -24, side * 10, -18);
        ctx.quadraticCurveTo(side * 15, -4, side * 8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (expr !== "back") {
          ctx.fillStyle = "#d99ea5";
          ctx.beginPath();
          ctx.moveTo(-side * 4, 2);
          ctx.lineTo(side * 6, -12);
          ctx.lineTo(side * 7, 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawEar(-1);
      drawEar(1);

      // Chubby Round Cat Head (matching Nano Banana tabby proportions)
      ctx.fillStyle = "#c8b59f";
      ctx.beginPath();
      ctx.ellipse(0, 0, 35, 29, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cream lower muzzle/cheeks
      if (expr !== "back") {
        ctx.fillStyle = "#ebe2d4";
        ctx.beginPath();
        ctx.ellipse(0, 9, 24, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cel-shaded head outline
      ctx.beginPath();
      ctx.ellipse(0, 0, 35, 29, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle rim highlight
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-4, -2, 31, Math.PI * 1.05, Math.PI * 1.5);
      ctx.stroke();

      // Forehead tabby stripes
      ctx.strokeStyle = "#8a735c";
      ctx.lineWidth = 2.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-7, -26);
      ctx.lineTo(-5.5, -18);
      ctx.moveTo(0, -27.5);
      ctx.lineTo(0, -17);
      ctx.moveTo(7, -26);
      ctx.lineTo(5.5, -18);
      ctx.stroke();

      if (expr === "back") {
        ctx.restore();
        return;
      }

      // Rosy cheeks
      ctx.fillStyle = "rgba(235, 134, 146, 0.36)";
      ctx.beginPath();
      ctx.ellipse(-20, 8, 6.2, 3.4, 0, 0, Math.PI * 2);
      ctx.ellipse(20, 8, 6.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      const blinking = S.blinkProg > 0.25 && S.blinkProg < 1.75;
      ctx.strokeStyle = "#161824";
      if (expr === "fainted") {
        ctx.lineWidth = 2.8;
        [-13, 13].forEach((ex) => {
          ctx.beginPath();
          ctx.moveTo(ex - 5, -5);
          ctx.lineTo(ex + 5, 5);
          ctx.moveTo(ex + 5, -5);
          ctx.lineTo(ex - 5, 5);
          ctx.stroke();
        });
      } else if (expr === "dizzy") {
        ctx.lineWidth = 2.6;
        [-13, 13].forEach((ex) => {
          ctx.save();
          ctx.translate(ex, 0);
          ctx.rotate(S.time * 11);
          ctx.beginPath();
          ctx.arc(0, 0, 6.5, 0, Math.PI * 1.5);
          ctx.stroke();
          ctx.restore();
        });
      } else if (expr === "sleep") {
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(-13, 1, 6, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(13, 1, 6, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        // Tiny sleep bubble
        const br = 4 + (Math.sin(S.time * 2.1) * 0.5 + 0.5) * 4.5;
        ctx.fillStyle = "rgba(186, 230, 253, 0.65)";
        ctx.beginPath();
        ctx.arc(5, 9, br, 0, Math.PI * 2);
        ctx.fill();
      } else if (expr === "effort") {
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-17, -4);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-17, 4);
        ctx.moveTo(17, -4);
        ctx.lineTo(9, 0);
        ctx.lineTo(17, 4);
        ctx.stroke();
      } else if (expr === "happy") {
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(-13, 2, 6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(13, 2, 6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (expr === "cool") {
        ctx.fillStyle = "#0b0f1a";
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.8;
        rrect(ctx, -24, -7, 20, 12, 3.5);
        ctx.fill();
        ctx.stroke();
        rrect(ctx, 4, -7, 20, 12, 3.5);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.lineTo(4, -2);
        ctx.stroke();
      } else if (blinking) {
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-8, 0);
        ctx.moveTo(8, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
      } else {
        [-13, 13].forEach((ex) => {
          ctx.fillStyle = "#161824";
          ctx.beginPath();
          ctx.ellipse(ex + lookX * 0.45, -1 + lookY * 0.45, 6, 6.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - 2 + lookX * 0.45, -3.5 + lookY * 0.45, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + 2 + lookX * 0.45, 2 + lookY * 0.45, 1, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Nose & :3 Smile
      ctx.fillStyle = "#d98892";
      ctx.beginPath();
      ctx.moveTo(-3.2, 5);
      ctx.lineTo(3.2, 5);
      ctx.lineTo(0, 8.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      if (expr === "fainted" || expr === "dizzy") {
        ctx.arc(0, 14, 4, 0, Math.PI * 2);
      } else {
        ctx.moveTo(-7, 11);
        ctx.quadraticCurveTo(-3.5, 15, 0, 10.5);
        ctx.quadraticCurveTo(3.5, 15, 7, 11);
      }
      ctx.stroke();

      // Over-ear Headphones when worn
      if (S.wearingHeadphones) {
        ctx.strokeStyle = "#2b4d63";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, -2, 36, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        ctx.fillStyle = "#3d6a85";
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 2.2;
        rrect(ctx, -41, -10, 10, 20, 4.5);
        ctx.fill();
        ctx.stroke();
        rrect(ctx, 31, -10, 10, 20, 4.5);
        ctx.fill();
        ctx.stroke();
      }

      // MJ Fedora Hat (Moonwalk)
      if (S.hatScale > 0.05) {
        ctx.save();
        ctx.translate(0, -27);
        ctx.rotate(-dir * 0.14);
        ctx.scale(S.hatScale, S.hatScale);
        ctx.fillStyle = "#1c2233";
        ctx.strokeStyle = "#0d1018";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 6, 35, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-20, 6);
        ctx.lineTo(-14, -14);
        ctx.quadraticCurveTo(0, -19, 14, -14);
        ctx.lineTo(20, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-17.5, -1, 35, 4.5);
        ctx.restore();
      }

      ctx.restore();
    };

    // Foreground elements (bottom-left potted plant + vignette for true 2.5D depth)
    const drawForegroundAndParticles = () => {
      // Dust motes
      S.dust.forEach((m) => {
        ctx.fillStyle = `rgba(255, 250, 235, ${m.a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Coffee steam
      S.steam.forEach((p) => {
        const a = Math.sin((p.t / 1.45) * Math.PI) * 0.5;
        ctx.fillStyle = `rgba(241, 245, 249, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 + p.t * 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Zzz bubbles
      S.zzz.forEach((p) => {
        const a = Math.sin((p.t / 2.2) * Math.PI) * 0.9;
        ctx.fillStyle = `rgba(254, 243, 199, ${a.toFixed(2)})`;
        ctx.font = `700 ${Math.round(p.size)}px monospace`;
        ctx.fillText("Z", p.x, p.y);
      });

      // Music notes
      S.notes.forEach((p) => {
        const a = Math.sin((p.t / 1.7) * Math.PI) * 0.9;
        ctx.fillStyle = `rgba(56, 189, 248, ${a.toFixed(2)})`;
        ctx.font = "700 17px sans-serif";
        ctx.fillText(p.ch, p.x, p.y);
      });

      // Flying Paper Plane
      if (S.plane.active) {
        const ang = Math.atan2(S.plane.vy, S.plane.vx);
        ctx.save();
        ctx.translate(S.plane.x, S.plane.y);
        ctx.rotate(ang);
        ctx.strokeStyle = "#161824";
        ctx.lineWidth = 1.6;
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-12, -8);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-11, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Foreground bottom-left potted plant (adds crisp 2.5D depth framing)
      ctx.fillStyle = "#2d5c42";
      ctx.strokeStyle = "#161824";
      ctx.lineWidth = 2.4;
      [
        [24, 456, 14, 34, -0.55],
        [52, 444, 15, 38, -0.15],
        [78, 460, 14, 34, 0.45],
      ].forEach(([lx, ly, rx, ry, rot]) => {
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Subtle cinema vignette matching PEAK dark glass cards
      const vig = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 490);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(4,6,14,0.34)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    };

    let rafId = 0;
        let isVisible = true;
    let isInView = true;

    let lastTs = performance.now();

    const frame = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      update(dt);

      ctx.save();
      ctx.scale(canvas.width / W, canvas.height / H);
      drawRoomBack();
      drawOfficeChair();
      drawCat();
      drawForegroundAndParticles();
      ctx.restore();

      if (isVisible && isInView) {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = 0;
      }
    };

    rafId = requestAnimationFrame(frame);

        const startLoop = () => {
      if (!rafId && isVisible && isInView) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) startLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const io = new IntersectionObserver(
      ([entry]) => {
        isInView = Boolean(entry?.isIntersecting);
        if (isInView) startLoop();
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    startLoop();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };

  }, []);

  const handleTap = () => {
    onVibrate?.();
    const now = Date.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 1400), now];
    tapTimesRef.current = recent;

    if (recent.length >= 4) {
      tapTimesRef.current = [];
      stateRef.current?.triggerFaint();
      return;
    }

    stateRef.current?.triggerNext();
  };

  return (
    <div
      onClick={handleTap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleTap();
      }}
      aria-label="PEAK Buddy Room"
      className="soothe-enter glass-card relative rounded-[26px] overflow-hidden select-none cursor-pointer active:scale-[0.99] transition-transform"
      style={{
        borderColor: "rgba(129, 140, 248, 0.22)",
      }}
    >
      <canvas ref={canvasRef} className="w-full aspect-[16/10] block" />
      <div
        className="pointer-events-none absolute inset-0 rounded-[26px]"
        style={{
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)",
        }}
      />
    </div>
  );
}
