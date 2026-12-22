import * as XLSX from "xlsx"
import JSZip from "jszip"
import { cuadroPrecios, bloquesCuadro, mezclar, coloresMarca } from "./cuadroPrecios"
import { hojasCuadroPrecios, archivoXlsx, nombreExcelCuadro } from "./cuadroPreciosExcel"

const evento = { codigoEvento: "EV1", nombreConcierto: "Gran Show / 2027", iva: "1.15", comision_extra_nombre: "Fondo de seguridad", comision_extra_tipo: "fijo", comision_extra_valor: "0.50" }
const general = { id: 1, localidad: "General", precio_normal: "20", precio_tarjeta: "22", comision_boleto: "1" }
const vip = { id: 2, localidad: "VIP", precio_normal: "50", precio_tarjeta: null, comision_boleto: "2.5" }
const metodos = [
    { metodo: "Payphone", comision_porcentaje: 0.08, aplica_comision_boleto: true },
    { metodo: "Transferencia", comision_porcentaje: 0, aplica_comision_boleto: false },
]
const marca = { nombre: "Marca", tinta: "#1a1e52", acento: "#f98017" }
const datos = (config) => ({ cuadro: cuadroPrecios({ evento, localidades: [general, vip], metodos, config }), evento, codigoEvento: "EV1", tipoPrecio: config.tipo_precio, vista: config.vista, ahora: new Date(2027, 0, 5, 10, 30), marca })
const valores = (fila) => fila.celdas.map((c) => (c ? c.v : null))

describe("bloques del cuadro", () => {
    const cuadro = cuadroPrecios({ evento, localidades: [general, vip], metodos, config: { metodos: null, tipo_precio: "precio_tarjeta" } })
    test("por localidad: una tabla por localidad con sus metodos", () => {
        const b = bloquesCuadro(cuadro, "localidad")
        expect(b.map((x) => x.titulo)).toEqual(["General", "VIP"])
        expect(b[0].columna).toBe("Método de pago")
        expect(b[0].filas.map((f) => [f.etiqueta, f.total])).toEqual([["Payphone", 28.82], ["Transferencia", 25.8]])
        expect(b[1].notas).toEqual(["sin ese precio: se usa el precio normal"])
    })
    test("por metodo: una tabla por metodo con sus localidades", () => {
        const b = bloquesCuadro(cuadro, "metodo")
        expect(b.map((x) => x.titulo)).toEqual(["Payphone", "Transferencia"])
        expect(b[0].columna).toBe("Localidad")
        expect(b[0].notas).toEqual(["Comisión del método: 8 %"])
        expect(b[1].notas).toEqual(["Comisión del método: 0 %", "no cobra el Servicio Em."])
        expect(b[0].filas.map((f) => [f.etiqueta, f.nota])).toEqual([["General", null], ["VIP", "se usa el precio normal"]])
        expect(b[0].filas[0].total).toBe(28.82)
        expect(bloquesCuadro({ localidades: [] }, "metodo")).toEqual([])
    })
    test("colores", () => {
        expect(mezclar("#000000", 0.5)).toBe("#808080")
        expect(mezclar("#f98017", 0)).toBe("#ffffff")
        expect(coloresMarca({ tinta: "#000", acento: "#F39200" })).toMatchObject({ tinta: "#000000", acento: "#F39200" })
    })
})

