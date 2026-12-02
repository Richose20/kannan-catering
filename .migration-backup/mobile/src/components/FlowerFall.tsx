import { useMemo, useState } from 'react';
import { View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, useFrameCallback, runOnJS } from 'react-native-reanimated';
import { IMG } from '../assets';

/**
 * Physics-based falling flowers (yellow, blue, red).
 * Every flower runs its own simulation on the UI thread, frame-rate independent (delta time):
 *   - gravity + air drag (terminal speed per flower; broadside-on to the air it slows down)
 *   - gentle wind that drifts and changes direction, with occasional gusts
 *   - fluttering: side-to-side sway and small lifts while floating
 *   - tumbling: irregular 3D tilt (rotateX / rotateY with perspective) and random rotational kicks,
 *     with a lean toward the direction of travel - not a constant spin
 * Flowers that leave the bottom are recycled at the top (or retired in `once` mode).
 */

type Kind = { size: number; vt: number; wind: number; flutter: number; tumble: number; tumbleSpeed: number; kick: number };
// Calm, floaty physics. Yellow: large and gentle. Blue: small, a little livelier. Red: medium. Petals: tiny and the lightest.
const FLOWERS: Kind[] = [
  { size: 60, vt: 56, wind: 0.8, flutter: 0.5, tumble: 20, tumbleSpeed: 0.6, kick: 18 },
  { size: 40, vt: 80, wind: 1.3, flutter: 1.0, tumble: 34, tumbleSpeed: 0.95, kick: 34 },
  { size: 50, vt: 66, wind: 1.0, flutter: 0.75, tumble: 28, tumbleSpeed: 0.8, kick: 30 },
];
const PETAL: Kind = { size: 34, vt: 44, wind: 1.5, flutter: 1.5, tumble: 46, tumbleSpeed: 1.0, kick: 45 };
// Mix: roughly 2 flowers for every 3 petals, so it never looks repetitive.
const pick = (i: number) => { const slot = i % 5; if (slot === 0 || slot === 2) { const f = (Math.floor(i / 5) * 2 + (slot === 2 ? 1 : 0)) % 3; return { k: FLOWERS[f], src: IMG.flowers[f], petal: false }; } const pi = (i * 7 + 2) % 6; return { k: PETAL, src: IMG.petals[pi], petal: true }; };

