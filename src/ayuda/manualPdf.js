import { jsPDF } from "jspdf"
import { SECCIONES } from "./temas"

/* Manual del panel en PDF, armado con las mismas guias de temas.js (siempre al dia).
   - Varias guias: portada, indice con enlaces y numero de pagina, una seccion por pagina.
   - Una sola guia: solo esa guia.
   Texto real (se puede buscar y copiar). Fuente Helvetica: los simbolos que no tiene se cambian (limpiar). */

const A4 = { ancho: 210, alto: 297 }
const M = 18 // margen
const PIE = 14 // espacio del pie
const ANCHO = A4.ancho - M * 2
const GRIS = [91, 99, 133]
const TEXTO = [28, 33, 64]

const rgb = (hex) => {
    const h = String(hex || "#000000").replace("#", "")
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0)
}

// Helvetica (WinAnsi) no tiene flechas, emojis ni algunos simbolos
export function limpiar(s) {
    return String(s || "")
        .replace(/→/g, ">")
        .replace(/◀/g, "<")
        .replace(/▶/g, ">")
        .replace(/✕/g, "x")
        .replace(/≈/g, "~")
        .replace(/[\u{1F000}-\u{1FFFF}]\uFE0F?\s?/gu, "")
        .replace(/[\u2600-\u27BF]\uFE0F?\s?/g, "")
        .replace(/[\u2190-\u21FF\u25A0-\u25FF]/g, "")
}

// "Pulsa **Grabar**." -> palabras con su negrita; "pegada" = sin espacio antes (el punto despues de la negrita)
function palabras(texto) {
    const salida = []
    let hayEspacio = true
    for (const parte of limpiar(texto).split(/(\*\*[^*]+\*\*)/g)) {
        if (!parte) continue
        const negrita = parte.startsWith("**") && parte.endsWith("**") && parte.length > 4
        const limpio = negrita ? parte.slice(2, -2) : parte
        for (const t of limpio.split(/(\s+)/)) {
            if (t === "") continue
            if (/^\s+$/.test(t)) {
                hayEspacio = true
                continue
            }
            salida.push({ t, negrita, pegada: !hayEspacio && salida.length > 0 })
            hayEspacio = false
        }
    }
    return salida
}

