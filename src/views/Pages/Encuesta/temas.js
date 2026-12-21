/* Temas y opciones de diseno de las encuestas (la misma lista que valida el servidor: function/encuestas.js). */

export const FUENTES = ["Poppins", "Montserrat", "Nunito", "Playfair Display", "Roboto Slab", "Lora", "Oswald", "Pacifico", "Arial", "Georgia"]
const SIN_DESCARGA = ["Arial", "Georgia"]

// Mushuc Ticket: el diseno por defecto y el primer tema llevan sus colores (marca.js COLORES)
export const DISENO_BASE = {
    fondoColor: "#391f6f", fondoImagen: "", oscurecer: 35, colorPrimario: "#ff2e8a", colorTarjeta: "#ffffff", colorTexto: "#241146",
    fuente: "Poppins", modo: "todas", encabezado: "", logo: "", redondeo: 16,
}

// Puntos de partida: al elegir uno se cambian colores y fuente (la imagen de fondo se conserva)
export const TEMAS = [
    { nombre: "Mushuc", cambios: { fondoColor: "#391f6f", colorPrimario: "#ff2e8a", colorTarjeta: "#ffffff", colorTexto: "#241146", fuente: "Poppins", redondeo: 16 } },
    { nombre: "Noche", cambios: { fondoColor: "#0d1021", colorPrimario: "#7c5cff", colorTarjeta: "#1a1f3a", colorTexto: "#f1f3ff", fuente: "Montserrat", redondeo: 14 } },
    { nombre: "Fiesta", cambios: { fondoColor: "#e11d74", colorPrimario: "#ffd23f", colorTarjeta: "#fff7fb", colorTexto: "#3a0a28", fuente: "Pacifico", redondeo: 24 } },
    { nombre: "Navidad", cambios: { fondoColor: "#0f4c3a", colorPrimario: "#d62828", colorTarjeta: "#fffdf7", colorTexto: "#17332a", fuente: "Lora", redondeo: 18 } },
    { nombre: "Minimal", cambios: { fondoColor: "#f2f4f7", colorPrimario: "#111827", colorTarjeta: "#ffffff", colorTexto: "#111827", fuente: "Nunito", redondeo: 8 } },
    { nombre: "Océano", cambios: { fondoColor: "#0b3d5c", colorPrimario: "#19c3b1", colorTarjeta: "#f4fbff", colorTexto: "#0b2a3d", fuente: "Roboto Slab", redondeo: 12 } },
]

export const TIPOS = [
    { valor: "texto", nombre: "Respuesta corta", icono: "✏️" },
    { valor: "parrafo", nombre: "Párrafo", icono: "📝" },
    { valor: "una", nombre: "Una sola opción", icono: "🔘" },
    { valor: "varias", nombre: "Varias opciones", icono: "☑️" },
    { valor: "lista", nombre: "Lista desplegable", icono: "🔽" },
    { valor: "escala", nombre: "Escala / calificación", icono: "⭐" },
]
export const nombreTipo = (v) => (TIPOS.find((t) => t.valor === v) || {}).nombre || v
export const CON_OPCIONES = ["una", "varias", "lista"]
export const PREFIJO_OTRO = "Otro: "

// Carga la fuente de Google una sola vez (si no hay internet o falla, queda la del sistema)
export const cargarFuente = (fuente) => {
    if (!fuente || SIN_DESCARGA.includes(fuente) || typeof document === "undefined") return
    const id = `enc-fuente-${fuente.replace(/\s+/g, "-")}`
    if (document.getElementById(id)) return
    const l = document.createElement("link")
    l.id = id; l.rel = "stylesheet"
    l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fuente).replace(/%20/g, "+")}:wght@400;600;700&display=swap`
    document.head.appendChild(l)
}
export const familia = (fuente) => `"${fuente}", system-ui, -apple-system, "Segoe UI", sans-serif`

// Texto legible sobre un color (blanco o negro segun su brillo)
export const textoSobre = (hex) => {
    const h = String(hex || "#000000").replace("#", "")
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0)
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111827" : "#ffffff"
}

export const preguntaNueva = (tipo = "una") => ({
    id: null, clave: `n${Date.now()}${Math.random().toString(36).slice(2, 6)}`, tipo, texto: "", ayuda: "", obligatoria: false,
    opciones: CON_OPCIONES.includes(tipo) ? ["Opción 1", "Opción 2"] : [],
    config: tipo === "escala" ? { min: 1, max: 5, etiquetaMin: "", etiquetaMax: "" } : {},
})
