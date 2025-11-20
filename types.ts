export interface CharacterProfile {
  name: string;
  trait: string;
  motivation: string;
}

export interface GeneratedContent {
  story: string;
  character: CharacterProfile;
}

export interface AudioState {
  isPlaying: boolean;
  isLoading: boolean;
}

export enum LoadingStage {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  WRITING = 'WRITING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}
