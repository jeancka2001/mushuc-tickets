import React from "react"
import { createPortal } from "react-dom"
import { render, screen, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"
import { Modal } from "react-bootstrap"
import { destinoAlerta } from "./destinoAlerta"

/* El selector "Sillas extra" del dialogo de la mesa debe poder recibir el foco cuando el mapa esta en un modal */
// Como en la pagina: el dialogo se abre (se monta) cuando el modal ya esta abierto
function MapaEnModal({ destino, abierto = true }) {
    return (
        <Modal show onHide={() => { }}>
            <Modal.Body>
                <div>mesa</div>
                {abierto && createPortal(<select aria-label="Sillas extra" defaultValue="0"><option value="0">Ninguna</option><option value="1">1</option></select>, destino())}
            </Modal.Body>
        </Modal>
    )
}

describe("dialogo de la mesa dentro de un modal", () => {
    test("sin modal abierto va a document.body (como antes)", () => {
        expect(destinoAlerta()).toBe(document.body)
    })

    test("con el modal abierto va adentro del modal y el selector conserva el foco", async () => {
        const { rerender } = render(<MapaEnModal destino={destinoAlerta} abierto={false} />)
        await waitFor(() => expect(document.querySelector(".modal.show")).toBeTruthy())
        rerender(<MapaEnModal destino={destinoAlerta} />)
        expect(destinoAlerta()).toBe(document.querySelector(".modal.show"))
        const select = screen.getByLabelText("Sillas extra")
        expect(document.querySelector(".modal.show").contains(select)).toBe(true)
        select.focus()
        await new Promise((r) => setTimeout(r, 20))
        expect(document.activeElement).toBe(select)
    })

    test("el error de antes: en document.body el modal le quita el foco al selector", async () => {
        const { rerender } = render(<MapaEnModal destino={() => document.body} abierto={false} />)
        await waitFor(() => expect(document.querySelector(".modal.show")).toBeTruthy())
        rerender(<MapaEnModal destino={() => document.body} />)
        const select = screen.getByLabelText("Sillas extra")
        select.focus()
        await new Promise((r) => setTimeout(r, 20))
        expect(document.activeElement).not.toBe(select)
    })
})
