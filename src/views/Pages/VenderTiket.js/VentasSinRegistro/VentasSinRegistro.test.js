import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("utils/Querypanel", () => ({
  ListarEventos: jest.fn().mockResolvedValue({ data: [{ codigoEvento: "EV", nombreConcierto: "Mi Evento" }] }),
}));
jest.mock("utils/VentasSinRegistroQuery", () => ({
  OpcionesVentaSinRegistro: jest.fn(),
  RegistrarVentaSinRegistro: jest.fn(),
  ListarVentasSinRegistro: jest.fn(),
  AnularVentaSinRegistro: jest.fn(),
  EliminarVentaSinRegistro: jest.fn(),
}));
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => ({ perfil: "admin" }), getUsuario: () => "token" }));

import * as Q from "utils/VentasSinRegistroQuery";
import { ListarEventos } from "utils/Querypanel";
import VentasSinRegistro, { subtotalLinea, totalLinea } from "./index";
import CuadroVentasSinRegistro from "./CuadroVentasSinRegistro";

const opciones = {
  success: true, iva: 1.15, metodos: ["Efectivo", "Transferencia"],
  localidades: [{ localidad: "GENERAL", precio_normal: 10, disponibles: 50 }],
  vendedores: [{ id: 5, nombre: "Ana" }],
};
const resumen = {
  success: true,
  ventas: [
    { id: 11, id_vendedor: 5, fecha_venta: "2026-11-05", localidad: "GENERAL", metodo_pago: "Efectivo", cantidad: 30, total: 345, estado: "Activo" },
    { id: 12, id_vendedor: 5, fecha_venta: "2026-11-04", localidad: "GENERAL", metodo_pago: "Efectivo", cantidad: 2, total: 20, estado: "Anulado", motivo_anulacion: "error" },
  ],
  totales: { ventas: 1, boletos: 30, subtotal: 300, iva: 45, total: 345 },
  vendedores: [{ id_vendedor: 5, nombre: "Ana", ventas: 1, boletos: 30, subtotal: 300, iva: 45, total: 345, comision_porcentaje: 10, comision: 30, comision_nivel1: 0, comision_total: 30, neto: 315,
    metodos: [{ metodo: "Efectivo", boletos: 30, total: 345 }], localidades: [{ codigoEvento: "EV", evento: "Mi Evento", localidad: "GENERAL", boletos: 30, total: 345 }] }],
};

beforeEach(() => {
  ListarEventos.mockImplementation(async (estado) => ({ data: estado === "ACTIVO" ? [{ codigoEvento: "EV", nombreConcierto: "Mi Evento" }] : [] }));
  Q.OpcionesVentaSinRegistro.mockResolvedValue(opciones);
  Q.ListarVentasSinRegistro.mockResolvedValue(resumen);
  Q.RegistrarVentaSinRegistro.mockResolvedValue({ success: true, data: [{ id: 1, codigos_sin_marcar: 0 }] });
});

test("totalLinea multiplica cantidad por precio final", () => {
  expect(totalLinea({ cantidad: "30", precio_unitario: "11.5" })).toBe(345);
  expect(totalLinea({ cantidad: "", precio_unitario: "11.5" })).toBe(0);
});

