import React from "react"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import "@testing-library/jest-dom"

// Se mockea react-router-dom en vez de envolver con MemoryRouter: el
// componente solo usa useParams, y este proyecto trae react-router-dom v7
// (paquete ESM-first) que la version de Jest/react-scripts de este proyecto
// no puede resolver todavia -- es un tema de compatibilidad de dependencias
// del proyecto, no del componente. Mockear evita esa dependencia por completo.
jest.mock("react-router-dom", () => ({
    useParams: () => ({ cedula: "0999999999", token: "tok123" }),
}), { virtual: true })

jest.mock("utils/AsignacionAsientosQuery")

const {
    ValidarLinkAsignacion,
    ObtenerMapaYVerificarAsiento,
    SeleccionarAsientoCliente,
    DeseleccionarAsientoCliente,
    CancelarAsignacionAsientos,
    ConfirmarAsignacionFinal,
    ObtenerConfiguracionLocalidad,
} = require("utils/AsignacionAsientosQuery")

const AsignarAsientoPage = require("./index").default

function renderPagina() {
    return render(<AsignarAsientoPage />)
}

const LOCALIDAD = { id_localidad: 1, localidad_nombre: "TRIBUNA", cantidad: 2 }
const ASIENTO_DISPONIBLE = { id: 111, silla: "1-A-1", fila: "A", estado: "disponible" }
const ASIENTO_OCUPADO = { id: 112, silla: "1-A-2", fila: "A", estado: "ocupado" }

// "Backend falso" con estado real: SeleccionarAsientoCliente/DeseleccionarAsientoCliente
// mueven un asiento de mapaBase a "mio" (o de vuelta), y ObtenerMapaYVerificarAsiento
// siempre refleja ese estado actual -- sin importar cuantas veces se llame ni en que
// orden (evita pruebas fragiles basadas en contar llamadas).
function crearBackendFalso(mapaBase) {
    const overrides = {}
    ObtenerMapaYVerificarAsiento.mockImplementation((tok, ced, idLocalidad, idAsiento) => {
        const mapaActual = mapaBase.map((a) => (overrides[a.id] ? { ...a, estado: overrides[a.id] } : a))
        if (idAsiento) {
            const asiento = mapaActual.find((a) => a.id === idAsiento)
            const disponible = !!asiento && asiento.estado === "disponible"
            return Promise.resolve({ success: true, mapa: mapaActual, asiento_clickeado: { id: idAsiento, disponible } })
        }
        return Promise.resolve({ success: true, mapa: mapaActual })
    })
    SeleccionarAsientoCliente.mockImplementation((tok, ced, idAsiento) => {
        overrides[idAsiento] = "mio"
        return Promise.resolve({ success: true })
    })
    DeseleccionarAsientoCliente.mockImplementation((tok, ced, idAsiento) => {
        delete overrides[idAsiento]
        return Promise.resolve({ success: true })
    })
}

beforeEach(() => {
    jest.clearAllMocks()
    // Config de alineacion/orden por fila: por defecto sin nada configurado
    // (centro, orden normal), salvo que un test la sobreescriba.
    ObtenerConfiguracionLocalidad.mockResolvedValue({ alineacion: {}, ordenSillas: {} })
})

test("link invalido: muestra el mensaje y un boton a la pagina principal, no muestra el mapa", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: false, message: "Este link ya expiro" })

    renderPagina()

    expect(await screen.findByText("Este link ya expiro")).toBeInTheDocument()
    expect(screen.getByText("Ir a la pagina principal")).toBeInTheDocument()
})

test("link valido: carga el mapa de la primera localidad", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()

    expect(await screen.findByText(/TRIBUNA/)).toBeInTheDocument()
    expect(screen.getByText("0/2 seleccionados", { exact: false })).toBeInTheDocument()
})

test("respeta la alineacion y el orden de sillas configurados en el admin para la fila (misma posicion que en la pagina de venta)", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])
    ObtenerConfiguracionLocalidad.mockResolvedValue({ alineacion: { A: "derecha" }, ordenSillas: { A: true } })

    const { container } = renderPagina()
    await screen.findByText(/TRIBUNA/)
    await screen.findByTitle("1-A-1")

    const contenedorFila = screen.getByTitle("1-A-1").parentElement
    expect(contenedorFila.className).toEqual(expect.stringContaining("justify-content-end"))

    const titulos = Array.from(container.querySelectorAll(".sillasfila[title]")).map((el) => el.getAttribute("title"))
    expect(titulos).toEqual(["1-A-2", "1-A-1"])
})

