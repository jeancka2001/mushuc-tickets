import React from "react"
import { render, screen, fireEvent } from "@testing-library/react"
import PromoFeria, { promoVigente } from "./index"

const PROMO = { activo: true, hasta: "2027-02-10", url: "https://www.mushucticket.com/", titulo: "Séptima Expo Feria Mushuc Runa", fechas: "05 al 09 de febrero de 2027", mensaje: "La venta de stands ya está abierta", boton: "Comprar stand" }

beforeEach(() => sessionStorage.clear())

describe("PromoFeria", () => {
  test("vigente hasta la fecha indicada (hora de Ecuador)", () => {
    expect(promoVigente(PROMO, new Date("2027-02-09T23:00:00-05:00"))).toBe(true)
    expect(promoVigente(PROMO, new Date("2027-02-10T00:00:00-05:00"))).toBe(false)
    expect(promoVigente({ ...PROMO, activo: false }, new Date("2026-12-21"))).toBe(false)
    expect(promoVigente({ ...PROMO, hasta: "" }, new Date("2030-01-01"))).toBe(true)
  })

  test("lleva a la pagina de stands en otra pestaña", () => {
    render(<PromoFeria promo={{ ...PROMO, hasta: "2999-01-01" }} />)
    const enlace = screen.getByRole("link")
    expect(enlace.getAttribute("href")).toBe("https://www.mushucticket.com/")
    expect(enlace.getAttribute("target")).toBe("_blank")
    expect(enlace.textContent).toContain("Comprar stand")
  })

  test("se puede cerrar y no vuelve en la misma visita", () => {
    const promo = { ...PROMO, hasta: "2999-01-01" }
    const { unmount } = render(<PromoFeria promo={promo} />)
    fireEvent.click(screen.getByLabelText("Cerrar promoción de la feria"))
    expect(screen.queryByRole("link")).toBeNull()
    unmount()
    render(<PromoFeria promo={promo} />)
    expect(screen.queryByRole("link")).toBeNull()
  })

  test("vencida no se muestra", () => {
    render(<PromoFeria promo={{ ...PROMO, hasta: "2020-01-01" }} />)
    expect(screen.queryByRole("link")).toBeNull()
  })
})
