import React from "react"
import "@testing-library/jest-dom"
import { render, screen, fireEvent, act } from "@testing-library/react"
import routes from "routesub.js"
import { TEMAS, SECCIONES } from "./temas"
import { AYUDA_MARCA } from "./marcaAyuda"
import { buscarTemas, temasDeLaMarca, temasDePagina, temasDelUsuario, textoPara, paginaDelTema, rutasDelUsuario } from "./ayuda"
import AyudaContextual from "./AyudaContextual"
import AyudaView from "./AyudaView"
import { AyudaProvider } from "./AyudaContexto"

// react-router-dom 7 no carga en el jest de CRA (como en las demas pruebas): Link, ruta y parametros simulados
let mockRuta = "/admin/Evento"
let mockParams = {}
jest.mock("react-router-dom", () => {
    const React = require("react")
    return {
        Link: ({ to, children, ...resto }) => React.createElement("a", { href: to, ...resto }, children),
        useLocation: () => ({ pathname: mockRuta }),
        useParams: () => mockParams,
    }
}, { virtual: true })

// jsdom no trae matchMedia (lo usa el panel lateral de react-bootstrap)
beforeAll(() => {
    window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }))
})

const TICKETS = { plataforma: "tickets", nombre: "Tickets Ecuador" }
const MUSHUC = { plataforma: "mushuc", nombre: "Mushuc Ticket" }
const todasLasRutas = new Set(routes.flatMap((r) => (r.collapse ? r.views : [r])).map((r) => r.path))

describe("contenido de la ayuda", () => {
    test("ids unicos, secciones conocidas y relacionados que existen", () => {
        const ids = TEMAS.map((t) => t.id)
        expect(new Set(ids).size).toBe(ids.length)
        for (const t of TEMAS) {
            expect(SECCIONES).toContain(t.seccion)
            expect(t.pasos.length).toBeGreaterThan(0)
            for (const r of t.relacionados || []) expect(ids).toContain(r)
        }
    })

    test("cada guia de esta ticketera habla de paginas que existen en el menu", () => {
        for (const t of TEMAS.filter((x) => !x.soloEn || x.soloEn === AYUDA_MARCA.plataforma)) {
            for (const r of [...(t.rutas || []), ...(t.tambienEn || [])]) {
                expect([t.id, todasLasRutas.has(r)]).toEqual([t.id, true])
            }
        }
    })

    test("los textos solo usan **negrita** cerrada", () => {
        for (const t of TEMAS) {
            for (const x of [...t.pasos, ...(t.notas || [])]) {
                const texto = typeof x === "string" ? x : x.texto
                expect([t.id, (texto.match(/\*\*/g) || []).length % 2]).toEqual([t.id, 0])
            }
        }
    })
})

describe("cada ticketera ve su ayuda", () => {
    test("Mushuc no ve los modulos de Tickets ni pasos de Tickets", () => {
        const temas = temasDeLaMarca(MUSHUC)
        const ids = temas.map((t) => t.id)
        expect(ids).not.toContain("casa593")
        expect(ids).not.toContain("tokens-api")
        expect(ids).toContain("crear-evento")
        const pagos = temas.find((t) => t.id === "metodos-de-pago")
        expect(pagos.pasos.join(" ")).toMatch(/métodos de pago de Mushuc Ticket/)
        expect(pagos.pasos.join(" ")).not.toMatch(/pestaña por ticketera/)
        expect(pagos.notas.join(" ")).not.toMatch(/credenciales/)
        const proceso = temas.find((t) => t.id === "proceso-de-un-evento")
        expect(proceso.pasos.join(" ")).toMatch(/página Mushuc Ticket/)
        expect(proceso.pasos.join(" ")).not.toMatch(/\{marca\}/)
    })

    test("Tickets ve sus modulos y el nombre de su marca", () => {
        const temas = temasDeLaMarca(TICKETS)
        expect(temas.map((t) => t.id)).not.toContain("casa593") // La Casa 593 esta comentada en temas.js
        expect(textoPara("en la página {marca}", TICKETS)).toBe("en la página Tickets Ecuador")
        expect(textoPara({ texto: "solo mushuc", soloEn: "mushuc" }, TICKETS)).toBe("")
    })

    test("la marca del repo es valida", () => {
        expect(["tickets", "mushuc"]).toContain(AYUDA_MARCA.plataforma)
        expect(AYUDA_MARCA.nombre).toBeTruthy()
    })
})

