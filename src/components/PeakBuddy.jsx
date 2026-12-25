import { useEffect, useRef } from "react";

const W = 360;
const H = 225;
const FLOOR_Y = 166;
const DESK_STOP_X = 98;
const DESK_SIT_X = 76;
const RUG_CENTER_X = 182;
const WINDOW_X = 174;
const STAND_X = 248;
const BEANBAG_X = 302;

const ACTIVITIES = [
  "coffee",
  "grind",
  "moonwalk",
  "music",
  "nap",
  "plane",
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

export default function PeakBuddy({ onVibrate }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const tapTimesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const hour = new Date().getHours();
    const isNight = hour >= 19 || hour < 6;

    const bag = shuffledBag();
    const firstAct = bag.shift();

    // Persistent animated world state (zero React re-renders per frame)
    const S = {
      time: 0,
      isNight,
      bag,
      activity: firstAct,
      nextActivity: null,
      phase: "walk_spot",
      phaseTime: 0,
      doDuration: randomDuration(),

      // Cat kinematics
      x: RUG_CENTER_X,
      y: 186,
      targetX: RUG_CENTER_X,
      targetY: 186,
      facing: 1,
      walkCycle: 0,
      walkSpeed: 64,

      // Smooth pose blends (0..1)
      sitBlend: 0,
      napBlend: 0,
      pushupBlend: 0,
      windowBlend: 0,
      faintBlend: 0,
      sipLift: 0,
      laptopOpen: 0,
      hatScale: 0,
      reachAmt: 0,
      hurry: 1,

      // World props
      mugOnDesk: true,
      heldMug: false,
      headphonesOnStand: true,
      wearingHeadphones: false,

      // Paper plane state
      plane: { active: false, t: 0, cooldown: 0.6 },

      // Natural micro-animations
      blinkTimer: 2.2,
      blinkProg: 0,
      earTwitchTimer: 3.5,
      earTwitch: 0,
      steamParticles: [],
      zzzParticles: [],
      noteParticles: [],
      dustMotes: Array.from({ length: 14 }, () => ({
        x: 60 + Math.random() * 240,
        y: 30 + Math.random() * 145,
        r: 0.7 + Math.random() * 1.1,
        vx: 2 + Math.random() * 4,
        vy: -1.5 + Math.random() * 3,
        a: 0.12 + Math.random() * 0.25,
      })),
    };

    const pickNext = () => {
      if (S.bag.length === 0) S.bag = shuffledBag(S.activity);
      return S.bag.shift();
    };

    const getSpotFor = (act) => {
      switch (act) {
        case "coffee":
          return { x: 158, y: 188 };
        case "grind":
          return { x: DESK_SIT_X, y: 183 };
        case "nap":
          return { x: BEANBAG_X, y: 182 };
        case "moonwalk":
          return { x: 224, y: 190 };
        case "music":
          return { x: 196, y: 188 };
        case "plane":
          return { x: 132, y: 189 };
        case "pushups":
          return { x: RUG_CENTER_X, y: 191 };
        case "window":
          return { x: WINDOW_X, y: 169 };
        default:
          return { x: RUG_CENTER_X, y: 188 };
      }
    };

    const routeToActivity = (act) => {
      S.activity = act;
      S.nextActivity = null;
      S.doDuration = randomDuration();
      S.plane.active = false;
      S.plane.cooldown = 0.5;

      if (act === "coffee" && S.mugOnDesk && !S.heldMug) {
        S.phase = "walk_pickup";
        S.targetX = DESK_STOP_X;
        S.targetY = 183;
      } else if (act === "music" && S.headphonesOnStand && !S.wearingHeadphones) {
        S.phase = "walk_pickup";
        S.targetX = STAND_X;
        S.targetY = 184;
      } else {
        const spot = getSpotFor(act);
        S.phase = "walk_spot";
        S.targetX = spot.x;
        S.targetY = spot.y;
      }
      S.phaseTime = 0;
    };

    const beginCleanupToNext = () => {
      S.nextActivity = pickNext();
      S.phaseTime = 0;

      if (S.heldMug) {
        S.phase = "walk_putdown";
        S.targetX = DESK_STOP_X;
        S.targetY = 183;
        return;
      }
      if (S.wearingHeadphones) {
        S.phase = "walk_putdown";
        S.targetX = STAND_X;
        S.targetY = 184;
        return;
      }
      if (
        S.activity === "nap" ||
        S.activity === "pushups" ||
        S.activity === "grind" ||
        S.activity === "window" ||
        S.activity === "moonwalk"
      ) {
        S.phase = "exit_pose";
        return;
      }
      routeToActivity(S.nextActivity);
    };

    // Start smoothly into initial activity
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
          S.hurry = 1.25;
          beginCleanupToNext();
        } else {
          // Already walking/putting down: cute little speed boost
          S.hurry = 1.55;
        }
      },
      triggerFaint: () => {
        if (S.phase === "fainted") {
          S.phaseTime = Math.min(S.phaseTime, 0.8);
          return;
        }
        // Safely return any held prop to its furniture home so nothing disappears
        if (S.heldMug) {
          S.heldMug = false;
          S.mugOnDesk = true;
        }
        if (S.wearingHeadphones) {
          S.wearingHeadphones = false;
          S.headphonesOnStand = true;
        }
        S.plane.active = false;
        S.phase = "faint_wobble";
        S.phaseTime = 0;
        S.hurry = 1;
      },
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // =========================================================
    // UPDATE SIMULATION (Continuous State Machine)
    // =========================================================
    const moveTowardTarget = (dt) => {
      const dx = S.targetX - S.x;
      const dy = S.targetY - S.y;
      const dist = Math.hypot(dx, dy);
      const speed = S.walkSpeed * S.hurry;
      if (Math.abs(dx) > 1.5) S.facing = dx > 0 ? 1 : -1;

      if (dist <= speed * dt + 0.8) {
        S.x = S.targetX;
        S.y = S.targetY;
        return true;
      }
      S.x += (dx / dist) * speed * dt;
      S.y += (dy / dist) * speed * dt;
      S.walkCycle += dt * 9.5 * S.hurry;
      return false;
    };

    const update = (dt) => {
      S.time += dt;
      S.phaseTime += dt;

      // Natural blinking
      S.blinkTimer -= dt;
      if (S.blinkTimer <= 0) {
        S.blinkProg += dt * 11;
        if (S.blinkProg >= 2) {
          S.blinkProg = 0;
          S.blinkTimer = 2.4 + Math.random() * 3.4;
        }
      }

      // Independent ear twitch
      S.earTwitchTimer -= dt;
      if (S.earTwitchTimer <= 0) {
        S.earTwitch = Math.sin(-S.earTwitchTimer * 28) * Math.exp(S.earTwitchTimer * 5);
        if (S.earTwitchTimer < -0.35) {
          S.earTwitch = 0;
          S.earTwitchTimer = 2.8 + Math.random() * 4.5;
        }
      }

      // Dust motes drifting in light beam
      S.dustMotes.forEach((m) => {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > 330) m.x = 40;
        if (m.y < 20) m.y = 165;
        if (m.y > 170) m.y = 25;
      });

      // Target blend defaults
      let wantSit = 0;
      let wantNap = 0;
      let wantPushup = 0;
      let wantWindow = 0;
      let wantFaint = 0;
      let wantLaptop = 0;
      let wantHat = 0;
      let wantSip = 0;
      let wantReach = 0;

      // State Machine
      switch (S.phase) {
        case "walk_pickup": {
          const arrived = moveTowardTarget(dt);
          if (arrived) {
            S.facing = S.activity === "coffee" ? -1 : 1;
            S.phase = "pickup";
            S.phaseTime = 0;
          }
          break;
        }

        case "pickup": {
          wantReach = Math.sin(Math.min(1, S.phaseTime / 0.55) * Math.PI);
          if (S.phaseTime >= 0.28) {
            if (S.activity === "coffee" && S.mugOnDesk) {
              S.mugOnDesk = false;
              S.heldMug = true;
            }
            if (S.activity === "music" && S.headphonesOnStand) {
              S.headphonesOnStand = false;
              S.wearingHeadphones = true;
            }
          }
          if (S.phaseTime >= 0.58) {
            const spot = getSpotFor(S.activity);
            S.phase = "walk_spot";
            S.targetX = spot.x;
            S.targetY = spot.y;
            S.phaseTime = 0;
          }
          break;
        }

        case "walk_spot": {
          const arrived = moveTowardTarget(dt);
          if (arrived) {
            S.hurry = 1;
            S.phase = "enter_pose";
            S.phaseTime = 0;
            if (S.activity === "grind") S.facing = -1;
            else if (S.activity === "plane") S.facing = 1;
            else if (S.activity === "moonwalk") S.facing = 1;
            else if (S.activity === "nap") S.facing = -1;
          }
          break;
        }

        case "enter_pose": {
          if (S.activity === "grind") {
            wantSit = 1;
            wantLaptop = 1;
          } else if (S.activity === "nap") {
            wantNap = 1;
          } else if (S.activity === "pushups") {
            wantPushup = 1;
          } else if (S.activity === "window") {
            wantWindow = 1;
          } else if (S.activity === "moonwalk") {
            wantHat = 1;
          }
          if (S.phaseTime >= 0.55) {
            S.phase = "doing";
            S.phaseTime = 0;
          }
          break;
        }

        case "doing": {
          if (S.activity === "coffee") {
            const cycle = S.phaseTime % 4.4;
            wantSip = cycle > 1.2 && cycle < 2.8 ? 1 : 0;
            S.facing = 1;
          } else if (S.activity === "grind") {
            wantSit = 1;
            wantLaptop = 1;
            S.facing = -1;
          } else if (S.activity === "nap") {
            wantNap = 1;
            S.facing = -1;
            if (Math.random() < dt * 0.75) {
              S.zzzParticles.push({
                x: S.x - 10 + Math.random() * 6,
                y: S.y - 24,
                t: 0,
                size: 8 + Math.random() * 4,
              });
            }
          } else if (S.activity === "pushups") {
            wantPushup = 1;
            S.facing = -1;
          } else if (S.activity === "window") {
            wantWindow = 1;
          } else if (S.activity === "moonwalk") {
            wantHat = 1;
            // Smooth figure-8 / back-and-forth authentic moonwalk glide
            const seg = S.phaseTime % 6.0;
            if (seg < 2.8) {
              // Facing RIGHT, sliding smoothly LEFT
              S.facing = 1;
              const p = seg / 2.8;
              S.x = lerp(224, 134, p);
              S.walkCycle += dt * 7.2;
            } else if (seg < 3.2) {
              // Pose pause
              S.facing = -1;
            } else if (seg < 5.7) {
              // Facing LEFT, sliding smoothly RIGHT
              S.facing = -1;
              const p = (seg - 3.2) / 2.5;
              S.x = lerp(134, 224, p);
              S.walkCycle += dt * 7.2;
            } else {
              S.facing = 1;
            }
            if (Math.random() < dt * 1.1) {
              S.noteParticles.push({
                x: S.x + (Math.random() - 0.5) * 32,
                y: S.y - 46,
                t: 0,
                ch: Math.random() > 0.5 ? "♪" : "♫",
              });
            }
          } else if (S.activity === "music") {
            S.facing = Math.sin(S.phaseTime * 0.6) > -0.2 ? 1 : -1;
            if (Math.random() < dt * 1.3) {
              S.noteParticles.push({
                x: S.x + (Math.random() - 0.5) * 36,
                y: S.y - 48,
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
              }
            } else {
              S.plane.t += dt;
              if (S.plane.t >= 3.2) {
                S.plane.active = false;
                S.plane.cooldown = 1.6;
              }
            }
          }

          if (S.phaseTime >= S.doDuration) {
            beginCleanupToNext();
          }
          break;
        }

        case "walk_putdown": {
          const arrived = moveTowardTarget(dt);
          if (arrived) {
            S.facing = S.heldMug ? -1 : 1;
            S.phase = "putdown";
            S.phaseTime = 0;
          }
          break;
        }

        case "putdown": {
          wantReach = Math.sin(Math.min(1, S.phaseTime / 0.5) * Math.PI);
          if (S.phaseTime >= 0.25) {
            if (S.heldMug) {
              S.heldMug = false;
              S.mugOnDesk = true;
            }
            if (S.wearingHeadphones) {
              S.wearingHeadphones = false;
              S.headphonesOnStand = true;
            }
          }
          if (S.phaseTime >= 0.52) {
            routeToActivity(S.nextActivity || pickNext());
          }
          break;
        }

        case "exit_pose": {
          if (S.phaseTime >= 0.55) {
            routeToActivity(S.nextActivity || pickNext());
          }
          break;
        }

        case "faint_wobble": {
          if (S.phaseTime >= 0.8) {
            S.phase = "fainted";
            S.phaseTime = 0;
          }
          break;
        }

        case "fainted": {
          wantFaint = 1;
          // Gently pull toward center floor if fainted on edge
          S.y = lerp(S.y, 190, dt * 3);
          S.x = clamp(S.x, 108, 268);
          if (S.phaseTime >= 3.8) {
            S.phase = "recover";
            S.phaseTime = 0;
          }
          break;
        }

        case "recover": {
          if (S.phaseTime >= 1.05) {
            routeToActivity(pickNext());
          }
          break;
        }

        default:
          break;
      }

      // Smooth blend interpolation (creates fluid continuous motion)
      const k = dt * 7.5;
      S.sitBlend = lerp(S.sitBlend, wantSit, k);
      S.napBlend = lerp(S.napBlend, wantNap, dt * 5.2);
      S.pushupBlend = lerp(S.pushupBlend, wantPushup, dt * 6.5);
      S.windowBlend = lerp(S.windowBlend, wantWindow, dt * 6.5);
      S.faintBlend = lerp(S.faintBlend, wantFaint, dt * 8.5);
      S.laptopOpen = lerp(S.laptopOpen, wantLaptop, dt * 6);
      S.hatScale = lerp(S.hatScale, wantHat, dt * 9);
      S.sipLift = lerp(S.sipLift, wantSip, dt * 6);
      S.reachAmt = lerp(S.reachAmt, wantReach, dt * 12);

      // Mug steam particles (either on desk or held in paw)
      if (Math.random() < dt * 2.2) {
        const mx = S.heldMug ? S.x + S.facing * 15 : 88;
        const my = S.heldMug ? S.y - 29 - S.sipLift * 8 : 126;
        S.steamParticles.push({
          x: mx + (Math.random() - 0.5) * 4,
          y: my,
          t: 0,
        });
      }

      // Update floating particles
      S.steamParticles = S.steamParticles.filter((p) => {
        p.t += dt;
        p.y -= dt * 12;
        p.x += Math.sin(p.t * 4) * dt * 4;
        return p.t < 1.5;
      });
      S.zzzParticles = S.zzzParticles.filter((p) => {
        p.t += dt;
        p.y -= dt * 14;
        p.x += dt * 6;
        return p.t < 2.2;
      });
      S.noteParticles = S.noteParticles.filter((p) => {
        p.t += dt;
        p.y -= dt * 18;
        p.x += Math.sin(p.t * 5) * dt * 8;
        return p.t < 1.8;
      });
    };

    // =========================================================
    // RENDER COZY 2.5D LO-FI ROOM & CAT
    // =========================================================
    const drawRoom = () => {
      // 1. Deep Atmospheric Wall
      const wallGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      if (S.isNight) {
        wallGrad.addColorStop(0, "#0b0e18");
        wallGrad.addColorStop(1, "#141928");
      } else {
        wallGrad.addColorStop(0, "#121826");
        wallGrad.addColorStop(1, "#1b2234");
      }
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, FLOOR_Y);

      // Subtle vertical wallpaper/panel texture
      ctx.strokeStyle = "rgba(255,255,255,0.02)";
      ctx.lineWidth = 1;
      for (let x = 24; x < W; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, FLOOR_Y);
        ctx.stroke();
      }

      // 2. Floor with warm-dark wood perspective
      const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
      floorGrad.addColorStop(0, "#171a24");
      floorGrad.addColorStop(1, "#0b0d13");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

      // Baseboard trim
      ctx.fillStyle = "#1f2433";
      ctx.fillRect(0, FLOOR_Y - 5, W, 6);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(0, FLOOR_Y - 5, W, 1);

      // 3. Large Recessed Window (Center)
      const wx = 118;
      const wy = 24;
      const ww = 112;
      const wh = 94;

      // Sky inside window
      ctx.save();
      rrect(ctx, wx, wy, ww, wh, 8);
      ctx.clip();

      const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (S.isNight) {
        skyGrad.addColorStop(0, "#070b1a");
        skyGrad.addColorStop(0.65, "#171e3f");
        skyGrad.addColorStop(1, "#2a274d");
      } else {
        skyGrad.addColorStop(0, "#1e4b7a");
        skyGrad.addColorStop(0.6, "#4d8ec2");
        skyGrad.addColorStop(1, "#f0b98d");
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, wy, ww, wh);

      if (S.isNight) {
        // Twinkling stars
        const stars = [
          [134, 40, 1.1],
          [156, 34, 0.9],
          [178, 48, 1.2],
          [142, 62, 0.8],
          [214, 58, 1.0],
          [194, 34, 0.8],
        ];
        stars.forEach(([sx, sy, sr], idx) => {
          const tw = 0.45 + 0.55 * Math.sin(S.time * 2.2 + idx * 1.7);
          ctx.fillStyle = `rgba(255,255,255,${tw.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        });
        // Soft Glowing Crescent Moon
        const moonGlow = ctx.createRadialGradient(204, 44, 2, 204, 44, 22);
        moonGlow.addColorStop(0, "rgba(254, 243, 199, 0.35)");
        moonGlow.addColorStop(1, "rgba(254, 243, 199, 0)");
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(204, 44, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(204, 44, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#101733";
        ctx.beginPath();
        ctx.arc(207.5, 41.5, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Soft drifting clouds
        const cx1 = wx + ((S.time * 4.5) % (ww + 50)) - 25;
        const cx2 = wx + ((S.time * 3.1 + 58) % (ww + 50)) - 25;
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.beginPath();
        ctx.ellipse(cx1, wy + 34, 18, 6, 0, 0, Math.PI * 2);
        ctx.ellipse(cx1 + 10, wy + 31, 12, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx2, wy + 52, 15, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant soft city skyline silhouette
      ctx.fillStyle = S.isNight ? "#0d1226" : "rgba(20, 30, 50, 0.55)";
      const bldgs = [
        [120, 92, 16, 28],
        [138, 84, 14, 36],
        [154, 96, 18, 24],
        [176, 86, 16, 34],
        [194, 90, 20, 30],
        [216, 80, 16, 40],
      ];
      bldgs.forEach(([bx, by, bw, bh]) => ctx.fillRect(bx, by, bw, bh));

      // Tiny warm distant apartment lights at night
      if (S.isNight) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.5)";
        ctx.fillRect(142, 92, 2.5, 2.5);
        ctx.fillRect(146, 98, 2.5, 2.5);
        ctx.fillRect(182, 94, 2.5, 2.5);
        ctx.fillRect(202, 97, 2.5, 2.5);
        ctx.fillRect(220, 88, 2.5, 2.5);
      }
      ctx.restore();

      // Window Mullions & Frame
      ctx.strokeStyle = "#262d42";
      ctx.lineWidth = 4;
      rrect(ctx, wx, wy, ww, wh, 8);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.58);
      ctx.lineTo(wx + ww, wy + wh * 0.58);
      ctx.stroke();

      // Window Sill
      ctx.fillStyle = "#2e364f";
      rrect(ctx, wx - 6, wy + wh - 2, ww + 12, 7, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(wx - 4, wy + wh - 2, ww + 8, 1.5);

      // Volumetric Window Light Shaft onto Floor
      ctx.save();
      const beamGrad = ctx.createLinearGradient(wx + 20, wy + wh, wx + 65, H);
      if (S.isNight) {
        beamGrad.addColorStop(0, "rgba(129, 140, 248, 0.10)");
        beamGrad.addColorStop(1, "rgba(129, 140, 248, 0)");
      } else {
        beamGrad.addColorStop(0, "rgba(253, 224, 171, 0.13)");
        beamGrad.addColorStop(1, "rgba(253, 224, 171, 0)");
      }
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + wh + 5);
      ctx.lineTo(wx + ww - 4, wy + wh + 5);
      ctx.lineTo(wx + ww + 44, H);
      ctx.lineTo(wx - 18, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Right Wall Floating Shelf + Books + Hanging Plant
      ctx.fillStyle = "#252c40";
      rrect(ctx, 250, 58, 86, 6, 3);
      ctx.fill();
      // Books
      const books = [
        [258, 41, 7, 17, "#6366f1"],
        [266, 44, 6, 14, "#38bdf8"],
        [273, 39, 7, 19, "#f43f5e"],
        [282, 46, 8, 12, "#10b981"],
      ];
      books.forEach(([bx, by, bw, bh, col]) => {
        ctx.fillStyle = col;
        rrect(ctx, bx, by, bw, bh, 1.5);
        ctx.fill();
      });
      // Cozy Potted Plant with drooping vine
      ctx.fillStyle = "#b45309";
      rrect(ctx, 306, 46, 16, 12, 3);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(310, 42, 6, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(318, 41, 6, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(320, 50);
      ctx.quadraticCurveTo(330, 62, 326, 76);
      ctx.stroke();

      // 5. Cozy Woven Floor Rug
      const rugGrad = ctx.createRadialGradient(182, 192, 10, 182, 192, 92);
      rugGrad.addColorStop(0, "rgba(79, 70, 229, 0.28)");
      rugGrad.addColorStop(0.75, "rgba(49, 46, 129, 0.22)");
      rugGrad.addColorStop(1, "rgba(30, 27, 75, 0.08)");
      ctx.fillStyle = rugGrad;
      ctx.beginPath();
      ctx.ellipse(182, 193, 90, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(165, 180, 252, 0.16)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(182, 193, 82, 16, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 6. Left Study Desk + Warm Lamp + Laptop + Coffee Mug
      // Desk warm lamp glow pool
      const lampGlow = ctx.createRadialGradient(30, 114, 4, 42, 126, 74);
      lampGlow.addColorStop(0, "rgba(251, 191, 36, 0.26)");
      lampGlow.addColorStop(0.55, "rgba(251, 191, 36, 0.07)");
      lampGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(42, 126, 74, 0, Math.PI * 2);
      ctx.fill();

      // Desk legs
      ctx.fillStyle = "#1c2030";
      ctx.fillRect(18, 140, 5, 42);
      ctx.fillRect(94, 140, 5, 42);
      // Desk surface
      ctx.fillStyle = "#2b3145";
      rrect(ctx, 12, 134, 92, 8, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      ctx.fillRect(14, 134, 88, 1.5);

      // Architect Lamp on Desk
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(24, 134);
      ctx.lineTo(20, 115);
      ctx.lineTo(31, 106);
      ctx.stroke();
      ctx.fillStyle = "#475569";
      rrect(ctx, 18, 131, 12, 3.5, 1.5);
      ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(26, 108);
      ctx.lineTo(37, 104);
      ctx.lineTo(40, 114);
      ctx.lineTo(28, 115);
      ctx.closePath();
      ctx.fill();

      // Laptop on Desk (physically opens/closes!)
      ctx.fillStyle = "#64748b";
      rrect(ctx, 45, 131, 28, 3.5, 1.5);
      ctx.fill();
      if (S.laptopOpen > 0.04) {
        const lidAngle = lerp(0.05, 1.85, S.laptopOpen);
        const lx = 48;
        const ly = 131;
        const lidLen = 19;
        const ex = lx - Math.cos(lidAngle) * lidLen;
        const ey = ly - Math.sin(lidAngle) * lidLen;

        // Laptop screen glow cone onto cat
        const lg = ctx.createRadialGradient(lx + 12, ly - 10, 2, lx + 18, ly - 10, 42);
        lg.addColorStop(0, `rgba(56, 189, 248, ${(0.28 * S.laptopOpen).toFixed(2)})`);
        lg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx + 18, ly - 10, 42, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx + 1, ly - 1);
        ctx.lineTo(ex + 1, ey + 1);
        ctx.stroke();
      }

      // Ceramic Coffee Mug on Desk (when not held by cat)
      if (S.mugOnDesk) {
        drawMug(88, 129, 1);
      }

      // 7. Right Side Stand (Holds Headphones when not worn)
      ctx.fillStyle = "#1c2030";
      ctx.fillRect(241, 152, 4, 30);
      ctx.fillRect(263, 152, 4, 30);
      ctx.fillStyle = "#2b3145";
      rrect(ctx, 236, 148, 36, 6, 2.5);
      ctx.fill();

      if (S.headphonesOnStand) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(254, 145, 7, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#0284c7";
        rrect(ctx, 245, 142, 4, 6, 2);
        ctx.fill();
        rrect(ctx, 259, 142, 4, 6, 2);
        ctx.fill();
      }

      // 8. Plush Beanbag Cushion (Right Corner)
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      ctx.ellipse(BEANBAG_X, 193, 35, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const bagGrad = ctx.createRadialGradient(
        BEANBAG_X - 8,
        172,
        4,
        BEANBAG_X,
        180,
        36
      );
      bagGrad.addColorStop(0, "#4c3b6e");
      bagGrad.addColorStop(0.7, "#31244d");
      bagGrad.addColorStop(1, "#1e1633");
      ctx.fillStyle = bagGrad;
      ctx.beginPath();
      ctx.ellipse(BEANBAG_X, 181, 33, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(196, 181, 253, 0.14)";
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const drawMug = (x, y, dir) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#f1f5f9";
      rrect(ctx, -5, -4, 10, 9, 2.2);
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(dir * 5, 0.5, 2.8, -Math.PI / 2, Math.PI / 2, dir < 0);
      ctx.stroke();
      ctx.fillStyle = "#92400e";
      ctx.fillRect(-3.5, -2.5, 7, 2);
      ctx.restore();
    };

    const drawCat = () => {
      const isWalking =
        S.phase === "walk_pickup" ||
        S.phase === "walk_spot" ||
        S.phase === "walk_putdown";
      const isMoonwalking = S.phase === "doing" && S.activity === "moonwalk";
      const isVibing = S.phase === "doing" && S.activity === "music";
      const isGrinding = S.phase === "doing" && S.activity === "grind";
      const isPushing = S.pushupBlend > 0.35;
      const isNapping = S.napBlend > 0.35;
      const isFainted = S.faintBlend > 0.45;
      const isWobbling = S.phase === "faint_wobble";
      const isRecovering = S.phase === "recover";

      // Dynamic Ground Shadow
      ctx.fillStyle = "rgba(2, 6, 18, 0.52)";
      const shadowRx = isFainted
        ? 30
        : isPushing
          ? 28
          : isNapping
            ? 24
            : 18;
      ctx.beginPath();
      ctx.ellipse(S.x, S.y + 3, shadowRx, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(S.x, S.y);

      // ---------------------------------------------------------
      // SPECIAL POSE 1: CURLED NAPPING ON BEANBAG
      // ---------------------------------------------------------
      if (isNapping) {
        const breathe = Math.sin(S.time * 2.1) * 1.3;
        ctx.translate(0, -10);
        ctx.scale(1, 1 + breathe * 0.02);

        // Curled Hoodie Body
        const bodyGrad = ctx.createRadialGradient(-4, -8, 4, 2, -2, 26);
        bodyGrad.addColorStop(0, "#6366f1");
        bodyGrad.addColorStop(0.7, "#4338ca");
        bodyGrad.addColorStop(1, "#27216b");
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.ellipse(4, 0, 21, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cozy wrapped tail
        ctx.strokeStyle = "#d9a973";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(22, 3);
        ctx.quadraticCurveTo(30, -5, 18, -7);
        ctx.stroke();

        // Sleeping Head
        drawHead(-11, -3, -1, "sleep", 0, 0);
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // SPECIAL POSE 2: PUSHUPS ON RUG
      // ---------------------------------------------------------
      if (isPushing) {
        const dip =
          S.phase === "doing" ? (Math.sin(S.time * 5.2) * 0.5 + 0.5) * 6.5 : 0;
        // Grounded paws & sneakers
        ctx.fillStyle = "#f7e7ce";
        ctx.beginPath();
        ctx.ellipse(-18, 0, 4.5, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.ellipse(22, 0, 5.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Arm connecting floor to shoulder
        ctx.strokeStyle = "#4f46e5";
        ctx.lineWidth = 4.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-17, -1);
        ctx.lineTo(-14, -13 + dip);
        ctx.stroke();

        // Horizontal hoodie torso
        ctx.save();
        ctx.translate(0, -14 + dip);
        const hGrad = ctx.createLinearGradient(0, -8, 0, 8);
        hGrad.addColorStop(0, "#6366f1");
        hGrad.addColorStop(1, "#312e81");
        ctx.fillStyle = hGrad;
        rrect(ctx, -16, -6, 35, 13, 6.5);
        ctx.fill();

        // Tail
        ctx.strokeStyle = "#d9a973";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.quadraticCurveTo(27, -6, 25, -12);
        ctx.stroke();

        drawHead(-22, -4, -1, "effort", 0, 0);

        // Effort sweat drop
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(-8, -16);
        ctx.quadraticCurveTo(-5, -12, -8, -10);
        ctx.quadraticCurveTo(-11, -12, -8, -16);
        ctx.fill();
        ctx.restore();
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // SPECIAL POSE 3: FAINTED (BEHOSH FLAT ON FLOOR)
      // ---------------------------------------------------------
      if (isFainted) {
        ctx.save();
        ctx.translate(0, -6);

        // Sprawled sneakers
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.ellipse(24, 2, 5.5, 3.2, 0.25, 0, Math.PI * 2);
        ctx.ellipse(21, 6, 5.5, 3.2, 0.1, 0, Math.PI * 2);
        ctx.fill();

        // Flat Hoodie Torso
        const hGrad = ctx.createLinearGradient(-14, -8, 18, 8);
        hGrad.addColorStop(0, "#6366f1");
        hGrad.addColorStop(1, "#312e81");
        ctx.fillStyle = hGrad;
        rrect(ctx, -12, -6, 32, 14, 7);
        ctx.fill();

        // Limp paw
        ctx.fillStyle = "#f7e7ce";
        ctx.beginPath();
        ctx.ellipse(-2, 8, 4.5, 3, 0.3, 0, Math.PI * 2);
        ctx.fill();

        // Knocked-out head resting on floor
        drawHead(-18, -2, -1, "fainted", 0, 0);

        // Orbiting Dizzy Stars above head
        for (let i = 0; i < 3; i += 1) {
          const ang = S.time * 4.2 + (i * Math.PI * 2) / 3;
          const sx = -18 + Math.cos(ang) * 14;
          const sy = -22 + Math.sin(ang) * 4.5;
          ctx.fillStyle = i === 1 ? "#38bdf8" : "#fde047";
          ctx.font = "bold 9px sans-serif";
          ctx.fillText("✦", sx - 4, sy + 3);
        }
        ctx.restore();
        ctx.restore();
        return;
      }

      // ---------------------------------------------------------
      // UPRIGHT / WALKING / DESK / COFFEE / MOONWALK / MUSIC / WINDOW
      // ---------------------------------------------------------
      const stepSin = isWalking || isMoonwalking ? Math.sin(S.walkCycle) : 0;
      const stepCos = isWalking || isMoonwalking ? Math.cos(S.walkCycle) : 0;
      const bounceY = isWalking
        ? -Math.abs(stepSin) * 3.2
        : isVibing
          ? -Math.abs(Math.sin(S.time * 6.4)) * 3.5
          : isMoonwalking
            ? -Math.abs(stepSin) * 1.4
            : Math.sin(S.time * 2.4) * 0.9;

      const wobbleRot = isWobbling
        ? Math.sin(S.time * 24) * 0.24
        : isRecovering
          ? Math.sin(S.time * 16) * 0.1 * (1 - S.phaseTime)
          : isVibing
            ? Math.sin(S.time * 3.2) * 0.06
            : isMoonwalking
              ? S.facing * 0.07
              : 0;

      ctx.rotate(wobbleRot);
      ctx.translate(0, bounceY);

      const dir = S.facing;
      const lookingAtBack = S.windowBlend > 0.5;

      // 1. Wagging Multi-Point Tail
      const tailSpeed = isVibing || isMoonwalking ? 5.2 : 2.1;
      const tailWag = Math.sin(S.time * tailSpeed) * 7;
      ctx.strokeStyle = "#d9a973";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-dir * 10, -10);
      ctx.bezierCurveTo(
        -dir * 22,
        -12 + tailWag * 0.4,
        -dir * 27,
        -26 + tailWag,
        -dir * 20,
        -32 + tailWag * 0.8
      );
      ctx.stroke();

      // 2. Articulated Sneakers
      const lFootX = isWalking || isMoonwalking ? stepSin * 7.5 : -6;
      const rFootX = isWalking || isMoonwalking ? -stepSin * 7.5 : 6;
      const lFootY = isWalking ? Math.min(0, stepCos * 3.5) : 0;
      const rFootY = isWalking ? Math.min(0, -stepCos * 3.5) : 0;

      // Back leg/sneaker
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.ellipse(lFootX, lFootY - 2, 6, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Front leg/sneaker
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.ellipse(rFootX, rFootY - 2, 6.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6366f1";
      ctx.fillRect(rFootX - 3, rFootY - 2.4, 6, 1.4);

      // 3. Oversized 2.5D Streetwear Hoodie Torso
      const torsoY = -28 + S.sitBlend * 3;
      const hGrad = ctx.createLinearGradient(-12, torsoY, 14, -4);
      hGrad.addColorStop(0, "#7c83f9");
      hGrad.addColorStop(0.55, "#4f46e5");
      hGrad.addColorStop(1, "#2a236b");
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(-14, torsoY + 12);
      ctx.quadraticCurveTo(-15, torsoY, 0, torsoY);
      ctx.quadraticCurveTo(15, torsoY, 14, torsoY + 12);
      ctx.quadraticCurveTo(15, -4, 0, -4);
      ctx.quadraticCurveTo(-15, -4, -14, torsoY + 12);
      ctx.closePath();
      ctx.fill();

      // Subtle rim highlight on hoodie shoulder
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, torsoY + 6, 11, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      if (!lookingAtBack) {
        // Hoodie pocket & strings
        ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
        rrect(ctx, -7, -14, 14, 7, 2.5);
        ctx.fill();
        ctx.strokeStyle = "rgba(241, 245, 249, 0.78)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-3.5, torsoY + 4);
        ctx.lineTo(-3.5, torsoY + 11);
        ctx.moveTo(3.5, torsoY + 4);
        ctx.lineTo(3.5, torsoY + 11);
        ctx.stroke();
      } else {
        // Back of hood folded cleanly
        ctx.fillStyle = "#3b349e";
        rrect(ctx, -10, torsoY + 1, 20, 9, 4.5);
        ctx.fill();
      }

      // 4. Articulated Paws & Held Props
      const swing = isWalking ? stepSin * 5 : 0;
      const reach = S.reachAmt * 9;

      if (lookingAtBack) {
        // Both paws resting up toward the window sill
        ctx.fillStyle = "#f7e7ce";
        ctx.beginPath();
        ctx.arc(-13, -44, 4.2, 0, Math.PI * 2);
        ctx.arc(13, -44, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (isGrinding) {
        // Fast alternating typing paws toward laptop
        const t1 = Math.sin(S.time * 24) * 2.2;
        const t2 = Math.sin(S.time * 24 + Math.PI) * 2.2;
        ctx.fillStyle = "#f7e7ce";
        ctx.beginPath();
        ctx.arc(-15, -26 + t1, 4, 0, Math.PI * 2);
        ctx.arc(-10, -24 + t2, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Back paw
        ctx.fillStyle = "#e8cba0";
        ctx.beginPath();
        ctx.arc(-dir * (12 - swing * 0.4), -16, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Front paw (raises mug, throws paper plane, or reaches)
        let pawX = dir * (12 + swing * 0.4 + reach);
        let pawY = -16 - S.sipLift * 10;

        if (S.phase === "doing" && S.activity === "plane" && !S.plane.active) {
          // Wind-up throw pose
          pawX = dir * 8;
          pawY = -26;
        }

        if (S.heldMug) {
          drawMug(pawX + dir * 4, pawY - 2, dir);
        }

        ctx.fillStyle = "#f7e7ce";
        ctx.beginPath();
        ctx.arc(pawX, pawY, 4.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Head (Tracks flying paper plane or cozy focus)
      let lookX = dir * 2.2;
      let lookY = 0;
      if (S.plane.active) {
        const px = 148 + S.plane.t * 68;
        lookX = clamp((px - S.x) * 0.035, -3.5, 4);
        lookY = -2.2;
      } else if (isGrinding) {
        lookX = -2.8;
        lookY = 1.5;
      }

      let expr = "normal";
      if (isWobbling || isRecovering) expr = "dizzy";
      else if (S.sipLift > 0.5 || isVibing) expr = "happy";
      else if (isMoonwalking || S.hatScale > 0.4) expr = "cool";
      else if (lookingAtBack) expr = "back";

      drawHead(0, torsoY - 12, dir, expr, lookX, lookY);

      ctx.restore();
    };

    const drawHead = (hx, hy, dir, expr, lookX, lookY) => {
      ctx.save();
      ctx.translate(hx, hy);

      // Ears with independent cute twitch
      const drawEar = (side) => {
        ctx.save();
        ctx.translate(side * 12, -9);
        ctx.rotate(side === 1 ? S.earTwitch * 0.25 : 0);
        const earGrad = ctx.createLinearGradient(0, -11, 0, 4);
        earGrad.addColorStop(0, "#e2b887");
        earGrad.addColorStop(1, "#f7e7ce");
        ctx.fillStyle = earGrad;
        ctx.beginPath();
        ctx.moveTo(-side * 5, 2);
        ctx.quadraticCurveTo(side * 2, -13, side * 5, -10);
        ctx.quadraticCurveTo(side * 8, -2, side * 4, 5);
        ctx.closePath();
        ctx.fill();

        if (expr !== "back") {
          ctx.fillStyle = "rgba(251, 146, 160, 0.55)";
          ctx.beginPath();
          ctx.moveTo(-side * 2, 1);
          ctx.lineTo(side * 3.2, -6.5);
          ctx.lineTo(side * 3.5, 2.5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };
      drawEar(-1);
      drawEar(1);

      // Soft 2.5D Fluffy Cat Head (with cheek tufts)
      const furGrad = ctx.createRadialGradient(-5, -6, 3, 0, 0, 22);
      furGrad.addColorStop(0, "#fff5e4");
      furGrad.addColorStop(0.65, "#f0cfa2");
      furGrad.addColorStop(1, "#c99a63");
      ctx.fillStyle = furGrad;

      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 14.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle cheek fluff tufts
      ctx.beginPath();
      ctx.moveTo(-17, 1);
      ctx.lineTo(-20.5, 3);
      ctx.lineTo(-16.5, 5.5);
      ctx.moveTo(17, 1);
      ctx.lineTo(20.5, 3);
      ctx.lineTo(16.5, 5.5);
      ctx.fill();

      // Forehead cinnamon tabby stripes
      ctx.strokeStyle = "rgba(180, 118, 60, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-3.5, -13.5);
      ctx.lineTo(-2.8, -9.5);
      ctx.moveTo(0, -14.2);
      ctx.lineTo(0, -9);
      ctx.moveTo(3.5, -13.5);
      ctx.lineTo(2.8, -9.5);
      ctx.stroke();

      // Back of head (when looking out window)
      if (expr === "back") {
        ctx.restore();
        return;
      }

      // Rosy cheeks
      ctx.fillStyle = "rgba(251, 113, 133, 0.34)";
      ctx.beginPath();
      ctx.ellipse(-10.5, 4.2, 3.3, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(10.5, 4.2, 3.3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      const blinking = S.blinkProg > 0.25 && S.blinkProg < 1.75;
      if (expr === "fainted") {
        ctx.strokeStyle = "#1e1b2e";
        ctx.lineWidth = 1.8;
        [-6.5, 6.5].forEach((ex) => {
          ctx.beginPath();
          ctx.moveTo(ex - 2.6, -2.6);
          ctx.lineTo(ex + 2.6, 2.6);
          ctx.moveTo(ex + 2.6, -2.6);
          ctx.lineTo(ex - 2.6, 2.6);
          ctx.stroke();
        });
      } else if (expr === "dizzy") {
        ctx.strokeStyle = "#1e1b2e";
        ctx.lineWidth = 1.6;
        [-6.5, 6.5].forEach((ex) => {
          ctx.save();
          ctx.translate(ex, 0);
          ctx.rotate(S.time * 10);
          ctx.beginPath();
          ctx.arc(0, 0, 3.3, 0, Math.PI * 1.5);
          ctx.stroke();
          ctx.restore();
        });
      } else if (expr === "sleep") {
        ctx.strokeStyle = "#2b213a";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-6, 0, 3, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(6, 0, 3, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();

        // Tiny Shinchan sleep bubble
        const br = 2.2 + (Math.sin(S.time * 2.1) * 0.5 + 0.5) * 2.4;
        ctx.fillStyle = "rgba(186, 230, 253, 0.65)";
        ctx.beginPath();
        ctx.arc(2.5, 4.5, br, 0, Math.PI * 2);
        ctx.fill();
      } else if (expr === "effort") {
        ctx.strokeStyle = "#2b213a";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-8.5, -2.2);
        ctx.lineTo(-4.5, 0);
        ctx.lineTo(-8.5, 2.2);
        ctx.moveTo(8.5, -2.2);
        ctx.lineTo(4.5, 0);
        ctx.lineTo(8.5, 2.2);
        ctx.stroke();
      } else if (expr === "happy") {
        ctx.strokeStyle = "#2b213a";
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(-6.5, 1, 3.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(6.5, 1, 3.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (expr === "cool") {
        // Sleek MJ Sunglasses
        ctx.fillStyle = "#090d16";
        rrect(ctx, -12.5, -3.8, 10.5, 6.4, 2);
        ctx.fill();
        rrect(ctx, 2, -3.8, 10.5, 6.4, 2);
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-2, -1.5);
        ctx.lineTo(2, -1.5);
        ctx.stroke();
        // Lens glare
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.beginPath();
        ctx.moveTo(-10, -2);
        ctx.lineTo(-7, 1);
        ctx.moveTo(4.5, -2);
        ctx.lineTo(7.5, 1);
        ctx.stroke();
      } else if (blinking) {
        ctx.strokeStyle = "#2b213a";
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-9.5, 0);
        ctx.lineTo(-3.5, 0);
        ctx.moveTo(3.5, 0);
        ctx.lineTo(9.5, 0);
        ctx.stroke();
      } else {
        // Glossy animated anime eyes with pupil tracking
        [-6.5, 6.5].forEach((ex) => {
          ctx.fillStyle = "#1c172b";
          ctx.beginPath();
          ctx.ellipse(ex + lookX * 0.4, -0.5 + lookY * 0.4, 3.1, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Dual specular catchlights
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(ex - 1 + lookX * 0.4, -1.8 + lookY * 0.4, 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + 1.1 + lookX * 0.4, 0.9 + lookY * 0.4, 0.55, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Cute Nose & :3 Mouth
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.moveTo(-1.8, 2.5);
      ctx.lineTo(1.8, 2.5);
      ctx.lineTo(0, 4.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#2b213a";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (expr === "fainted" || expr === "dizzy") {
        ctx.arc(0, 7.2, 2.3, 0, Math.PI * 2);
      } else {
        ctx.moveTo(-3.6, 5.8);
        ctx.quadraticCurveTo(-1.8, 7.8, 0, 5.6);
        ctx.quadraticCurveTo(1.8, 7.8, 3.6, 5.8);
      }
      ctx.stroke();

      // Over-ear Headphones when worn
      if (S.wearingHeadphones) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, -1, 18.5, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        ctx.fillStyle = "#0284c7";
        rrect(ctx, -21, -5, 5.2, 10, 2.5);
        ctx.fill();
        rrect(ctx, 15.8, -5, 5.2, 10, 2.5);
        ctx.fill();
      }

      // MJ Fedora Hat (scales smoothly in/out)
      if (S.hatScale > 0.05) {
        ctx.save();
        ctx.translate(0, -14);
        ctx.rotate(-dir * 0.14);
        ctx.scale(S.hatScale, S.hatScale);
        ctx.fillStyle = "#181d2c";
        ctx.beginPath();
        ctx.ellipse(0, 3, 18, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-10, 3);
        ctx.lineTo(-7, -7);
        ctx.quadraticCurveTo(0, -9.5, 7, -7);
        ctx.lineTo(10, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(-8.8, -0.5, 17.6, 2.4);
        ctx.restore();
      }

      ctx.restore();
    };

    const drawParticlesAndPlane = () => {
      // Soft dust motes
      S.dustMotes.forEach((m) => {
        ctx.fillStyle = `rgba(255,255,255,${m.a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Coffee steam wisps
      S.steamParticles.forEach((p) => {
        const a = Math.sin((p.t / 1.5) * Math.PI) * 0.45;
        ctx.fillStyle = `rgba(226, 232, 240, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8 + p.t * 1.6, 0, Math.PI * 2);
        ctx.fill();
      });

      // Zzz bubbles
      S.zzzParticles.forEach((p) => {
        const a = Math.sin((p.t / 2.2) * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(186, 230, 253, ${a.toFixed(2)})`;
        ctx.font = `700 ${Math.round(p.size)}px monospace`;
        ctx.fillText("z", p.x, p.y);
      });

      // Floating musical notes
      S.noteParticles.forEach((p) => {
        const a = Math.sin((p.t / 1.8) * Math.PI) * 0.85;
        ctx.fillStyle = `rgba(56, 189, 248, ${a.toFixed(2)})`;
        ctx.font = "700 11px sans-serif";
        ctx.fillText(p.ch, p.x, p.y);
      });

      // Paper Plane flying with smooth curved arc
      if (S.plane.active) {
        const t = S.plane.t / 3.2;
        const px = lerp(146, 376, t);
        const py = 152 - Math.sin(t * Math.PI) * 68 + Math.sin(t * Math.PI * 3) * 8;
        const nextT = Math.min(1, t + 0.02);
        const npx = lerp(146, 376, nextT);
        const npy =
          152 - Math.sin(nextT * Math.PI) * 68 + Math.sin(nextT * Math.PI * 3) * 8;
        const ang = Math.atan2(npy - py, npx - px);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-9, -6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    };

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      update(dt);

      ctx.save();
      ctx.scale(canvas.width / W, canvas.height / H);
      drawRoom();
      drawCat();
      drawParticlesAndPlane();
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleTap = () => {
    onVibrate?.();
    const now = Date.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 1300), now];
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
        borderColor: "rgba(129, 140, 248, 0.2)",
      }}
    >
      <canvas ref={canvasRef} className="w-full aspect-[16/10] block" />
      {/* Subtle top glass sheen to match PEAK cards */}
      <div
        className="pointer-events-none absolute inset-0 rounded-[26px]"
        style={{
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)",
        }}
      />
    </div>
  );
}