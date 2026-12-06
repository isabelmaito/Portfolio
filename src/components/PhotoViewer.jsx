import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const STEP = 1.25;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * A photo opened over the page, centered, with a close button on its top-right corner.
 * Computer: zoom buttons below it and the mouse wheel. Phone: pinch with two fingers.
 * When zoomed in, dragging moves the photo. Esc, the X or a tap outside the photo closes it.
 */
export const PhotoViewer = forwardRef(function PhotoViewer({ src, alt, size }, ref) {
  const { t } = useTranslation();
  const dialogRef = useRef(null);
  const frameRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [moving, setMoving] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  useImperativeHandle(ref, () => ({ open: () => dialogRef.current?.showModal() }), []);

  // Keeps the photo covering its frame: it can move only as far as the zoom made it bigger.
  const fit = ({ scale, x, y }) => {
    const box = frameRef.current?.getBoundingClientRect();
    const s = clamp(scale, MIN_SCALE, MAX_SCALE);
    if (!box || s === 1) return { scale: s, x: 0, y: 0 };
    const maxX = ((s - 1) * box.width) / 2;
    const maxY = ((s - 1) * box.height) / 2;
    return { scale: s, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
  };

  const zoomBy = (factor) => setView((current) => fit({ ...current, scale: current.scale * factor }));
  const reset = () => setView({ scale: 1, x: 0, y: 0 });

  // The wheel needs a non-passive listener to stop the page behind from scrolling.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? STEP : 1 / STEP);
    };
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
  });

  const startGesture = () => {
    const points = [...pointers.current.values()];
    gesture.current =
      points.length >= 2
        ? { kind: 'pinch', dist: distance(points[0], points[1]), view: viewRef.current }
        : points.length === 1
          ? { kind: 'pan', from: points[0], view: viewRef.current }
          : null;
  };

  const onPointerDown = (event) => {
    // Keeps the drag going if the finger leaves the photo; some browsers refuse it, which is harmless.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* the gesture still works while the pointer stays over the photo */
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    startGesture();
    setMoving(true);
  };

  const onPointerMove = (event) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const current = gesture.current;
    const points = [...pointers.current.values()];
    if (current?.kind === 'pinch' && points.length >= 2) {
      const ratio = distance(points[0], points[1]) / current.dist;
      setView(fit({ ...current.view, scale: current.view.scale * ratio }));
    } else if (current?.kind === 'pan' && current.view.scale > 1) {
      setView(fit({ ...current.view, x: current.view.x + points[0].x - current.from.x, y: current.view.y + points[0].y - current.from.y }));
    }
  };

  const onPointerUp = (event) => {
    pointers.current.delete(event.pointerId);
    // Lifting one of two fingers continues as a drag from where the other one is.
    startGesture();
    if (pointers.current.size === 0) setMoving(false);
  };

  const close = () => dialogRef.current?.close();
  const percent = Math.round(view.scale * 100);

  return (
    <dialog
      ref={dialogRef}
      className="photo-viewer"
      aria-label={alt || t('photo.label')}
      onClose={reset}
      // A tap on the dark area (the dialog itself, outside the photo and the buttons) closes it.
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <div
        ref={frameRef}
        className={`photo-viewer-frame ${view.scale > 1 ? 'zoomed' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          src={src}
          alt={alt}
          width={size?.width}
          height={size?.height}
          draggable="false"
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            transition: moving ? 'none' : 'transform 0.15s ease',
          }}
        />
        <button
          type="button"
          className="photo-viewer-close"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={close}
          aria-label={t('photo.close')}
          title={t('photo.close')}
        >
          <X aria-hidden="true" />
        </button>
      </div>

      {/* Computer only: on a phone the zoom is the two-finger pinch. */}
      <div className="photo-viewer-zoom" role="group" aria-label={t('photo.zoom')}>
        <button type="button" onClick={() => zoomBy(1 / STEP)} disabled={view.scale <= MIN_SCALE} aria-label={t('photo.zoomOut')} title={t('photo.zoomOut')}>
          <ZoomOut aria-hidden="true" />
        </button>
        <button type="button" className="photo-viewer-percent" onClick={reset} title={t('photo.zoomReset')}>
          {percent}%
        </button>
        <button type="button" onClick={() => zoomBy(STEP)} disabled={view.scale >= MAX_SCALE} aria-label={t('photo.zoomIn')} title={t('photo.zoomIn')}>
          <ZoomIn aria-hidden="true" />
        </button>
      </div>
    </dialog>
  );
});
