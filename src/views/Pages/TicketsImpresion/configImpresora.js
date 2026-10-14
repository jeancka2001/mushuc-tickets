import { crearElemento } from "./diseno";

// Ajustes de impresion de ESTA computadora (cada PC tiene su impresora): se guardan en el
// navegador. Corrigen el descuadre: tamano de pagina, giro, desplazamiento y escala.

const CLAVE = "tkd-impresora-v1"

export const HOJAS = {
    A4: { nombre: "A4 (210 x 297 mm)", ancho: 210, alto: 297 },
    Carta: { nombre: "Carta (216 x 279 mm)", ancho: 215.9, alto: 279.4 },
}

export const CONFIG_INICIAL = {
    modo: "boletera",   // "boletera": un boleto por pagina del tamano del boleto | "hoja": varios por hoja A4/Carta
    hoja: "A4",
    rotar: false,       // boleteras que alimentan el boleto a lo largo (pagina vertical)
    offsetX: 0,         // mm: + mueve a la derecha
    offsetY: 0,         // mm: + mueve hacia abajo
    escala: 100,        // %
    margen: 8,          // mm (solo hoja)
    separacion: 3,      // mm entre boletos (solo hoja)
    marcas: true,       // lineas de corte alrededor de cada boleto (solo hoja)
}

export function leerConfigImpresora() {
    try {
        return { ...CONFIG_INICIAL, ...JSON.parse(localStorage.getItem(CLAVE) || "{}") }
    } catch (_e) {
        return { ...CONFIG_INICIAL }
    }
}

export function guardarConfigImpresora(config) {
    try { localStorage.setItem(CLAVE, JSON.stringify(config)) } catch (_e) { /* modo privado: queda solo en memoria */ }
}

const r2 = (n) => Math.round(n * 100) / 100

/* Reparte los boletos en paginas. Devuelve:
   { pagina: { ancho, alto }, porPagina, paginas: [[{ datos, x, y }]], boleto: { ancho, alto, escala, rotar } }
   x/y: esquina del boleto en la pagina (mm). Con rotar, el boleto ocupa alto x ancho. */
export function distribuir(diseno, boletos, config = CONFIG_INICIAL) {
    const c = { ...CONFIG_INICIAL, ...config }
    const escala = (Number(c.escala) || 100) / 100
    const anchoBoleto = r2((c.rotar ? diseno.alto : diseno.ancho) * escala)
    const altoBoleto = r2((c.rotar ? diseno.ancho : diseno.alto) * escala)
    const boleto = { ancho: anchoBoleto, alto: altoBoleto, escala, rotar: !!c.rotar }
    const ox = Number(c.offsetX) || 0
    const oy = Number(c.offsetY) || 0

    if (c.modo !== "hoja") {
        return {
            pagina: { ancho: anchoBoleto, alto: altoBoleto },
            porPagina: 1,
            boleto,
            paginas: boletos.map((datos) => [{ datos, x: ox, y: oy }]),
        }
    }

    const hoja = HOJAS[c.hoja] || HOJAS.A4
    const m = Number(c.margen) || 0
    const sep = Number(c.separacion) || 0
    const columnas = Math.floor((hoja.ancho - 2 * m + sep) / (anchoBoleto + sep))
    const filas = Math.floor((hoja.alto - 2 * m + sep) / (altoBoleto + sep))
    const porPagina = Math.max(0, columnas) * Math.max(0, filas)
    if (!porPagina) return { pagina: hoja, porPagina: 0, boleto, paginas: [], error: "El boleto no entra en la hoja con esos márgenes" }

    const paginas = []
    boletos.forEach((datos, i) => {
        const enPagina = i % porPagina
        if (enPagina === 0) paginas.push([])
        const col = enPagina % columnas
        const fila = Math.floor(enPagina / columnas)
        paginas[paginas.length - 1].push({
            datos,
            x: r2(m + col * (anchoBoleto + sep) + ox),
            y: r2(m + fila * (altoBoleto + sep) + oy),
        })
    })
    return { pagina: { ancho: hoja.ancho, alto: hoja.alto }, porPagina, boleto, paginas, columnas, filas }
}

// Boleto de calibracion: marco al borde, centro y regla cada 10 mm. Si al imprimirlo el marco no
// queda al ras del papel, se corrige con X/Y; si la regla no mide lo que dice, con la escala.
export function disenoCalibracion(ancho, alto) {
    const linea = (props) => crearElemento("linea", { color: "#000000", grosor: 0.2, estiloLinea: "solid", ...props })
    const texto = (t, props) => crearElemento("texto", { texto: t, tamano: 6, alineacion: "center", ajustar: false, ...props })
    const elementos = [
        crearElemento("rect", { x: 0, y: 0, w: ancho, h: alto, grosor: 0.4, radio: 0 }),
        linea({ x: ancho / 2 - 1, y: 0, w: 2, h: alto, estiloLinea: "dashed" }),
        linea({ x: 0, y: alto / 2 - 1, w: ancho, h: 2, orientacion: "h", estiloLinea: "dashed" }),
    ]
    for (let mm = 10; mm < ancho; mm += 10) {
        elementos.push(linea({ x: mm - 1, y: 0, w: 2, h: mm % 50 === 0 ? 6 : 3 }))
        if (mm % 20 === 0) elementos.push(texto(String(mm), { x: mm - 5, y: 6.5, w: 10, h: 3 }))
    }
    for (let mm = 10; mm < alto; mm += 10) {
        elementos.push(linea({ x: 0, y: mm - 1, w: mm % 50 === 0 ? 6 : 3, h: 2, orientacion: "h" }))
        elementos.push(texto(String(mm), { x: 6.5, y: mm - 1.5, w: 8, h: 3, alineacion: "left" }))
    }
    elementos.push(texto(`CALIBRACIÓN ${ancho} x ${alto} mm`, { x: ancho / 2 - 30, y: alto / 2 - 9, w: 60, h: 5, tamano: 9, negrita: true }))
    elementos.push(texto("El marco debe quedar al ras del papel. Si no, ajusta X / Y en Impresora.", { x: ancho / 2 - 45, y: alto / 2 + 3, w: 90, h: 4 }))
    return { version: 1, ancho, alto, fondo: "#ffffff", elementos }
}
