export const bindings = {
  KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right',
  ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump', KeyQ: 'throttleDown',
  KeyE: 'interact', KeyF: 'pounce', KeyL: 'land', KeyJ: 'journal', KeyK: 'quests',
  KeyI: 'inventory', KeyV: 'view', KeyB: 'craft', KeyR: 'rod', KeyC: 'world',
  Escape: 'cancel', KeyH: 'lamp', KeyN: 'vertical', KeyX: 'roll', KeyG: 'fire',
  Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', KeyT: 'gateway',
};

export function createPlayerInput(onAction, look, zoom) {
  const held = new Map();
  let x = 0, y = 0, strafe = 0;
  const has = action => [...held.values()].includes(action);
  const axis = (value, plus, minus) =>
    Math.max(-1, Math.min(1, value + Number(has(plus)) - Number(has(minus))));
  return {
    has, look, zoom,
    press(action, source, event = {}) {
      if (action && onAction(action, event)) held.set(source, action);
    },
    release: source => held.delete(source),
    clear() { held.clear(); x = y = strafe = 0; },
    move(turn, forward, side = 0) { x = turn; y = forward; strafe = side; },
    get strafe() { return strafe; },
    get forward() { return axis(y, 'forward', 'back'); },
    get turn() { return axis(x, 'left', 'right'); },
  };
}