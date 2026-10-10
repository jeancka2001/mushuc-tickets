import { act, renderHook } from "@testing-library/react";
import useEnvioCodigoFisico, { decidirEspera, ESPERA_LECTOR_MS, ESPERA_MANUAL_MS } from "./useEnvioCodigoFisico";

describe("useEnvioCodigoFisico (con el reloj simulado)", () => {
  beforeEach(() => { jest.useFakeTimers(); localStorage.clear() })
  afterEach(() => jest.useRealTimers())

  // Simula escribir en el input: registra el tecleo y actualiza el valor
  const montar = (enviar, activo = true) => renderHook(({ valor }) => useEnvioCodigoFisico({ valor, activo, enviar }), { initialProps: { valor: "" } })
  const teclear = (hook, valor, esperaMs) => {
    act(() => { jest.advanceTimersByTime(esperaMs) })
    act(() => { hook.result.current.registrarTecleo(valor) })
    hook.rerender({ valor })
  }

  it("tu caso: escribir 1 y 2 a mano ya NO se envia a los 0.6 s; se envia a los 3 s", () => {
    const enviar = jest.fn()
    const h = montar(enviar)
    teclear(h, "1", 0)
    teclear(h, "12", 400)
    act(() => { jest.advanceTimersByTime(700) })
    expect(enviar).not.toHaveBeenCalled()
    teclear(h, "123", 500) // sigue escribiendo: el contador vuelve a empezar
    act(() => { jest.advanceTimersByTime(2900) })
    expect(enviar).not.toHaveBeenCalled()
    act(() => { jest.advanceTimersByTime(200) })
    expect(enviar).toHaveBeenCalledWith("123")
  })

  it("lector de codigo de barras: se envia a los 0.3 s", () => {
    const enviar = jest.fn()
    const h = montar(enviar)
    let codigo = ""
    for (const c of "7501031311309") { codigo += c; teclear(h, codigo, 8) }
    act(() => { jest.advanceTimersByTime(ESPERA_LECTOR_MS) })
    expect(enviar).toHaveBeenCalledWith("7501031311309")
  })

  it("con la busqueda automatica apagada, lo tecleado a mano solo se envia con Enter o Buscar", () => {
    const enviar = jest.fn()
    const h = montar(enviar)
    act(() => { h.result.current.cambiarAutomatica(false) })
    teclear(h, "4", 0)
    teclear(h, "45", 300)
    act(() => { jest.advanceTimersByTime(10000) })
    expect(enviar).not.toHaveBeenCalled()
    expect(localStorage.getItem("boletoFisicoBusquedaAuto")).toBe("0") // se recuerda la preferencia
  })

  it("en modo digital no se envia solo (como siempre)", () => {
    const enviar = jest.fn()
    const h = montar(enviar, false)
    teclear(h, "999999", 0)
    act(() => { jest.advanceTimersByTime(10000) })
    expect(enviar).not.toHaveBeenCalled()
  })
})

describe("decidirEspera (envio del codigo de boleto fisico)", () => {
  it("tecleo a mano: no se envia con 1 o 2 numeros a los 0.6 s como antes", () => {
    // 2 numeros con 400 ms entre tecla y tecla -> espera los 3 s (no 0.6 s)
    expect(decidirEspera({ valor: "12", inicio: 0, ultima: 400, automatica: true })).toBe(ESPERA_MANUAL_MS)
  })

  it("tecleo a mano con la busqueda automatica apagada: solo Enter o el boton", () => {
    expect(decidirEspera({ valor: "123456", inicio: 0, ultima: 2500, automatica: false })).toBeNull()
  })

  it("lector de codigo de barras (caracteres casi juntos): se envia enseguida", () => {
    // 12 caracteres en 110 ms (~10 ms por caracter)
    expect(decidirEspera({ valor: "A1B2C3D4E5F6", inicio: 1000, ultima: 1110, automatica: false })).toBe(ESPERA_LECTOR_MS)
    expect(decidirEspera({ valor: "A1B2C3D4E5F6", inicio: 1000, ultima: 1110, automatica: true })).toBe(ESPERA_LECTOR_MS)
  })

  it("codigo pegado (llega de una vez) se trata como lector", () => {
    expect(decidirEspera({ valor: "987654321", inicio: 5000, ultima: 5000, automatica: false })).toBe(ESPERA_LECTOR_MS)
  })

  it("1 a 3 caracteres nunca cuentan como lector aunque lleguen rapido", () => {
    expect(decidirEspera({ valor: "12", inicio: 0, ultima: 5, automatica: false })).toBeNull()
  })

  it("vacio o solo espacios no se envia", () => {
    expect(decidirEspera({ valor: "   ", inicio: 0, ultima: 0, automatica: true })).toBeNull()
  })
})
