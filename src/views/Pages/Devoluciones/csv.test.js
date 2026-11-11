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
