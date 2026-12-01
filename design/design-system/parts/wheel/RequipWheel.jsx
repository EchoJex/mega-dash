import React from 'react';
import { WHEEL } from '../core/game.js';
import { PixelText } from '../core/PixelText.jsx';
import { weaponById, arcOrder } from '../core/roster.js';
import { WheelModule } from './WheelModule.jsx';
import { WeaponDisc } from './WeaponDisc.jsx';

const { RING_CY, RING_RY, ARC_END, MOD, MOD_GAP: GAP } = WHEEL;   // from src/scenes/UIScene.js, via game.js
const CLS = ['offensive', 'defensive'];

/** The ring frame: two elliptical arcs with a break at each side (UIScene drawRing). */
function ring(cx, rx, ry, alpha) {
  const half = (a, b) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const th = a + (i / 40) * (b - a);
      pts.push(`${(cx - Math.cos(th) * rx).toFixed(2)},${(RING_CY - Math.sin(th) * ry).toFixed(2)}`);
    }
    return pts.join(' ');
  };
  return (
    <svg key="ring" width={cx * 2} height={224} style={{ position: 'absolute', left: 0, top: 0, opacity: alpha, pointerEvents: 'none', overflow: 'visible' }}>
      <polyline points={half(ARC_END, Math.PI - ARC_END)} fill="none" stroke="var(--ui-cyan)" strokeOpacity="0.55" strokeWidth="1" shapeRendering="crispEdges" />
      <polyline points={half(-ARC_END, -(Math.PI - ARC_END))} fill="none" stroke="var(--ui-cyan)" strokeOpacity="0.32" strokeWidth="1" shapeRendering="crispEdges" />
    </svg>
  );
}

/** Where each unlocked special sits on its half of the ring (UIScene layoutArc). */
export function arcPositions(cls, live, cx, rx) {
  const full = arcOrder[cls].length;
  const n = live.length, lo = ARC_END, hi = Math.PI - ARC_END;
  const step = (hi - lo) / Math.max(1, full - 1), mid = (lo + hi) / 2, start = mid - (step * (n - 1)) / 2;
  const dir = cls === 'offensive' ? -1 : 1;
  return live.map((id, i) => {
    const th = n <= 1 ? mid : start + i * step;
    return { id, x: cx - Math.cos(th) * rx, y: RING_CY + dir * Math.sin(th) * RING_RY };
  });
}

/**
 * The re-quip wheel. `postBoss`: hard pause, everything owned at full strength, two taps swap a
 * weapon into a module. `active`: mid-fight, slow motion, only the four modules answer, the ring is
 * scenery. Includes the scrim; draw the RE-QUIP button after it so the button stays bright.
 */
