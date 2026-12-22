import React from "react"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"
import { PasoBoletosGratis, ModalBoletosGratis } from "./BoletosGratis"
import { PagoRapido } from "utils/Querycomnet"
import { getVerTienda, LimpiarLocalStore, Limpiarseleccion } from "utils/CarritoLocalStorang"
import { Metodos } from "utils/constantes"

/* Boletos gratis en la pagina: el paso en lugar de "forma de pago" y el modal en lugar del pago */
const mockDispatch = jest.fn()
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }))
jest.mock("utils/Querycomnet", () => ({ PagoRapido: jest.fn() }))
jest.mock("utils/CarritoLocalStorang", () => ({ getVerTienda: jest.fn(), LimpiarLocalStore: jest.fn(), Limpiarseleccion: jest.fn() }))
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ getDatosUsuariosLocalStorag: () => ({ email: "comprador@ejemplo.com" }) }))

const gratis = { cantidad: 2, localidad: "GENERAL", localidaEspacio: { gratis: 1, max_gratis_por_persona: 3 } }
const pagada = { cantidad: 1, localidad: "VIP", localidaEspacio: { gratis: 0 } }
const accion = (nombre) => mockDispatch.mock.calls.map(([a]) => a).find((a) => a && a.payload && a.payload.nombre === nombre)

beforeEach(() => { jest.clearAllMocks(); sessionStorage.clear() })

describe("PasoBoletosGratis", () => {
    it("todo gratis: lista con GRATIS, maximo por persona y Continuar con el metodo Gratis", () => {
        getVerTienda.mockReturnValue([gratis])
        const onContinuar = jest.fn()
        render(<PasoBoletosGratis onContinuar={onContinuar} />)
        expect(screen.getByText("GENERAL × 2")).toBeInTheDocument()
        expect(screen.getByText("GRATIS")).toBeInTheDocument()
        expect(screen.getByText(/Máximo 3 por persona/)).toBeInTheDocument()
        fireEvent.click(screen.getByRole("button", { name: "Continuar" }))
        expect(sessionStorage.getItem(Metodos)).toBe("Gratis")
        expect(onContinuar).toHaveBeenCalled()
    })

    it("carrito mezclado: avisa y no deja continuar", () => {
        getVerTienda.mockReturnValue([gratis, pagada])
        render(<PasoBoletosGratis onContinuar={jest.fn()} />)
        expect(screen.getByRole("alert")).toHaveTextContent("se piden aparte")
        expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull()
        fireEvent.click(screen.getByRole("button", { name: "Volver al mapa" }))
        expect(accion("ModalCarritov")).toBeTruthy()
    })
})

describe("PasoBoletosGratis con mas boletos que el maximo", () => {
    it("avisa cuantos quitar y no deja continuar", () => {
        getVerTienda.mockReturnValue([{ cantidad: 10, localidad: "GENERAL _", localidaEspacio: { gratis: 1, max_gratis_por_persona: 2 } }])
        render(<PasoBoletosGratis onContinuar={jest.fn()} />)
        expect(screen.getByRole("alert")).toHaveTextContent("tienes 10 boletos y el máximo gratis por persona es 2: quita 8")
        expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull()
    })
})

describe("ModalBoletosGratis", () => {
    it("obtiene los boletos con PagoRapido, limpia el carrito y muestra el correo", async () => {
        getVerTienda.mockReturnValue([gratis])
        PagoRapido.mockResolvedValue({ success: true })
        const detener = jest.fn()
        render(<ModalBoletosGratis detenervelocidad={detener} />)
        expect(screen.getByText("$0.00")).toBeInTheDocument()
        fireEvent.click(screen.getByRole("button", { name: "Obtener boletos gratis" }))
        expect(await screen.findByText("¡Listo!")).toBeInTheDocument()
        expect(PagoRapido).toHaveBeenCalledWith("")
        expect(detener).toHaveBeenCalled()
        expect(Limpiarseleccion).toHaveBeenCalled()
        expect(LimpiarLocalStore).toHaveBeenCalled()
        expect(screen.getByRole("status")).toHaveTextContent("comprador@ejemplo.com")
    })

    it("si el backend rechaza (limite por persona), muestra el motivo y no limpia", async () => {
        getVerTienda.mockReturnValue([gratis])
        PagoRapido.mockResolvedValue({ success: false, message: "Ya pediste los 3 boletos gratis de GENERAL" })
        render(<ModalBoletosGratis />)
        fireEvent.click(screen.getByRole("button", { name: "Obtener boletos gratis" }))
        expect(await screen.findByRole("alert")).toHaveTextContent("Ya pediste los 3 boletos gratis de GENERAL")
        expect(LimpiarLocalStore).not.toHaveBeenCalled()
        await waitFor(() => expect(screen.getByRole("button", { name: "Obtener boletos gratis" })).not.toBeDisabled())
    })
})
