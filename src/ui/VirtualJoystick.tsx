import { useRef, useState } from 'react';

interface Props {
  onChange: (x: number, y: number) => void;
}

export function VirtualJoystick({ onChange }: Props) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        dragging.current = false;
        setKnob({ x: 0, y: 0 });
        onChange(0, 0);
      }}
      className="relative w-24 h-24 rounded-full studio-surface select-none touch-none flex items-center justify-center cursor-pointer"
      aria-label="Virtual driving joystick"
    >
      <div
        className="w-10 h-10 rounded-full bg-amber-500/90 border border-amber-200/40 pointer-events-none"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
