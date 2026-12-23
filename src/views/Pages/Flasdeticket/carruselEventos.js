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

// Imagen del banner en el telefono. "redirect" guarda la imagen para celular, pero en banners hechos a mano a veces tiene el
// enlace del boton (ej. un formulario de Google) o nada: ahi el banner salia vacio. En ese caso se usa la imagen de PC.
export function imagenMovil(fila) {
  const movil = String((fila && fila.redirect) || "").trim();
  const esImagen = /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(movil) || /\/(upload|store)\/img\//i.test(movil);
  return esImagen ? movil : ((fila && fila.link_img) || "");
}
