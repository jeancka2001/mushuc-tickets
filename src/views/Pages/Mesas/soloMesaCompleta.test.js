import React from "react"
import { render, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"

jest.mock("react-redux", () => ({
  useDispatch: () => jest.fn(),
  useSelector: (fn) => fn({ SuscritorSlice: { modal: { nombre: "Modallocalida" } }, mapaLocalSlice: { pathmap: {} } }),
}))

let mockPersonal = null
jest.mock("utils/DatosUsuarioLocalStorag", () => ({
  getDatosUsuariosLocalStorag: () => null,
  clienteInfo: () => mockPersonal,
}))

let mockLlamadas = 0
let mockConfig = { modo: "completa", mesas: [] }
jest.mock("utils/VentaMesasQuery", () => {
  const real = jest.requireActual("utils/VentaMesasQuery")
  return { ...real, cargarVentaMesas: () => { mockLlamadas++; return Promise.resolve(mockConfig) }, ventaMesasEnCache: () => null }
})

const MesasView = require("./index").default

const sillas = ["A1-s-1", "A1-s-2", "A1-s-3", "A1-s-4"].map((silla, i) => ({ silla, estado: "Disponible", idsilla: i + 1, cedula: null }))

beforeEach(() => {
  mockPersonal = null
  mockLlamadas = 0
  mockConfig = { modo: "completa", mesas: [] }
  sessionStorage.setItem("seleccionmapa", JSON.stringify({ id_localidad: 786, localidad: "MESAS BLOQUE A", precio_tarjeta: "50.00" }))
})

test("cliente + mesa que solo se vende completa: la mesa se dibuja sin sillas visibles", async () => {
  const { container } = render(<MesasView text="A1" status={4} list={sillas} />)
  await waitFor(() => expect(container.firstChild).toHaveClass("mesa-solo-completa"))
  expect(container.querySelectorAll(".mesa-solo-completa a.sillas")).toHaveLength(4)
})

test("venta por silla: se ven las sillas como siempre", async () => {
  mockConfig = { modo: "individual", mesas: [] }
  const { container } = render(<MesasView text="A1" status={4} list={sillas} />)
  await waitFor(() => expect(mockLlamadas).toBeGreaterThan(0))
  expect(container.firstChild).not.toHaveClass("mesa-solo-completa")
})

test("mixto: solo las mesas marcadas se ven sin sillas", async () => {
  mockConfig = { modo: "mixto", mesas: ["B2"] }
  const { container } = render(<MesasView text="A1" status={4} list={sillas} />)
  await waitFor(() => expect(mockLlamadas).toBeGreaterThan(0))
  expect(container.firstChild).not.toHaveClass("mesa-solo-completa")
})

test("sin parpadeo: si la localidad elegida ya trae venta_mesas, la mesa sale sin sillas desde el primer dibujo", () => {
  sessionStorage.setItem("seleccionmapa", JSON.stringify({ id_localidad: 786, localidad: "MESAS BLOQUE A", precio_tarjeta: "50.00", venta_mesas: { modo: "completa", mesas: [] } }))
  mockConfig = new Promise(() => {}) // el servidor todavia no responde
  const { container } = render(<MesasView text="A1" status={4} list={sillas} />)
  expect(container.firstChild).toHaveClass("mesa-solo-completa")
})

test("el personal (panel / app de venta) sigue viendo las sillas", async () => {
  mockPersonal = { id: 1 }
  const { container } = render(<MesasView text="A1" status={4} list={sillas} />)
  await waitFor(() => expect(mockLlamadas).toBeGreaterThan(0))
  expect(container.firstChild).not.toHaveClass("mesa-solo-completa")
})

test("el personal con \"Ver como cliente\" ve la mesa como el cliente (sin sillas)", async () => {
  mockPersonal = { id: 1 }
  const { container } = render(<MesasView text="A1" status={4} list={sillas} verComoCliente />)
  await waitFor(() => expect(container.firstChild).toHaveClass("mesa-solo-completa"))
})
