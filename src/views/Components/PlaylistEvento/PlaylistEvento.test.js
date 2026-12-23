import React from "react"
import { render, screen } from "@testing-library/react"
import PlaylistEvento from "./index"

const SP = "https://open.spotify.com/playlist/3TaEL0J40yiGfWUervoaC9"
const AP = "https://music.apple.com/ec/playlist/dayanara-cortavenas-tour/pl.u-06oxpz3s25mR3B"
const ver = (evento) => render(<PlaylistEvento evento={evento} />).container

describe("Playlist en la tarjeta del evento", () => {
    test("sin configurar, apagada o sin la migración no aparece nada", () => {
        expect(ver({}).innerHTML).toBe("")
        expect(ver({ playlist_activo: 0, playlist_spotify: SP }).innerHTML).toBe("")
        expect(ver({ playlist_activo: 1, playlist_spotify: null, playlist_apple: "" }).innerHTML).toBe("")
    })
    test("solo Spotify", () => {
        const c = ver({ playlist_activo: 1, playlist_spotify: SP })
        expect(c.querySelectorAll("iframe")).toHaveLength(1)
        expect(screen.getByTitle("Playlist en Spotify").getAttribute("src")).toBe("https://open.spotify.com/embed/playlist/3TaEL0J40yiGfWUervoaC9?utm_source=generator")
        expect(screen.getByRole("link", { name: /Abrir en Spotify/ }).getAttribute("href")).toBe(SP)
    })
    test("las dos: un reproductor y un enlace por cada una", () => {
        expect(ver({ playlist_activo: 1, playlist_spotify: SP, playlist_apple: AP }).querySelectorAll("iframe")).toHaveLength(2)
        expect(screen.getByTitle("Playlist en Apple Music").getAttribute("src")).toBe(AP.replace("music.", "embed.music."))
    })
    test("un enlace de otro sitio nunca llega al iframe", () => {
        expect(ver({ playlist_activo: 1, playlist_spotify: "https://open.spotify.com.evil.com/playlist/3TaEL0J40yiGfWUervoaC9", playlist_apple: "javascript:alert(1)" }).innerHTML).toBe("")
    })
})
