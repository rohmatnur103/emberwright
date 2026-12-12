// Keyboard and mouse input. Cards are clicked (or 1-7 then Enter), End Turn is E or
// Space, D opens the deck, M mutes, R restarts an ended run, Esc closes an overlay.
// Clicks are resolved against the renderer's regions: the topmost region wins.
export function createInput(canvas, hooks) {
  let regions = [];
  let hover = null;

  function scalePoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function at(point) {
    for (let i = regions.length - 1; i >= 0; i -= 1) {
      const r = regions[i];
      if (point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h) return r;
    }
    return null;
  }

  canvas.addEventListener('mousemove', (event) => {
    const next = at(scalePoint(event));
    if (next !== hover) {
      hover = next;
      hooks.onHover(hover);
    }
  });

  canvas.addEventListener('click', (event) => {
    const hit = at(scalePoint(event));
    if (hit) hooks.onRegion(hit);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    hooks.onKey(event.code);
  });

  return {
    setRegions(next) {
      regions = next;
    },
    get hover() {
      return hover;
    },
  };
}
