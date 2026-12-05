// Shared by server and client components (a 'use client' module can't export plain values to the server).
export const KIND_COLOR: Record<string, string> = { llm: '#338ced', render: '#e76624', storage: '#00a888', tts: '#d28e05', api: '#e24d8b' };
export const KIND_LABEL: Record<string, string> = { llm: 'AI (Claude)', render: 'Rendering', storage: 'Storage', tts: 'Voice', api: 'Other APIs' };
export interface DayCost { day: string; label: string; byKind: Record<string, number>; total: number; videos: number }
