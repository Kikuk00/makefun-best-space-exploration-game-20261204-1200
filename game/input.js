// input.js — keyboard and mouse: thrust steering, scan hold, click-to-thrust,
// pause and restart. One clear job: turn raw events into game intent.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false },
    // Callbacks the game wires up:
    onPause: null,
    onRestart: null,
    onLaunch: null,
    onAnyKey: null,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'scan', KeyE: 'scan',
  };

  function onKeyDown(e) {
    if (e.code === 'KeyP') { if (input.onPause) input.onPause(); return; }
    if (e.code === 'KeyR') { if (input.onRestart) input.onRestart(); return; }
    if (e.code === 'Enter') { if (input.onLaunch) input.onLaunch(); return; }
    const action = KEYMAP[e.code];
    if (action) {
      input.keys.add(action);
      if (action === 'scan' || action === 'up') e.preventDefault();
      if (input.onAnyKey) input.onAnyKey();
    }
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    input.mouse.down = true;
    input.mouse.clicked = true;
    if (input.onAnyKey) input.onAnyKey();
  }
  function onMouseUp() { input.mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  // Steering intent for this frame: -1 left, 0 none, 1 right.
  input.steer = function steer() {
    if (input.keys.has('left')) return -1;
    if (input.keys.has('right')) return 1;
    return 0;
  };
  input.thrustKey = function thrustKey() {
    return input.keys.has('up') || input.keys.has('down');
  };
  input.scanKey = function scanKey() {
    return input.keys.has('scan');
  };
  // Thrust straight ahead (W / Up) vs reverse (S / Down) is handled by the
  // caller through thrustKey + angle; this helper gives the signed amount.
  input.thrustSign = function thrustSign() {
    if (input.keys.has('up')) return 1;
    if (input.keys.has('down')) return -1;
    return 0;
  };
  input.consumeClick = function consumeClick() {
    const c = input.mouse.clicked;
    input.mouse.clicked = false;
    return c;
  };

  return input;
}
