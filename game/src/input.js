// Keyboard and mouse input. One clear job: turn keys and pointer into intents.
// WASD/arrows move, Space shoot, X pass, Shift sprint, M mute, P/Esc pause,
// mouse click kicks the ball toward the pointer, click-drag aims a shot.

export class InputState {
  constructor(canvas) {
    this.keys = new Set();
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.shootPressed = false;
    this.shootHeld = false;
    this.passPressed = false;
    this.mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
    // Keys pressed since the last frame ended: keyup must not erase a tap
    // before the frame reads it, so taps live here until endFrame().
    this.pressed = new Set();
    this._shootChargeStart = 0;
    this.shootPower = 0;
    this._bind(canvas);
  }

  _bind(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      this.pressed.add(e.key.toLowerCase());
      if (e.key === ' ') {
        this.shootPressed = true;
        this.shootHeld = true;
        this._shootChargeStart = performance.now();
      }
      if (e.key.toLowerCase() === 'x') this.passPressed = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      if (e.key === ' ') {
        this.shootHeld = false;
        this.shootPower = Math.min(1, (performance.now() - this._shootChargeStart) / 700);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.clickX = e.clientX - r.left;
      this.mouse.clickY = e.clientY - r.top;
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.shootHeld = false;
      this.mouse.down = false;
    });
  }

  poll() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    this.moveX = x;
    this.moveY = y;
    this.sprint = this.keys.has('shift');
    const out = {
      moveX: x,
      moveY: y,
      sprint: this.sprint,
      shootPressed: this.shootPressed,
      shootPower: this.shootPower,
      passPressed: this.passPressed,
      mouseClicked: this.mouse.clicked,
      mouseX: this.mouse.x,
      mouseY: this.mouse.y,
      clickX: this.mouse.clickX,
      clickY: this.mouse.clickY,
    };
    this.shootPressed = false;
    this.passPressed = false;
    this.mouse.clicked = false;
    this.shootPower = 0;
    return out;
  }

  consumeKey(key) {
    key = key.toLowerCase();
    if (this.pressed.has(key)) {
      this.pressed.delete(key);
      return true;
    }
    return false;
  }

  // Call once per frame, after every consumeKey: a tap counts for one frame.
  endFrame() {
    this.pressed.clear();
  }
}
