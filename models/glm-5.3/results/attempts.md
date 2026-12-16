# GLM 5.3 attempts

On 2026-12-14, OpenRouter returned HTTP 429 for the first C0a query (`supplies-0063`). After provider retries, a subsequent attempt hit the daily free request limit. No GLM answers were scored that day. Resume with `node models/run.js z-ai/glm-5.3:free`.
