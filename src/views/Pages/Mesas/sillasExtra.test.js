import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import "@testing-library/jest-dom"

// Sillas extra: en el dialogo de la mesa se eligen cuantas; despues de reservar la mesa se crean y van al carrito

jest.mock("react-redux", () => ({
  useDispatch: () => () => {},
  useSelector: (fn) => fn({ SuscritorSlice: { modal: { nombre: "Modallocalida" } }, mapaLocalSlice: { pathmap: [{ id: 9 }] } }),
}))

let mockPersonal = null
jest.mock("utils/DatosUsuarioLocalStorag", () => ({
  getDatosUsuariosLocalStorag: () => ({ id: 1, cedula: "0102" }),
  clienteInfo: () => mockPersonal,
  getUsuario: () => "tok",
}))

let mockConfig = { modo: "completa", mesas: [], sillas_extra: 2 }
jest.mock("utils/VentaMesasQuery", () => {
  const real = jest.requireActual("utils/VentaMesasQuery")
  return { ...real, cargarVentaMesas: () => Promise.resolve(mockConfig), ventaMesasEnCache: () => null }
})

let mockCarrito = []
jest.mock("utils/CarritoLocalStorang", () => ({
  AgregarAsiento: (a) => { mockCarrito.push(a) },
  EliminarsilladeMesa: () => {},
  TotalSelecion: () => 0,
}))

let mockPedidosExtra = []
let mockRespuestaExtra = null
jest.mock("utils/Querypanelsigui", () => ({
  correlativosadd: () => Promise.resolve({ success: true, insert: [1, 2, 3, 4], update: [] }),
  agregarSillasExtra: (p) => { mockPedidosExtra.push(p); return Promise.resolve(mockRespuestaExtra) },
}))

const MesasView = require("./index").default

const sillas = ["A1-s-1", "A1-s-2", "A1-s-3", "A1-s-4"].map((silla, i) => ({ silla, estado: "Disponible", idsilla: i + 1, cedula: null }))

beforeEach(() => {
  mockPersonal = null
  mockCarrito = []
  mockPedidosExtra = []
  mockConfig = { modo: "completa", mesas: [], sillas_extra: 2 }
  mockRespuestaExtra = { success: true, message: "Se agregaron 2 sillas extra", data: { sillas: [{ id: 50, silla: "A1-s-5" }, { id: 51, silla: "A1-s-6" }] } }
  sessionStorage.setItem("seleccionmapa", JSON.stringify({
    id_localidad: 786, localidad: "MESAS BLOQUE A", precio_normal: 50, precio_tarjeta: "50.00", codigoEvento: "OC6VBC",
    venta_mesas: { modo: "completa", mesas: [], sillas_extra: 2 },
  }))
})

async function comprarMesa(extra) {
  render(<MesasView text="A1" status={4} list={sillas} />)
  fireEvent.click(document.getElementById("A1"))
  const selector = await screen.findByLabelText("Sillas extra:")
  expect([...selector.options].map((o) => o.value)).toEqual(["0", "1", "2"])
  fireEvent.change(selector, { target: { value: String(extra) } })
  fireEvent.click(screen.getByText("Si, Continuar"))
}

test("cliente elige 2 sillas extra: se piden despues de reservar la mesa y las 6 sillas van al carrito", async () => {
  await comprarMesa(2)
  await waitFor(() => expect(mockCarrito).toHaveLength(6))
  expect(mockPedidosExtra).toEqual([{ id_silla: 1, cantidad: 2, cedula: "0102" }])
  expect(mockCarrito.slice(4).map((a) => [a.silla, a.ids, a.valor])).toEqual([["A1-s-5", 50, 50], ["A1-s-6", 51, 50]])
})

test("sin sillas extra elegidas: no se piden", async () => {
  await comprarMesa(0)
  await waitFor(() => expect(mockCarrito).toHaveLength(4))
  expect(mockPedidosExtra).toEqual([])
})

test("si el servidor no deja agregar las extra, la mesa igual queda en el carrito", async () => {
  mockRespuestaExtra = { success: false, message: "Esta mesa ya tiene las 2 silla(s) extra permitidas" }
  await comprarMesa(1)
  await waitFor(() => expect(mockPedidosExtra).toHaveLength(1))
  expect(mockCarrito).toHaveLength(4)
})

test("el vendedor tambien puede sumar sillas extra", async () => {
  mockPersonal = { id: 7 }
  await comprarMesa(1)
  await waitFor(() => expect(mockPedidosExtra).toEqual([{ id_silla: 1, cantidad: 1, cedula: "0102" }]))
})

// Mesa que el cliente ya tiene seleccionada: al tocarla otra vez puede sumarle sillas (sin desmarcarla)
const mias = sillas.map((s) => ({ ...s, estado: "reservado", cedula: "0102" }))

test("mesa ya seleccionada: se le pueden sumar sillas extra y van al carrito", async () => {
  render(<MesasView text="A1" status={4} list={mias} />)
  fireEvent.click(document.getElementById("A1"))
  const selector = await screen.findByLabelText("Sillas extra:")
  fireEvent.change(selector, { target: { value: "2" } })
  fireEvent.click(screen.getByText("Agregar sillas"))
  await waitFor(() => expect(mockCarrito).toHaveLength(2))
  expect(mockPedidosExtra).toEqual([{ id_silla: 1, cantidad: 2, cedula: "0102" }])
  expect(mockCarrito.map((a) => [a.silla, a.valor])).toEqual([["A1-s-5", 50], ["A1-s-6", 50]])
})

test("mesa ya seleccionada sin elegir cantidad: no se pide nada", async () => {
  render(<MesasView text="A1" status={4} list={mias} />)
  fireEvent.click(document.getElementById("A1"))
  await screen.findByLabelText("Sillas extra:")
  fireEvent.click(screen.getByText("Agregar sillas"))
  await waitFor(() => {})
  expect(mockPedidosExtra).toEqual([])
  expect(screen.getByText("Sí, desmarcar")).toBeInTheDocument()
})

test("localidad sin sillas extra: el dialogo no muestra el selector", async () => {
  sessionStorage.setItem("seleccionmapa", JSON.stringify({ id_localidad: 786, localidad: "MESAS BLOQUE A", precio_tarjeta: "50.00", venta_mesas: { modo: "completa", mesas: [] } }))
  mockConfig = { modo: "completa", mesas: [] }
  render(<MesasView text="A1" status={4} list={sillas} />)
  await waitFor(() => {})
  fireEvent.click(document.getElementById("A1"))
  await screen.findByText("Si, Continuar")
  expect(screen.queryByLabelText("Sillas extra:")).toBeNull()
})

test("vendedor con la mesa ya tomada: tambien le suma sillas extra", async () => {
  mockPersonal = { id: 7, perfil: "vendedores" }
  render(<MesasView text="A1" status={4} list={mias} />)
  fireEvent.click(document.getElementById("A1"))
  const selector = await screen.findByLabelText("Sillas extra:")
  fireEvent.change(selector, { target: { value: "1" } })
  fireEvent.click(screen.getByText("Agregar sillas"))
  await waitFor(() => expect(mockPedidosExtra).toEqual([{ id_silla: 1, cantidad: 1, cedula: "0102" }]))
})
