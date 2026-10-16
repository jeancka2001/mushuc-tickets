import { aplicarOpcion, opcionDelCarrito, opcionesDe, textoOpcion } from "./opcionesCompra"

const MESAS = { localidad: "MESAS VIP", precio_normal: "25", factor_boletos: null, typo: "mesa",
    modalidades: [{ codigo: "PROMO_2X1", nombre: "Promo 2x1", precio: "40.00", factor: 2 }] }

test("Individual deja el precio normal; la promocion cambia precio y factor sobre la misma localidad", () => {
    expect(aplicarOpcion(MESAS, null)).toMatchObject({ precio_normal: "25", modalidad_elegida: "INDIVIDUAL", modalidad_codigo: "" })
    expect(aplicarOpcion(MESAS, MESAS.modalidades[0])).toMatchObject({
        localidad: "MESAS VIP", precio_normal: "40.00", factor_boletos: 2, correlativo_factor_boletos: 2,
        modalidad_codigo: "PROMO_2X1", modalidad_elegida: "PROMO_2X1", precio_individual: "25",
    })
})

test("textos del selector", () => {
    expect(textoOpcion(MESAS, null)).toBe("Individual · $25.00 c/u")
    expect(textoOpcion(MESAS, MESAS.modalidades[0])).toBe("Promo 2x1 · $40.00 por 2")
    expect(opcionesDe({ modalidades: [{ precio: 0 }] })).toEqual([])
})

test("si ya hay de esa localidad en el carrito, sigue la misma opcion", () => {
    const enCarrito = [{ localidad: "MESAS VIP", localidaEspacio: { modalidad_elegida: "PROMO_2X1" } }]
    expect(opcionDelCarrito(MESAS, enCarrito)).toMatchObject({ precio_normal: "40.00", factor_boletos: 2 })
    expect(opcionDelCarrito(MESAS, [{ localidad: "MESAS VIP", localidaEspacio: { modalidad_elegida: "INDIVIDUAL" } }])).toMatchObject({ precio_normal: "25" })
    expect(opcionDelCarrito(MESAS, [])).toBeNull()
})
