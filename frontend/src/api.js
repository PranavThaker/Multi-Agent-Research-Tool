// Calls POST /api/research and reads the NDJSON event stream.
// onEvent receives: {type:"step"|"result"|"error", ...}
export async function streamResearch(topic, onEvent, signal) {
  const res = await fetch("/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic }),
    signal,
  });

  if (res.status === 422) {
    throw new Error("Topic must be between 3 and 200 characters.");
  }
  if (!res.ok || !res.body) {
    throw new Error(`Server error (${res.status}). Is the backend running?`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop(); // keep any incomplete trailing line
    for (const line of lines) {
      if (line.trim()) onEvent(JSON.parse(line));
    }
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer));
}
