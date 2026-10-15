import { act, fireEvent, render, screen } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import ToastSlice, { setToastes } from "StoreRedux/Slice/ToastSlice";
import ToastViews from "./toast";
import { tiempoLectura } from "./tiempoLectura";

const montar = () => {
    const store = configureStore({ reducer: { ToastSlice } })
    render(<Provider store={store}><ToastViews /></Provider>)
    return store
}
const avanzar = (ms) => act(() => { jest.advanceTimersByTime(ms) })

describe("notificación del panel", () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it("el tiempo depende de lo largo del mensaje (4 a 10 s)", () => {
        expect(tiempoLectura("Éxito", "Bienvenido Juan")).toBe(4260)
        expect(tiempoLectura("", "x".repeat(500))).toBe(10000)
        expect(tiempoLectura()).toBe(4000)
    })

    it("se cierra sola después del tiempo de lectura", () => {
        const store = montar()
        act(() => { store.dispatch(setToastes({ show: true, message: "Bienvenido Juan", color: "bg-success", estado: "Éxito" })) })
        expect(screen.getByText("Bienvenido Juan")).toBeTruthy()
        avanzar(4000)
        expect(store.getState().ToastSlice.toastmsg.show).toBe(true)
        avanzar(600)
        expect(store.getState().ToastSlice.toastmsg.show).toBe(false)
    })

    it("no se cierra mientras el mouse está encima; al salir vuelve a contar", () => {
        const store = montar()
        act(() => { store.dispatch(setToastes({ show: true, message: "Venta registrada", color: "bg-success", estado: "Listo" })) })
        fireEvent.mouseEnter(screen.getByRole("alert"))
        avanzar(20000)
        expect(store.getState().ToastSlice.toastmsg.show).toBe(true)
        fireEvent.mouseLeave(screen.getByRole("alert"))
        avanzar(5000)
        expect(store.getState().ToastSlice.toastmsg.show).toBe(false)
    })

    it("la × la cierra al momento", () => {
        const store = montar()
        act(() => { store.dispatch(setToastes({ show: true, message: "Hola", color: "bg-info", estado: "Aviso" })) })
        fireEvent.click(screen.getByText("×"))
        expect(store.getState().ToastSlice.toastmsg.show).toBe(false)
    })
})
