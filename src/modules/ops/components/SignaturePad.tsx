/**
 * components/SignaturePad.tsx — Lienzo para firmar con el dedo o el mouse. Devuelve un PNG (data URL).
 */
import { useRef, useState, type PointerEvent } from 'react';
import { Button } from '../../../components/ui/Button';

const W = 600;
const H = 200;

interface Props {
  onSave: (png: string) => void;
  saving: boolean;
  /** Nombre accesible del lienzo. */
  label?: string;
  saveLabel?: string;
}

export function SignaturePad({ onSave, saving, label = 'Firma de la persona observada', saveLabel = 'Guardar firma' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - rect.left) * W) / rect.width, ((e.clientY - rect.top) * H) / rect.height] as const;
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(...point(e));
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext('2d');
    ctx?.lineTo(...point(e));
    ctx?.stroke();
    setEmpty(false);
  };
  const clear = () => {
    ref.current?.getContext('2d')?.clearRect(0, 0, W, H);
    setEmpty(true);
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={ref}
        width={W}
        height={H}
        aria-label={label}
        className="w-full max-w-xl touch-none rounded-md border border-dashed border-slate-400 bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (drawing.current = false)}
        onPointerCancel={() => (drawing.current = false)}
      />
      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={clear} disabled={empty}>
          Borrar
        </Button>
        <Button type="button" loading={saving} disabled={empty} onClick={() => ref.current && onSave(ref.current.toDataURL('image/png'))}>
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
