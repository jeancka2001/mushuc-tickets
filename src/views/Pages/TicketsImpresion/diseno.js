import { TEXTO_FECHA_POR_CONFIRMAR, fechaPorConfirmar } from "utils/fechaEvento";
import { displayMesaNombre } from "utils/constantes";

// Logica pura del diseno del boleto impreso: campos dinamicos, datos de un boleto,
// plantilla inicial y operaciones sobre elementos. Todas las medidas en milimetros.

// Campos que se pueden poner en cualquier texto como {clave}. "fila", "silla", "mesa" y "numero"
// los llena la impresion con los datos de cada asiento; "reservada" y "nombre" se escriben al
// imprimir una reservada (en una normal quedan vacios); el resto sale del evento/localidad.
export const CAMPOS = [
    { clave: "localidad", texto: "Localidad" },
    { clave: "fila", texto: "Fila" },
    { clave: "silla", texto: "Silla / asiento" },
    { clave: "mesa", texto: "Mesa" },
    { clave: "numero", texto: "Numeración del boleto" },
    { clave: "reservada", texto: "Texto de reservada (se escribe al imprimir)" },
    { clave: "nombre", texto: "Nombre del titular (reservadas y cortesías)" },
    { clave: "precio", texto: "Precio final (total)" },
    { clave: "precio_base", texto: "Precio base (sin IVA ni comisiones)" },
    { clave: "comision", texto: "Comisión / servicio por boleto" },
    { clave: "iva", texto: "IVA" },
    { clave: "comision_bancaria", texto: "Comisión del método de pago" },
    { clave: "descuento", texto: "Descuento aplicado ($)" },
    { clave: "descuento_pct", texto: "Descuento aplicado (%)" },
    { clave: "cortesia", texto: "Texto de cortesía (solo en cortesías)" },
    { clave: "codigo", texto: "Código (el del QR)" },
    { clave: "evento", texto: "Nombre del evento" },
    { clave: "fecha", texto: "Fecha completa" },
    { clave: "fecha_corta", texto: "Fecha corta (dd/mm/aaaa)" },
    { clave: "dia_semana", texto: "Día de la semana" },
    { clave: "dia", texto: "Día del mes" },
    { clave: "mes", texto: "Mes" },
    { clave: "anio", texto: "Año" },
    { clave: "hora", texto: "Hora" },
    { clave: "lugar", texto: "Lugar" },
    { clave: "ciudad", texto: "Ciudad" },
]

export const TAMANOS = [
    { nombre: "Boleto 170 x 55 mm", ancho: 170, alto: 55 },
    { nombre: "Boleto térmico 5.5 x 2 pulg (140 x 51 mm)", ancho: 139.7, alto: 50.8 },
    { nombre: "Boleto térmico 8 x 3.25 pulg (203 x 83 mm)", ancho: 203.2, alto: 82.6 },
    { nombre: "Boleto 7 x 2.75 pulg (178 x 70 mm)", ancho: 177.8, alto: 69.9 },
    { nombre: "Media hoja A4 horizontal (210 x 99 mm)", ancho: 210, alto: 99 },
]

export const FUENTES = ["Arial", "Arial Black", "Impact", "Helvetica", "Verdana", "Tahoma", "Trebuchet MS", "Georgia", "Times New Roman", "Courier New"]

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]

// "2026-11-14" -> Date local (sin el corrimiento de zona horaria de new Date("2026-11-14"))
const leerFecha = (texto) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texto || ""))
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

export const precioTexto = (valor) => {
    const n = Number(valor)
    return valor === "" || valor === null || valor === undefined || !Number.isFinite(n) ? "" : `$ ${n.toFixed(2)}`
}

// Datos del evento que no cambian de un boleto a otro
export function datosEvento(evento) {
    const datos = datosEventoConFecha(evento)
    // Fecha por confirmar: el boleto impreso no lleva fecha ni hora
    return fechaPorConfirmar(evento)
        ? { ...datos, fecha: TEXTO_FECHA_POR_CONFIRMAR, fecha_corta: "Por confirmar", dia_semana: "", dia: "", mes: "", anio: "", hora: "" }
        : datos
}

