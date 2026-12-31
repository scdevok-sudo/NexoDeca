/**
 * components/ui/Table.tsx — Tabla genérica con scroll horizontal en mobile.
 * Módulo: Setup.
 *
 * Estilo (minimal premium): encabezado chico en slate-500, líneas finas entre filas (sin zebra), hover slate-50,
 * celdas con aire (px-4 py-3). Columnas numéricas con `align: 'right'` (+ `mono` para DNI, horas, cantidades).
 * `rowHref` agrega al final una columna "Ver detalle" visible y hace clickeable toda la fila (stretched-link: un solo
 * link por fila para teclado y lectores de pantalla). Los botones de otras celdas necesitan `relative z-10`.
 * En tablas con selección (checkboxes) va `filaClickeable={false}`: se navega solo desde "Ver detalle", porque un clic
 * cerca del checkbox abría el detalle y se perdía la selección.
 *
 * `onRowAction` es lo mismo pero sin navegar (abre un popup): "Ver detalle" es un botón.
 *
 * TODO(SETUP): orden por columna (las tablas de M2 piden orden por apellido/nombre y fecha de ingreso).
 * Mobile (<768px): en vez de la tabla se muestra una lista de tarjetas, una por fila: la primera columna es el título,
 * las demás van como "etiqueta: valor" y las columnas con `actions: true` (botones: Desactivar, Descargar…) quedan al pie
 * de la tarjeta, completas. Desde md (768px) vuelve la tabla de siempre.
 */

import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from './EmptyState';

export interface Column<T> {
  header: string;
  render: (row: T) => ReactNode;
  /** Columnas numéricas (horas, cantidades, DNI) a la derecha. */
  align?: 'right';
  /** Columna de botones (Desactivar, Descargar…): en las tarjetas mobile va al pie, sin etiqueta. */
  actions?: boolean;
  /** Fuente monoespaciada para escanear números más fácil. */
  mono?: boolean;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyText?: string;
  /** Si se pasa, cada fila navega a esa ruta y suma la columna "Ver detalle". */
  rowHref?: (row: T) => string;
  /** Alternativa a `rowHref`: "Ver detalle" llama a esto en vez de navegar. */
  onRowAction?: (row: T) => void;
  actionLabel?: string;
  /** false = solo "Ver detalle" navega, no toda la fila (tablas con selección). */
  filaClickeable?: boolean;
}

function cellClass<T>(c: Column<T>): string {
  return (c.align === 'right' ? 'text-right ' : '') + (c.mono ? 'font-mono tabular-nums ' : '');
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  emptyText = 'Todavía no hay nada para mostrar',
  rowHref,
  onRowAction,
  actionLabel = 'Ver detalle',
  filaClickeable = true,
}: Props<T>) {
  const estirado = filaClickeable ? "after:absolute after:inset-0 after:content-[''] " : '';
  const conDetalle = Boolean(rowHref || onRowAction);
  const clickeable = conDetalle && filaClickeable;
  const detalle = (row: T, extra: string) => {
    const className = estirado + extra + 'inline-flex items-center gap-1 rounded-md font-medium text-brand-700 transition-colors duration-150 hover:text-brand-900 active:text-brand-900 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-brand-500';
    const contenido = (
      <>
        {actionLabel}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </>
    );
    return rowHref ? (
      <Link to={rowHref(row)} className={className}>
        {contenido}
      </Link>
    ) : (
      <button type="button" onClick={() => onRowAction?.(row)} className={className + ' cursor-pointer'}>
        {contenido}
      </button>
    );
  };
  if (rows.length === 0) return <EmptyState title={emptyText} />;
  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={'px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ' + cellClass(c)}>
                {c.header}
              </th>
            ))}
            {conDetalle && (
              <th className="px-4 py-3">
                <span className="sr-only">Acciones</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={
                'border-b border-slate-100 transition-colors duration-150 hover:bg-slate-50 motion-reduce:transition-none' +
                (clickeable ? ' relative cursor-pointer' : '')
              }
            >
              {columns.map((c) => (
                <td key={c.header} className={'px-4 py-3 text-slate-700 ' + cellClass(c)}>
                  {c.render(row)}
                </td>
              ))}
              {conDetalle && <td className="px-4 py-3 text-right whitespace-nowrap">{detalle(row, '')}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
      <ul className="space-y-2 p-1 md:hidden">
        {rows.map((row) => {
          const dataCols = columns.filter((c) => !c.actions);
          const [titleCol, ...rest] = dataCols;
          const actionCols = columns.filter((c) => c.actions);
          return (
            <li
              key={rowKey(row)}
              className={'relative rounded-lg border border-slate-200 bg-white p-3 ' + (clickeable ? 'cursor-pointer' : '')}
            >
              {titleCol && <div className="font-semibold text-slate-900">{titleCol.render(row)}</div>}
              {rest.length > 0 && (
                <dl className="mt-2 space-y-1.5">
                  {rest.map((c) => (
                    <div key={c.header} className="flex items-start justify-between gap-3 text-sm">
                      <dt className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{c.header}</dt>
                      <dd className={'min-w-0 text-right text-slate-700 ' + (c.mono ? 'font-mono tabular-nums' : '')}>
                        {c.render(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {actionCols.length > 0 && (
                <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 empty:hidden">
                  {actionCols.map((c) => (
                    <Fragment key={c.header}>{c.render(row)}</Fragment>
                  ))}
                </div>
              )}
              {conDetalle && detalle(row, 'mt-3 text-sm ')}
            </li>
          );
        })}
      </ul>
    </>
  );
}
