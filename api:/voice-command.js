// Serverless function (runs on Vercel, not in the browser).
// Keeps the AI API key on the server — it is NEVER sent to the browser.
// The frontend calls POST /api/voice-command with { text, sections }.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY not configured on the server' })
  }

  const { text, sections } = req.body || {}
  if (!text) {
    return res.status(400).json({ error: 'Missing text' })
  }

  const systemPrompt = `You convert a spoken voice command from a garage-management app into a strict JSON object.
Valid sections: ${JSON.stringify(sections)}.
Return ONLY JSON, no prose, no markdown fences, matching one of these shapes:
{"action":"startJob"}
{"action":"goto","section":"<one of the valid sections>"}
{"action":"search","section":"<one of the valid sections>","query":"<search text>"}
If the command doesn't clearly match any of these, return {"action":null}.`

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        system: systemPrompt,
        messages: [{ role: 'user', content: text }]
      })
    })

    const data = await response.json()
    const raw = data?.content?.find(b => b.type === 'text')?.text || '{"action":null}'
    const cleaned = raw.replace(/```json|```/g, '').trim()
    const parsed = JSON.parse(cleaned)
    return res.status(200).json(parsed)
  } catch (err) {
    console.error('voice-command error', err)
    return res.status(500).json({ action: null, error: 'AI parsing failed' })
  }
}
