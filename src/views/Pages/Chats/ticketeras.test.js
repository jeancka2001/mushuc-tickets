import { CLAVE_TICKETERA, MARCA_PROPIA, conteoTicketera, estiloTicketera, guardarTicketera, respuestasRapidas, ticketeraGuardada } from "./ticketeras"

describe("Chats por ticketera", () => {
    beforeEach(() => localStorage.clear())

    test("recuerda la ticketera elegida y por defecto es Tickets", () => {
        expect(ticketeraGuardada()).toBe("tickets")
        guardarTicketera("mushuc"); expect(ticketeraGuardada()).toBe("mushuc")
        guardarTicketera("todas"); expect(ticketeraGuardada()).toBe("todas")
        guardarTicketera("otra"); expect(ticketeraGuardada()).toBe("todas")
        localStorage.setItem(CLAVE_TICKETERA, "basura"); expect(ticketeraGuardada()).toBe("tickets")
    })

    test("conteos por ticketera y la suma de Todas", () => {
        const t = [{ id: "tickets", activos: 4, sin_responder: 2 }, { id: "mushuc", activos: 3, sin_responder: 1 }]
        expect(conteoTicketera(t, "mushuc")).toEqual({ activos: 3, sin_responder: 1 })
        expect(conteoTicketera(t, "todas")).toEqual({ activos: 7, sin_responder: 3 })
        expect(conteoTicketera(undefined, "tickets")).toEqual({ activos: 0, sin_responder: 0 })
    })

    test("la respuesta rapida saluda con la marca del chat", () => {
        expect(respuestasRapidas("Mushuc Ticket")[0]).toBe("Hola, soy del equipo de soporte de Mushuc Ticket. ¿En qué te puedo ayudar?")
        expect(respuestasRapidas("T-ickets")[0]).toContain("de T-ickets.")
        expect(respuestasRapidas()[0]).toContain(`de ${MARCA_PROPIA}.`)
        expect(respuestasRapidas("x")).toHaveLength(4)
    })

    test("colores de cada ticketera", () => {
        expect(estiloTicketera("mushuc").nombre).toBe("Mushuc Ticket")
        expect(estiloTicketera("todas").nombre).toBe("Todas")
        expect(estiloTicketera(undefined).id).toBe("tickets")
    })
})
