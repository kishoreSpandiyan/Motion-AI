export type CharacterId = 'skeleton' | 'robot' | 'cartoon' | 'realistic';

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  subtitle: string;
  description: string;
  rigType: 'procedural' | 'glb';
  availableInPhase: string;
  supportsGlbExport: boolean;
}
