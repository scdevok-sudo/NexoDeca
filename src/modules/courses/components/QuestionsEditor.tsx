/** QuestionsEditor.tsx — Banco de preguntas de opción múltiple, con una correcta por pregunta. */
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { MAX_PREGUNTAS, type CourseForm } from '../schemas';

type Pregunta = CourseForm['preguntas'][number];

export function QuestionsEditor({ preguntas, onChange }: { preguntas: Pregunta[]; onChange: (p: Pregunta[]) => void }) {
  const set = (i: number, patch: Partial<Pregunta>) => onChange(preguntas.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  return (
    <div className="space-y-4">
      <h2 className="font-semibold text-slate-900">Preguntas ({preguntas.length})</h2>
      {preguntas.map((q, i) => (
        <fieldset key={i} className="space-y-2 border-t border-slate-100 pt-3">
          <legend className="sr-only">Pregunta {i + 1}</legend>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input label={`Pregunta ${i + 1}`} maxLength={500} value={q.enunciado} onChange={(e) => set(i, { enunciado: e.target.value })} />
            </div>
            <Button type="button" variant="secondary" aria-label={`Quitar la pregunta ${i + 1}`} onClick={() => onChange(preguntas.filter((_, j) => j !== i))}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {q.opciones.map((opcion, k) => (
            <div key={k} className="flex items-center gap-2">
              <input
                type="radio"
                className="h-4 w-4 shrink-0"
                name={`correcta-${i}`}
                aria-label={`La opción ${k + 1} es la correcta`}
                checked={q.correcta === k}
                onChange={() => set(i, { correcta: k })}
              />
              <div className="flex-1">
                <Input
                  aria-label={`Opción ${k + 1} de la pregunta ${i + 1}`}
                  maxLength={300}
                  value={opcion}
                  onChange={(e) => set(i, { opciones: q.opciones.map((o, m) => (m === k ? e.target.value : o)) })}
                />
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={q.opciones.length >= 6} onClick={() => set(i, { opciones: [...q.opciones, ''] })}>
              Agregar opción
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={q.opciones.length <= 2}
              onClick={() => set(i, { opciones: q.opciones.slice(0, -1), correcta: q.correcta >= q.opciones.length - 1 ? -1 : q.correcta })}
            >
              Quitar la última
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="secondary"
        disabled={preguntas.length >= MAX_PREGUNTAS}
        onClick={() => onChange([...preguntas, { enunciado: '', opciones: ['', ''], correcta: -1 }])}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Agregar pregunta
      </Button>
    </div>
  );
}
