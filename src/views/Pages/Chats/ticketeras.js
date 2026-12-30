/* Admin > Chats separados por ticketera. El admin global de Tickets ve las dos ticketeras (Tickets Ecuador y Mushuc
   Ticket) y elige cual mirar; el backend le dice si puede (puede_elegir_ticketera). Cada chat trae su ticketera y su
   "marca": el cliente ve las respuestas del equipo como "Soporte <marca>". */

// Marca de esta pagina (para las respuestas rapidas si el chat todavia no cargo)
export const MARCA_PROPIA = "Mushuc Ticket"

export const TICKETERAS = [
    { id: "tickets", nombre: "Tickets Ecuador", corto: "Tickets", marca: "T-ickets", color: "#311c7c", texto: "#fff" },
    { id: "mushuc", nombre: "Mushuc Ticket", corto: "Mushuc", marca: "Mushuc Ticket", color: "#F39200", texto: "#000" },
]
export const TODAS = { id: "todas", nombre: "Todas", corto: "Todas", color: "#1c2140", texto: "#fff" }
const OPCIONES = [...TICKETERAS.map((t) => t.id), TODAS.id]

export const CLAVE_TICKETERA = "tk-chats-ticketera"
// Lo que eligio la ultima vez (por defecto Tickets Ecuador)
export const ticketeraGuardada = () => {
    try {
        const v = localStorage.getItem(CLAVE_TICKETERA)
        return OPCIONES.includes(v) ? v : "tickets"
    } catch (_e) {
        return "tickets"
    }
}
export const guardarTicketera = (v) => {
    try { if (OPCIONES.includes(v)) localStorage.setItem(CLAVE_TICKETERA, v) } catch (_e) { /* sin almacenamiento */ }
}

export const estiloTicketera = (id) => TICKETERAS.find((t) => t.id === id) || (id === TODAS.id ? TODAS : TICKETERAS[0])

// Activos y por atender de una opcion (la de "Todas" suma las dos)
export const conteoTicketera = (ticketeras, id) => {
    const lista = Array.isArray(ticketeras) ? ticketeras : []
    const suyas = id === TODAS.id ? lista : lista.filter((t) => t.id === id)
    return {
        activos: suyas.reduce((a, t) => a + (Number(t.activos) || 0), 0),
        sin_responder: suyas.reduce((a, t) => a + (Number(t.sin_responder) || 0), 0),
    }
}

// Respuestas rapidas con la marca del chat abierto (asi un chat de Mushuc no se saluda como T-ickets)
export const respuestasRapidas = (marca) => [
    `Hola, soy del equipo de soporte de ${marca || MARCA_PROPIA}. ¿En qué te puedo ayudar?`,
    "Ya estamos revisando tu caso, te aviso por aquí en un momento.",
    "¿Me confirmas tu número de cédula para revisar tu compra?",
    "¡Listo! Ya quedó solucionado. ¿Necesitas algo más?",
]
