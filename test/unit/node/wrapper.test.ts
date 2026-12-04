import { ChildProcess, ParentProcess, isChild } from "../../../src/node/wrapper"

describe("wrapper", () => {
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
