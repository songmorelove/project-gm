// CSS scrollHeight is in the canvas's unzoomed layout units. Resetting zoom to
// 1 inside ResizeObserver changes the observed layout again and causes loops.
export function observeProfileCanvasFit(box, content, {
  Observer = globalThis.ResizeObserver,
  requestFrame = callback => requestAnimationFrame(callback),
  cancelFrame = id => cancelAnimationFrame(id),
  // Width only: the profile scrolls with sections below it instead of shrinking to one screen.
  widthOnly = false,
} = {}) {
  let frame = null, disposed = false;
  content.style.width = '1000px';
  const fit = () => {
    frame = null;
    if (disposed || box.clientWidth <= 8 || box.clientHeight <= 8 || content.scrollHeight <= 0) return;
    const next = String(Math.max(.1, Math.min(1, (box.clientWidth - 8) / 1000, widthOnly ? 1 : (box.clientHeight - 8) / content.scrollHeight)));
    if (content.style.zoom !== next) content.style.zoom = next;
  };
  const observer = new Observer(() => {
    if (!disposed && frame === null) frame = requestFrame(fit);
  });
  observer.observe(box);
  observer.observe(content);
  fit();
  return () => {
    disposed = true;
    observer.disconnect();
    if (frame !== null) cancelFrame(frame);
  };
}