test("clic en asiento disponible: verifica en el backend y abre el modal de confirmar", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()
    await screen.findByText(/TRIBUNA/)
    await screen.findByTitle("1-A-1")

    await userEvent.click(screen.getByTitle("1-A-1"))

    expect(await screen.findByText("Asiento 1-A-1")).toBeInTheDocument()
    expect(ObtenerMapaYVerificarAsiento).toHaveBeenLastCalledWith("tok123", "0999999999", 1, 111)
})

test("clic en asiento que otro cliente ya tomo justo antes (verificacion en tiempo real): NO abre el modal, muestra aviso", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    // El mapa inicial lo muestra libre, pero la verificacion puntual (con id_asiento)
    // dice que ya no lo esta -- simula que alguien mas lo tomo entre la carga y el clic.
    ObtenerMapaYVerificarAsiento.mockImplementation((tok, ced, idLocalidad, idAsiento) => {
        if (idAsiento) {
            return Promise.resolve({
                success: true,
                mapa: [{ ...ASIENTO_DISPONIBLE, estado: "reservado" }],
                asiento_clickeado: { id: idAsiento, disponible: false },
            })
        }
        return Promise.resolve({ success: true, mapa: [ASIENTO_DISPONIBLE] })
    })

    renderPagina()
    await screen.findByText(/TRIBUNA/)
    await screen.findByTitle("1-A-1")

    await userEvent.click(screen.getByTitle("1-A-1"))

    expect(await screen.findByText(/ya no esta disponible/)).toBeInTheDocument()
    expect(screen.queryByText("Asiento 1-A-1")).not.toBeInTheDocument()
})

test("confirmar un asiento en el modal: llama a seleccionar y el contador sube", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE])

    renderPagina()
    await screen.findByText(/TRIBUNA/)
    await screen.findByTitle("1-A-1")
    await userEvent.click(screen.getByTitle("1-A-1"))
    await screen.findByText("Asiento 1-A-1")

    await userEvent.click(screen.getByText("Confirmar"))

    await waitFor(() => expect(SeleccionarAsientoCliente).toHaveBeenCalledWith("tok123", "0999999999", 111))
    expect(await screen.findByText("1/2 seleccionados", { exact: false })).toBeInTheDocument()
})

test("el boton 'Asignar asientos' solo aparece cuando se completo la cantidad requerida", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    ObtenerMapaYVerificarAsiento.mockResolvedValue({
        success: true,
        mapa: [{ ...ASIENTO_DISPONIBLE, estado: "mio" }, { id: 113, silla: "1-A-3", fila: "A", estado: "mio" }],
    })

    renderPagina()

    expect(await screen.findByText("Asignar asientos")).toBeInTheDocument()
})

test("confirmar todo con exito: muestra el mensaje final", async () => {
    const localidadCompleta = { ...LOCALIDAD, cantidad: 1 }
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [localidadCompleta], cantidad_total: 1 })
    ObtenerMapaYVerificarAsiento.mockResolvedValue({ success: true, mapa: [{ ...ASIENTO_DISPONIBLE, estado: "mio" }] })
    ConfirmarAsignacionFinal.mockResolvedValue({ success: true, message: "Tus asientos quedaron asignados. Ingresa a Tickets para verlos." })

    renderPagina()
    const boton = await screen.findByText("Asignar asientos")
    await userEvent.click(boton)

    expect(await screen.findByText(/quedaron asignados/)).toBeInTheDocument()
})

test("cancelar compra: pide confirmacion antes de llamar al servicio de cancelar", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    ObtenerMapaYVerificarAsiento.mockResolvedValue({ success: true, mapa: [ASIENTO_DISPONIBLE] })
    CancelarAsignacionAsientos.mockResolvedValue({ success: true })

    renderPagina()
    await screen.findByText(/TRIBUNA/)

    await userEvent.click(screen.getByText("Cancelar compra"))
    expect(CancelarAsignacionAsientos).not.toHaveBeenCalled()

    await userEvent.click(screen.getByText("Si, cancelar"))
    await waitFor(() => expect(CancelarAsignacionAsientos).toHaveBeenCalledWith("tok123", "0999999999"))
})

