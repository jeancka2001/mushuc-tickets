import { filtrarLocalidadesPorCanal } from "./index";

const LISTA = [
    { localidad: "SOLO APP DE VENTA", venta_publica: 0, venta_personal: 1 },
    { localidad: "SOLO PAGINA", venta_publica: 1, venta_personal: 0 },
    { localidad: "AMBAS", venta_publica: 1, venta_personal: 1 },
    { localidad: "SERVIDOR SIN MIGRACION" },
]

describe("filtro de localidades por canal al vender en la página", () => {
    afterEach(() => sessionStorage.clear())

    it("tienda pública (sin sesión): solo las de página y app normal", () => {
        expect(filtrarLocalidadesPorCanal(LISTA).map((l) => l.localidad)).toEqual(["SOLO PAGINA", "AMBAS", "SERVIDOR SIN MIGRACION"])
    })

    it("panel con sesión de personal: solo las de app de venta y panel", () => {
        sessionStorage.setItem("SeccionToken", "token-de-personal")
        expect(filtrarLocalidadesPorCanal(LISTA).map((l) => l.localidad)).toEqual(["SOLO APP DE VENTA", "AMBAS", "SERVIDOR SIN MIGRACION"])
    })
})