function datosEventoConFecha(evento) {
    const e = evento || {}
    const fecha = leerFecha(e.fechaConcierto)
    const dd = fecha ? String(fecha.getDate()).padStart(2, "0") : ""
    const mm = fecha ? String(fecha.getMonth() + 1).padStart(2, "0") : ""
    return {
        evento: e.nombreConcierto || "",
        fecha: fecha ? `${DIAS[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}` : "",
        fecha_corta: fecha ? `${dd}/${mm}/${fecha.getFullYear()}` : "",
        dia_semana: fecha ? DIAS[fecha.getDay()] : "",
        dia: dd,
        mes: fecha ? MESES[fecha.getMonth()] : "",
        anio: fecha ? String(fecha.getFullYear()) : "",
        hora: String(e.horaConcierto || "").slice(0, 5),
        lugar: e.lugarConcierto || "",
        ciudad: e.cuidadConcert || e.ciudadConcierto || "",
        imagen_evento: e.imagenConcierto || "",
    }
}

// Datos de un boleto concreto: evento + localidad + asiento
const textoCampo = (v) => (v === null || v === undefined ? "" : String(v))

/* detalle: desglose de precios.js (base, comision, iva, comision_bancaria, descuento, descuento_pct, total).
   Sin detalle, {precio} es "precio" y {precio_base} tambien. cortesia: texto del cuadro {cortesia};
   cortesiaEnPrecio: si {precio} dice ese texto en vez de "$ 0.00". */
export function datosBoleto(evento, {
    localidad = "", precio = "", fila = "", silla = "", mesa = "", numero = "", codigo = "", reservada = "", nombre = "",
    detalle = null, cortesia = "", cortesiaEnPrecio = false,
} = {}) {
    const d = detalle || { base: precio, comision: 0, iva: 0, comision_bancaria: 0, descuento: 0, descuento_pct: 0, total: precio }
    const total = cortesia && cortesiaEnPrecio ? cortesia : precioTexto(d.total)
    return {
        ...datosEvento(evento),
        localidad: textoCampo(localidad),
        precio: total,
        precio_base: precioTexto(d.base),
        comision: precioTexto(d.comision),
        iva: precioTexto(d.iva),
        comision_bancaria: precioTexto(d.comision_bancaria),
        descuento: Number(d.descuento) > 0 ? precioTexto(d.descuento) : "",
        descuento_pct: Number(d.descuento_pct) > 0 ? `${Number(d.descuento_pct)}%` : "",
        cortesia: textoCampo(cortesia),
        fila: textoCampo(fila),
        silla: textoCampo(silla),
        mesa: textoCampo(mesa),
        numero: textoCampo(numero),
        codigo: textoCampo(codigo),
        reservada: textoCampo(reservada),
        nombre: textoCampo(nombre),
    }
}

// Datos de un boleto a partir de una impresion registrada en el backend (/impresiones/registrar)
// Se imprime el precio guardado en la impresion (precio_total + desglose); las anteriores sin precio usan el de la localidad
export const datosDeImpresion = (evento, p, { cortesiaEnPrecio = true } = {}) => {
    const conPrecio = p.precio_total !== null && p.precio_total !== undefined
    const detalle = conPrecio ? { ...(p.precio_detalle || { base: p.precio_total }), total: p.precio_total } : null
    return datosBoleto(evento, {
        localidad: p.localidad, precio: p.precio, fila: p.fila, silla: p.silla, mesa: p.mesa ? displayMesaNombre(p.mesa) : "", numero: p.numero, codigo: p.codigo,
        reservada: p.tipo === "reservada" ? p.texto_reservada : "",
        nombre: p.tipo === "reservada" || p.tipo === "cortesia" ? p.nombre : "",
        cortesia: p.tipo === "cortesia" ? p.texto_reservada || "CORTESÍA" : "",
        cortesiaEnPrecio: p.tipo === "cortesia" && cortesiaEnPrecio,
        detalle,
    })
}

// "Fila {fila}, Silla {silla}" -> "Fila A, Silla 12". Un campo desconocido se deja tal cual
// para que se note en la vista previa.
export function rellenar(plantilla, datos) {
    return String(plantilla ?? "").replace(/\{([a-z_]+)\}/g, (todo, clave) =>
        Object.prototype.hasOwnProperty.call(datos || {}, clave) ? String(datos[clave] ?? "") : todo)
}

