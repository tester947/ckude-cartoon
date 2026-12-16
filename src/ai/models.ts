/** Models the app can use. Each is pinned to one exact file, which is checked after downloading. */
export interface ModelInfo {
  id: string; name: string; note: string; size: number; url?: string; sha256?: string;
  /** Phones with less memory are warned before downloading. */
  minRam: number;
  /** The most tokens (prompt and answer together) the file was built for. */
  maxTokens: number;
  /** Small models get a shorter prompt, so it fits with room for the answer. */
  small: boolean;
}

export const MODELS: ModelInfo[] = [
  {
    id: 'qwen3-0.6b', name: 'Qwen3 0.6B (small)', size: 347_251_840, minRam: 3e9, maxTokens: 1280, small: true,
    note: 'English. About 350 MB and about 1 GB of memory while it works, so it suits most phones. Apache 2.0 licence, from Qwen.',
    // The "no-think" build answers directly instead of writing out its reasoning first.
    url: 'https://huggingface.co/litert-community/Qwen3-0.6B-int4/resolve/01d8620f3233a158edc2aa2c84f5d5e3fa0c02c0/qwen3_0.6b_nothink_q4_block32_ekv1280.litertlm',
    sha256: '2df6821ec12702dafd33915e7a1a1adc7c4b053f3672fd9555dfaf3a114c4139',
  },
  {
    id: 'gemma-4-e2b', name: 'Gemma 4 E2B', size: 2_590_000_000, minRam: 6e9, maxTokens: 2048, small: false,
    note: 'Best understanding. About 2.6 GB. Needs a phone with 6 GB memory or more.',
    url: 'https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/6e5c4f1e395deb959c494953478fa5cec4b8008f/gemma-4-E2B-it.litertlm',
    sha256: '181938105e0eefd105961417e8da75903eacda102c4fce9ce90f50b97139a63c',
  },
  { id: 'imported', name: 'My model file', size: 0, minRam: 0, maxTokens: 1280, small: true, note: 'A .litertlm file you downloaded yourself, such as Gemma 3 1B (about 530 MB).' },
];
