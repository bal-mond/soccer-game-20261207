// Keyboard, mouse and touch input. The game plays with WASD/arrows to
// move, Space to shoot, X to pass, C for a skill move, Shift to sprint,
// B to substitute, P to pause and M to mute. Touch gets a virtual stick
// on the left and PASS / SHOOT / SKILL buttons on the right.
export function makeInput() {
  const input = {
    x: 0, y: 0, sprint: false,
    shoot: false, pass: false, skill: false, sub: false,
    aimX: 0, aimY: 0, // screen-space aim point for shooting
    mouseX: 0, mouseY: 0, mouseDown: false,
    touch: false,
    // virtual stick state
    stickActive: false, stickId: null, stickX: 0, stickY: 0,
    stickDX: 0, stickDY: 0,
  };
  const keys = {};
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'shoot', KeyX: 'pass', KeyC: 'skill',
    KeyB: 'sub', KeyP: 'pause', KeyM: 'mute', Enter: 'confirm', Escape: 'pause',
  };

  function refreshMove() {
    let x = 0, y = 0;
    if (keys.left) x -= 1;
    if (keys.right) x += 1;
    if (keys.up) y -= 1;
    if (keys.down) y += 1;
    if (input.stickActive) { x = input.stickDX; y = input.stickDY; }
    input.x = x; input.y = y;
    input.sprint = !!keys.sprint;
  }

  function onKey(e, down) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (down && !keys[action] && action === 'shoot') input.shoot = true;
    if (down && !keys[action] && action === 'pass') input.pass = true;
    if (down && !keys[action] && action === 'skill') input.skill = true;
    if (down && !keys[action] && action === 'sub') input.sub = true;
    keys[action] = down;
    refreshMove();
  }

  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => { for (const k of Object.keys(keys)) keys[k] = false; refreshMove(); });

  return {
    input, keys,
    // Convert a screen point into pitch coordinates using the camera.
    setAimFromScreen(sx, sy, toPitch) {
      const p = toPitch(sx, sy);
      input.aimX = p.x; input.aimY = p.y;
    },
    pressButton(action) {
      if (action === 'shoot') input.shoot = true;
      if (action === 'pass') input.pass = true;
      if (action === 'skill') input.skill = true;
      if (action === 'sub') input.sub = true;
    },
    beginStick(id, x, y) {
      input.touch = true;
      input.stickActive = true; input.stickId = id;
      input.stickX = x; input.stickY = y; input.stickDX = 0; input.stickDY = 0;
      refreshMove();
    },
    moveStick(id, x, y) {
      if (!input.stickActive || input.stickId !== id) return;
      const dx = (x - input.stickX) / 48, dy = (y - input.stickY) / 48;
      const m = Math.hypot(dx, dy);
      const c = m > 1 ? 1 / m : 1;
      input.stickDX = dx * c; input.stickDY = dy * c;
      refreshMove();
    },
    endStick(id) {
      if (input.stickId !== id) return;
      input.stickActive = false; input.stickDX = 0; input.stickDY = 0;
      refreshMove();
    },
  };
}
