// Read after dotenv initialization. Keep existing GROQ_LLM_MODEL deployments working.
export const getGroqModel = () =>
  process.env.GROQ_MODEL?.trim() || process.env.GROQ_LLM_MODEL?.trim() || 'qwen/qwen3.8-27b';
