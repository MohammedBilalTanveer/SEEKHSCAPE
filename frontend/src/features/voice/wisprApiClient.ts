/**
 * OPTIONAL direct Wispr Flow Voice Interface API client (browser microphone mode).
 * Only used when /api/config/public reports direct_api_available. The organisation key
 * never reaches the browser: FastAPI mints a short-lived client token, kept in memory only.
 *
 * Protocol per api-docs.wisprflow.ai (checked 2026-11-29):
 *   wss://.../client_ws?client_key=Bearer%20<token>
 *   -> {type:"auth", access_token, language, context}   <- {status:"auth"}
 *   -> {type:"append", position, audio_packets:{packets, volumes, packet_duration, audio_encoding:"wav", byte_encoding:"base64"}}
 *   -> {type:"commit", total_packets}                    <- {status:"text", final:true, body:{text}}
 * Audio: 16 kHz mono int16 PCM, equal-duration packets. The official sample sends headerless
 * int16 PCM labelled "wav"; we follow the sample. Untested against a live approved account.
 */
import { api } from "../../api/client";
import { encodePcm16Base64, rms } from "./audioCapture";
import type { VoiceState } from "./voiceTypes";

const SAMPLE_RATE = 16000;
const PACKET_SAMPLES = 1600; // 100 ms per packet, always equal duration

const WORKLET = `
class Collector extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(${PACKET_SAMPLES}); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("bks-collector", Collector);`;

export interface WisprSessionCallbacks {
  onState: (state: VoiceState, detail?: string) => void;
  onTranscript: (text: string, final: boolean) => void;
}

export class WisprApiSession {
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private position = 0;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private finalTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(private cb: WisprSessionCallbacks, private context: { textBefore: string }) {}

  async start(): Promise<void> {
    this.cb.onState("connecting");
    let session;
    try {
      session = await api.voiceSession();
    } catch (err) {
      const code = (err as { code?: string }).code;
      this.cb.onState(code === "VOICE_API_NOT_CONFIGURED" ? "api_not_configured" : "error", (err as Error).message);
      return;
    }

    this.cb.onState("requesting_permission");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      this.cb.onState("error", "Microphone permission was not granted. You can still type.");
      return;
    }

    const token = session.access_token;
    this.ws = new WebSocket(`${session.websocket_url}?client_key=${encodeURIComponent(`Bearer ${token}`)}`);
    this.ws.onopen = () =>
      this.ws?.send(
        JSON.stringify({
          type: "auth",
          access_token: token,
          language: session.languages,
          context: {
            app: { name: "BolKeSeekho", type: "other" },
            dictionary_context: ["circuit", "closed circuit", "open circuit", "filament", "terminal", "switch", "battery", "current"],
            textbox_contents: { before_text: this.context.textBefore, selected_text: "", after_text: "" },
          },
        }),
      );
    this.ws.onmessage = (ev) => this.onMessage(ev.data);
    this.ws.onerror = () => this.fail("Connection to the voice service failed.");
    this.ws.onclose = () => {
      if (!this.stopped) this.fail("The voice connection closed unexpectedly.");
    };
    this.maxTimer = setTimeout(() => this.stop(), session.max_session_seconds * 1000);
  }

  private async startAudio() {
    if (!this.stream) return;
    this.ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(this.ctx, "bks-collector");
    node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      if (this.ws?.readyState !== WebSocket.OPEN || this.stopped) return;
      this.ws.send(
        JSON.stringify({
          type: "append",
          position: this.position++,
          audio_packets: {
            packets: [encodePcm16Base64(e.data)],
            volumes: [rms(e.data)],
            packet_duration: PACKET_SAMPLES / SAMPLE_RATE,
            audio_encoding: "wav",
            byte_encoding: "base64",
          },
        }),
      );
    };
    this.ctx.createMediaStreamSource(this.stream).connect(node);
    this.cb.onState("recording");
  }

  private onMessage(raw: unknown) {
    let msg: { status?: string; final?: boolean; body?: { text?: string } };
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (msg.status === "auth") void this.startAudio().catch(() => this.fail("Could not start audio capture."));
    else if (msg.status === "text" && msg.body?.text !== undefined) {
      this.cb.onTranscript(msg.body.text, Boolean(msg.final));
      if (msg.final) {
        this.cb.onState("transcript_ready");
        this.cleanup();
      }
    } else if (msg.status === "error") this.fail("The voice service reported an error.");
  }

  /** Stop recording, commit audio and wait for the final transcript. */
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.releaseAudio();
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.cb.onState("transcribing");
      this.ws.send(JSON.stringify({ type: "commit", total_packets: this.position }));
      this.finalTimer = setTimeout(() => this.fail("No transcript arrived in time."), 20000);
    } else {
      this.cleanup();
    }
  }

  cancel() {
    this.stopped = true;
    this.cleanup();
  }

  private fail(detail: string) {
    this.stopped = true;
    this.cleanup();
    this.cb.onState("error", detail);
  }

  private releaseAudio() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }

  private cleanup() {
    this.releaseAudio();
    if (this.maxTimer) clearTimeout(this.maxTimer);
    if (this.finalTimer) clearTimeout(this.finalTimer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
    }
    this.ws = null;
  }
}
