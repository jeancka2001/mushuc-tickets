/* Evento con la fecha por confirmar (eventos.fecha_por_confirmar = 1): se cambio de fecha y la nueva aun no se sabe.
   Sigue ACTIVO y se vende como siempre, pero en ningun lado se muestra la fecha ni la hora (sale "Fecha por confirmar")
   y no se da por terminado aunque la fecha guardada ya haya pasado. La fecha guardada queda solo para ordenar. */

export const TEXTO_FECHA_POR_CONFIRMAR = "Fecha por confirmar";

export const fechaPorConfirmar = (evento) => {
    const v = evento?.fecha_por_confirmar;
    return v === true || Number(v) === 1 || String(v).toLowerCase() === "true";
};

/* true si el evento todavia no termino: fecha por confirmar, o su fecha (hasta las 23:59:59) aun no pasa */
export const eventoVigente = (evento, ahora = new Date()) =>
    fechaPorConfirmar(evento) || new Date(`${String(evento?.fechaConcierto || "").slice(0, 10)} 23:59:59`) > ahora;

/* Texto de la fecha para mostrar: "Fecha por confirmar" o lo que devuelva formatear(evento) */
export const textoFechaEvento = (evento, formatear = (e) => e?.fechaConcierto || "") =>
    fechaPorConfirmar(evento) ? TEXTO_FECHA_POR_CONFIRMAR : formatear(evento);

/* Hora para mostrar ("" si la fecha esta por confirmar) */
export const horaEvento = (evento) => (fechaPorConfirmar(evento) ? "" : evento?.horaConcierto || "");