describe("Excel del cuadro de precios", () => {
    test("tres hojas: la vista elegida primero, la otra y Datos", () => {
        expect(hojasCuadroPrecios(datos({ metodos: null, tipo_precio: "precio_normal", vista: "localidad" })).map((h) => h.nombre)).toEqual(["Por localidad", "Por método de pago", "Datos"])
        expect(hojasCuadroPrecios(datos({ metodos: null, tipo_precio: "precio_normal", vista: "metodo" })).map((h) => h.nombre)).toEqual(["Por método de pago", "Por localidad", "Datos"])
    })

    test("hoja por localidad: titulo, barra por bloque, encabezados con color y valores", () => {
        const [hoja] = hojasCuadroPrecios(datos({ metodos: null, tipo_precio: "precio_normal", vista: "localidad" }))
        expect(hoja.filas[0].celdas[0].v).toBe("Cuadro de precios: Gran Show / 2027")
        expect(hoja.filas[0].celdas[0].e.fondo).toBe("#1a1e52")
        expect(hoja.filas[1].celdas[0].v).toMatch(/^Precio de la localidad: Precio normal/)
        expect(hoja.filas[3].celdas[0].v).toBe("General")
        expect(valores(hoja.filas[4])).toEqual(["Método de pago", "Subtotal", "IVA", "%", "Servicio Em.", "%", "Fondo de seguridad", "%", "Comisión del método", "%", "Total", "Nota"])
        expect(hoja.filas[4].celdas[2].e.fondo).toBe("#d6e6ff")
        expect(hoja.filas[4].celdas[10].e.fondo).toBe("#f98017")
        expect(valores(hoja.filas[5])).toEqual(["Payphone", 20, 3, 0.15, 1, 0.05, 0.5, 0.025, 1.84, 0.08, 26.34, ""])
        expect(hoja.filas[5].celdas[1].e.formato).toBe("dinero")
        expect(hoja.filas[5].celdas[3].e.formato).toBe("pct")
        expect(valores(hoja.filas[6])).toEqual(["Transferencia", 20, 3, 0.15, 0, 0, 0.5, 0.025, 0, 0, 23.5, "sin Servicio Em."])
        expect(hoja.filas[8].celdas[0].v).toBe("VIP")
        expect(hoja.unir).toContain("A1:L1")
        expect(hoja.unir).toContain("A4:L4")
    })

    test("hoja por metodo y hoja de datos", () => {
        const [, porMetodo, plano] = hojasCuadroPrecios(datos({ metodos: ["Transferencia"], tipo_precio: "precio_normal", vista: "localidad" }))
        expect(porMetodo.filas[3].celdas[0].v).toBe("Transferencia   ·   Comisión del método: 0 %   ·   no cobra el Servicio Em.")
        expect(valores(porMetodo.filas[4])[0]).toBe("Localidad")
        expect(valores(porMetodo.filas[5]).slice(0, 2)).toEqual(["General", 20])
        expect(valores(porMetodo.filas[6]).slice(0, 2)).toEqual(["VIP", 50])
        expect(valores(plano.filas[0])).toEqual(["Localidad", "Método de pago", "Subtotal", "IVA", "IVA %", "Servicio Em.", "Servicio Em. %", "Fondo de seguridad", "Fondo de seguridad %", "Comisión del método", "Comisión del método %", "Total", "Nota"])
        expect(valores(plano.filas[1]).slice(0, 3)).toEqual(["General", "Transferencia", 20])
        expect(plano.filas).toHaveLength(3)
        expect(plano.filtro).toBe("A1:M3")
    })

    test("el archivo es un xlsx valido, con colores y formatos", async () => {
        const bytes = await archivoXlsx(hojasCuadroPrecios(datos({ metodos: null, tipo_precio: "precio_normal", vista: "metodo" })))
        const libro = XLSX.read(bytes, { type: "array", cellStyles: true, cellNF: true })
        expect(libro.SheetNames).toEqual(["Por método de pago", "Por localidad", "Datos"])
        const h = libro.Sheets["Por localidad"]
        expect(h.A1.v).toBe("Cuadro de precios: Gran Show / 2027")
        expect(h.A4.v).toBe("General")
        expect(h.B6).toMatchObject({ t: "n", v: 20 })
        expect(h.B6.z).toMatch(/\$/)
        expect(h.D6.z).toBe("0.00%")
        expect(h.K6.v).toBe(26.34)
        expect(h["!merges"].map((m) => XLSX.utils.encode_range(m))).toContain("A1:L1")
        expect(libro.Sheets.Datos["!autofilter"].ref).toBe("A1:M5")

        const zip = await JSZip.loadAsync(bytes)
        const estilos = await zip.file("xl/styles.xml").async("string")
        expect(estilos).toContain('rgb="FF1A1E52"')
        expect(estilos).toContain('rgb="FFF98017"')
        expect(estilos).toContain('formatCode="&quot;$&quot;#,##0.00"')
        const wb = await zip.file("xl/workbook.xml").async("string")
        expect(wb).toContain("'Datos'!$A$1:$M$5")
    })

    test("textos con caracteres especiales y nombre de archivo", async () => {
        const raro = { ...evento, nombreConcierto: "Rock & Roll <vivo> \u0001" }
        const bytes = await archivoXlsx(hojasCuadroPrecios({ ...datos({ metodos: null, tipo_precio: "precio_normal" }), evento: raro }))
        const libro = XLSX.read(bytes, { type: "array" })
        expect(libro.Sheets["Por localidad"].A1.v).toBe("Cuadro de precios: Rock & Roll <vivo> ")
        expect(nombreExcelCuadro(evento, "EV1")).toBe("cuadro-precios-Gran Show _ 2027.xlsx")
        expect(nombreExcelCuadro(null, "EV1")).toBe("cuadro-precios-EV1.xlsx")
    })
})