// true si la plantilla usa campos y TODOS vienen vacios (ej. "{reservada}" en un boleto normal).
// Sirve para "ocultar si esta vacio": el cuadro de reservada no sale en los boletos normales.
export function camposVacios(plantilla, datos) {
    const claves = [...String(plantilla ?? "").matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1])
    return claves.length > 0 && claves.every((k) => Object.prototype.hasOwnProperty.call(datos || {}, k) && String(datos[k] ?? "").trim() === "")
}

let contador = 0
export const nuevoId = () => `e${Date.now().toString(36)}${(contador++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const ESTILO_TEXTO = {
    fuente: "Arial", tamano: 9, negrita: false, cursiva: false, subrayado: false, mayusculas: false,
    color: "#000000", fondo: "", alineacion: "left", vertical: "middle", espaciado: 0, interlineado: 1.1,
    ajustar: true, multilinea: false, borde: "#000000", grosorBorde: 0, radio: 0, ocultarVacio: false,
}

const BASES = {
    texto: { w: 40, h: 6, texto: "Texto", ...ESTILO_TEXTO },
    qr: { w: 18, h: 18, valor: "{codigo}", color: "#000000", fondo: "#ffffff", nivel: "M" },
    imagen: { w: 30, h: 20, src: "", ajuste: "contain", grises: false, opacidad: 1 },
    rect: { w: 30, h: 15, fondo: "", borde: "#000000", grosor: 0.4, radio: 1, estiloBorde: "solid" },
    linea: { w: 2, h: 40, orientacion: "v", color: "#000000", grosor: 0.3, estiloLinea: "dashed" },
}

export function crearElemento(tipo, propiedades = {}) {
    return { id: nuevoId(), tipo, x: 5, y: 5, rot: 0, visible: true, bloqueado: false, nombre: "", ...BASES[tipo], ...propiedades }
}

// Diseno guardado -> diseno completo: a cada elemento le completa las propiedades que no
// tenia (disenos guardados antes de agregar una opcion nueva) sin tocar las que ya tiene.
export function normalizarDiseno(d) {
    return {
        version: 1,
        fondo: "#ffffff",
        ...d,
        ancho: Number(d.ancho),
        alto: Number(d.alto),
        elementos: (Array.isArray(d.elementos) ? d.elementos : []).map((el) => ({ ...crearElemento(el.tipo), ...el })),
    }
}

const texto = (texto, x, y, w, h, extra = {}) => crearElemento("texto", { texto, x, y, w, h, ...extra })

// Plantilla inicial (parecida a los boletos que se imprimen hoy): cuerpo con fecha, QR, imagen y
// nombre del evento, y dos talones separados por lineas de corte, cada uno con su QR.
export function plantillaInicial(evento, ancho = 170, alto = 55) {
    const corte1 = Math.round(ancho * 0.6)
    const corte2 = Math.round(ancho * 0.77)
    const talon1 = { x: corte1 + 1, w: corte2 - corte1 - 2 }
    const talon2 = { x: corte2 + 1, w: ancho - corte2 - 2 }
    const negrita = { negrita: true }
    const centro = { alineacion: "center" }
    const girado = { rot: 90, alineacion: "center", negrita: true }
    return {
        version: 1,
        ancho,
        alto,
        fondo: "#ffffff",
        elementos: [
            // cuerpo (la imagen va primero: queda al fondo y los textos se dibujan encima)
            crearElemento("imagen", { x: 68, y: 2, w: corte1 - 70, h: 40, src: "{imagen_evento}", ajuste: "cover", grises: true, nombre: "Imagen del evento" }),
            crearElemento("rect", { x: 3, y: 3, w: 22, h: 20, grosor: 0.6, radio: 1.5, nombre: "Cuadro de fecha" }),
            texto("{dia_semana}", 3.5, 4, 21, 4, { ...negrita, ...centro, mayusculas: true, tamano: 8 }),
            texto("{dia}", 3.5, 8, 21, 9, { ...negrita, ...centro, tamano: 24, fuente: "Arial Black" }),
            texto("{mes}", 3.5, 17.5, 21, 4, { ...negrita, ...centro, mayusculas: true, tamano: 7 }),
            texto("Fila {fila}, Silla {silla}", 1, 24.5, 26, 4.5, { ...negrita, ...centro, tamano: 8 }),
            crearElemento("qr", { x: 4, y: 30, w: 20, h: 20 }),
            texto("{ciudad}", 28, 3, 40, 5.5, { ...negrita, ...centro, mayusculas: true, tamano: 13, fuente: "Arial Black" }),
            texto("{lugar}", 28, 8.5, 40, 5, { ...negrita, ...centro, mayusculas: true, tamano: 11 }),
            texto("{evento}", 27, 16, 45, 16, { ...negrita, ...centro, mayusculas: true, tamano: 26, fuente: "Impact" }),
            texto("{localidad}", 27, 45, 45, 6, { ...negrita, ...centro, mayusculas: true, tamano: 10 }),
            texto("{precio}", 72, 45, corte1 - 74, 6, { ...negrita, ...centro, tamano: 12 }),
            crearElemento("linea", { x: corte1 - 1, y: 0, w: 2, h: alto, nombre: "Corte 1" }),
            // talon 1
            crearElemento("qr", { x: talon1.x + 1, y: 3, w: 13, h: 13 }),
            texto("{evento}", talon1.x + 14, 3, 6, 22, { ...girado, tamano: 9, mayusculas: true }),
            texto("{precio}", talon1.x + 1, 17, 13, 5, { ...negrita, ...centro, tamano: 9 }),
            texto("{localidad}", talon1.x, 26, 7, alto - 28, { ...girado, tamano: 6, mayusculas: true }),
            texto("Fila {fila}, Silla {silla}", talon1.x + 8, 26, 8, alto - 28, { ...girado, tamano: 8 }),
            crearElemento("linea", { x: corte2 - 1, y: 0, w: 2, h: alto, nombre: "Corte 2" }),
            // talon 2
            texto("{localidad}", talon2.x, 3, talon2.w, 4, { ...negrita, ...centro, mayusculas: true, tamano: 6 }),
            texto("Fila {fila}, Silla {silla}", talon2.x, 8, talon2.w, 5, { ...negrita, ...centro, tamano: 8 }),
            texto("{evento}", talon2.x, 15, 6, 22, { ...girado, tamano: 9, mayusculas: true }),
            crearElemento("qr", { x: talon2.x + talon2.w / 2 - 8, y: 16, w: 16, h: 16 }),
            texto("{lugar}", talon2.x + talon2.w - 6, 15, 6, 22, { ...girado, tamano: 6, mayusculas: true }),
            texto("{precio}", talon2.x, 40, talon2.w, 5, { ...negrita, ...centro, tamano: 9 }),
            texto("N° {numero}", talon2.x, 46, talon2.w, 4, { ...centro, tamano: 7 }),
        ],
    }
}

const redondear = (n) => Math.round(n * 100) / 100

// Gira 90 grados manteniendo el centro: el recuadro en el papel cambia ancho por alto
export function rotarElemento(el) {
    const cx = el.x + el.w / 2
    const cy = el.y + el.h / 2
    return { ...el, rot: ((el.rot || 0) + 90) % 360, w: el.h, h: el.w, x: redondear(cx - el.h / 2), y: redondear(cy - el.w / 2) }
}

export function duplicarElemento(el, desplazamiento = 3) {
    return { ...el, id: nuevoId(), x: redondear(el.x + desplazamiento), y: redondear(el.y + desplazamiento), bloqueado: false }
}

// Nombre para la lista de capas
export function nombreElemento(el) {
    if (el.nombre) return el.nombre
    if (el.tipo === "texto") return String(el.texto || "Texto").slice(0, 40)
    if (el.tipo === "qr") return `QR ${el.valor || ""}`.trim()
    if (el.tipo === "imagen") return el.src === "{imagen_evento}" ? "Imagen del evento" : "Imagen"
    if (el.tipo === "rect") return "Rectángulo"
    if (el.tipo === "linea") return el.orientacion === "h" ? "Línea horizontal" : "Línea vertical"
    return el.tipo
}

// Ajusta posicion/medidas a la grilla y a minimos validos
export const ajustar = (valor, paso) => (paso ? Math.round(valor / paso) * paso : redondear(valor))
