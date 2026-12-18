export type VoicePermissionState = 'idle' | 'granted' | 'denied' | 'unsupported';
export type MicMode = 'open' | 'ptt';

interface PeerEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  analyser?: AnalyserNode;
}

export class WebRTCVoiceManager {
  private localStream: MediaStream | null = null;
  private peers = new Map<string, PeerEntry>();
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private levelTimer: number | null = null;

  private mySessionId: string;
  private muted = true;
  private micMode: MicMode = 'open';
  private permission: VoicePermissionState = 'idle';

  private onSignalSend: (targetSessionId: string, signal: unknown) => void;
  private onSpeakingChange: (speakingMap: Record<string, boolean>) => void;
  private onStateChange: (info: {
    permission: VoicePermissionState;
    muted: boolean;
    micMode: MicMode;
    error?: string;
  }) => void;

  constructor(callbacks: {
    mySessionId: string;
    onSignalSend: (targetSessionId: string, signal: unknown) => void;
    onSpeakingChange: (speakingMap: Record<string, boolean>) => void;
    onStateChange: (info: {
      permission: VoicePermissionState;
      muted: boolean;
      micMode: MicMode;
      error?: string;
    }) => void;
  }) {
    this.mySessionId = callbacks.mySessionId;
    this.onSignalSend = callbacks.onSignalSend;
    this.onSpeakingChange = callbacks.onSpeakingChange;
    this.onStateChange = callbacks.onStateChange;
  }

  public async enableMic(): Promise<boolean> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      this.permission = 'unsupported';
      this.emitState('Microphone access is unavailable in this browser.');
      return false;
    }

    if (this.localStream) {
      this.setMuted(false);
      return true;
    }

    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.permission = 'granted';
      this.muted = this.micMode === 'ptt';
      this.applyTrackEnabled();
      this.setupLocalAnalyser();
      this.startSpeakingMonitor();

      // Attach stream tracks to existing peer connections
      for (const [peerId, entry] of this.peers.entries()) {
        const senders = entry.pc.getSenders();
        for (const track of this.localStream.getAudioTracks()) {
          const already = senders.some((s) => s.track?.id === track.id);
          if (!already) {
            entry.pc.addTrack(track, this.localStream);
          }
        }
        // Renegotiate if polite/initiator
        if (this.mySessionId > peerId) {
          void this.createAndSendOffer(peerId, entry.pc);
        }
      }

      this.emitState();
      return true;
    } catch {
      this.permission = 'denied';
      this.muted = true;
      this.emitState('Mic permission blocked. Listen-only mode active.');
      return false;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyTrackEnabled();
    this.emitState();
  }

  public setMicMode(mode: MicMode): void {
    this.micMode = mode;
    if (mode === 'ptt') {
      this.muted = true;
    }
    this.applyTrackEnabled();
    this.emitState();
  }

  public setPushToTalkActive(active: boolean): void {
    if (this.micMode !== 'ptt') return;
    this.muted = !active;
    this.applyTrackEnabled();
    this.emitState();
  }

  private applyTrackEnabled(): void {
    if (!this.localStream) return;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = !this.muted;
    }
  }

  private emitState(error?: string): void {
    this.onStateChange({
      permission: this.permission,
      muted: this.muted,
      micMode: this.micMode,
      error,
    });
  }

  public syncPeers(remoteSessionIds: string[]): void {
    const targetSet = new Set(remoteSessionIds.filter((id) => id !== this.mySessionId));

    // Close removed peers
    for (const [peerId, entry] of this.peers.entries()) {
      if (!targetSet.has(peerId)) {
        entry.pc.close();
        entry.audioEl.srcObject = null;
        this.peers.delete(peerId);
      }
    }

    // Create new peers
    for (const peerId of targetSet) {
      if (!this.peers.has(peerId)) {
        this.createPeer(peerId, this.mySessionId > peerId);
      }
    }
  }

  private createPeer(peerId: string, isInitiator: boolean): PeerEntry {
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');

    const entry: PeerEntry = { pc, audioEl };
    this.peers.set(peerId, entry);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.onSignalSend(peerId, { type: 'ice', candidate: evt.candidate });
      }
    };

    pc.ontrack = (evt) => {
      const [remoteStream] = evt.streams;
      if (!remoteStream) return;
      audioEl.srcObject = remoteStream;
      void audioEl.play().catch(() => {
        // Autoplay may wait for next tap on strict iOS WebViews
      });
      entry.analyser = this.createAnalyserForStream(remoteStream);
      this.startSpeakingMonitor();
    };

    if (isInitiator) {
      void this.createAndSendOffer(peerId, pc);
    }

    return entry;
  }

  private async createAndSendOffer(peerId: string, pc: RTCPeerConnection): Promise<void> {
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.onSignalSend(peerId, { type: 'offer', sdp: pc.localDescription });
    } catch {
      // Ignore transient signaling race
    }
  }

  public async handleSignal(fromSessionId: string, signal: unknown): Promise<void> {
    const sig = signal as {
      type?: 'offer' | 'answer' | 'ice';
      sdp?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    };
    if (!sig || !sig.type) return;

    let entry = this.peers.get(fromSessionId);
    if (!entry) {
      entry = this.createPeer(fromSessionId, false);
    }

    const { pc } = entry;
    try {
      if (sig.type === 'offer' && sig.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.onSignalSend(fromSessionId, { type: 'answer', sdp: pc.localDescription });
      } else if (sig.type === 'answer' && sig.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
      } else if (sig.type === 'ice' && sig.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
      }
    } catch {
      // Ignore out-of-order signaling
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    return this.audioCtx;
  }

  private createAnalyserForStream(stream: MediaStream): AnalyserNode | undefined {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return undefined;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      return analyser;
    } catch {
      return undefined;
    }
  }

  private setupLocalAnalyser(): void {
    if (!this.localStream) return;
    this.localAnalyser = this.createAnalyserForStream(this.localStream) ?? null;
  }

  private isAnalyserSpeaking(analyser?: AnalyserNode | null): boolean {
    if (!analyser) return false;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i];
    }
    const avg = sum / data.length;
    return avg > 14;
  }

  private startSpeakingMonitor(): void {
    if (this.levelTimer !== null) return;
    this.levelTimer = window.setInterval(() => {
      const speaking: Record<string, boolean> = {};
      if (!this.muted && this.localAnalyser) {
        speaking[this.mySessionId] = this.isAnalyserSpeaking(this.localAnalyser);
      } else {
        speaking[this.mySessionId] = false;
      }

      for (const [peerId, entry] of this.peers.entries()) {
        speaking[peerId] = this.isAnalyserSpeaking(entry.analyser);
      }
      this.onSpeakingChange(speaking);
    }, 140);
  }

  public destroy(): void {
    if (this.levelTimer !== null) {
      clearInterval(this.levelTimer);
      this.levelTimer = null;
    }
    for (const entry of this.peers.values()) {
      entry.pc.close();
      entry.audioEl.srcObject = null;
    }
    this.peers.clear();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
