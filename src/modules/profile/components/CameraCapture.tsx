/**
 * CameraCapture.tsx — Vista previa de la cámara y disparo. Se apaga al desmontarse (al cerrar el popup).
 */
import { useEffect, useRef, useState } from 'react';
import { Aviso } from '../../../components/ui/Aviso';
import { Button } from '../../../components/ui/Button';
import { recortar } from '../foto';

export function CameraCapture({ onCapture }: { onCapture: (jpg: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [lista, setLista] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let cerrada = false;
    const apagar = () => stream?.getTracks().forEach((t) => t.stop());
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        // Si se cerró mientras se pedía el permiso, no queda la cámara prendida.
        if (cerrada) return apagar();
        video.current!.srcObject = stream;
      } catch {
        setError(true);
      }
    })();
    return () => {
      cerrada = true;
      apagar();
    };
  }, []);

  // La cámara se corta ya con el disparo, sin esperar a que termine de cerrarse el popup.
  const disparar = () => {
    const v = video.current!;
    const jpg = recortar(v, v.videoWidth, v.videoHeight);
    (v.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
    onCapture(jpg);
  };

  if (error) {
    return <Aviso tono="rojo">No se pudo usar la cámara. Revisá el permiso del navegador o subí una foto desde el dispositivo.</Aviso>;
  }
  return (
    <div className="space-y-3">
      {/* Espejada como una selfie; la foto que se guarda no se espeja. */}
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={() => setLista(true)}
        className="mx-auto aspect-[3/4] w-full max-w-xs -scale-x-100 rounded-md bg-slate-900 object-cover"
      />
      <Button
        type="button"
        className="w-full"
        disabled={!lista}
        onClick={disparar}
      >
        Sacar foto
      </Button>
    </div>
  );
}
