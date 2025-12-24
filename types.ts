export type InputMode = 'text' | 'url' | 'pdf';

export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr',
}

export interface TTSRequest {
  text: string;
  voice: VoiceName;
}

export type PlaybackMode = 'stream' | 'download';
