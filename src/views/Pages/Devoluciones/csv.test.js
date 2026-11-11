import { solicitudesACsv } from "./csv"

const base = { codigo: "DV00001", estado: "Pendiente", fecha: "2026-11-12T10:30:00", cedula: "0912345678", nombre: "Maria Perez", email: "m@mail.com", telefono: "0991234567",
    cantidad: 2, valor: 40, titular: "Maria Perez", cedula_titular: "0912345678", banco: "Banco Pichincha", tipo_cuenta: "Ahorros", numero_cuenta: "2200123456",
    titular_distinto: false, observacion: null, nota: null }

describe("csv de devoluciones", () => {
    it("lleva BOM, encabezados y una fila por solicitud", () => {
        const csv = solicitudesACsv([base, { ...base, codigo: "DV00002" }])
        expect(csv.charCodeAt(0)).toBe(0xFEFF)
        const lineas = csv.slice(1).split("\r\n")
        expect(lineas).toHaveLength(3)
        expect(lineas[0]).toMatch(/^Código;Estado;Fecha;Cédula comprador/)
        expect(lineas[1]).toContain("DV00001;Pendiente;2026-11-12 10:30")
    })
    it("cedula y cuenta como texto para no perder ceros", () => {
        const fila = solicitudesACsv([base]).split("\r\n")[1]
        expect(fila).toContain('="0912345678"')
        expect(fila).toContain('="2200123456"')
    })
    it("protege contra formulas y escapa comillas y punto y coma", () => {
        const fila = solicitudesACsv([{ ...base, nombre: "=HYPERLINK(1)", observacion: 'dice "hola"; adios' }]).split("\r\n")[1]
        expect(fila).toContain(";'=HYPERLINK(1);")
        expect(fila).toContain('"dice ""hola""; adios"')
    })
})

describe("comentarios en el csv", () => {
    it("incluye el comentario del cliente y los del equipo", () => {
        const fila = solicitudesACsv([{ ...base, observacion: "Por favor rápido", comentarios: [{ autor: "jean", texto: "Llamé" }, { autor: "ana", texto: "Transferido" }] }]).split("\r\n")
        expect(fila[0]).toContain("Comentario del cliente")
        expect(fila[0]).toContain("Comentarios del equipo")
        expect(fila[1]).toContain("Por favor rápido")
        expect(fila[1]).toContain("jean: Llamé | ana: Transferido")
    })
})

describe("datos de la venta en el csv", () => {
    const venta = { id: 100, fecha: "2026-10-01 10:30", forma_pago: "Tarjeta", estado_pago: "Pagado", numero_transaccion: "T-998", canal: "web", entradas: 2,
        detalle: [{ localidad: "VIP", cantidad: 2, sillas: "5, 6" }], valor_entradas: 40, subtotal: 40, iva: 1.2, comision_bancaria: 2.4, comision_boleto: 2, total_pago: 45.6, incluye_otros_eventos: false }
    it("trae tipo de pago, codigo de compra, totales, comisiones y entradas", () => {
        const lineas = solicitudesACsv([{ ...base, ventas: [venta] }]).slice(1).split("\r\n")
        const cab = lineas[0].split(";")
        const fila = lineas[1]
        for (const c of ["Código de compra", "Tipo de pago", "Subtotal", "IVA", "Comisión bancaria", "Comisión del boleto", "Total pagado (con comisiones)", "Entradas compradas (de este evento)", "N° de transacción"]) {
            expect(cab).toContain(c)
        }
        expect(fila).toContain('="100"')
        expect(fila).toContain("Tarjeta")
        expect(fila).toContain("45.60")
        expect(fila).toContain("VIP x2 (5, 6)")
    })
    it("varias compras van separadas con barra y sin compras las columnas quedan vacias", () => {
        const dos = solicitudesACsv([{ ...base, ventas: [venta, { ...venta, id: 101, forma_pago: "Deposito" }] }]).split("\r\n")[1]
        expect(dos).toContain("Tarjeta | Deposito")
        expect(() => solicitudesACsv([{ ...base }])).not.toThrow()
    })
})
