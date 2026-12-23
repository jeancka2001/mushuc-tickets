/* Texto que se le muestra al cliente o al vendedor cuando el servidor no acepta una compra. Usa el motivo que mando el
   servidor; si no hay uno legible (fallo de red, respuesta rara), el texto de siempre. */
export function motivoDeError(respuesta, porDefecto) {
    const datos = respuesta?.response?.data
    const deRed = !!(respuesta instanceof Error || respuesta?.isAxiosError)
    const crudo = datos ? datos.message : (deRed ? "" : respuesta?.message)
    // Un servidor sin actualizar manda { success: false, error } en vez del texto
    const texto = typeof crudo === "string" ? crudo : (typeof crudo?.error === "string" ? crudo.error : "")
    if (!texto.trim()) return porDefecto
    return respuesta?.descuento_invalido ? `${texto}. Se quitó el descuento, revisa el total e intenta de nuevo.` : texto
}