export function RequipWheel({
  screenWidth = 480, mode = 'postBoss',
  modules = { offensive: ['sidearm', 'blaze_wheel'], defensive: ['frost_guard', null] },
  rankLocked = { offensive: [false, false], defensive: [false, true] },
  unlocked = ['sidearm', 'blaze_wheel', 'volt_spark', 'frost_guard', 'nullfire_drone'],
  off = [], aimed = 'sidearm', levels = {}, fresh = null, picked = null, target = null,
  swipe = null, readout, showLocked = false, scrim = true, onModule, onDisc, onScrim,
}) {
  const cx = screenWidth / 2, rx = Math.min(cx - 22, WHEEL.RING_RX);
  const active = mode === 'active';
  const lv = (id) => levels[id] || 1;
  const own = new Set(unlocked), offSet = new Set(off);
  const equipped = new Set([...modules.offensive, ...modules.defensive].filter(Boolean));
  const held = !active && picked ? weaponById[picked] : null;
  const wantCls = held ? held.cls : null;
  const scenery = (a) => (active ? a : 1);

  const colL = cx - MOD - GAP / 2, colR = cx + GAP / 2;
  const rowT = RING_CY - MOD - GAP / 2, rowB = RING_CY + GAP / 2;

  const aimedW = weaponById[aimed];
  const read = readout || (aimedW
    ? { name: aimedW.name, line: `Lv ${lv(aimed)}  ${offSet.has(aimed) ? 'OFF' : aimedW.cls.toUpperCase()}` }
    : { name: 'EMPTY SLOT', line: 'TAP A WEAPON FROM THE ARC' });

  return (
    <>
      {scrim && <div onClick={onScrim} style={{ position: 'absolute', left: 0, top: 0, width: screenWidth, height: 224, background: 'var(--ui-scrim)', opacity: active ? 0.55 * 0.25 : 0.55 * 0.55 }} />}
      <div style={{ position: 'absolute', left: 0, top: 0, width: screenWidth, height: 224, opacity: active ? 0.62 : 1, pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto' }}>
          {ring(cx, rx, RING_RY, scenery(0.25))}
          <PixelText text="OFFENSIVE" x={cx} y={76} origin={0.5} color="var(--ui-cyan)" alpha={scenery(0.3)} />
          <PixelText text="DEFENSIVE" x={cx} y={148} origin={0.5} color="var(--ui-cyan)" alpha={scenery(0.3)} />

          {CLS.map((cls) => {
            const live = arcOrder[cls].filter((id) => own.has(id) || showLocked);
            return arcPositions(cls, live, cx, rx).map((p) => {
              const wd = weaponById[p.id], has = own.has(p.id);
              if (equipped.has(p.id)) return has ? <WeaponDisc key={p.id} x={p.x} y={p.y} ghost lockAlpha={scenery(0.2)} /> : null;
              return (
                <WeaponDisc key={p.id} x={p.x} y={p.y} color={wd.primary} title={wd.name}
                  alpha={active ? 0.16 : has ? 0.95 : 0.45} locked={!has} lockAlpha={scenery(0.2)}
                  picked={!active && picked === p.id} fresh={!active && fresh === p.id}
                  onClick={onDisc ? () => onDisc(p.id) : undefined} />
              );
            });
          })}

          {!equipped.has('sidearm') && (
            <>
              <WeaponDisc x={cx - 35} y={40} color={weaponById.sidearm.primary} alpha={active ? 0.16 : 0.95}
                picked={!active && picked === 'sidearm'} onClick={onDisc ? () => onDisc('sidearm') : undefined} />
              <PixelText text={`SIDE ARM  L${lv('sidearm')}`} x={cx - 25} y={37} color="var(--ui-cyan)" />
            </>
          )}

          {CLS.map((cls) => [0, 1].map((i) => {
            const locked = rankLocked[cls][i];
            if (locked && !showLocked) return null;
            const id = locked ? null : modules[cls][i];
            const wd = id ? weaponById[id] : null;
            const has = !!wd && own.has(id);
            return (
              <WheelModule key={cls + i} x={i ? colR : colL} y={cls === 'offensive' ? rowT : rowB}
                mark={cls === 'offensive' ? 'sword' : 'shield'}
                abbr={has ? wd.short : null} color={wd ? wd.primary : undefined} level={has ? lv(id) : null}
                filled={has} off={has && offSet.has(id)} rankLocked={locked} lockAlpha={scenery(0.2)}
                aimed={cls === 'offensive' && has && id === aimed}
                selected={!!target && target.cls === cls && target.index === i}
                wanted={wantCls === cls && !locked ? 'open' : null}
                fresh={!active && has && id === fresh}
                swipe={!!swipe && swipe.cls === cls && swipe.index === i}
                onClick={onModule ? () => onModule(cls, i) : undefined} />
            );
          }))}

          <PixelText text={read.name} x={cx} y={172} origin={0.5} />
          <PixelText text={read.line} x={cx} y={181} origin={0.5} color="var(--ui-cyan)" />
        </div>
      </div>
    </>
  );
}
