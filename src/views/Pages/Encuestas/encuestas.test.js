import { act } from "react-dom/test-utils"
import { createRoot } from "react-dom/client"
import Vista from "../Encuesta/Vista"
import Resultados from "./Resultados"
import Editor from "./Editor"
import { filasEstadisticas, filasRespuestas } from "./exportar"
import { ResultadosEncuesta, EncuestaDetalle, GuardarEncuesta } from "utils/EncuestasQuery"
import { EventosActivos } from "utils/Querypanel"

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn(), useParams: () => ({ id: "7" }) }), { virtual: true })
jest.mock("utils/permisosPaginas", () => ({ puedoVer: () => true }))
jest.mock("utils/Querypanel", () => ({ EventosActivos: jest.fn(), Obtenerlinkimagen: jest.fn() }))
jest.mock("utils/EncuestasQuery", () => ({
    ResultadosEncuesta: jest.fn(), RespuestasEncuesta: jest.fn(), EstadoEncuesta: jest.fn(), EncuestaDetalle: jest.fn(), GuardarEncuesta: jest.fn(),
    enlaceEncuesta: (s) => `https://x.com/encuesta/${s}`, mensajeEncuesta: (e, d) => d,
}))

beforeAll(() => { global.IS_REACT_ACT_ENVIRONMENT = true })
const montar = async (el) => { const c = document.createElement("div"); document.body.appendChild(c); const r = createRoot(c); await act(async () => { r.render(el) }); return c }
const cambiar = async (nodo, valor) => {
    const proto = nodo.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    await act(async () => { Object.getOwnPropertyDescriptor(proto, "value").set.call(nodo, valor); nodo.dispatchEvent(new Event("input", { bubbles: true })) })
}
const clic = async (nodo) => { await act(async () => { nodo.click() }) }
const boton = (c, texto) => [...c.querySelectorAll("button")].find((b) => b.textContent.includes(texto))

const preguntas = [
    { id: 1, tipo: "una", texto: "¿Te gustó?", obligatoria: true, opciones: ["Sí", "No"], config: { otra: true } },
    { id: 2, tipo: "varias", texto: "¿Qué te gustó?", obligatoria: false, opciones: ["Sonido", "Luces"], config: {} },
    { id: 3, tipo: "escala", texto: "Nota", obligatoria: true, opciones: [], config: { min: 1, max: 5 } },
    { id: 4, tipo: "parrafo", texto: "Comentarios", obligatoria: false, opciones: [], config: {} },
]
const encuesta = { titulo: "Opinión", descripcion: "Cuéntanos", nombre_evento: "Gran Concierto", diseno: {}, texto_boton: "Mandar", mensaje_final: "Gracias" }

describe("formulario publico", () => {
    it("exige las obligatorias y envia lo respondido", async () => {
        const enviar = jest.fn(async () => ({ ok: true, mensaje: "¡Gracias!" }))
        const c = await montar(<Vista encuesta={encuesta} preguntas={preguntas} onEnviar={enviar} />)
        expect(c.textContent).toContain("Gran Concierto")
        await clic(boton(c, "Mandar"))
        expect(enviar).not.toHaveBeenCalled()
        expect(c.textContent).toContain("obligatoria")
        await clic(c.querySelector('input[type="radio"]'))                    // "Sí"
        await clic([...c.querySelectorAll(".enc-opcion input[type=checkbox]")][1])  // "Luces"
        await clic([...c.querySelectorAll(".enc-num")][3])                    // nota 4
        await cambiar(c.querySelector("textarea"), "Muy bueno")
        await clic(boton(c, "Mandar"))
        expect(enviar).toHaveBeenCalledWith({ 1: "Sí", 2: ["Luces"], 3: 4, 4: "Muy bueno" })
        expect(c.textContent).toContain("¡Gracias!")
    })
    it("'Otro:' vacio no cuenta; con texto se envia con su prefijo", async () => {
        const enviar = jest.fn(async () => ({ ok: true, mensaje: "ok" }))
        const c = await montar(<Vista encuesta={encuesta} preguntas={[preguntas[0]]} onEnviar={enviar} />)
        await clic(c.querySelector(".enc-opcion--otro input[type=radio]"))
        await clic(boton(c, "Mandar"))
        expect(enviar).not.toHaveBeenCalled()
        await cambiar(c.querySelector(".enc-otro"), "Más baile")
        await clic(boton(c, "Mandar"))
        expect(enviar).toHaveBeenCalledWith({ 1: "Otro: Más baile" })
    })
    it("una pregunta a la vez: avanza solo si la obligatoria esta respondida", async () => {
        const c = await montar(<Vista encuesta={{ ...encuesta, diseno: { modo: "una" } }} preguntas={preguntas} onEnviar={jest.fn()} />)
        expect(c.textContent).toContain("1 de 4")
        await clic(boton(c, "Siguiente"))
        expect(c.textContent).toContain("1 de 4")
        await clic(c.querySelector('input[type="radio"]'))
        await clic(boton(c, "Siguiente"))
        expect(c.textContent).toContain("2 de 4")
    })
    it("encuesta cerrada muestra el aviso, no las preguntas", async () => {
        const c = await montar(<Vista encuesta={encuesta} preguntas={[]} estado="cerrada" onEnviar={jest.fn()} />)
        expect(c.textContent).toContain("ya cerró")
        expect(c.querySelector("form")).toBeNull()
    })
    it("vista previa: no envia nada", async () => {
        const enviar = jest.fn()
        const c = await montar(<Vista encuesta={encuesta} preguntas={[preguntas[3]]} onEnviar={enviar} preview />)
        await clic(boton(c, "Mandar"))
        expect(enviar).not.toHaveBeenCalled()
        expect(c.textContent).toContain("no se guardó nada")
    })
})

