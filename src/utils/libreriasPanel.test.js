import { cargarLibreriasPanel, LIBRERIAS_PANEL, reiniciarLibreriasPanel } from "./libreriasPanel"

const scriptsPanel = () => [...document.head.querySelectorAll("script[data-panel]")]

beforeEach(() => {
    reiniciarLibreriasPanel()
    scriptsPanel().forEach((s) => s.remove())
})

test("agrega las librerias del panel en orden, sin async, y espera a que carguen", async () => {
    let listo = false
    const p = cargarLibreriasPanel().then(() => { listo = true })
    const scripts = scriptsPanel()
    expect(scripts.map((s) => s.src)).toEqual(LIBRERIAS_PANEL)
    expect(scripts.every((s) => s.async === false)).toBe(true)
    scripts.slice(0, -1).forEach((s) => s.onload())
    await Promise.resolve()
    expect(listo).toBe(false)
    scripts[scripts.length - 1].onerror() // un CDN caido no bloquea el panel
    await p
    expect(listo).toBe(true)
})

test("una sola vez aunque se pida de nuevo", async () => {
    const a = cargarLibreriasPanel()
    const b = cargarLibreriasPanel()
    expect(a).toBe(b)
    scriptsPanel().forEach((s) => s.onload())
    await a
    reiniciarLibreriasPanel()
    const c = cargarLibreriasPanel()
    expect(scriptsPanel()).toHaveLength(LIBRERIAS_PANEL.length) // no duplica los scripts ya puestos
    await c
})

test("si un CDN no responde, el panel abre igual a los 20 segundos", async () => {
    jest.useFakeTimers()
    let listo = false
    cargarLibreriasPanel().then(() => { listo = true })
    jest.advanceTimersByTime(20000)
    jest.useRealTimers()
    await new Promise((r) => setTimeout(r, 0))
    expect(listo).toBe(true)
})

test("el panel no pide librerias que la pagina publica ya tiene ni las que se quitaron", () => {
    const texto = LIBRERIAS_PANEL.join(" ")
    for (const no of ["jquery", "html2pdf", "select2", "draggable", "jspdf", "html2canvas", "qrcode", "intl-tel-input", "dataTables"]) {
        expect(texto.toLowerCase()).not.toContain(no.toLowerCase())
    }
})
