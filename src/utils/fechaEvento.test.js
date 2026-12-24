import { TEXTO_FECHA_POR_CONFIRMAR, eventoVigente, fechaPorConfirmar, horaEvento, textoFechaEvento } from "./fechaEvento";

describe("fecha del evento por confirmar", () => {
    const ahora = new Date("2026-12-24T12:00:00");
    const pasado = { fechaConcierto: "2026-12-01", horaConcierto: "20:00" };

    test("lee la marca", () => {
        expect(fechaPorConfirmar({ fecha_por_confirmar: 1 })).toBe(true);
        expect(fechaPorConfirmar({ fecha_por_confirmar: "1" })).toBe(true);
        expect(fechaPorConfirmar({ fecha_por_confirmar: 0 })).toBe(false);
        expect(fechaPorConfirmar(undefined)).toBe(false);
    });

    test("un evento por confirmar sigue vigente aunque su fecha guardada ya paso", () => {
        expect(eventoVigente(pasado, ahora)).toBe(false);
        expect(eventoVigente({ ...pasado, fecha_por_confirmar: 1 }, ahora)).toBe(true);
        expect(eventoVigente({ fechaConcierto: "2026-12-24" }, ahora)).toBe(true);
    });

    test("no muestra fecha ni hora", () => {
        const ev = { ...pasado, fecha_por_confirmar: 1 };
        expect(textoFechaEvento(ev)).toBe(TEXTO_FECHA_POR_CONFIRMAR);
        expect(horaEvento(ev)).toBe("");
        expect(textoFechaEvento(pasado)).toBe("2026-12-01");
        expect(textoFechaEvento(pasado, (e) => `lunes ${e.fechaConcierto}`)).toBe("lunes 2026-12-01");
        expect(horaEvento(pasado)).toBe("20:00");
    });
});
