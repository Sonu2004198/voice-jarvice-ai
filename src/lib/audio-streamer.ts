/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export class AudioStreamer {
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private audioQueue: Float32Array[] = [];
  private isProcessing = false;
  private sampleRate = 24000;
  private inputSampleRate = 16000;
  private onAudioInput: (base64: string) => void;

  constructor(onAudioInput: (base64: string) => void) {
    this.onAudioInput = onAudioInput;
  }

  async start() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: this.sampleRate,
    });
    
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    // Create an input audio context at 16kHz for Gemini
    const inputContext = new AudioContext({ sampleRate: this.inputSampleRate });
    this.source = inputContext.createMediaStreamSource(this.stream);
    
    // ScriptProcessor is deprecated but widely supported and easier for raw PCM than AudioWorklet for quick demos
    // In a prod app, AudioWorklet is preferred.
    this.processor = inputContext.createScriptProcessor(4096, 1, 1);
    
    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      // Convert Float32 to Int16
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        pcm16[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
      }
      
      const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)));
      this.onAudioInput(base64);
    };

    this.source.connect(this.processor);
    this.processor.connect(inputContext.destination);
    
    this.isProcessing = true;
    this.processQueue();
  }

  stop() {
    this.isProcessing = false;
    this.processor?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.audioContext?.close();
  }

  addAudioChunk(base64: string) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const pcm16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      float32[i] = pcm16[i] / 0x7FFF;
    }
    this.audioQueue.push(float32);
  }

  private async processQueue() {
    if (!this.isProcessing || !this.audioContext) return;

    if (this.audioQueue.length > 0) {
      const chunk = this.audioQueue.shift()!;
      const buffer = this.audioContext.createBuffer(1, chunk.length, this.sampleRate);
      buffer.getChannelData(0).set(chunk);
      
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioContext.destination);
      
      // Calculate start time to avoid gaps
      const duration = chunk.length / this.sampleRate;
      source.start();
      
      // Wait for the chunk to finish before processing next
      await new Promise(r => setTimeout(r, duration * 1000 - 10)); // tiny sub-chunk overlap avoid jitter
    } else {
      await new Promise(r => setTimeout(r, 50));
    }
    
    this.processQueue();
  }
}
