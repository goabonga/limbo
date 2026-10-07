// Keyboard (physical keys, so WASD is ZQSD on AZERTY) and gamepad input.
const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
  action: ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'KeyE'],
};
const BLOCKED = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const held = new Set();
const pressed = new Set();

addEventListener('keydown', (e) => {
  if (BLOCKED.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
addEventListener('pointerdown', () => pressed.add('Pointer'));

const pad = { left: false, right: false, down: false, jump: false, action: false, jumpPressed: false, any: false };

function pollGamepad() {
  const gp = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
  const wasJump = pad.jump;
  const wasAny = pad.any;
  if (!gp) {
    pad.left = pad.right = pad.down = pad.jump = pad.action = pad.jumpPressed = pad.any = false;
    return;
  }
  const axis = gp.axes[0] ?? 0;
  const button = (i) => !!gp.buttons[i]?.pressed;
  pad.left = axis < -0.35 || button(14);
  pad.right = axis > 0.35 || button(15);
  pad.down = (gp.axes[1] ?? 0) > 0.5 || button(13);
  pad.jump = button(0);
  pad.action = button(2) || button(5) || button(7);
  pad.jumpPressed = pad.jump && !wasJump;
  pad.any = gp.buttons.some((b) => b.pressed);
  pad.anyPressed = pad.any && !wasAny;
}

const isHeld = (name) => KEYS[name].some((code) => held.has(code));
const wasPressed = (name) => KEYS[name].some((code) => pressed.has(code));

export const input = {
  update: pollGamepad,
  get left() {
    return isHeld('left') || pad.left;
  },
  get right() {
    return isHeld('right') || pad.right;
  },
  get down() {
    return isHeld('down') || pad.down;
  },
  get jumpPressed() {
    return wasPressed('jump') || pad.jumpPressed;
  },
  get action() {
    return isHeld('action') || pad.action;
  },
  get anyPressed() {
    return pressed.size > 0 || !!pad.anyPressed;
  },
  endFrame() {
    pressed.clear();
    pad.jumpPressed = false;
    pad.anyPressed = false;
  },
};
