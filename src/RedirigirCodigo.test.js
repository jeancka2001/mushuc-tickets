// La misma regla que RedirigirCodigoOInicio de index.js (no se importa index.js porque arranca toda la aplicacion)
const REGLA = /^\/([A-Za-z0-9]{4,12})\/?$/
const destino = (ruta) => { const m = ruta.match(REGLA); return m ? `/?evento=${m[1].toUpperCase()}` : "/" }

test("una direccion con solo el codigo abre el concierto; lo demas vuelve al inicio", () => {
    expect(destino("/4K93VK")).toBe("/?evento=4K93VK")
    expect(destino("/4k93vk/")).toBe("/?evento=4K93VK")
    expect(destino("/algo/raro")).toBe("/")
    expect(destino("/abc")).toBe("/") // muy corto para ser un codigo
})

test("el archivo index.js usa esa misma regla y la ruta comodin", () => {
    const fuente = require("fs").readFileSync(require("path").join(__dirname, "index.js"), "utf8")
    expect(fuente).toContain(String(REGLA))
    expect(fuente).toContain('<Route path="*" element={<RedirigirCodigoOInicio />} />')
})
