/**
 * End a child process, and let go of its output. A helper that it started can live longer and hold the same pipes: then
 * Node would wait for that helper, long after the result is printed.
 */
export async function stopProcess(proc, { killAfterMs = 3000 } = {}) {
  if (proc.exitCode === null && proc.signalCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => proc.kill("SIGKILL"), killAfterMs);
      proc.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      proc.kill("SIGTERM");
    });
  }
  proc.stdout?.destroy();
  proc.stderr?.destroy();
}
