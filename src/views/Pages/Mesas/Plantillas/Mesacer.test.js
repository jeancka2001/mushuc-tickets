import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

const MesacerView = require("./Mesacer").default

// Bug encontrado: esta plantilla (se usa cuando una mesa tiene una cantidad
// de sillas que no calza con ninguna plantilla de tamaño fijo -- 1, 3, 5, 7,
// 9 sillas, o mas de 20) dibujaba SIEMPRE 12 sillas decorativas fijas, sin
// ninguna relacion con los datos reales -- por eso aparecian sillas que no
// existian en la base de datos. El fix la hace dibujar exactamente las
// sillas reales de "list".

function crearProps(overrides = {}) {
    return {
        text: "MESA1",
        list: [],
        obtenerid: (silla) => "silla-" + silla,
        succesSilla: jest.fn(),
        Estado: (silla) => "disponible",
        MesaEstado: () => "mesadisponible",
        alert: null,
        enviarsillas: jest.fn(),
        ...overrides,
    }
}

test("BUG CORREGIDO: una mesa con 5 sillas reales (cantidad que no calza con ninguna plantilla fija) dibuja exactamente 5 sillas, no 12", () => {
    const list = [
        { silla: "MESA1-A", estado: "Disponible", idsilla: 1 },
        { silla: "MESA1-B", estado: "Disponible", idsilla: 2 },
        { silla: "MESA1-C", estado: "Ocupado", idsilla: 3 },
        { silla: "MESA1-D", estado: "Disponible", idsilla: 4 },
        { silla: "MESA1-E", estado: "Reservado", idsilla: 5 },
    ]
    const { container } = render(<MesacerView {...crearProps({ list })} />)

    const sillas = container.querySelectorAll("a.sillas")
    expect(sillas).toHaveLength(5)
})

test("cada silla dibujada usa el codigo REAL del dato (silla.silla), no un nombre inventado tipo mesa-s-N", () => {
    const list = [
        { silla: "MESA1-A", estado: "Disponible", idsilla: 1 },
        { silla: "MESA1-E", estado: "Reservado", idsilla: 5 },
    ]
    render(<MesacerView {...crearProps({ list })} />)

    expect(document.getElementById("silla-MESA1-A")).toBeInTheDocument()
    expect(document.getElementById("silla-MESA1-E")).toBeInTheDocument()
    expect(document.getElementById("silla-MESA1-s-1")).not.toBeInTheDocument()
})

test("clickear una silla llama a succesSilla con el codigo real de esa silla", async () => {
    const succesSilla = jest.fn()
    const list = [{ silla: "MESA1-A", estado: "Disponible", idsilla: 1 }]
    render(<MesacerView {...crearProps({ list, succesSilla })} />)

    await userEvent.click(document.getElementById("silla-MESA1-A"))

    expect(succesSilla).toHaveBeenCalledWith("MESA1-A")
})

test("sin sillas (list vacio): no dibuja ninguna silla decorativa", () => {
    const { container } = render(<MesacerView {...crearProps({ list: [] })} />)

    expect(container.querySelectorAll("a.sillas")).toHaveLength(0)
})
