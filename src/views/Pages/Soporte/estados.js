// Tickets de soporte: estados, colores y textos (los mismos del backend, function/soporte.js)
export const ESTADOS = ["Abierto", "En proceso", "Resuelto", "Cerrado"]
export const COLOR = { Abierto: "warning", "En proceso": "info", Resuelto: "success", Cerrado: "default" }
export const CATEGORIAS = { pago: "Pago o compra", boletos: "Boletos / entradas", evento: "Evento", otro: "Otro" }
export const AYUDA_ESTADO = {
    Abierto: "Recién llegado, nadie lo ha tomado.",
    "En proceso": "Un asesor lo está revisando.",
    Resuelto: "Ya se atendió el caso del cliente.",
    Cerrado: "Terminado, sin más que hacer.",
}

export const fecha = (v) => {
    if (!v) return ""
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-EC", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

// "hace 5 min", "hace 3 h", "hace 2 d"
export const hace = (v) => {
    const d = new Date(v)
    if (!v || Number.isNaN(d.getTime())) return ""
    const min = Math.max(Math.round((Date.now() - d.getTime()) / 60000), 0)
    if (min < 1) return "ahora"
    if (min < 60) return `hace ${min} min`
    if (min < 1440) return `hace ${Math.round(min / 60)} h`
    return `hace ${Math.round(min / 1440)} d`
}

// Enlace de WhatsApp con el celular del cliente (593… ya viene con codigo de pais; 09… se convierte)
export const enlaceWhatsApp = (telefono) => {
    const n = String(telefono || "").replace(/\D/g, "")
    if (n.length < 7) return ""
    const completo = n.startsWith("593") ? n : n.startsWith("0") ? `593${n.slice(1)}` : n
    return `https://wa.me/${completo}`
}
