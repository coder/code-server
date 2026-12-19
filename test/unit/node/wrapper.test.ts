import * as cp from "child_process"
import { EventEmitter } from "events"
import { DefaultedArgs } from "../../../src/node/cli"
import { ChildProcess, ParentProcess, isChild } from "../../../src/node/wrapper"

describe("wrapper", () => {
  describe("ParentProcess", () => {
    it("should exit with 128 + signal when the child is killed by a signal", async () => {
      const parent = new ParentProcess("1")
      // A child that completes the handshake and then gets killed like the OOM
      // killer would.
      const script = `
        process.on("message", () => process.kill(process.pid, "SIGKILL"))
        process.send({ type: "handshake" })
      `
      jest
        .spyOn(parent as any, "spawn")
        .mockImplementation(() =>
          cp.spawn(process.execPath, ["-e", script], { stdio: ["pipe", "pipe", "pipe", "ipc"] }),
        )
      const exited = new Promise((resolve) => {
        jest.spyOn(parent, "exit").mockImplementation(resolve as any)
      })
      await parent.start({} as DefaultedArgs)
      expect(await exited).toBe(137)
    })

    describe("startup timeout", () => {
      afterEach(() => {
        jest.useRealTimers()
      })

      // A child that never starts on its own; the test sends its handshake.
      function startWithFakeChild(args: Partial<DefaultedArgs>) {
        jest.useFakeTimers()
        const parent = new ParentProcess("1")
        const child = Object.assign(new EventEmitter(), { send: jest.fn() })
        jest.spyOn(parent as any, "spawn").mockReturnValue(child)
        const started = parent.start(args as DefaultedArgs).then(
          () => "started",
          (error: Error) => error.message,
        )
        return { child, started }
      }

      it("should give up after 10 seconds by default", async () => {
        const { started } = startWithFakeChild({})
        jest.advanceTimersByTime(10000)
        expect(await started).toBe(
          "timed out waiting for the inner process to start (currently 10 seconds); use --startup-timeout-seconds to wait longer",
        )
      })

      it("should wait as long as --startup-timeout-seconds", async () => {
        const { child, started } = startWithFakeChild({ "startup-timeout-seconds": 30 })
        jest.advanceTimersByTime(29000)
        child.emit("message", { type: "handshake" })
        expect(await started).toBe("started")
        expect(child.send).toHaveBeenCalledWith(expect.objectContaining({ type: "handshake" }))
      })

      it("should give up after --startup-timeout-seconds", async () => {
        const { started } = startWithFakeChild({ "startup-timeout-seconds": 30 })
        jest.advanceTimersByTime(30000)
        expect(await started).toMatch(/\(currently 30 seconds\)/)
      })

      it("should not time out right away for a timeout too big for setTimeout", async () => {
        // Node fires delays above 2^31-1 ms immediately, so this must be clamped.
        const { child, started } = startWithFakeChild({ "startup-timeout-seconds": 1e10 })
        jest.advanceTimersByTime(60000)
        child.emit("message", { type: "handshake" })
        expect(await started).toBe("started")
      })
    })
  })

  describe("isChild", () => {
    afterEach(() => {
      jest.useRealTimers()
    })

    it("should return false for parent process", () => {
      const p = new ParentProcess("1")
      expect(isChild(p)).toBe(false)
    })

    it("should return true for child process", () => {
      // ChildProcess starts an interval that checks if the parent process is
      // alive; use fake timers so it does not outlive the test.
      jest.useFakeTimers()
      const childProc = new ChildProcess(1)
      expect(isChild(childProc)).toBe(true)
    })
  })
})
