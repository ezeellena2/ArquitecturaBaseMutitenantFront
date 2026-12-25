import { act } from "@testing-library/react";

/// Un BroadcastChannel como el del navegador: entrega en otra tarea a los canales del mismo nombre abiertos al momento de
/// mandar, nunca al que manda, y no guarda nada para los que se abren después.
export class FakeBroadcastChannel {
  static readonly open = new Set<FakeBroadcastChannel>();
  static readonly posted: unknown[] = [];
  readonly name: string;
  readonly received: unknown[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.open.add(this);
  }

  postMessage(data: unknown): void {
    if (!FakeBroadcastChannel.open.has(this)) throw new DOMException("The channel is closed.", "InvalidStateError");
    FakeBroadcastChannel.posted.push(data);
    for (const target of FakeBroadcastChannel.open) {
      if (target === this || target.name !== this.name) continue;
      setTimeout(() => {
        if (!FakeBroadcastChannel.open.has(target)) return;
        target.received.push(data);
        target.onmessage?.(new MessageEvent("message", { data }));
      });
    }
  }

  close(): void {
    FakeBroadcastChannel.open.delete(this);
  }

  static reset(): void {
    FakeBroadcastChannel.open.clear();
    FakeBroadcastChannel.posted.length = 0;
  }
}

/// Deja correr las entregas pendientes del canal, que salen en otra tarea.
export async function deliverPendingMessages(): Promise<void> {
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
}
