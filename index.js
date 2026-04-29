import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

// YOUR API KEYS - Set these as Environment Variables in Railway Dashboard
const GROQ_KEY = process.env.GROQ_API_KEY;
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY;
const CLAUDE_KEY = process.env.CLAUDE_API_KEY;

app.get('/', (req, res) => {
  res.json({ status: 'ROAD-1 API Proxy Running', endpoints: ['/api/query'] });
});

app.post('/api/query', async (req, res) => {
  const { query } = req.body;
  if (!query) return res.status(400).json({ error: 'query required' });

  try {
    // STEP 1: GROQ
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_KEY}` },
      body: JSON.stringify({ model: 'llama3-70b-8192', messages: [{ role: 'user', content: query }], max_tokens: 500 })
    });
    const groqData = await groqRes.json();
    const groqResponse = groqData.choices[0].message.content;

    // STEP 2: DeepSeek
    const deepseekRes = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${DEEPSEEK_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', messages: [{ role: 'system', content: 'Expand this into 300-500 word detailed explanation.' }, { role: 'user', content: `Query: ${query}\nAnalysis: ${groqResponse}` }], max_tokens: 1000 })
    });
    const deepseekData = await deepseekRes.json();
    const deepseekResponse = deepseekData.choices[0].message.content;

    // STEP 3: Claude
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': CLAUDE_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-3-5-sonnet-20241022', max_tokens: 800, system: 'Polish this response. Add confidence intervals, risk warnings, and actionable close.', messages: [{ role: 'user', content: `GROQ: ${groqResponse}\nDeepSeek: ${deepseekResponse}` }] })
    });
    const claudeData = await claudeRes.json();
    const claudeResponse = claudeData.content[0].text;

    res.json({ success: true, groq: groqResponse, deepseek: deepseekResponse, claude: claudeResponse });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`ROAD-1 Proxy running on port ${PORT}`));
