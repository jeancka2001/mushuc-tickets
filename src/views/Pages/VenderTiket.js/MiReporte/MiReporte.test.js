import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => ({ id: 7, perfil: "vendedores" }), getUsuario: () => "token" }));
jest.mock("utils/pagos/Queripagos", () => ({ ReporteVentasUsuario: jest.fn() }));
jest.mock("utils/QueryUser/index", () => ({ ReporteComisionesVendedores: jest.fn() }));
jest.mock("utils/VentasSinRegistroQuery", () => ({ ListarVentasSinRegistro: jest.fn() }));

import { ReporteVentasUsuario } from "utils/pagos/Queripagos";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
import MiReporte from "./index";

const ventas = {
  success: true,
  operadores: [
    { id: 1, nombre: "Otro", pagado: { compras: 9, boletos: 90, monto: 999, comision: 9 } },
    { id: 7, nombre: "Yo", pagado: { compras: 2, boletos: 4, monto: 100, comision: 1 }, pendiente: {}, comprobar: {}, expirado: {},
      formas_pago: [{ forma: "Efectivo-Local", compras: 2, boletos: 4, monto: 100 }], eventos: [{ evento: "Mi Evento", compras: 2, boletos: 4, monto: 100 }] },
  ],
};
const comisiones = { success: true, data: [{ id: 7, comision_porcentaje: 10, ventas_propias: 100, comision_directa: 10, nivel2: [], comision_nivel1_total: 0, comision_total: 10 }] };
const sinRegistro = {
  success: true, comision_nivel2_total: 0,
  vendedores: [{ id_vendedor: 7, ventas: 1, boletos: 30, total: 345, comision_porcentaje: 10, comision: 30, metodos: [{ metodo: "Efectivo", boletos: 30, total: 345 }], localidades: [] }],
};

beforeEach(() => {
  ReporteVentasUsuario.mockResolvedValue(ventas);
  ReporteComisionesVendedores.mockResolvedValue(comisiones);
  ListarVentasSinRegistro.mockResolvedValue(sinRegistro);
});

test("muestra solo mis ventas y suma las ventas sin registro con su comision", async () => {
  render(<MiReporte />);
  fireEvent.click(screen.getByRole("button", { name: "Generar reporte" }));
  // 100 con registro + 345 sin registro
  expect(await screen.findByText("$ 445.00")).toBeInTheDocument();
  expect(screen.getByText("34")).toBeInTheDocument();
  // comision a cobrar = 10 (normal) + 30 (sin registro)
  expect(screen.getByText("Total a cobrar").parentElement.parentElement).toHaveTextContent("$ 40.00");
  expect(screen.getByText("Ventas sin registro", { selector: "div" })).toBeInTheDocument();
  expect(screen.queryByText("$ 999.00")).not.toBeInTheDocument();
});

test("solo ventas sin registro: igual se muestra el reporte", async () => {
  ReporteVentasUsuario.mockResolvedValue({ success: true, operadores: [] });
  ReporteComisionesVendedores.mockResolvedValue({ success: true, data: [] });
  render(<MiReporte />);
  fireEvent.click(screen.getByRole("button", { name: "Generar reporte" }));
  expect((await screen.findAllByText("$ 345.00", { selector: "div" })).length).toBeGreaterThan(0);
  expect(screen.queryByText(/No tienes ventas registradas/)).not.toBeInTheDocument();
});

test("sin ventas de ningún tipo avisa que no hay", async () => {
  ReporteVentasUsuario.mockResolvedValue({ success: true, operadores: [] });
  ListarVentasSinRegistro.mockResolvedValue({ success: false, sin_migracion: true });
  render(<MiReporte />);
  fireEvent.click(screen.getByRole("button", { name: "Generar reporte" }));
  await waitFor(() => expect(screen.getByText(/No tienes ventas registradas/)).toBeInTheDocument());
});

test("con 2 eventos donde vendió aparece el selector y al elegir uno se pide solo ese evento", async () => {
  ReporteVentasUsuario.mockResolvedValue({
    ...ventas,
    eventos_disponibles: [{ codigoEvento: "EV1", nombreConcierto: "Mi Evento" }, { codigoEvento: "EV2", nombreConcierto: "Otro Evento" }],
    operadores: [{ ...ventas.operadores[1], eventos: [{ evento: "Mi Evento", compras: 1, boletos: 2, monto: 50 }, { evento: "Otro Evento", compras: 1, boletos: 2, monto: 50 }] }],
  });
  render(<MiReporte />);
  fireEvent.click(screen.getByRole("button", { name: "Generar reporte" }));
  const selector = await screen.findByRole("combobox");
  fireEvent.change(selector, { target: { value: "EV2" } });
  await waitFor(() => expect(ReporteVentasUsuario).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), "", false, "EV2"));
  expect(ListarVentasSinRegistro).toHaveBeenLastCalledWith(expect.objectContaining({ codigoEvento: "EV2" }));
  expect(ReporteComisionesVendedores).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), "EV2");
});

test("con un solo evento no se muestra el selector", async () => {
  render(<MiReporte />);
  fireEvent.click(screen.getByRole("button", { name: "Generar reporte" }));
  await screen.findByText("$ 445.00");
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
});
