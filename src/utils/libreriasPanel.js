/* Librerias externas que solo usa el panel (/admin): Excel (XLSX global), exportar tablas a PDF/Excel (pdfmake + sus
   fuentes, JSZip), isotope (mapa de localidades del espacio), moment y el selector de fechas (daterangepicker). Antes estaban en public/index.html y TODOS los visitantes
   de la pagina publica las descargaban (~1.3 MB) antes de ver nada. Ahora se cargan al entrar al panel, en el mismo
   orden que tenian, y el panel se muestra cuando ya estan (ver index.js: AdminLayout).
   Si un CDN no responde el panel igual abre (como antes, cuando un CDN caido no impedia cargar la pagina). */
export const LIBRERIAS_PANEL = [
    "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.1.3/jszip.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.53/pdfmake.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.53/vfs_fonts.js",
    "https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js",
    "https://unpkg.com/isotope-layout@3/dist/isotope.pkgd.min.js",
    // moment global (pantalla de venta del personal) y el selector de fechas de Aprobar, que lo necesita
    "https://cdn.jsdelivr.net/momentjs/latest/moment.min.js",
    "https://cdn.jsdelivr.net/npm/daterangepicker/daterangepicker.min.js",
]
const ESPERA_MAXIMA_MS = 20000

let cargando = null

const cargarScript = (src) => new Promise((resolve) => {
    if (document.querySelector(`script[data-panel="${src}"]`)) return resolve()
    const s = document.createElement("script")
    s.src = src
    s.async = false // se ejecutan en el orden de la lista (como en index.html), pero se descargan a la vez
    s.dataset.panel = src
    s.onload = () => resolve()
    s.onerror = () => resolve()
    document.head.appendChild(s)
})

export function cargarLibreriasPanel() {
    if (!cargando) {
        const todas = Promise.all(LIBRERIAS_PANEL.map(cargarScript))
        const limite = new Promise((resolve) => setTimeout(resolve, ESPERA_MAXIMA_MS))
        cargando = Promise.race([todas, limite]).then(() => undefined)
    }
    return cargando
}

export const reiniciarLibreriasPanel = () => { cargando = null }
