// Keyboard and mouse input, kept apart from the simulation: the world only
// ever sees a direction vector, action flags and a pitch point to aim at.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, inside: false, clicked: false, clickX: 0, clickY: 0 };
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function setView(w, h, vw, vh) {
    scale = Math.min(w / vw, h / vh);
    offsetX = (w - vw * scale) / 2;
    offsetY = (h - vh * scale) / 2;
  }

  function toPitch(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    keys.add(event.key.toLowerCase());
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouseMove(event) {
    const p = toPitch(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }
  function onMouseDown(event) {
    const p = toPitch(event.clientX, event.clientY);
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  function consumeClick() {
    const c = mouse.clicked;
    mouse.clicked = false;
    return c;
  }

  return {
    keys,
    mouse,
    setView,
    direction,
    consumeClick,
    get shoot() { return keys.has(' ') || keys.has('x'); },
    get pass() { return keys.has('z') || keys.has('c'); },
    get sprint() { return keys.has('shift'); },
    get pause() { return keys.has('p') || keys.has('escape'); },
    get restart() { return keys.has('r'); },
    get start() { return keys.has('enter'); },
  };
}
