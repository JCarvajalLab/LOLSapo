/** Título de sección, siempre fuera de su caja y con la misma altura, para alinear columnas. */
export function TituloSeccion({ id, children }) {
  return (
    <h2 id={id} className="titulo-seccion mb-3 flex h-8 items-center gap-2.5">
      <span aria-hidden="true" className="h-4 w-1 shrink-0 rounded-full bg-sapo/85" />
      <span className="flex min-w-0 items-center gap-2">{children}</span>
    </h2>
  );
}
