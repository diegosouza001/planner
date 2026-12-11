/**
 * Phone-style touch for the office tools (lib/tools.ts). Their web builds draw into one
 * canvas with egui, which reads a one-finger drag as a mouse drag: it selects cells or
 * text instead of scrolling. Installed into the tool's same-origin iframe, this layer
 * takes single-finger touches before egui sees them and turns them into:
 *
 *   - drag: scrolling (wheel events), with inertia after a flick;
 *   - short tap: a tap, replayed to egui as a touch;
 *   - press and hold (450 ms), then drag: replayed to egui as a touch drag, which
 *     selects ranges, moves shapes and places the text cursor;
 *   - two fingers: left alone, so egui's own pinch zoom keeps working.
 *
 * egui's touch handlers (eframe web/events.rs) sit on the canvas (touchstart) and the
 * document (touchmove, touchend); its touch pointer events would press as well, so those
 * are held back too. Listeners here run in the capture phase on the window, before both.
 */

const MOVE_SLOP = 10; // px a finger may wander and still count as a tap or a hold
const HOLD_MS = 450;
const FRICTION = 0.95; // per 16 ms frame of inertia
const MIN_SPEED = 0.02; // px/ms below which inertia stops

type Point = { x: number; y: number };
type Mode = 'idle' | 'pending' | 'panning' | 'pressing' | 'passthrough';

export function installTouchScroll(win: Window | null) {
  if (!win || (win as any).__plannerTouch) return;
  (win as any).__plannerTouch = true;
  // The frame's own constructors: an event built from this window's classes is foreign there.
  const W = win as Window & typeof globalThis;
  const doc = win.document;

  let mode: Mode = 'idle';
  let id = 0;
  let target: EventTarget | null = null;
  let start: Point = { x: 0, y: 0 };
  let last: Point = { x: 0, y: 0 };
  let lastTime = 0;
  let velocity: Point = { x: 0, y: 0 };
  let holdTimer = 0;
  let inertia = 0;

  const block = (e: Event) => {
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
  };
  const ours = (e: Event) => !e.isTrusted; // events this layer dispatched itself

  function touchAt(p: Point, el: EventTarget) {
    return new W.Touch({ identifier: id, target: el, clientX: p.x, clientY: p.y, pageX: p.x, pageY: p.y, screenX: p.x, screenY: p.y });
  }
  function replay(type: 'touchstart' | 'touchmove' | 'touchend', p: Point) {
    if (!target) return;
    const t = touchAt(p, target);
    const live = type === 'touchend' ? [] : [t];
    target.dispatchEvent(new W.TouchEvent(type, { bubbles: true, cancelable: true, touches: live, targetTouches: live, changedTouches: [t] }));
  }
  function hover(p: Point) {
    // egui scrolls the area under its pointer: put the pointer where the finger is.
    doc.dispatchEvent(new W.MouseEvent('mousemove', { bubbles: true, clientX: p.x, clientY: p.y }));
  }
  function unhover() {
    target?.dispatchEvent(new W.MouseEvent('mouseleave', { bubbles: false, clientX: last.x, clientY: last.y }));
  }
  function wheel(dx: number, dy: number) {
    if (!target || (!dx && !dy)) return;
    target.dispatchEvent(new W.WheelEvent('wheel', {
      bubbles: true, cancelable: true, deltaMode: 0, deltaX: -dx, deltaY: -dy, clientX: start.x, clientY: start.y,
    }));
  }
  function stopInertia() {
    if (inertia) win!.cancelAnimationFrame(inertia);
    inertia = 0;
  }
  function fling() {
    let before = win!.performance.now();
    const step = (now: number) => {
      const dt = Math.min(now - before, 50);
      before = now;
      wheel(velocity.x * dt, velocity.y * dt);
      const decay = FRICTION ** (dt / 16);
      velocity = { x: velocity.x * decay, y: velocity.y * decay };
      if (Math.hypot(velocity.x, velocity.y) < MIN_SPEED) {
        inertia = 0;
        unhover();
        return;
      }
      inertia = win!.requestAnimationFrame(step);
    };
    inertia = win!.requestAnimationFrame(step);
  }
  const reset = () => {
    win!.clearTimeout(holdTimer);
    mode = 'idle';
  };

  win.addEventListener('touchstart', (e: TouchEvent) => {
    if (ours(e)) return;
    stopInertia();
    if (e.touches.length > 1) {
      // A second finger: hand the gesture to egui. Tell it about the first finger,
      // which it has not seen, then let this event through as it is.
      if (mode === 'pending') replay('touchstart', last);
      win!.clearTimeout(holdTimer);
      mode = 'passthrough';
      return;
    }
    const t = e.changedTouches[0];
    id = t.identifier;
    target = e.target;
    start = last = { x: t.clientX, y: t.clientY };
    lastTime = e.timeStamp;
    velocity = { x: 0, y: 0 };
    mode = 'pending';
    holdTimer = win!.setTimeout(() => {
      if (mode !== 'pending') return;
      mode = 'pressing';
      win!.navigator.vibrate?.(12);
      replay('touchstart', last);
    }, HOLD_MS);
    block(e);
  }, { capture: true, passive: false });

  win.addEventListener('touchmove', (e: TouchEvent) => {
    if (ours(e) || mode === 'passthrough' || mode === 'idle') return;
    const t = [...e.changedTouches].find((c) => c.identifier === id);
    if (!t) return block(e);
    const p = { x: t.clientX, y: t.clientY };
    if (mode === 'pending' && Math.hypot(p.x - start.x, p.y - start.y) > MOVE_SLOP) {
      win!.clearTimeout(holdTimer);
      mode = 'panning';
      hover(start);
    }
    if (mode === 'panning') {
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      const dt = Math.max(e.timeStamp - lastTime, 1);
      velocity = { x: 0.8 * (dx / dt) + 0.2 * velocity.x, y: 0.8 * (dy / dt) + 0.2 * velocity.y };
      wheel(dx, dy);
    } else if (mode === 'pressing') {
      replay('touchmove', p);
    }
    last = p;
    lastTime = e.timeStamp;
    block(e);
  }, { capture: true, passive: false });

  const end = (e: TouchEvent) => {
    if (ours(e)) return;
    if (mode === 'passthrough') {
      if (e.touches.length === 0) reset();
      return;
    }
    if (mode === 'idle') return;
    if (![...e.changedTouches].some((c) => c.identifier === id)) return block(e);
    win!.clearTimeout(holdTimer);
    if (mode === 'pending' && e.type === 'touchend') {
      // A tap: press and release at once, inside this trusted event, so egui can
      // still raise the on-screen keyboard for a text field.
      replay('touchstart', start);
      replay('touchend', start);
    } else if (mode === 'pressing') {
      replay('touchend', last);
    } else if (mode === 'panning') {
      // A finger that stopped before lifting leaves no flick behind.
      if (e.timeStamp - lastTime < 80 && Math.hypot(velocity.x, velocity.y) > 0.1) fling();
      else unhover();
    }
    mode = 'idle';
    block(e);
  };
  win.addEventListener('touchend', end, { capture: true, passive: false });
  win.addEventListener('touchcancel', end, { capture: true, passive: false });

  // Touch also fires pointer events, which egui would read as a second press.
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    win.addEventListener(type, (e) => {
      if ((e as PointerEvent).pointerType === 'touch' && mode !== 'passthrough') e.stopImmediatePropagation();
    }, { capture: true });
  }
}
