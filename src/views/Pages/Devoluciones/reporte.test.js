import { diaDe, diasEsperando, filasDetalle, resumenPorEvento, totales } from "./reporte"

const s = (extra) => ({ id: 1, codigo: "DEV-1", codigoEvento: "ABC", evento: "Concierto", estado: "Pendiente", valor: 20, cantidad: 1, cedula: "0912345678", numero_cuenta: "0022", ventas: [], ...extra })
const lista = [
    s({}),
    s({ id: 2, estado: "Documentos recibidos", docs_estado: "Enviado", valor: 15.5 }),
    s({ id: 3, estado: "Devuelta", valor: 30 }),
    s({ id: 4, estado: "Rechazada", valor: 99, codigoEvento: "XYZ", evento: "Otro" }),
]

test("totales: solo las abiertas cuentan como por devolver", () => {
    expect(totales(lista)).toEqual({ total: 4, porAtender: 2, conDocumentos: 1, sinEnviar: 1, valorPorDevolver: 35.5, valorDevuelto: 30 })
})

test("resumen por evento", () => {
    const [abc, xyz] = resumenPorEvento(lista)
    expect(abc).toMatchObject({ Evento: "Concierto", Solicitudes: 3, Pendiente: 1, Resuelto: 1, "Valor solicitado": 65.5, "Valor devuelto": 30, "Por devolver": 35.5 })
    expect(xyz).toMatchObject({ "Valor solicitado": 0, Rechazada: 1 })
})

test("el detalle conserva cuentas y cedulas como texto y el valor como numero", () => {
    const [f] = filasDetalle([s({})])
    expect(f["Número de cuenta"]).toBe("0022")
    expect(f["Cédula comprador"]).toBe("0912345678")
    expect(f["Valor a devolver"]).toBe(20)
})

test("fechas en hora de Ecuador y dias de espera", () => {
    expect(diaDe("2026-12-02T03:00:00.000Z")).toBe("2026-12-01")
    expect(diasEsperando("2026-11-25T12:00:00.000Z", new Date("2026-12-02T13:00:00.000Z"))).toBe(7)
})
