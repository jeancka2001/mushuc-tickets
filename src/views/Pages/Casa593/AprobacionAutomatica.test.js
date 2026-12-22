import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/Casa593AdminQuery")
const q = require("utils/Casa593AdminQuery")
const AprobacionAutomatica = require("./AprobacionAutomatica").default

const TOPES = { maxUsd: 25, maxPorDia: 3, bancos: ["PICHINCHA", "GUAYAQUIL"] }
let notificar
beforeEach(() => { jest.clearAllMocks(); notificar = jest.fn() })

test("apagada por defecto: se enciende con confirmacion y avisa; si el admin cancela no cambia nada", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true)
    q.AprobacionAutomaticaCasa593.mockResolvedValue({ success: true, activo: false, porServidor: false, topes: TOPES })
    q.GuardarAprobacionAutomaticaCasa593.mockResolvedValue({ success: true, activo: true, porServidor: false, topes: TOPES, message: "Aprobación automática ENCENDIDA" })
    render(<AprobacionAutomatica notificar={notificar} />)
    expect(await screen.findByText("Apagada")).toBeInTheDocument()
    expect(screen.getByText(/\$25\.00/)).toBeInTheDocument()
    const interruptor = screen.getByRole("checkbox", { name: "Aprobación automática" })
    await u.click(interruptor)
    expect(q.GuardarAprobacionAutomaticaCasa593).not.toHaveBeenCalled() // cancelo
    await u.click(interruptor)
    await waitFor(() => expect(q.GuardarAprobacionAutomaticaCasa593).toHaveBeenCalledWith(true))
    expect(await screen.findByText("Encendida")).toBeInTheDocument()
    expect(notificar).toHaveBeenCalledWith("Aprobación automática ENCENDIDA", "warning")
    window.confirm.mockRestore()
})

test("encendida por el servidor: lo explica; un error del servidor se muestra sin cambiar el estado", async () => {
    const u = userEvent.setup()
    jest.spyOn(window, "confirm").mockReturnValue(true)
    q.AprobacionAutomaticaCasa593.mockResolvedValue({ success: true, activo: true, porServidor: true, topes: TOPES })
    q.GuardarAprobacionAutomaticaCasa593.mockResolvedValue({ success: false, message: "Está encendida por el servidor" })
    render(<AprobacionAutomatica notificar={notificar} />)
    expect(await screen.findByText(/Está encendida desde el servidor/)).toBeInTheDocument()
    await u.click(screen.getByRole("checkbox", { name: "Aprobación automática" }))
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Está encendida por el servidor", "warning"))
    expect(screen.getByText("Encendida")).toBeInTheDocument()
    window.confirm.mockRestore()
})
