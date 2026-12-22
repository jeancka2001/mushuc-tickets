import React from "react";
import { render, screen, waitFor } from "@testing-library/react";

jest.mock("utils/index", () => ({ AxioBoleteria: { get: jest.fn() } }));

const { AxioBoleteria } = require("utils/index");
const { default: AvisoEspacioEnUso, consultarEspacioEnUso, fechaCorta } = require("./index");

beforeEach(() => AxioBoleteria.get.mockReset());

describe("Aviso de espacio compartido", () => {
  test("sin espacio no consulta", async () => {
    expect(await consultarEspacioEnUso("  ")).toEqual([]);
    expect(AxioBoleteria.get).not.toHaveBeenCalled();
  });

  test("consulta con el nombre del espacio y excluye el propio evento", async () => {
    AxioBoleteria.get.mockResolvedValue({ data: { success: true, data: [{ codigoEvento: "AAA111" }] } });
    const r = await consultarEspacioEnUso(" Coliseo ", "BBB222");
    expect(r).toHaveLength(1);
    expect(AxioBoleteria.get).toHaveBeenCalledWith("api/v1/espacio_en_uso", { params: { lugarConcierto: "Coliseo", codigoEvento: "BBB222" } });
  });

  test("fecha corta", () => {
    expect(fechaCorta("2026-12-24T05:00:00.000Z")).toBe("2026-12-24");
    expect(fechaCorta("")).toBe("");
  });

  test("muestra los otros eventos y la recomendacion", async () => {
    AxioBoleteria.get.mockResolvedValue({ data: { success: true, data: [
      { codigoEvento: "AAA111", nombreConcierto: "Concierto 1", fechaConcierto: "2026-12-24T05:00:00.000Z", estado: "ACTIVO" },
      { codigoEvento: "CCC333", nombreConcierto: "Concierto 2" },
    ] } });
    render(<AvisoEspacioEnUso lugar="Coliseo" />);
    await waitFor(() => expect(screen.getByTestId("aviso-espacio-en-uso")).toBeTruthy());
    expect(screen.getByText(/ya lo usan 2 eventos vigentes/)).toBeTruthy();
    expect(screen.getByText(/Concierto 1 · 2026-12-24 · ACTIVO \(AAA111\)/)).toBeTruthy();
    expect(screen.getByText(/crea otro espacio con el mismo mapa/)).toBeTruthy();
  });

  test("si nadie mas usa el espacio o falla la consulta no muestra nada", async () => {
    AxioBoleteria.get.mockResolvedValue({ data: { success: true, data: [] } });
    const { rerender } = render(<AvisoEspacioEnUso lugar="Coliseo" />);
    await waitFor(() => expect(AxioBoleteria.get).toHaveBeenCalled());
    expect(screen.queryByTestId("aviso-espacio-en-uso")).toBeNull();
    AxioBoleteria.get.mockRejectedValue(new Error("caida"));
    rerender(<AvisoEspacioEnUso lugar="Estadio" />);
    await waitFor(() => expect(AxioBoleteria.get).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId("aviso-espacio-en-uso")).toBeNull();
  });
});
