import { motivoDeError } from "./motivoError"

const SIEMPRE = "No se generó el link"

test("muestra el motivo del servidor", () => {
    expect(motivoDeError({ success: false, message: "Esta localidad no está a la venta" }, SIEMPRE)).toBe("Esta localidad no está a la venta")
    expect(motivoDeError({ success: false, message: { success: false, error: "Método apagado" } }, SIEMPRE)).toBe("Método apagado")
    expect(motivoDeError({ response: { data: { message: "Tu sesión venció" } }, isAxiosError: true, message: "Request failed" }, SIEMPRE)).toBe("Tu sesión venció")
})
test("sin motivo legible usa el texto de siempre", () => {
    expect(motivoDeError(new Error("Network Error"), SIEMPRE)).toBe(SIEMPRE)
    expect(motivoDeError({ success: false, message: { error: {} } }, SIEMPRE)).toBe(SIEMPRE)
    expect(motivoDeError(undefined, SIEMPRE)).toBe(SIEMPRE)
})
test("si el descuento ya no vale, avisa que se quitó", () => {
    expect(motivoDeError({ descuento_invalido: true, message: "El descuento ya caduco" }, SIEMPRE)).toMatch(/caduco\. Se quitó el descuento/)
})