export function crearManualPdf(temas, marca, opciones = {}) {
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: opciones.comprimir !== false })
    const tinta = rgb(marca.tinta)
    const acento = rgb(marca.acento)
    const fondo = rgb(marca.fondo)
    const fecha = opciones.fecha || new Date()
    const fechaTexto = fecha.toLocaleDateString("es-EC", { day: "2-digit", month: "long", year: "numeric" })
    const unaGuia = temas.length === 1
    let y = M

    const fuente = (tam, negrita = false, color = TEXTO) => {
        doc.setFont("helvetica", negrita ? "bold" : "normal")
        doc.setFontSize(tam)
        doc.setTextColor(...color)
    }
    const nuevaPagina = () => {
        doc.addPage()
        y = M
    }
    const asegurar = (alto) => {
        if (y + alto > A4.alto - M - PIE) nuevaPagina()
    }

    // Lineas de un texto con **negrita** que caben en "ancho"
    const partirLineas = (texto, tam, ancho, negritaBase = false) => {
        const lineas = []
        let linea = []
        let largo = 0
        const medir = (p) => {
            doc.setFont("helvetica", p.negrita || negritaBase ? "bold" : "normal")
            doc.setFontSize(tam)
            return doc.getTextWidth(p.t)
        }
        doc.setFont("helvetica", "normal")
        doc.setFontSize(tam)
        const espacio = doc.getTextWidth(" ")
        for (const p of palabras(texto)) {
            const w = medir(p)
            const extra = linea.length && !p.pegada ? espacio : 0
            if (linea.length && largo + extra + w > ancho) {
                lineas.push(linea)
                linea = []
                largo = 0
            }
            const antes = linea.length && !p.pegada ? espacio : 0
            linea.push({ ...p, w, antes })
            largo += antes + w
        }
        if (linea.length) lineas.push(linea)
        return { lineas, espacio }
    }

    // Escribe un parrafo; "alEmpezarLinea" dibuja algo al lado (numero del paso, barra de nota)
    const parrafo = (texto, { tam = 10.5, x = M, ancho = ANCHO, color = TEXTO, negrita = false, interlinea = 1.45, alEmpezar } = {}) => {
        const alto = tam * 0.3528 * interlinea
        const { lineas } = partirLineas(texto, tam, ancho, negrita)
        lineas.forEach((linea, i) => {
            asegurar(alto)
            if (alEmpezar) alEmpezar(i, y, alto)
            let cx = x
            for (const p of linea) {
                cx += p.antes
                fuente(tam, p.negrita || negrita, color)
                doc.text(p.t, cx, y + alto * 0.72)
                cx += p.w
            }
            y += alto
        })
    }

    // ---------------------------------------------------------------- una guia
    const paginaDeTema = {}
    const dibujarTema = (tema) => {
        asegurar(34)
        paginaDeTema[tema.id] = doc.getNumberOfPages()
        fuente(9, true, GRIS)
        doc.text(limpiar(tema.seccion).toUpperCase(), M, y + 3)
        y += 6
        parrafo(tema.titulo, { tam: 16, negrita: true, color: tinta, interlinea: 1.25 })
        y += 1
        parrafo(tema.resumen, { tam: 11, color: GRIS })
        if (tema.quien) parrafo("Lo puede hacer: " + tema.quien, { tam: 9.5, color: GRIS })
        y += 3

        tema.pasos.forEach((paso, n) => {
            asegurar(7)
            parrafo(paso, {
                x: M + 10,
                ancho: ANCHO - 10,
                alEmpezar: (i, yy, alto) => {
                    if (i) return
                    doc.setFillColor(...tinta)
                    doc.circle(M + 3.4, yy + alto / 2, 3.1, "F")
                    fuente(8.5, true, [255, 255, 255])
                    doc.text(String(n + 1), M + 3.4, yy + alto / 2 + 1.05, { align: "center" })
                },
            })
            y += 1.6
        })

        if (tema.notas.length) {
            y += 2
            asegurar(14)
            fuente(10.5, true, tinta)
            doc.text("Ten en cuenta", M + 4, y + 4)
            y += 7
            tema.notas.forEach((nota) => {
                parrafo(nota, {
                    tam: 10,
                    x: M + 8,
                    ancho: ANCHO - 8,
                    alEmpezar: (i, yy, alto) => {
                        doc.setFillColor(...acento)
                        doc.rect(M, yy, 1.4, alto, "F")
                        if (!i) {
                            doc.setFillColor(...TEXTO)
                            doc.circle(M + 5, yy + alto / 2, 0.7, "F")
                        }
                    },
                })
                y += 1.2
            })
        }
        y += 9
    }

    // ---------------------------------------------------------------- contenido
    if (unaGuia) {
        dibujarTema(temas[0])
    } else {
        let primera = true
        for (const seccion of SECCIONES) {
            const deSeccion = temas.filter((t) => t.seccion === seccion)
            if (!deSeccion.length) continue
            if (!primera) nuevaPagina()
            primera = false
            doc.setFillColor(...tinta)
            doc.rect(M, y, ANCHO, 14, "F")
            doc.setFillColor(...acento)
            doc.rect(M, y + 14, ANCHO, 1.4, "F")
            fuente(16, true, [255, 255, 255])
            doc.text(limpiar(seccion), M + 6, y + 9.4)
            y += 24
            deSeccion.forEach(dibujarTema)
        }

        // ---------------------------------------------------------- portada e indice (van antes del contenido)
        const filasIndice = []
        for (const seccion of SECCIONES) {
            const deSeccion = temas.filter((t) => t.seccion === seccion)
            if (!deSeccion.length) continue
            filasIndice.push({ seccion })
            deSeccion.forEach((t) => filasIndice.push({ tema: t }))
        }
        const ALTO_FILA = 6.4
        const ALTO_SECCION = 10
        const util = A4.alto - M * 2 - PIE - 16
        let paginasIndice = 1
        let usado = 0
        for (const f of filasIndice) {
            const h = f.seccion ? ALTO_SECCION : ALTO_FILA
            if (usado + h > util) {
                paginasIndice += 1
                usado = 0
            }
            usado += h
        }
        const antes = 1 + paginasIndice
        for (let i = 0; i < antes; i++) doc.insertPage(1)

        // Portada
        doc.setPage(1)
        doc.setFillColor(...tinta)
        doc.rect(0, 0, A4.ancho, 150, "F")
        doc.setFillColor(...acento)
        doc.rect(0, 150, A4.ancho, 3, "F")
        fuente(12, true, [255, 255, 255])
        doc.text(limpiar(marca.nombre).toUpperCase(), M + 4, 58)
        fuente(38, true, [255, 255, 255])
        doc.text("Manual del panel", M + 4, 80)
        fuente(13, false, [255, 255, 255])
        doc.text(doc.splitTextToSize("Guías paso a paso de todo lo que se puede hacer en el panel de administración.", ANCHO - 8), M + 4, 94)
        if (marca.servicio) {
            doc.setFillColor(...acento)
            doc.rect(M + 4, 126, 14, 1.2, "F")
            fuente(12, true, [255, 255, 255])
            doc.text(limpiar(marca.servicio), M + 4, 136)
        }
        y = 172
        parrafo(opciones.alcance || "Incluye las guías de todas las páginas del panel. Algunas páginas solo las ven ciertos usuarios, según su rol y los permisos que les dé un administrador.", { tam: 11.5, x: M + 4, ancho: ANCHO - 8 })
        y += 4
        parrafo("Dentro del panel, cada página tiene la barra **¿Cómo se hace?** con sus guías, y el menú tiene **Ayuda** con todas y un buscador.", { tam: 11.5, x: M + 4, ancho: ANCHO - 8 })
        fuente(10, false, GRIS)
        doc.text(`${temas.length} guías · Actualizado el ${fechaTexto}`, M + 4, A4.alto - M - 4)

        // Indice
        let pagina = 2
        doc.setPage(pagina)
        y = M
        fuente(22, true, tinta)
        doc.text("Contenido", M, y + 8)
        y += 16
        for (const f of filasIndice) {
            const h = f.seccion ? ALTO_SECCION : ALTO_FILA
            if (y + h > A4.alto - M - PIE) {
                pagina += 1
                doc.setPage(pagina)
                y = M
            }
            if (f.seccion) {
                fuente(12, true, tinta)
                doc.text(limpiar(f.seccion), M, y + 7)
                doc.setFillColor(...acento)
                doc.rect(M, y + 8.6, 12, 0.9, "F")
            } else {
                const destino = paginaDeTema[f.tema.id] + antes
                fuente(10.5, false, TEXTO)
                const titulo = doc.splitTextToSize(limpiar(f.tema.titulo), ANCHO - 20)[0]
                doc.text(titulo, M + 4, y + 4.6)
                fuente(10.5, true, tinta)
                doc.text(String(destino), M + ANCHO, y + 4.6, { align: "right" })
                doc.link(M, y, ANCHO, ALTO_FILA, { pageNumber: destino })
            }
            y += h
        }
    }

    // ---------------------------------------------------------------- pie con numero de pagina
    const total = doc.getNumberOfPages()
    for (let p = unaGuia ? 1 : 2; p <= total; p++) {
        doc.setPage(p)
        doc.setDrawColor(...fondo)
        doc.setFillColor(...fondo)
        doc.rect(M, A4.alto - M - 2, ANCHO, 0.5, "F")
        fuente(8.5, false, GRIS)
        doc.text(`Manual del panel · ${limpiar(marca.nombre)}${marca.servicio ? ` · ${limpiar(marca.servicio)}` : ""}`, M, A4.alto - M + 3)
        doc.text(`Página ${p} de ${total}`, M + ANCHO, A4.alto - M + 3, { align: "right" })
    }
    doc.setProperties({ title: `Manual del panel - ${marca.nombre}`, subject: `Guías paso a paso del panel${marca.servicio ? ` · ${marca.servicio}` : ""}`, author: marca.nombre })
    return doc
}

// Nombre del archivo: "manual-panel-mushuc-ticket.pdf", "guia-crear-evento-tickets-ecuador.pdf"
const slug = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
export const nombreManual = (marca) => `manual-panel-${slug(marca.nombre)}.pdf`
export const nombreGuia = (tema, marca) => `guia-${tema.id}-${slug(marca.nombre)}.pdf`
