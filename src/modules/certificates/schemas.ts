/**
 * schemas.ts — Esquemas zod de validación.
 * Módulo: M7 · Certificados (spec §7)
 *
 * Qué tiene que hacer:
 *  - Completar las reglas de la spec. La validación del cliente es comodidad: el servidor/RLS repite todo.
 */

import { z } from 'zod';

// REGLA DE NEGOCIO: el único dato de entrada de la consulta pública es el DNI exacto.
// Se aceptan puntos y espacios ("30.123.456"), como en Personal; se normalizan antes de validar
//   (la Edge Function certificates-by-dni hace lo mismo).
export const dniLookupSchema = z.object({
  dni: z
    .string()
    .transform((s) => s.trim().replace(/[.\s]/g, ''))
    .pipe(z.string().regex(/^\d{7,8}$/, 'Ingresá tu DNI: 7 u 8 números')),
});

export type DniLookupValues = z.infer<typeof dniLookupSchema>;

/** Firma del Responsable de Seg. e Higiene. El nombre es obligatorio; cargo y matrícula son opcionales. */
// Sin < ni >: no se aceptan HTML ni scripts en datos que salen al certificado (espejo de los CHECK cert_signatures_*, 0029).
const sinHtml = (s: string) => !/[<>]/.test(s);
const SIN_HTML = 'No puede contener < ni >';

export const signatureSettingsSchema = z.object({
  nombre: z.string().trim().min(1, 'Ingresá el nombre').max(120, 'Máximo 120 caracteres').refine(sinHtml, SIN_HTML),
  cargo: z.string().trim().max(120, 'Máximo 120 caracteres').refine(sinHtml, SIN_HTML),
  matricula: z.string().trim().max(60, 'Máximo 60 caracteres').refine(sinHtml, SIN_HTML),
});
export type SignatureSettingsFormValues = z.infer<typeof signatureSettingsSchema>;
