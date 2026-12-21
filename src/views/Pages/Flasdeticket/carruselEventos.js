// Carrusel de la pagina: mezcla los banners hechos a mano (Noticias) con los banners automaticos de cada evento
// (carrusel_informativo.codigo_evento). Un banner automatico siempre usa el evento VIVO del listado publico
// (precios, estado, localidades al dia) y desaparece solo cuando el evento ya no esta activo, termino o se borro.
// Los banners hechos a mano no cambian. Mientras el listado de eventos no ha cargado se muestran tal cual
// llegaron del servidor (con la copia del evento que guardan) para no dejar el carrusel vacio un instante.
export function carruselConEventos(filas, eventos, eventosCargados) {
  if (!Array.isArray(filas)) return [];
  return filas.reduce((lista, fila) => {
    const codigo = fila && fila.codigo_evento;
    if (!codigo) { lista.push(fila); return lista; }
    if (!eventosCargados) { lista.push(fila); return lista; }
    const vivo = (eventos || []).find((e) => String(e && e.codigoEvento) === String(codigo));
    if (vivo) lista.push({ ...fila, evento: JSON.stringify(vivo) });
    return lista;
  }, []);
}
