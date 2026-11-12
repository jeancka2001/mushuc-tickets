import { construirCorreo, correosDeTexto, limpiarCuerpo, urlSegura } from "./plantilla"

it("arma imagen, titulo, boton y pie", () => {
    const h = construirCorreo({ imagen: "https://x.com/a.png", titulo: "Hola <b>", cuerpo: "<p>Texto</p>", botonActivo: true, botonLink: "https://t.com/#X", botonTexto: "Comprar", botonColor: "#c62828" })
    expect(h).toContain('src="https://x.com/a.png"')
    expect(h).toContain("Hola &lt;b&gt;")
    expect(h).toContain('href="https://t.com/#X"')
    expect(h).toContain("#c62828")
    expect(h).toContain("<p>Texto</p>")
})

it("sin boton, imagen ni titulo no pone esos bloques", () => {
    const h = construirCorreo({ botonActivo: false, imagen: "", titulo: "" })
    expect(h).not.toContain("<img")
    expect(h).not.toContain("<h1")
    expect(h).not.toContain("COMPRAR")
})

it("el boton necesita un link valido", () => {
    expect(construirCorreo({ botonActivo: true, botonLink: "javascript:alert(1)", botonTexto: "x" })).not.toContain("javascript")
    expect(urlSegura("ftp://x")).toBe("")
})

it("limpia scripts y eventos del cuerpo", () => {
    const l = limpiarCuerpo('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:alert(1)">b</a>')
    expect(l).not.toMatch(/script|onclick|javascript:/i)
    expect(l).toContain("<p")
})

it("extrae correos de un texto", () => {
    expect(correosDeTexto('"a@b.com",\nc@d.com; nada\n')).toEqual(["a@b.com", "c@d.com"])
})
