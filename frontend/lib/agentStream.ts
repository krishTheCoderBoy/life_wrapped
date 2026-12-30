export async function streamPlan<T>(body: unknown, progress: (received: number, draft: string) => void): Promise<T> {
  const response = await fetch("/api/agent/stream", {
    method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)
  });
  if (!response.ok || !response.body) throw new Error("Unable to open the agent stream (" + response.status + ").");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) throw new Error("The agent connection closed before the plan arrived.");
      buffer += value;
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        if (!frame.startsWith("data: ")) continue;
        const event = JSON.parse(frame.slice(6));
        if (event.error) throw new Error(event.error);
        if (typeof event.received === "number") progress(event.received, typeof event.draft === "string" ? event.draft : "");
        if (event.result) return event.result as T;
      }
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}
