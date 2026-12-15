import { Point } from "openseadragon";

/*
 * Mirador positions every visible canvas in a shared "world" (see Mirador's
 * CanvasWorld), and those world coordinates are the OpenSeadragon viewport
 * coordinates. Working in world coordinates lets the cropper handle any number
 * of visible canvases (e.g. two pages in book view) instead of assuming the
 * first tiled image is the only one.
 */

/** Converts a pixel position in the viewer element to world coordinates */
const pixelToWorld = (viewport, x, y) =>
  viewport.pointFromPixel(new Point(x, y), true);

/** Converts world coordinates to a pixel position in the viewer element */
const worldToPixel = (viewport, x, y) =>
  viewport.pixelFromPoint(new Point(x, y), true);

/** Converts a world rectangle [x, y, w, h] to pixel bounds in the viewer element */
const toPixelBounds = (viewport, [x, y, w, h]) => {
  const topLeft = worldToPixel(viewport, x, y);
  const bottomRight = worldToPixel(viewport, x + w, y + h);
  return {
    x: Math.ceil(topLeft.x),
    y: Math.ceil(topLeft.y),
    w: Math.floor(bottomRight.x - topLeft.x),
    h: Math.floor(bottomRight.y - topLeft.y),
  };
};

/** Pixel bounds of everything visible in the window, e.g. both pages in book view */
const getWorldPixelBounds = (viewport, canvasWorld) =>
  toPixelBounds(viewport, canvasWorld.worldBounds());

/** Calculates the initial region: the middle of the canvas at the viewport center */
const getInitialRegion = (viewport, canvasWorld) => {
  const canvas =
    canvasWorld.canvasAtPoint(viewport.getCenter(true)) ??
    canvasWorld.canvases[0];
  const { x, y, w, h } = toPixelBounds(
    viewport,
    canvasWorld.canvasToWorldCoordinates(canvas.id),
  );
  return {
    // a fourth of the canvas width
    x: Math.ceil(x + w / 4),
    // a fourth of the canvas height
    y: Math.ceil(y + h / 4),
    // the half of the canvas width
    w: Math.floor(w / 2),
    // the half of the canvas height
    h: Math.floor(h / 2),
  };
};

/** Checks if the given region is inside the given bounds */
const isInsideBounds = (bounds, { x, y, w, h }) =>
  x >= bounds.x &&
  y >= bounds.y &&
  x + w <= bounds.x + bounds.w &&
  y + h <= bounds.y + bounds.h;

/**
 * Converts a region in pixel coordinates to the canvas it covers most and the
 * region's coordinates on that canvas. A region that spans two pages is
 * clipped to the page holding most of it.
 *
 * @returns {{canvasId: string, imageCoordinates: {x, y, w, h}} | null}
 */
const toCanvasRegion = (viewport, canvasWorld, { x, y, w, h }) => {
  const topLeft = pixelToWorld(viewport, x, y);
  const bottomRight = pixelToWorld(viewport, x + w, y + h);
  let best = null;
  canvasWorld.canvases.forEach((canvas) => {
    const [cx, cy, cw, ch] = canvasWorld.canvasToWorldCoordinates(canvas.id);
    const left = Math.max(topLeft.x, cx);
    const top = Math.max(topLeft.y, cy);
    const right = Math.min(bottomRight.x, cx + cw);
    const bottom = Math.min(bottomRight.y, cy + ch);
    const area = Math.max(0, right - left) * Math.max(0, bottom - top);
    if (area > 0 && (!best || area > best.area)) {
      best = { area, bottom, canvas, ch, cw, cx, cy, left, right, top };
    }
  });
  if (!best) {
    return null;
  }
  const { bottom, canvas, ch, cw, cx, cy, left, right, top } = best;
  const scaleX = canvas.getWidth() / cw;
  const scaleY = canvas.getHeight() / ch;
  return {
    canvasId: canvas.id,
    imageCoordinates: {
      x: Math.ceil((left - cx) * scaleX),
      y: Math.ceil((top - cy) * scaleY),
      w: Math.floor((right - left) * scaleX),
      h: Math.floor((bottom - top) * scaleY),
    },
  };
};

export {
  getInitialRegion,
  getWorldPixelBounds,
  isInsideBounds,
  toCanvasRegion,
};
