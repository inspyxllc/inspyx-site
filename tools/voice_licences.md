# The film's recorded voices: where each recording came from

For maintainers; nothing here is shown on the page or served with it. Written by `tools/voice_build.js` from
`tools/voice_manifest.json` when it builds the packs (`coming-soon/assets/voice/call.js`, `talk.js`) from the recordings.

Every line was made with a text-to-speech model run in the company's own cloud project, from the page's own
words, letter for letter; no person's voice was recorded. "Stand-in" marks a voice kept only until the chosen
one is made: the release guard (`node tools/check_voice.js voiceRelease`) fails while any line is one.

| Line | Speaker | Voice | Made with | Take | Made (UTC) | Stand-in |
|---|---|---|---|---|---|---|
| call0 | caller | Zubenelgenubi | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | caller-zubenelgenubi-call0 | 2026-12-03T04:53Z | no |
| call1 | mia | Sulafat | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | mia-sulafat-call1 | 2026-12-03T04:55Z | no |
| call2 | caller | Zubenelgenubi | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | caller-zubenelgenubi-call2 | 2026-12-03T04:53Z | no |
| call3 | mia | Sulafat | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | mia-sulafat-call3 | 2026-12-03T04:55Z | no |
| talk0 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk0-plain | 2026-12-20T17:03Z | no |
| talk1 | spex | Puck | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | spex-puck-talk1 | 2026-12-03T04:59Z | no |
| talk2 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk2-plain | 2026-12-20T17:03Z | no |
| talk3 | spex | Puck | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | spex-puck-talk3 | 2026-12-03T04:59Z | no |
| talk4 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk4-plain | 2026-12-20T17:58Z | no |
| talk5 | spex | Puck | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | spex-puck-talk5 | 2026-12-03T05:00Z | no |
| talk6 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk6-plain | 2026-12-20T17:58Z | no |
| talk7 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk7-plain | 2026-12-20T17:58Z | no |
| talk8 | inspector | Umbriel | gemini-3.8-flash-tts (Vertex AI, the company's own cloud project) | inspector-umbriel-talk8-plain | 2026-12-20T17:58Z | no |

Each recording's SHA-256 checksum is in the manifest (`sha256`); the packs were built from exactly those
files. When a recording changes, rebuild the packs: this table follows.