describe("que temas ve cada usuario", () => {
    const vendedor = [
        { path: "/Inicio", layout: "/admin", name: "Inicio" },
        { collapse: true, name: "Ventas", views: [{ path: "/Vender-Tickets", layout: "/admin", name: "Vender Tickets" }, { path: "/Mi-Reporte", layout: "/admin", name: "Mi reporte" }] },
        { path: "/Casa593", layout: "/admin", name: "Casa 593", oculta: true },
    ]

    test("solo las guias de sus paginas y las generales", () => {
        const ids = temasDelUsuario(vendedor, TICKETS).map((t) => t.id)
        expect(ids).toContain("vender-tickets")
        expect(ids).toContain("mi-reporte")
        expect(ids).toContain("como-funciona-el-panel")
        expect(ids).not.toContain("crear-evento")
        expect(ids).not.toContain("correos-masivos")
    })

    test("una pagina oculta del menu no cuenta", () => {
        expect(rutasDelUsuario(vendedor).has("/Casa593")).toBe(false)
        expect(temasDelUsuario(vendedor, TICKETS).map((t) => t.id)).not.toContain("casa593")
    })

    test("ir a la pagina solo si la tiene", () => {
        const rutas = rutasDelUsuario(vendedor)
        const vender = temasDeLaMarca(TICKETS).find((t) => t.id === "vender-tickets")
        const evento = temasDeLaMarca(TICKETS).find((t) => t.id === "crear-evento")
        expect(paginaDelTema(vender, rutas)).toBe("/admin/Vender-Tickets")
        expect(paginaDelTema(evento, rutas)).toBeNull()
    })
})

describe("temas de la pagina abierta", () => {
    const temas = temasDeLaMarca(TICKETS)
    const ids = (pathname) => temasDePagina(temas, pathname).map((t) => t.id)

    test("lista de eventos: crear evento y, despues, crear espacio", () => {
        const lista = ids("/admin/Evento")
        expect(lista[0]).toBe("crear-evento")
        expect(lista).toContain("crear-espacio")
        expect(lista.indexOf("crear-espacio")).toBeGreaterThan(lista.indexOf("crear-evento"))
    })

    test("detalle de un evento", () => {
        const lista = ids("/admin/Evento/ABC123")
        expect(lista).toEqual(expect.arrayContaining(["estados-del-evento", "descuentos", "comisiones-del-evento", "boletos-fisicos-y-escaner"]))
        expect(lista).not.toContain("crear-evento")
    })

    test("pagina sin guias", () => {
        expect(ids("/admin/Pruebaticke")).toEqual([])
    })
})

describe("buscador", () => {
    const temas = temasDeLaMarca(TICKETS)
    test("encuentra por palabras, sin importar tildes", () => {
        expect(buscarTemas(temas, "crear evento")[0].id).toBe("crear-evento")
        expect(buscarTemas(temas, "correos masivos")[0].id).toBe("correos-masivos")
        expect(buscarTemas(temas, "devolucion").map((t) => t.id)).toContain("devoluciones")
        expect(buscarTemas(temas, "zzzz")).toEqual([])
        expect(buscarTemas(temas, "")).toHaveLength(temas.length)
    })
})

describe("pantallas", () => {
    const rutasAdmin = [{ path: "/Evento", layout: "/admin", name: "Evento" }, { path: "/Evento/:id", layout: "/admin" }, { path: "/Espacio", layout: "/admin", name: "Crear Espacio" }]
    const conAyuda = (el) => <AyudaProvider rutas={rutasAdmin}>{el}</AyudaProvider>

    test("la barra de la pagina de eventos abre la guia en el panel lateral", () => {
        mockRuta = "/admin/Evento"
        render(conAyuda(<AyudaContextual />))
        expect(screen.getByText("¿Cómo se hace?")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: "Cómo crear un espacio" })).toBeInTheDocument()
        fireEvent.click(screen.getByRole("button", { name: "Cómo crear un evento" }))
        expect(screen.getByRole("heading", { name: "Cómo crear un evento" })).toBeInTheDocument()
        expect(screen.getByText("Abrir en página completa")).toHaveAttribute("href", "/admin/Ayuda/crear-evento")
    })

    test("la barra no sale en la propia ayuda ni en paginas sin guias", () => {
        mockRuta = "/admin/Ayuda"
        const { container, rerender } = render(conAyuda(<AyudaContextual />))
        expect(container).toBeEmptyDOMElement()
        mockRuta = "/admin/Pruebaticke"
        rerender(conAyuda(<AyudaContextual key="2" />))
        expect(container).toBeEmptyDOMElement()
    })

    test("indice con buscador: solo las guias de sus paginas", () => {
        mockParams = {}
        render(conAyuda(<AyudaView />))
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ayuda del panel de " + AYUDA_MARCA.nombre)
        expect(screen.getByText("Cómo crear un evento")).toBeInTheDocument()
        expect(screen.queryByText("Cómo enviar correos masivos")).toBeNull()
        fireEvent.change(screen.getByLabelText("Buscar en la ayuda"), { target: { value: "espacio" } })
        expect(screen.getByText("Cómo crear un espacio").closest("a")).toHaveAttribute("href", "/admin/Ayuda/crear-espacio")
        fireEvent.change(screen.getByLabelText("Buscar en la ayuda"), { target: { value: "zzzz" } })
        expect(screen.getByText(/No hay guías con esas palabras/)).toBeInTheDocument()
    })

    test("guia completa con boton a la pagina", () => {
        mockParams = { tema: "crear-espacio" }
        render(conAyuda(<AyudaView />))
        expect(screen.getByRole("heading", { level: 2, name: "Cómo crear un espacio" })).toBeInTheDocument()
        expect(screen.getByRole("link", { name: "Ir a la página" })).toHaveAttribute("href", "/admin/Espacio")
        expect(screen.getByRole("link", { name: "Cómo crear un evento" })).toHaveAttribute("href", "/admin/Ayuda/crear-evento")
    })

    test("guia que no le corresponde", () => {
        mockParams = { tema: "correos-masivos" }
        render(conAyuda(<AyudaView />))
        expect(screen.getByText(/no corresponde a tu usuario/)).toBeInTheDocument()
    })
})

