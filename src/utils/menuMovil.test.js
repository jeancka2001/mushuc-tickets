import { cerrarMenuMovil } from "./menuMovil"

describe("cerrar el menu del telefono", () => {
  afterEach(() => document.documentElement.classList.remove("nav-open"))

  test("quita nav-open y deja las demas clases de la pagina", () => {
    document.documentElement.classList.add("nav-open", "otra")
    cerrarMenuMovil()
    expect(document.documentElement.classList.contains("nav-open")).toBe(false)
    expect(document.documentElement.classList.contains("otra")).toBe(true)
    document.documentElement.classList.remove("otra")
  })

  test("con el menu ya cerrado no hace nada ni falla", () => {
    expect(() => cerrarMenuMovil()).not.toThrow()
    expect(() => cerrarMenuMovil(null)).not.toThrow()
  })
})
