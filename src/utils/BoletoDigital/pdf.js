/* PDF del boleto digital de Mushuc (pagina /boleto/<datos>): se arma en el navegador, igual que el boleto de Tickets
   (html2canvas + jsPDF), con lo que se ve en la pagina (QR incluido) en UNA hoja A4 lista para imprimir.
   Las librerias se cargan solo al pulsar "Descargar PDF" para no hacer mas pesada la pagina. */

export const HOJA_A4 = { ancho: 210, alto: 297 }; // mm

export const nombrePdfBoleto = (id) => `boleto-mushuc-${id != null && String(id).trim() !== "" ? String(id).trim() : "sin-numero"}.pdf`;

/* Posicion y tamano (mm) de la imagen del boleto para que entre completa en una hoja, centrada y con margen */
export function medidasEnHoja(anchoPx, altoPx, hoja = HOJA_A4, margen = 10) {
    const maxAncho = hoja.ancho - 2 * margen;
    const maxAlto = hoja.alto - 2 * margen;
    if (!(anchoPx > 0) || !(altoPx > 0)) return { x: margen, y: margen, ancho: maxAncho, alto: maxAlto };
    let ancho = maxAncho;
    let alto = (altoPx * maxAncho) / anchoPx;
    if (alto > maxAlto) {
        alto = maxAlto;
        ancho = (anchoPx * maxAlto) / altoPx;
    }
    return { x: (hoja.ancho - ancho) / 2, y: margen, ancho, alto };
}

/* Genera y descarga el PDF del elemento del boleto. Los botones (clase bol-no-imprimir) no salen en el PDF. */
export async function descargarBoletoPdf(elemento, id) {
    if (!elemento) throw new Error("No se encontró el boleto en la página");
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
    const canvas = await html2canvas(elemento, {
        scale: 2,
        useCORS: true, // la imagen del evento viene de otro dominio: sin permiso, se omite en vez de romper el PDF
        backgroundColor: "#ffffff",
        ignoreElements: (el) => !!(el.classList && el.classList.contains("bol-no-imprimir")),
    });
    const pdf = new jsPDF("p", "mm", "a4");
    const m = medidasEnHoja(canvas.width, canvas.height);
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", m.x, m.y, m.ancho, m.alto);
    pdf.save(nombrePdfBoleto(id));
    return pdf;
}
