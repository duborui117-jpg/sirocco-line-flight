// SIROCCO LINE — keyboard and mouse input.
//
// Held keys feed the flight model continuously; taps (flaps, gear, choices,
// menus) are queued as discrete actions the main loop drains once per frame,
// so a tap can never be lost between frames or fire twice.

const HELD = new Map([
  ['ArrowLeft', 'left'], ['KeyA', 'left'],
  ['ArrowRight', 'right'], ['KeyD', 'right'],
  ['ArrowUp', 'climb'], ['KeyW', 'climb'],
  ['ArrowDown', 'descend'], ['KeyS', 'descend'],
  ['ShiftLeft', 'throttleUp'], ['ShiftRight', 'throttleUp'],
  ['ControlLeft', 'throttleDown'], ['ControlRight', 'throttleDown'],
  ['Equal', 'throttleUp'], ['NumpadAdd', 'throttleUp'],
  ['Minus', 'throttleDown'], ['NumpadSubtract', 'throttleDown'],
  ['Space', 'brake'],
]);

const TAPS = new Map([
  ['KeyF', 'flaps'],
  ['KeyG', 'gear'],
  ['KeyL', 'lamps'],
  ['KeyC', 'camera'],
  ['KeyM', 'mute'],
  ['KeyP', 'pause'],
  ['KeyH', 'hangar'],
  ['KeyB', 'feats'],
  ['KeyR', 'restart'],
  ['Enter', 'confirm'],
  ['NumpadEnter', 'confirm'],
  ['Escape', 'back'],
  ['Digit1', 'choice1'],
  ['Digit2', 'choice2'],
  ['Numpad1', 'choice1'],
  ['Numpad2', 'choice2'],
  ['Tab', 'nextTab'],
  ['BracketLeft', 'prevItem'],
  ['BracketRight', 'nextItem'],
  ['ArrowLeft', 'menuLeft'],
  ['ArrowRight', 'menuRight'],
  ['ArrowUp', 'menuUp'],
  ['ArrowDown', 'menuDown'],
]);

export class Input {
  constructor(canvas, toLogical) {
    this.canvas = canvas;
    this.toLogical = toLogical;
    this.held = new Set();
    this.taps = [];
    this.mouse = { x: 640, y: 400, down: false, dragX: 0, dragY: 0, moved: false };
    this.anyGesture = false;

    window.addEventListener('keydown', (e) => {
      this.anyGesture = true;
      const held = HELD.get(e.code);
      if (held) {
        this.held.add(held);
        e.preventDefault();
      }
      const tap = TAPS.get(e.code);
      if (tap && !e.repeat) {
        this.taps.push(tap);
        if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      }
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      const held = HELD.get(e.code);
      if (held) this.held.delete(held);
    });
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('pointerdown', (e) => {
      this.anyGesture = true;
      const p = this.toLogical(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.dragX = 0;
      this.mouse.dragY = 0;
      this.mouse.moved = false;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.toLogical(e);
      if (this.mouse.down) {
        this.mouse.dragX = p.x - this.mouse.x;
        this.mouse.dragY = p.y - this.mouse.y;
        if (Math.abs(this.mouse.dragX) + Math.abs(this.mouse.dragY) > 6) {
          this.mouse.moved = true;
        }
      }
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    const release = (e) => {
      if (this.mouse.down && !this.mouse.moved) {
        const p = this.toLogical(e);
        this.taps.push({ click: true, x: p.x, y: p.y });
      }
      this.mouse.down = false;
      this.mouse.dragX = 0;
      this.mouse.dragY = 0;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('wheel', (e) => {
      this.anyGesture = true;
      this.taps.push(e.deltaY < 0 ? 'throttleStepUp' : 'throttleStepDown');
      e.preventDefault();
    }, { passive: false });
  }

  isHeld(action) {
    return this.held.has(action);
  }

  // -1..1 axes for the flight model, keyboard first, mouse drag blended in.
  axes() {
    let roll = 0;
    let pitch = 0;
    if (this.isHeld('left')) roll -= 1;
    if (this.isHeld('right')) roll += 1;
    if (this.isHeld('climb')) pitch += 1;
    if (this.isHeld('descend')) pitch -= 1;
    if (this.mouse.down && this.mouse.moved) {
      roll += Math.max(-1, Math.min(1, this.mouse.dragX / 130));
      pitch += Math.max(-1, Math.min(1, -this.mouse.dragY / 110));
    }
    return {
      roll: Math.max(-1, Math.min(1, roll)),
      pitch: Math.max(-1, Math.min(1, pitch)),
    };
  }

  drainTaps() {
    const out = this.taps;
    this.taps = [];
    return out;
  }
}

export const CONTROLS_LINE =
  '←→/AD bank · ↑↓/WS climb · Shift/Ctrl throttle · F flaps · G gear · Space brake · 1/2 decide · H hangar · B feats · M mute';
