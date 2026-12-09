interface SseFrame {
  readonly event: string;
  readonly data: string;
}

export class SseFrames {
  private buffer = "";
  private event = "";
  private data: string[] = [];

  *push(text: string, eof = false): Generator<SseFrame> {
    this.buffer += text;
    while (true) {
      const index = this.buffer.search(/[\r\n]/u);
      if (index < 0 || (!eof && this.buffer[index] === "\r" && index === this.buffer.length - 1)) return;
      const line = this.buffer.slice(0, index);
      const separatorLength = this.buffer[index] === "\r" && this.buffer[index + 1] === "\n" ? 2 : 1;
      this.buffer = this.buffer.slice(index + separatorLength);
      if (line === "") {
        const event = this.event;
        const data = this.data;
        this.event = "";
        this.data = [];
        if (data.length > 0) yield { event, data: data.join("\n") };
      } else if (!line.startsWith(":")) {
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /u, "");
        if (field === "event") this.event = value;
        if (field === "data") this.data.push(value);
      }
    }
  }
}