describe("manual en PDF", () => {
    const { crearManualPdf, limpiar, nombreManual, nombreGuia } = require("./manualPdf")
    const marca = { ...AYUDA_MARCA }

    test("manual completo: portada, indice y todas las guias", () => {
        const temas = temasDeLaMarca(marca)
        const doc = crearManualPdf(temas, marca, { fecha: new Date(2026, 11, 22), comprimir: false })
        expect(doc.getNumberOfPages()).toBeGreaterThan(10)
        const pdf = doc.output()
        expect(pdf).toContain("Manual del panel")
        expect(pdf).toContain("Contenido")
        expect(nombreManual(marca)).toMatch(/^manual-panel-[a-z-]+\.pdf$/)
    })

    test("la marca que es un servicio de otra lo dice en la portada y en el pie", () => {
        const deServicio = { ...marca, servicio: "Un servicio de Prueba" }
        const temas = temasDeLaMarca(marca).slice(0, 3)
        const pdf = crearManualPdf(temas, deServicio, { comprimir: false }).output()
        expect(pdf.split("Un servicio de Prueba").length - 1).toBeGreaterThanOrEqual(3) // portada + pie de cada pagina
        expect(crearManualPdf(temas, { ...marca, servicio: null }, { comprimir: false }).output()).not.toContain("Un servicio de")
    })

    test("una sola guia: sin portada", () => {
        const tema = temasDeLaMarca(marca).find((t) => t.id === "crear-evento")
        const doc = crearManualPdf([tema], marca, { comprimir: false })
        expect(doc.getNumberOfPages()).toBe(1)
        expect(doc.output()).not.toContain("Contenido")
        expect(nombreGuia(tema, marca)).toMatch(/^guia-crear-evento-/)
    })

    test("quita lo que la fuente del PDF no tiene", () => {
        expect(limpiar("Ajustes → Pagos 🔓 Liberar ⚠ Repetido ◀ ▶ Cerrar ✕")).toBe("Ajustes > Pagos Liberar Repetido < > Cerrar x")
    })

    test("el boton de la ayuda descarga el manual con las guias del usuario", () => {
        const modulo = require("./manualPdf")
        const guardar = jest.fn()
        const crear = jest.spyOn(modulo, "crearManualPdf").mockImplementation(() => ({ save: guardar }))
        jest.useFakeTimers()
        mockParams = {}
        render(<AyudaProvider rutas={[{ path: "/Evento", layout: "/admin", name: "Evento" }]}><AyudaView /></AyudaProvider>)
        fireEvent.click(screen.getByRole("button", { name: "Descargar manual en PDF" }))
        expect(screen.getByRole("button", { name: "Generando PDF…" })).toBeDisabled()
        act(() => { jest.runAllTimers() })
        expect(guardar).toHaveBeenCalledWith(nombreManual(marca))
        expect(crear.mock.calls[0][0].map((t) => t.id)).toContain("crear-evento")
        expect(crear.mock.calls[0][0].map((t) => t.id)).not.toContain("correos-masivos")
        expect(screen.getByRole("button", { name: "Descargar manual en PDF" })).toBeEnabled()
        jest.useRealTimers()
        crear.mockRestore()
    })
})
