/** Models the app can use. Each is pinned to one exact file, which is checked after downloading. */
export interface ModelInfo { id: string; name: string; note: string; size: number; url?: string; sha256?: string }

export const MODELS: ModelInfo[] = [
  {
    id: 'gemma-4-e2b', name: 'Gemma 4 E2B', size: 2_590_000_000,
    note: 'Best understanding. About 2.6 GB. Needs a phone with 6 GB memory or more.',
    url: 'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/6e5c4f1e395deb959c494953478fa5cec4b8008f/gemma-4-E2B-it.litertlm',
    sha256: '181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c',
  },
  { id: 'imported', name: 'My model file', size: 0, note: 'A .litertlm file you downloaded yourself, such as Gemma 3 1B (about 530 MB).' },
];
