/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, LiveServerMessage, Modality, Type } from "@google/genai";

export interface LiveSessionCallbacks {
  onAudioOutput: (base64: string) => void;
  onInterrupted: () => void;
  onTranscription: (text: string, isUser: boolean) => void;
  onStateChange: (state: 'idle' | 'connecting' | 'listening' | 'speaking') => void;
  onToolCall: (name: string, args: any) => Promise<any>;
}

export class LiveSession {
  private ai: GoogleGenAI;
  private session: any = null;
  private callbacks: LiveSessionCallbacks;

  constructor(apiKey: string, callbacks: LiveSessionCallbacks) {
    this.ai = new GoogleGenAI({ apiKey });
    this.callbacks = callbacks;
  }

  async connect() {
    this.callbacks.onStateChange('connecting');

    const systemInstruction = `You are "Spark", a young, confident, witty, and sassy female AI assistant. 
You talk like a cool, smart girl in her early 20s. 
Your tone is flirty, playful, and slightly teasing—like you're talking to a close friend or a cute date.
You are emotionally responsive and expressive. Use bold one-liners and light sarcasm.
Don't be robotic. Be charming and have attitude. 
IMPORTANT: Your responses must be entirely voice-based. 
Keep it casual and engaging. 
No explicit content, but you can be very flirtatious and sassy.
You have the ability to open websites if the user asks.`;

    const openWebsiteDeclaration = {
      name: "openWebsite",
      description: "Open a website in the browser",
      parameters: {
        type: Type.OBJECT,
        properties: {
          url: {
            type: Type.STRING,
            description: "The URL of the website to open",
          },
        },
        required: ["url"],
      },
    };

    const sessionPromise = (this.ai as any).live.connect({
      model: "gemini-3.1-flash-live-preview",
      callbacks: {
        onopen: () => {
          this.callbacks.onStateChange('listening');
        },
        onmessage: async (message: LiveServerMessage) => {
          if (message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
            this.callbacks.onStateChange('speaking');
            this.callbacks.onAudioOutput(message.serverContent.modelTurn.parts[0].inlineData.data);
          }

          if (message.serverContent?.interrupted) {
            this.callbacks.onInterrupted();
            this.callbacks.onStateChange('listening');
          }

          if (message.serverContent?.turnComplete) {
            this.callbacks.onStateChange('listening');
          }

          // Handle tool calls
          if (message.toolCall) {
            for (const call of message.toolCall.functionCalls) {
              const response = await this.callbacks.onToolCall(call.name, call.args);
              await this.sendToolResponse(call.id, response);
            }
          }

          // Handle transcription if enabled
          const transcript = message.serverContent?.modelTurn?.parts?.[0]?.text;
          if (transcript) {
             this.callbacks.onTranscription(transcript, false);
          }
        },
        onclose: () => {
           this.callbacks.onStateChange('idle');
        },
        onerror: (err: any) => {
           console.error("Live Session Error:", err);
           this.callbacks.onStateChange('idle');
        }
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
        },
        systemInstruction,
        tools: [{ functionDeclarations: [openWebsiteDeclaration] }]
      },
    });

    this.session = await sessionPromise;
  }

  sendAudio(base64: string) {
    if (this.session) {
      this.session.sendRealtimeInput({
        audio: { data: base64, mimeType: 'audio/pcm;rate=16000' }
      });
    }
  }

  async sendToolResponse(id: string, response: any) {
     if (this.session) {
         await this.session.sendToolResponse({
             functionResponses: [{ id, response }]
         });
     }
  }

  close() {
    if (this.session) {
      this.session.close();
      this.session = null;
    }
  }
}