test("el cuadro muestra por vendedor boletos, total, comisión y total sin comisiones", async () => {
  render(<CuadroVentasSinRegistro desde="2026-11-01" hasta="2026-11-05" />);
  expect(await screen.findByText("Ana")).toBeInTheDocument();
  expect(screen.getAllByText("$ 345.00").length).toBeGreaterThan(0);
  expect(screen.getByRole("columnheader", { name: "Comisión" })).toBeInTheDocument();
  expect(screen.getByText("10%")).toBeInTheDocument();
  expect(screen.getByText("$ 315.00")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Ver detalle"));
  expect(screen.getByText("Por método de pago")).toBeInTheDocument();
});

test("el cuadro no se muestra si falta la migración", async () => {
  Q.ListarVentasSinRegistro.mockResolvedValue({ success: false, sin_migracion: true, message: "falta" });
  const { container } = render(<CuadroVentasSinRegistro desde="2026-11-01" hasta="2026-11-05" />);
  await waitFor(() => expect(Q.ListarVentasSinRegistro).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});

test("registrar manda la línea con método, precio final y la opción de restar asientos", async () => {
  render(<VentasSinRegistro />);
  const selects = () => screen.getAllByRole("combobox");
  await waitFor(() => expect(screen.getByText("Mi Evento")).toBeInTheDocument());
  fireEvent.change(selects()[0], { target: { value: "EV" } });
  await waitFor(() => expect(screen.getAllByText("Ana").length).toBeGreaterThan(0));
  fireEvent.change(selects()[1], { target: { value: "5" } });
  fireEvent.change(await screen.findByDisplayValue("Elige"), { target: { value: "GENERAL" } });
  fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "30" } });
  // el precio base es el precio normal de la localidad; el final se propone con IVA (10 x 1.15) y se puede editar
  expect(screen.getAllByRole("spinbutton")[1]).toHaveValue(10);
  const precio = screen.getAllByRole("spinbutton")[2];
  expect(precio).toHaveValue(11.5);
  fireEvent.change(precio, { target: { value: "12" } });
  fireEvent.click(screen.getByLabelText(/Restar estas cantidades/));
  fireEvent.click(screen.getByText("Registrar ventas"));
  await waitFor(() => expect(Q.RegistrarVentaSinRegistro).toHaveBeenCalled());
  const enviado = Q.RegistrarVentaSinRegistro.mock.calls[0][0];
  expect(enviado).toMatchObject({ codigoEvento: "EV", id_vendedor: 5, descontar_asientos: true });
  expect(enviado.lineas[0]).toEqual({ localidad: "GENERAL", metodo_pago: "Efectivo", cantidad: 30, precio_unitario: 12, precio_base: 10, codigos: [] });
});

test("en la página del evento (ocultarSiVacio) no muestra nada si no hay ventas sin registro", async () => {
  Q.ListarVentasSinRegistro.mockResolvedValue({ success: true, vendedores: [], totales: {}, ventas: [] });
  const { container } = render(<CuadroVentasSinRegistro codigoEvento="EV" ocultarSiVacio />);
  await waitFor(() => expect(Q.ListarVentasSinRegistro).toHaveBeenCalledWith({ todas: "1", codigoEvento: "EV" }));
  expect(container).toBeEmptyDOMElement();
});

test("el admin puede anular una venta activa y eliminar una anulada desde el cuadro", async () => {
  Q.AnularVentaSinRegistro.mockResolvedValue({ success: true, message: "Venta anulada" });
  Q.EliminarVentaSinRegistro.mockResolvedValue({ success: true, message: "Venta eliminada" });
  jest.spyOn(window, "prompt").mockReturnValue("se equivocó");
  jest.spyOn(window, "confirm").mockReturnValue(true);
  render(<CuadroVentasSinRegistro desde="2026-11-01" hasta="2026-11-05" />);
  fireEvent.click(await screen.findByText("Ver detalle"));
  fireEvent.click(screen.getByText("Anular"));
  await waitFor(() => expect(Q.AnularVentaSinRegistro).toHaveBeenCalledWith(11, "se equivocó"));
  fireEvent.click(await screen.findByText("Eliminar"));
  await waitFor(() => expect(Q.EliminarVentaSinRegistro).toHaveBeenCalledWith(12));
});

test("subtotalLinea usa el precio base y nunca pasa de lo cobrado sin IVA", () => {
  expect(subtotalLinea({ cantidad: "17", precio_unitario: "43.47", precio_base: "35" }, 1.15)).toBe(595);
  expect(subtotalLinea({ cantidad: "2", precio_unitario: "10.35", precio_base: "35" }, 1.15)).toBe(18);
  expect(subtotalLinea({ cantidad: "2", precio_unitario: "11.5", precio_base: "" }, 1.15)).toBe(20);
});
