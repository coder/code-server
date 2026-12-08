import * as cp from "child_process"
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
