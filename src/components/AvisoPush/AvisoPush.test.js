import React from "react"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

jest.mock("utils/pushNotificaciones", () => ({
  EVENTO_OFRECER: "push:ofrecer",
  puedeOfrecerPush: jest.fn(), descartadoReciente: jest.fn(), descartarOferta: jest.fn(), claveServidor: jest.fn(), suscribirPush: jest.fn(),
}))
const P = require("utils/pushNotificaciones")
const AvisoPush = require("./index").default

const ofrecer = (detail) => act(async () => { window.dispatchEvent(new CustomEvent("push:ofrecer", { detail })) })

beforeEach(() => {
  jest.clearAllMocks()
  window.Notification = { permission: "default" }
  P.puedeOfrecerPush.mockReturnValue(true)
  P.descartadoReciente.mockReturnValue(false)
  P.claveServidor.mockResolvedValue({ habilitado: true })
  P.suscribirPush.mockResolvedValue({ ok: true })
})

test("al abrir un concierto sale el aviso propio (el cuadro del navegador NO sale hasta aceptar) y al aceptar se suscribe a ese concierto", async () => {
  const u = userEvent.setup()
  render(<AvisoPush />)
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  await ofrecer({ motivo: "concierto", codigoEvento: "4K93VK" })
  expect(await screen.findByText(/se estén acabando las entradas de este concierto/)).toBeInTheDocument()
  expect(P.suscribirPush).not.toHaveBeenCalled()
  await u.click(screen.getByRole("button", { name: "Sí, avisarme" }))
  await waitFor(() => expect(P.suscribirPush).toHaveBeenCalledWith(expect.objectContaining({ codigoEvento: "4K93VK", pedirPermiso: true })))
  expect(await screen.findByText(/¡Listo!/)).toBeInTheDocument()
})

test("tras la compra ofrece avisar cuando los boletos esten listos, con la compra y la cedula", async () => {
  const u = userEvent.setup()
  render(<AvisoPush />)
  await ofrecer({ motivo: "compra", idCompra: 72464, cedula: "0502922180" })
  expect(await screen.findByText(/tus boletos estén listos/)).toBeInTheDocument()
  await u.click(screen.getByRole("button", { name: "Sí, avisarme" }))
  await waitFor(() => expect(P.suscribirPush).toHaveBeenCalledWith(expect.objectContaining({ idCompra: 72464, cedula: "0502922180", pedirPermiso: true })))
})

test("Ahora no lo descarta (no se vuelve a ofrecer por un tiempo)", async () => {
  const u = userEvent.setup()
  render(<AvisoPush />)
  await ofrecer({ motivo: "concierto", codigoEvento: "X" })
  await u.click(await screen.findByRole("button", { name: "Ahora no" }))
  expect(P.descartarOferta).toHaveBeenCalled()
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
})

test("no se ofrece: panel o sin soporte, descartado hace poco, servidor sin claves", async () => {
  render(<AvisoPush />)
  P.puedeOfrecerPush.mockReturnValue(false)
  await ofrecer({ motivo: "concierto" })
  P.puedeOfrecerPush.mockReturnValue(true); P.descartadoReciente.mockReturnValue(true)
  await ofrecer({ motivo: "concierto" })
  P.descartadoReciente.mockReturnValue(false); P.claveServidor.mockResolvedValue({ habilitado: false })
  await ofrecer({ motivo: "concierto" })
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
})

test("si ya acepto antes: no se le pregunta, solo se liga al concierto o la compra", async () => {
  window.Notification = { permission: "granted" }
  render(<AvisoPush />)
  await ofrecer({ motivo: "compra", idCompra: 5, cedula: "1", codigoEvento: "X" })
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  expect(P.suscribirPush).toHaveBeenCalledWith({ codigoEvento: "X", idCompra: 5, cedula: "1" })
})

test("si el navegador lo bloquea al aceptar, se cierra y no se insiste", async () => {
  const u = userEvent.setup()
  P.suscribirPush.mockResolvedValue({ ok: false, motivo: "rechazado" })
  render(<AvisoPush />)
  await ofrecer({ motivo: "concierto", codigoEvento: "X" })
  await u.click(await screen.findByRole("button", { name: "Sí, avisarme" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  expect(P.descartarOferta).toHaveBeenCalled()
})
