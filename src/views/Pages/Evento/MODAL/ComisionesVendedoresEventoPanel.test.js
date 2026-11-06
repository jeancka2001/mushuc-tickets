import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import ComisionesVendedoresEventoPanel from "./ComisionesVendedoresEventoPanel";
import { ReporteComisionesVendedores } from "utils/QueryUser/index";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";

jest.mock("utils/QueryUser/index", () => ({ ReporteComisionesVendedores: jest.fn() }));
jest.mock("utils/VentasSinRegistroQuery", () => ({ ListarVentasSinRegistro: jest.fn(), AnularVentaSinRegistro: jest.fn(), EliminarVentaSinRegistro: jest.fn() }));
jest.mock("utils/DatosUsuarioLocalStorag", () => ({ clienteInfo: () => ({ id: 1, perfil: "admin" }) }));
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }));

beforeEach(() => {
  ReporteComisionesVendedores.mockResolvedValue({
    success: true,
    data: [{ id: 2, name: "Ana", id_nivel1: null, ventas_propias: 100, cantidad_ventas_propias: 4, comision_porcentaje: 10, comision_directa: 10, comision_nivel1_total: 0, comision_total: 10 }],
  });
  ListarVentasSinRegistro.mockResolvedValue({
    success: true, comision_nivel2_total: 0,
    vendedores: [{ id_vendedor: 2, nombre: "Ana", id_nivel1: null, total: 200, boletos: 10, comision_porcentaje: 10, comision: 20, comision_nivel1: 0 }],
    ventas: [{ id: 9, id_vendedor: 2, fecha_venta: "2026-11-05", localidad: "General", metodo_pago: "Efectivo", cantidad: 10, total: 200, estado: "Activo" }],
  });
});

test("una fila por vendedor con todo sumado y el detalle separa ventas normales y sin registro", async () => {
  render(<ComisionesVendedoresEventoPanel codigoEvento="EV" />);
  await screen.findByText("Ana");
  expect(screen.getAllByText("$300.00").length).toBeGreaterThan(0); // total vendido
  expect(screen.getAllByText("$30.00").length).toBeGreaterThan(0); // a pagar: 10 + 20
  expect(screen.queryByText("Ventas (con registro)")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ver detalles" }));
  expect(screen.getByText("Ventas (con registro)")).toBeInTheDocument();
  expect(screen.getByText("Ventas sin registro (boletos físicos)")).toBeInTheDocument();
  expect(screen.getByText("2026-11-05")).toBeInTheDocument(); // la venta sin registro se ve (sin numero), pero sin acciones
  expect(screen.queryByText("#9")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Anular" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
});
