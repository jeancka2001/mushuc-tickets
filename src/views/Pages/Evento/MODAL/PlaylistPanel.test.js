import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { GuardarPlaylist, ObtenerPlaylist } from "utils/PlaylistQuery"
import PlaylistPanel from "./PlaylistPanel"

jest.mock("utils/PlaylistQuery", () => ({ ObtenerPlaylist: jest.fn(), GuardarPlaylist: jest.fn() }))

const SP = "https://open.spotify.com/playlist/3TaEL0J40yiGfWUervoaC9"
const abrir = async (data = { activo: false, spotify: "", apple: "" }) => {
    ObtenerPlaylist.mockResolvedValue({ success: true, data })
    render(<PlaylistPanel codigoEvento="EV1" />)
    await screen.findByText("Guardar playlist")
}

beforeEach(() => jest.clearAllMocks())

test("guarda el enlace y lo activa", async () => {
    await abrir()
    GuardarPlaylist.mockImplementation(async (_c, d) => ({ success: true, data: d }))
    fireEvent.change(screen.getByLabelText(/Spotify/), { target: { value: ` ${SP} ` } })
    fireEvent.click(screen.getByLabelText(/Mostrar la playlist/))
    fireEvent.click(screen.getByText("Guardar playlist"))
    await waitFor(() => expect(GuardarPlaylist).toHaveBeenCalledWith("EV1", { activo: true, spotify: SP, apple: "" }))
    expect((await screen.findByRole("status")).textContent).toMatch(/ya se ve/)
})

test("un enlace equivocado no se guarda y dice cuál es", async () => {
    await abrir()
    fireEvent.change(screen.getByLabelText(/Apple Music/), { target: { value: SP } })
    fireEvent.submit(screen.getByText("Guardar playlist").closest("form"))
    expect((await screen.findByRole("status")).textContent).toMatch(/Apple Music/)
    expect(GuardarPlaylist).not.toHaveBeenCalled()
})

test("activarla sin enlaces avisa; el motivo del servidor se muestra", async () => {
    await abrir()
    fireEvent.click(screen.getByLabelText(/Mostrar la playlist/))
    fireEvent.click(screen.getByText("Guardar playlist"))
    expect((await screen.findByRole("status")).textContent).toMatch(/al menos un enlace/)
    fireEvent.click(screen.getByLabelText(/Mostrar la playlist/))
    GuardarPlaylist.mockResolvedValue({ success: false, message: "Falta correr la migración" })
    fireEvent.click(screen.getByText("Guardar playlist"))
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Falta correr la migración/))
})
