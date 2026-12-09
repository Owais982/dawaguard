// One interface for the AI service, so the provider can be chosen later with AI_PROVIDER:
//   mock      - free test mode, no AI account (default)
//   anthropic - Claude API (ANTHROPIC_API_KEY, AI_MODEL default claude-sonnet-5-5)
//   gemini    - Google Gemini API (GEMINI_API_KEY, AI_MODEL default gemini-2.5-flash)
// Every provider offers:
//   json({ prompt, images }) -> parsed JSON object (pack reading, medicine info)
//   chat({ system, messages, tools }) -> { text, toolsUsed }   (tools are run on the server)
import { createMock } from './mock.js';
import { createAnthropic } from './anthropic.js';
import { createGemini } from './gemini.js';
export { AiError, parseJsonText, postJson } from './util.js';

export function createAi(env = process.env, fetchImpl = globalThis.fetch) {
  const provider = (env.AI_PROVIDER || 'mock').toLowerCase();
  const opts = { model: env.AI_MODEL, timeoutMs: +(env.AI_TIMEOUT_MS || 60000), maxToolSteps: +(env.AI_MAX_TOOL_STEPS || 6), fetch: fetchImpl };
  if (provider === 'anthropic') {
    if (!env.ANTHROPIC_API_KEY) throw new Error('AI_PROVIDER=anthropic needs ANTHROPIC_API_KEY in the environment');
    return createAnthropic({ ...opts, apiKey: env.ANTHROPIC_API_KEY, model: opts.model || 'claude-sonnet-5-5' });
  }
  if (provider === 'gemini') {
    if (!env.GEMINI_API_KEY) throw new Error('AI_PROVIDER=gemini needs GEMINI_API_KEY in the environment');
    return createGemini({ ...opts, apiKey: env.GEMINI_API_KEY, model: opts.model || 'gemini-2.5-flash' });
  }
  if (provider !== 'mock') throw new Error(`Unknown AI_PROVIDER "${provider}" (use mock, anthropic or gemini)`);
  return createMock();
}