test("muestra la franja azul de marca con el logo, incluso en la pantalla de error", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: false, message: "Este link ya expiro" })

    renderPagina()

    // Se espera tambien el mensaje de error para dejar asentado el estado
    // final de la pagina (el logo ya esta presente desde antes, en el
    // estado "cargando", pero afirmarlo junto con el error evita medir el
    // DOM a mitad de un re-render pendiente).
    await screen.findByText("Este link ya expiro")
    expect(screen.getByAltText("Mushuc Ticket")).toBeInTheDocument()
})

test("los botones de zoom cambian el porcentaje mostrado sobre el mapa de asientos", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()
    await screen.findByText(/TRIBUNA/)

    expect(screen.getByText("100%")).toBeInTheDocument()

    await userEvent.click(screen.getByTitle("Acercar mapa"))
    expect(screen.getByText("110%")).toBeInTheDocument()

    await userEvent.click(screen.getByTitle("Alejar mapa"))
    await userEvent.click(screen.getByTitle("Alejar mapa"))
    expect(screen.getByText("90%")).toBeInTheDocument()
})

test("BUG CORREGIDO: el zoom escala el tamaño de las sillas en vez de usar transform:scale sobre el mapa (eso desplazaba la fila encima de las sillas en movil)", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    const { container } = renderPagina()
    await screen.findByText(/TRIBUNA/)
    await screen.findByTitle("1-A-1")

    expect(screen.getByTitle("1-A-1").style.height).toBe("20px")
    expect(container.querySelector('[style*="transform"]')).toBeNull()

    await userEvent.click(screen.getByTitle("Alejar mapa"))
    expect(screen.getByTitle("1-A-1").style.height).toBe("18px")
})

test("la letra de la fila queda fija (position: sticky) para que no desaparezca al mover el mapa de un lado a otro en movil", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()
    await screen.findByText(/TRIBUNA/)
    const asiento = await screen.findByTitle("1-A-1")

    const filaContenedor = asiento.parentElement.parentElement
    const columnaFila = filaContenedor.firstElementChild
    expect(columnaFila.style.position).toBe("sticky")
    expect(columnaFila.style.left).toBe("0px")
})

test("BUG CORREGIDO: el contenedor de filas usa max-content en vez de la clase 'row' (flex-wrap) de Bootstrap, que en telefonos recortaba el ancho real del mapa al hacer zoom y dejaba sillas de la izquierda fuera del alcance del scroll", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()
    await screen.findByText(/TRIBUNA/)
    const asiento = await screen.findByTitle("1-A-1")

    const seccion = asiento.closest(".section")
    const listaFilas = seccion.firstElementChild
    // La clase "row" de Bootstrap es flex-wrap: obligaba a cada fila a caber
    // dentro del ancho de pantalla en vez de crecer al ancho real del mapa.
    // (El ancho real ahora se fija con width:max-content en linea -- no se
    // verifica ese valor aqui porque el CSSOM de jsdom no reconoce esa
    // palabra clave y la descarta, aunque los navegadores reales si la
    // soportan.)
    expect(listaFilas.className.split(" ")).not.toContain("row")
})

test("muestra el aviso de una sola oportunidad al entrar, y se puede cerrar", async () => {
    ValidarLinkAsignacion.mockResolvedValue({ success: true, localidades: [LOCALIDAD], cantidad_total: 2 })
    crearBackendFalso([ASIENTO_DISPONIBLE, ASIENTO_OCUPADO])

    renderPagina()
    await screen.findByText(/TRIBUNA/)

    expect(screen.getByText("🎟️ Selección de asientos")).toBeInTheDocument()
    expect(screen.getByText(/UN SOLO INTENTO/)).toBeInTheDocument()
    expect(screen.getByText(/UNA OPORTUNIDAD/)).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText("Cerrar aviso"))
    expect(screen.queryByText("🎟️ Selección de asientos")).not.toBeInTheDocument()
})