function Flower({ i, w, h, once, onEnd }: { i: number; w: number; h: number; once: boolean; onEnd: () => void }) {
  const { k, src, petal } = useMemo(() => pick(i), [i]);
  const seed = useMemo(() => ({ z: 0.62 + ((i * 37) % 100) / 100 * 0.6, x: ((i * 61) % 100) / 100, y: ((i * 29) % 100) / 100, s: ((i * 53) % 100) / 10 }), [i]);
  const size = k.size * seed.z * (petal ? 0.85 + (i % 3) * 0.12 : 1);
  const blur = seed.z < 0.8 ? 1.4 : seed.z < 0.95 ? 0.6 : 0;   // far ones are slightly out of focus: depth
  // Rendered values
  const x = useSharedValue(seed.x * w);
  const y = useSharedValue(once ? -size - seed.y * h * 0.8 : seed.y * h);
  const sh = useSharedValue(1); const rz = useSharedValue(0); const rx = useSharedValue(0); const ry = useSharedValue(0); const sc = useSharedValue(1); const op = useSharedValue(0);
  // Internal state (mutated every frame on the UI thread)
  const P = useSharedValue({ vx: 0, vy: once ? 0 : k.vt * (0.3 + seed.y), wr: 0, rot: 0, f: seed.s, pa: seed.s * 2, pb: seed.s * 3.1, kick: 0.5 + seed.x, done: false });

  useFrameCallback((fi) => {
    'worklet';
    const dms = fi.timeSincePreviousFrame; if (dms == null) return;
    const dt = Math.min(dms / 1000, 0.05); const p = P.value; if (p.done) return;
    const t = Date.now() / 1000;
    const z = seed.z;
    // wind: slow drift + changing direction + occasional gusts (shared by all flowers; each reacts differently)
    const gustEnv = Math.pow(Math.max(0, Math.sin(t * 0.11) * Math.sin(t * 0.29 + 0.8)), 3);
    const windX = 22 * Math.sin(t * 0.23) + 12 * Math.sin(t * 0.51 + 1.7) + 95 * gustEnv * (Math.sin(t * 0.05) > 0 ? 1 : -1);
    // tumbling phases advance at irregular speeds
    const jitter = 1 + 0.6 * Math.sin(t * 0.9 + seed.s) + 0.3 * Math.sin(t * 2.3 + seed.s * 2);
    p.pa += dt * k.tumbleSpeed * jitter; p.pb += dt * k.tumbleSpeed * 0.73 * (1 + 0.5 * Math.sin(t * 0.6 + seed.s * 3));
    const tiltX = k.tumble * (Math.sin(p.pa) + 0.35 * Math.sin(p.pa * 2.3 + 1));
    const tiltY = k.tumble * 0.8 * (Math.sin(p.pb + 1.2) + 0.3 * Math.sin(p.pb * 1.9));
    const broadside = Math.abs(Math.sin((tiltX * Math.PI) / 180)) * 0.6 + Math.abs(Math.sin((tiltY * Math.PI) / 180)) * 0.4;
    // gravity + drag (more drag when tilted flat to the airflow), flutter lifts
    const g = 190; const kd = (g / (k.vt * (0.75 + 0.35 * z))) * (1 + 0.9 * broadside);
    p.f += dt * (2.2 + jitter * 1.0);
    const lift = Math.sin(p.f * 0.8 + 1) * 45 * k.flutter * broadside;
    p.vy += (g - kd * p.vy + lift) * dt; if (p.vy < -25) p.vy = -25;
    // horizontal: relax toward wind speed + sideways flutter from tilt
    const side = Math.sin(p.f) * 34 * k.flutter * (0.35 + broadside);
    p.vx += ((windX * k.wind * z - p.vx) * 1.5 + side * 2.2) * dt;
    // rotation: random kicks, damping, lean toward the travel direction (not a constant spin)
    p.kick -= dt; if (p.kick < 0) { p.wr += (Math.random() * 2 - 1) * k.kick; p.kick = 0.5 + Math.random() * 1.8; }
    p.wr += ((p.vx * 0.12 - p.rot) * 0.7 - p.wr * 1.9) * dt; p.rot += p.wr * dt;
    // integrate (nearer = bigger = moves a little faster: depth parallax)
    x.value += p.vx * dt * (0.75 + 0.4 * z); y.value += p.vy * dt * (0.7 + 0.5 * z);
    rz.value = p.rot; rx.value = tiltX; ry.value = tiltY; sh.value = 1 - 0.28 * broadside;   // darker as it turns edge-on
    sc.value = 1 + 0.07 * Math.sin(p.pa * 1.3) * z;
    op.value = (0.5 + 0.5 * Math.min(1, z / 1.1)) * Math.min(1, Math.max(0, (y.value + size) / (h * 0.1)));
    // leave the screen -> recycle (or retire)
    if (y.value > h + size * 1.2 || x.value < -size * 2 || x.value > w + size * 2) {
      if (once) { p.done = true; op.value = 0; runOnJS(onEnd)(); }
      else { x.value = Math.random() * w; y.value = -size * 1.5 - Math.random() * h * 0.25; p.vy = 0; p.vx = 0; p.wr = 0; p.rot = 0; op.value = 0; }
    }
    P.value = p;
  });

  const st = useAnimatedStyle(() => ({
    opacity: op.value,
    ...(Platform.OS === 'web' ? { filter: `${blur ? `blur(${blur}px) ` : ''}brightness(${sh.value.toFixed(2)})` } : { filter: [{ brightness: sh.value }, ...(blur ? [{ blur }] : [])] }) as any,
    transform: [{ translateX: x.value }, { translateY: y.value }, { perspective: 520 }, { rotateX: `${rx.value}deg` }, { rotateY: `${ry.value}deg` }, { rotateZ: `${rz.value}deg` }, { scale: sc.value }],
  }));
  return <Animated.Image source={src} resizeMode="contain" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, st]} />;
}

/** Real flowers drifting down the screen. `once` = one celebratory shower that removes itself. */
export function FlowerFall({ count = 16, once = false }: { count?: number; once?: boolean }) {
  const { width, height } = useWindowDimensions();
  const [left, setLeft] = useState(count);
  if (once && left <= 0) return null;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({ length: count }, (_, i) => <Flower key={i} i={i} w={width} h={height} once={once} onEnd={() => setLeft((n) => n - 1)} />)}</View>;
}
