import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PagosPorTicketera, { aPorcentaje, aFraccion } from "./PagosPorTicketera";
import { ListarPagosPlataforma, GuardarPagoPlataforma, ListarComisionesEvento, GuardarComisionEvento } from "utils/ConfiguracionPagosQuery";

const mockDispatch = jest.fn();
jest.mock("react-redux", () => ({ useDispatch: () => mockDispatch }));
jest.mock("utils/ConfiguracionPagosQuery", () => ({
    ListarPagosPlataforma: jest.fn(), GuardarPagoPlataforma: jest.fn(),
    ListarComisionesEvento: jest.fn(), GuardarComisionEvento: jest.fn(), EliminarComisionEvento: jest.fn(),
}));
jest.mock("utilsstile.js/style", () => ({ logWithCallback: jest.fn() }));

describe("conversion % <-> fraccion de la comision por ticketera", () => {
    test("fraccion a texto en %", () => {
        expect(aPorcentaje(0.04)).toBe("4");
        expect(aPorcentaje(0.035)).toBe("3.5");
        expect(aPorcentaje("0.08000")).toBe("8");
        expect(aPorcentaje(0)).toBe("0");
    });
    test("texto en % a fraccion (0 a 100)", () => {
        expect(aFraccion("4")).toBe(0.04);
        expect(aFraccion("3,5")).toBe(0.035);
        expect(aFraccion("0")).toBe(0);
        expect(aFraccion("")).toBeNull();
        expect(aFraccion("101")).toBeNull();
        expect(aFraccion("-1")).toBeNull();
        expect(aFraccion("abc")).toBeNull();
    });
    test("ida y vuelta sin perder decimales", () => {
        expect(aFraccion(aPorcentaje(0.04))).toBe(0.04);
        expect(aFraccion(aPorcentaje(0.11))).toBe(0.11);
    });
});

describe("panel de Mushuc", () => {
    const respuesta = {
        success: true, plataforma: "mushuc", nombre: "Mushuc Ticket", fija: true, tabla_lista: true,
        data: [
            { metodo: "Transferencia", activo: true, comision_porcentaje: 0.04 },
            { metodo: "Duna", activo: false, comision_porcentaje: 0 },
        ],
    };

    test("muestra solo lo de Mushuc (nada de Tickets salvo el servicio de pagos) y guarda el % como fraccion", async () => {
        ListarPagosPlataforma.mockResolvedValue(respuesta);
        GuardarPagoPlataforma.mockResolvedValue({ success: true, message: "ok" });
        const { container } = render(<PagosPorTicketera plataforma="mushuc" />);
        expect(await screen.findByText("Métodos de pago de Mushuc Ticket")).toBeTruthy();
        expect(screen.getByText("Servicio de pagos prestado por Tickets Ecuador.")).toBeTruthy();
        expect(container.textContent).not.toMatch(/Usar lo de Tickets|Igual que Tickets|Tickets Ecuador:/);
        const campos = screen.getAllByLabelText("Comisión %");
        expect(campos[0].value).toBe("4");
        fireEvent.change(campos[0], { target: { value: "2,5" } });
        expect(campos[0].value).toBe("2,5");
        fireEvent.click(screen.getAllByText("Guardar")[0]);
        await waitFor(() => expect(GuardarPagoPlataforma).toHaveBeenCalledWith("Transferencia", { plataforma: "mushuc", comision_porcentaje: 0.025 }));
    });

    test("sin migracion avisa", async () => {
        ListarPagosPlataforma.mockResolvedValue({ ...respuesta, tabla_lista: false, message: "Falta correr la migracion 2026-12-22-pagos-por-plataforma.sql en la base" });
        render(<PagosPorTicketera plataforma="mushuc" />);
        expect(await screen.findByText(/2026-12-22-pagos-por-plataforma/)).toBeTruthy();
    });
});

describe("% por evento en Mushuc", () => {
    test("abre la lista de eventos de Mushuc y agrega uno con el % en fraccion", async () => {
        ListarPagosPlataforma.mockResolvedValue({ success: true, plataforma: "mushuc", nombre: "Mushuc Ticket", fija: true, tabla_lista: true,
            data: [{ metodo: "Duna", activo: true, comision_porcentaje: 0.03 }] });
        ListarComisionesEvento.mockResolvedValue({ success: true, data: [{ metodo: "Duna", codigoEvento: "MUSH1", comision_porcentaje: 0.05 }] });
        GuardarComisionEvento.mockResolvedValue({ success: true });
        render(<PagosPorTicketera plataforma="mushuc" />);
        fireEvent.click(await screen.findByText("% por evento"));
        expect(await screen.findByText("MUSH1")).toBeTruthy();
        expect(screen.getByText("5 %")).toBeTruthy();
        expect(ListarComisionesEvento).toHaveBeenCalledWith("Duna", "mushuc");
        fireEvent.change(screen.getByLabelText("Código del evento"), { target: { value: " MUSH2 " } });
        fireEvent.change(screen.getAllByLabelText("Comisión %")[1], { target: { value: "2" } });
        fireEvent.click(screen.getByText("Agregar"));
        await waitFor(() => expect(GuardarComisionEvento).toHaveBeenCalledWith({ metodo: "Duna", codigoEvento: "MUSH2", comision_porcentaje: 0.02, plataforma: "mushuc" }));
    });
});
