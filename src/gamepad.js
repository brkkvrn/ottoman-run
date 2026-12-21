// The standard mapping uses physical face-button positions. Read the pad
// only while connected and require the stick to return near the centre
// before sending another move. A held X button is the only repeating input.
export function gamepad(send, disconnected, host = window, devices = navigator) {
  const keys = ['a', 'b', 'x', 'y', 'start', 'up', 'down', 'left', 'right'];
  const buttons = [0, 1, 2, 3, 9, 12, 13, 14, 15];
  let slot = -1,
    before = 0,
    axis = 0,
    active = false;
  function connect(event) {
    if (event.gamepad.mapping !== 'standard' || slot !== -1) return;
    slot = event.gamepad.index;
  }
  function clear() {
    if (before & 4) send('release');
    before = axis = 0;
    slot = -1;
    if (active) disconnected();
    active = false;
  }
  host.addEventListener('gamepadconnected', connect);
  host.addEventListener('gamepaddisconnected', (event) => {
    if (event.gamepad.index === slot) clear();
  });
  return function poll() {
    if (slot < 0) return;
    let pad;
    try {
      pad = devices.getGamepads()[slot];
    } catch {
      clear();
      return;
    }
    if (!pad || pad.connected === false) {
      clear();
      return;
    }
    const x = pad.axes[0] || 0,
      y = pad.axes[1] || 0;
    const distance = Math.max(Math.abs(x), Math.abs(y));
    if (distance < 0.34) axis = 0;
    else if (distance >= 0.62) {
      const next = Math.abs(x) > Math.abs(y) ? (x < 0 ? 7 : 8) : y < 0 ? 5 : 6;
      if (
        !axis ||
        (axis === 7 && next === 8) ||
        (axis === 8 && next === 7) ||
        (axis === 5 && next === 6) ||
        (axis === 6 && next === 5)
      )
        axis = next;
    }
    let now = axis ? 1 << axis : 0;
    for (let i = 0; i < keys.length; i++) if (pad.buttons[buttons[i]]?.pressed) now |= 1 << i;
    if (now === before) return;
    const pressed = now & ~before;
    const release = before & 4 && !(now & 4);
    before = now;
    if (release) send('release');
    if (!pressed) return;
    active = true;
    for (let i = 0; i < keys.length; i++) if (pressed & (1 << i)) send(keys[i]);
  };
}
