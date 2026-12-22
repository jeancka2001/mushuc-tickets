/* Localidades gratis (Evento > Precios > Editar > "Localidad gratis"; backend: function/localidadesGratis.js).
   Los boletos gratis se piden SOLOS (sin otras localidades en la misma compra) con el metodo "Gratis": no se paga
   nada, la compra queda pagada al momento y los boletos llegan al correo. */

export const FORMA_PAGO_GRATIS = "Gratis";
export const MAX_GRATIS_DEFECTO = 2;

export const esLocalidadGratis = (l) => Number(l && l.gratis) === 1;

// Item del carrito (TiendaIten): la localidad va en localidaEspacio
export const itemEsGratis = (item) => esLocalidadGratis(item && item.localidaEspacio) || esLocalidadGratis(item);

// { vacio, todoGratis, mezclado } del carrito
export function estadoCarritoGratis(items) {
    const lista = (Array.isArray(items) ? items : []).filter(Boolean);
    const gratis = lista.filter(itemEsGratis).length;
    return { vacio: lista.length === 0, todoGratis: lista.length > 0 && gratis === lista.length, mezclado: gratis > 0 && gratis < lista.length };
}

// Texto del precio de una localidad en la pagina: "GRATIS" o "$precio"
export const textoPrecioLocalidad = (l, precio) => (esLocalidadGratis(l) ? "GRATIS" : `$${precio ?? ""}`);

export const maximoGratis = (l) => {
    const n = parseInt(l && l.max_gratis_por_persona, 10);
    return Number.isFinite(n) && n > 0 ? n : MAX_GRATIS_DEFECTO;
};

// Boletos de una localidad que ya estan en el carrito (el carrito agrupa por nombre de localidad)
export const cantidadEnCarrito = (items, localidad) => (Array.isArray(items) ? items : [])
    .filter((it) => it && it.localidad === localidad)
    .reduce((s, it) => s + (Number(it.cantidad) || 0), 0);

// true si al agregar `agregar` boletos de una localidad gratis se pasa del maximo por persona
export const superaMaximoGratis = (precio, items, agregar = 1) =>
    esLocalidadGratis(precio) && cantidadEnCarrito(items, precio.localidad) + (Number(agregar) || 0) > maximoGratis(precio);

export const mensajeMaximoGratis = (precio) =>
    `Puedes pedir máximo ${maximoGratis(precio)} boletos gratis por persona en ${(precio && precio.localidad) || "esta localidad"}.`;
