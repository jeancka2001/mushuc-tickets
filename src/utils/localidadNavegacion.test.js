import { resolverEspacioLocalidad } from "./localidadNavegacion"

test("usa el espacio propio de la localidad destino cuando esta presente", () => {
    expect(resolverEspacioLocalidad({ espacio: "ESP-1", idcolor: 5 }, "ESP-ACTUAL")).toBe("ESP-1")
})

test("BUG CORREGIDO: si a la localidad destino le falta el espacio (comun en localidades de fila/mesa cuyo dato no quedo bien vinculado en el editor SVG), usa el de la localidad actual en vez de bloquear la navegacion", () => {
    expect(resolverEspacioLocalidad({ espacio: undefined, idcolor: 5 }, "ESP-ACTUAL")).toBe("ESP-ACTUAL")
    expect(resolverEspacioLocalidad({ idcolor: 5 }, "ESP-ACTUAL")).toBe("ESP-ACTUAL")
})

test("si ninguna de las dos localidades tiene espacio, devuelve null (para que se siga mostrando el error real)", () => {
    expect(resolverEspacioLocalidad({}, undefined)).toBeNull()
    expect(resolverEspacioLocalidad({ espacio: "" }, "")).toBeNull()
})
