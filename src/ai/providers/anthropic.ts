import type { AIAdapter } from '../types';
import { AIError } from '../types';
import { postJSON } from '../http';

interface MessagesResponse {
  content?: { type: string; text?: string }[];
}

export const adapter: AIAdapter = {
  type: 'anthropic',
  label: 'Anthropic Claude',
  needsBaseUrl: false,
  presets: [
    { name: 'Claude Haiku', model: 'claude-haiku-5-5' },
    { name: 'Claude Sonnet', model: 'claude-sonnet-5-5' },
  ],
  async complete(req, cfg) {
    const body = {
      model: cfg.model,
      max_tokens: req.maxTokens ?? 4096,
      temperature: req.temperature ?? 0.8,
      system: req.system,
      messages: req.messages,
    };
    const data = (await postJSON(
      'https://api.anthropic.com/v1/messages',
      {
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body,
      cfg.signal,
    )) as MessagesResponse;
    const text = data.content
      ?.filter((c) => c.type === 'text')
      .map((c) => c.text ?? '')
      .join('');
    if (!text) throw new AIError('bad-json', 'Réponse vide');
    return text;
  },
};
