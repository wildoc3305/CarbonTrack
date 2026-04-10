import os
import json
from dotenv import load_dotenv
from groq import Groq

load_dotenv()
client = Groq(api_key=os.getenv("GROQ_API_KEY"))
MODEL = "llama-3.1-8b-instant"

def chat(prompt: str) -> str:
    try:
        response = client.chat.completions.create(
            model=MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        print(f"AI Error: {e}")
        return "I'm currently receiving too many requests. Please try again in a moment."

def ask_ai(question: str, readings: list, summary: dict) -> str:
    prompt = f"""You are an AI assistant for a data center carbon footprint dashboard in Bengaluru, India.

Current device readings:
{json.dumps(readings, indent=2)}

Summary:
{json.dumps(summary, indent=2)}

User question: {question}

Answer in 2-3 sentences using only the data provided. Be specific with numbers."""
    return chat(prompt)

def get_recommendations(readings: list, summary: dict) -> list:
    prompt = f"""You are an AI assistant for a data center carbon footprint dashboard.

Device readings:
{json.dumps(readings, indent=2)}

Summary:
{json.dumps(summary, indent=2)}

Give exactly 3 actionable recommendations to reduce carbon footprint.
RULE: At least ONE recommendation MUST be a power capping recommendation — it must name the highest-draw server and suggest a specific watt cap value (e.g., "Cap Server_X to 140W") with estimated CO2 savings.
The other two recommendations can address workload scheduling, cooling, or idle server shutdown.
Respond ONLY with a valid JSON array, no markdown, no extra text. Format:
[
  {{"title": "short action title", "detail": "1-2 sentence explanation with specific watt cap or number", "saving": "estimated monthly CO2 saving in kg"}},
  {{"title": "short action title", "detail": "1-2 sentence explanation", "saving": "estimated monthly CO2 saving in kg"}},
  {{"title": "short action title", "detail": "1-2 sentence explanation", "saving": "estimated monthly CO2 saving in kg"}}
]"""
    text = chat(prompt).strip()
    text = text.replace("```json", "").replace("```", "").strip()
    try:
        return json.loads(text)
    except:
        return []

def explain_anomaly(device: dict) -> str:
    prompt = f"""You are an AI assistant for a data center carbon footprint dashboard in Bengaluru, India.

Device current reading:
{json.dumps(device, indent=2)}

Analyze this server's current power consumption and carbon output.
Explain in 2-3 sentences:
- Whether this is normal, concerning, or efficient
- What might be causing this power level
- One specific actionable recommendation for this server

Be specific with numbers. Keep it concise."""

    return chat(prompt)

def generate_report(readings: list, summary: dict) -> str:
    prompt = f"""You are an AI assistant for a data center carbon footprint dashboard in Bengaluru, India.

Device readings:
{json.dumps(readings, indent=2)}

Summary:
{json.dumps(summary, indent=2)}

Write a concise daily carbon report in 3 short paragraphs:
1. Today's overview with key numbers
2. Main issues and devices needing attention
3. Top recommended actions and potential savings

Be specific with numbers. Professional but clear tone."""
    return chat(prompt)