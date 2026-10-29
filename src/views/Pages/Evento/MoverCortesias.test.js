import "@testing-library/jest-dom"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { armarPedido, cortesiasDe, esCortesia, esLibre, etiquetaSilla, libresDe } from "./moverCortesiasUtil"

jest.mock("utils/BoletosFisicosQuery", () => ({ moverCortesias: jest.fn() }))
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }))

const { moverCortesias } = require("utils/BoletosFisicosQuery")
const MoverCortesias = require("./MoverCortesias").default

const s = (id, n, extra = {}) => ({ id, id_localidades: 710, typo: "fila", fila: "R", mesa: null, silla: `R-s-${n}`, estado: "Disponible", cedula: "", id_registraCompra: null, ...extra })
const ITEMS = [
  s(100, 19, { estado: "Ocupado", cedula: "SPORT GARDEN", id_registra_compra: "8137644647" }),
  s(101, 20, { estado: "Ocupado", cedula: "ALCALDIA" }),
  s(102, 21, { estado: "Ocupado", cedula: "" }), // bloqueada sin nombre
  s(103, 22, { estado: "Ocupado", cedula: "CLIENTE", id_registraCompra: 71986 }), // con compra
  s(200, 30), s(201, 31),
  s(300, 5, { id_localidades: 999, estado: "Ocupado", cedula: "OTRA" }),
]
const LOCALIDADES = [{ nombreMesa: "PALCO", localidad: 710, typo: "fila" }]

describe("ayudas de mover cortesias", () => {
  test("cortesia = ocupada sin compra y con nombre; la bloqueada sin nombre solo si se pide", () => {
    expect(ITEMS.filter((i) => esCortesia(i)).map((i) => i.id)).toEqual([100, 101, 300])
    expect(ITEMS.filter((i) => esCortesia(i, false)).map((i) => i.id)).toEqual([100, 101, 102, 300])
    expect(esLibre(ITEMS[4])).toBe(true)
    expect(esLibre(ITEMS[0])).toBe(false)
  })
  test("solo la localidad pedida, en orden de silla, con busqueda por nombre / silla / codigo", () => {
    expect(cortesiasDe(ITEMS, 710).map((i) => i.id)).toEqual([100, 101])
    expect(cortesiasDe(ITEMS, 710, { busqueda: "sport" }).map((i) => i.id)).toEqual([100])
    expect(cortesiasDe(ITEMS, 710, { busqueda: "8137644647" }).map((i) => i.id)).toEqual([100])
    expect(libresDe(ITEMS, 710).map((i) => i.id)).toEqual([200, 201])
  })
  test("etiquetas y pedido", () => {
    expect(etiquetaSilla(ITEMS[0])).toBe("Fila R silla 19")
    expect(etiquetaSilla({ typo: "mesa", mesa: "A1__2", silla: "A1-s-3" })).toBe("Mesa A1 silla 3")
    expect(armarPedido({ idLocalidad: "710", origenes: [100, "101"], destinoInicial: "200", aplicar: true })).toEqual({ id_localidad: 710, origenes: [100, 101], destino_inicial: 200, aplicar: true })
  })
})

describe("panel mover cortesias", () => {
  beforeEach(() => jest.clearAllMocks())
  const abrir = (extra = {}) => render(<MoverCortesias abierto onClose={jest.fn()} items={ITEMS} localidades={LOCALIDADES} onMovido={extra.onMovido} inicial={extra.inicial} />)

  test("revisar y mover: manda el pedido a la silla elegida y avisa al terminar", async () => {
    moverCortesias
      .mockResolvedValueOnce({ success: true, aplicado: false, movimientos: [{ id_origen: 100, id_destino: 200, de: "Fila R silla 19", a: "Fila R silla 30", nombre: "SPORT GARDEN", tipo: "fisico", ok: true }] })
      .mockResolvedValueOnce({ success: true, aplicado: true, message: "Listo, las sillas se movieron.", movimientos: [] })
    const onMovido = jest.fn()
    const u = userEvent.setup()
    abrir({ onMovido })
    expect(screen.getByRole("button", { name: "Mover" })).toBeDisabled()
    await u.click(screen.getByText("SPORT GARDEN"))
    await u.selectOptions(screen.getByLabelText("Empezar en la silla libre"), "200")
    await u.click(screen.getByRole("button", { name: "Revisar" }))
    expect(moverCortesias).toHaveBeenLastCalledWith({ id_localidad: 710, origenes: [100], destino_inicial: 200, aplicar: false })
    expect(await screen.findByText("Boleto físico")).toBeInTheDocument()
    await u.click(screen.getByRole("button", { name: "Mover" }))
    expect(moverCortesias).toHaveBeenLastCalledWith({ id_localidad: 710, origenes: [100], destino_inicial: 200, aplicar: true })
    expect(await screen.findByText("Listo, las sillas se movieron.")).toBeInTheDocument()
    expect(onMovido).toHaveBeenCalled()
  })

  test("si el servidor rechaza la revision muestra el motivo y no deja mover", async () => {
    moverCortesias.mockResolvedValueOnce({ success: false, message: "Fila R silla 30 no esta libre", movimientos: [{ id_origen: 100, id_destino: 200, de: "Fila R silla 19", a: "Fila R silla 30", nombre: "SPORT GARDEN", tipo: "", ok: false, message: "Fila R silla 30 no esta libre" }] })
    const u = userEvent.setup()
    abrir({ inicial: { idLocalidad: 710, idSilla: 100 } }) // abre con la silla ya elegida
    await u.selectOptions(screen.getByLabelText("Empezar en la silla libre"), "200")
    await u.click(screen.getByRole("button", { name: "Revisar" }))
    expect((await screen.findAllByText("Fila R silla 30 no esta libre")).length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: "Mover" })).toBeDisabled()
  })

  test("las sillas con compra y las de otra localidad no se ofrecen", () => {
    abrir()
    expect(screen.getByText("ALCALDIA")).toBeInTheDocument()
    expect(screen.queryByText("CLIENTE")).not.toBeInTheDocument()
    expect(screen.queryByText("OTRA")).not.toBeInTheDocument()
  })
})
