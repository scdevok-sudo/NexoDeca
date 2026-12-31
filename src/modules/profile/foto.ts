/**
 * profile/foto.ts — Lleva cualquier imagen o cuadro de video al formato de la credencial: JPEG 3:4 centrado.
 */
export const ANCHO = 600;
export const ALTO = 800;

export function recortar(fuente: CanvasImageSource, w: number, h: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const escala = Math.max(ANCHO / w, ALTO / h);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(fuente, (ANCHO - w * escala) / 2, (ALTO - h * escala) / 2, w * escala, h * escala);
  return canvas.toDataURL('image/jpeg', 0.85);
}

/** createImageBitmap respeta la orientación EXIF de las fotos del celular. */
export async function desdeArchivo(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  try {
    return recortar(img, img.width, img.height);
  } finally {
    img.close();
  }
}