const resultados = [
    { id: 1, tipo: "una", texto: "¿Te gustó?", respondieron: 8, omitieron: 2, opciones: [{ opcion: "Sí", n: 6, pct: 75 }, { opcion: "No", n: 2, pct: 25 }], otros: [] },
    { id: 3, tipo: "escala", texto: "Nota", respondieron: 8, omitieron: 2, min: 0, max: 10, promedio: 8.5, valores: [{ valor: 9, n: 5, pct: 62.5 }, { valor: 3, n: 3, pct: 37.5 }], nps: { promotores: 5, pasivos: 0, detractores: 3, indice: 25 } },
    { id: 4, tipo: "parrafo", texto: "Comentarios", respondieron: 1, omitieron: 9, respuestas: [{ valor: "Excelente show" }] },
]

describe("estadisticas", () => {
    it("muestra totales, barras, NPS y textos", async () => {
        ResultadosEncuesta.mockResolvedValue({ success: true, encuesta: { id: 7, slug: "opinion-ab12", titulo: "Opinión", activa: true, nombre_evento: "Gran Concierto" }, total: 10, primera: "2026-12-01T10:00:00", ultima: "2026-12-05T10:00:00", por_dia: [{ dia: "2026-12-01", n: 4 }, { dia: "2026-12-05", n: 6 }], resultados })
        const c = await montar(<Resultados />)
        expect(c.textContent).toContain("Opinión")
        expect(c.textContent).toContain("Respuestas por día")
        expect(c.textContent).toContain("6 · 75%")
        expect(c.textContent).toContain("Índice NPS")
        expect(c.textContent).toContain("Excelente show")
        await clic(boton(c, "Pastel"))
        expect(c.querySelector("svg[aria-label='Gráfico de pastel']")).not.toBeNull()
    })
})

describe("Excel", () => {
    it("estadisticas por opcion con porcentaje y barra", () => {
        const f = filasEstadisticas(resultados)
        expect(f[0]).toEqual(["Pregunta", "Tipo", "Opción / valor", "Cantidad", "Porcentaje (%)", "Gráfico"])
        expect(f[1]).toEqual(["1. ¿Te gustó?", "Una opción", "Sí", 6, 75, "███████████████████"])
        expect(f.some((x) => x[2] === "PROMEDIO" && x[3] === 8.5)).toBe(true)
        expect(f.some((x) => String(x[2]).includes("NPS") && x[3] === 25)).toBe(true)
    })
    it("respuestas: una fila por persona, varias opciones unidas y texto seguro", () => {
        const f = filasRespuestas({ preguntas: [{ id: 1, texto: "A", tipo: "varias" }, { id: 2, texto: "B", tipo: "parrafo" }, { id: 3, texto: "C", tipo: "escala" }], filas: [{ id: 5, fecha: "2026-12-01T10:00:00", valores: { 1: ["X", "Y"], 2: "=SUMA(1)", 3: "4" } }] })
        expect(f[0].slice(2)).toEqual(["1. A", "2. B", "3. C"])
        expect(f[1].slice(2)).toEqual(["X; Y", "'=SUMA(1)", 4])
    })
})

describe("editor", () => {
    it("carga una encuesta, la edita y guarda sus preguntas", async () => {
        EventosActivos.mockResolvedValue({ data: [{ codigoEvento: "ABC", nombreConcierto: "Gran Concierto" }] })
        EncuestaDetalle.mockResolvedValue({ success: true, respuestas: 3, encuesta: { id: 7, slug: "opinion-ab12", titulo: "Opinión", descripcion: "", codigoEvento: "ABC", nombre_evento: "Gran Concierto", activa: false, abre_en: null, cierra_en: null, max_respuestas: null, una_por_dispositivo: true, mensaje_final: "", texto_boton: "", diseno: {} }, preguntas })
        GuardarEncuesta.mockResolvedValue({ success: true, id: 7 })
        const c = await montar(<Editor />)
        expect(c.textContent).toContain("Editar encuesta")
        expect(c.textContent).toContain("ya tiene 3 respuesta")
        expect(c.textContent).toContain("Vista previa en vivo")
        expect(c.querySelectorAll(".enc-tarjeta").length).toBeGreaterThanOrEqual(4) // la vista previa pinta las 4 preguntas
        const titulo = [...c.querySelectorAll("input")].find((i) => i.value === "Opinión")
        await cambiar(titulo, "Opinión 2026")
        await clic(boton(c, "Guardar"))
        const enviado = GuardarEncuesta.mock.calls[0][0]
        expect(enviado).toMatchObject({ id: 7, titulo: "Opinión 2026", codigoEvento: "ABC" })
        expect(enviado.preguntas).toHaveLength(4)
        expect(enviado.preguntas[0]).toMatchObject({ id: 1, tipo: "una", opciones: ["Sí", "No"], config: { otra: true } })
    })
})
