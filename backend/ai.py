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
        return "The system is currently busy. Please try again shortly."


# -----------------------------------------
# ASK AI (User Questions)
# -----------------------------------------

def ask_ai(question: str, readings: list, summary: dict, region: dict) -> str:

    prompt = f"""
You are an AI assistant for a data center carbon footprint dashboard.

Carbon emissions depend on the selected regional emission factor.

Selected Region:
{json.dumps(region, indent=2)}

Current Device Readings:
{json.dumps(readings, indent=2)}

System Summary:
{json.dumps(summary, indent=2)}

User Question:
{question}

Respond in a clear and simple way using this style:

Answer:
Give a short explanation in 2 to 3 sentences.

Guidelines:

- Use simple language
- Mention important numbers
- Reference the selected region when relevant
- Keep the answer easy to understand
- Avoid technical jargon
"""

    return chat(prompt)


# -----------------------------------------
# RECOMMENDATIONS
# -----------------------------------------

def get_recommendations(readings: list, summary: dict, region: dict) -> list:

    prompt = f"""
You are an AI assistant for optimizing energy usage and reducing carbon emissions in a data center.

Carbon emissions are calculated using the selected regional emission factor.

Selected Region:
{json.dumps(region, indent=2)}

Device Readings:
{json.dumps(readings, indent=2)}

System Summary:
{json.dumps(summary, indent=2)}

Generate exactly 3 practical recommendations to reduce carbon emissions.

Requirements:

- At least ONE recommendation must be a power capping action
- Identify the highest-CO₂ server using summary fields worst_device / worst_co2_kg_per_hr (and worst_watts on that server)
- Suggest a specific watt cap value
- Estimate CO2 savings
- Keep actions realistic and operational

Output must be:

A valid JSON array only.
No extra text.

Format:

[
  {{
    "title": "Short action title",
    "detail": "Clear explanation with numbers",
    "saving": "Estimated monthly CO2 saving in kg"
  }},
  {{
    "title": "Short action title",
    "detail": "Clear explanation",
    "saving": "Estimated monthly CO2 saving in kg"
  }},
  {{
    "title": "Short action title",
    "detail": "Clear explanation",
    "saving": "Estimated monthly CO2 saving in kg"
  }}
]
"""

    text = chat(prompt).strip()

    text = text.replace("```json", "").replace("```", "").strip()

    try:
        return json.loads(text)
    except:
        return []


# -----------------------------------------
# EXPLAIN ANOMALY
# -----------------------------------------

def explain_anomaly(device: dict, region: dict) -> str:

    prompt = f"""
You are an AI assistant for monitoring data center power and carbon intensity.

Carbon emissions depend on the selected regional emission factor. Each device reading includes co2_kg (kg CO₂ per hour at current draw).

Selected Region:
{json.dumps(region, indent=2)}

Device Reading:
{json.dumps(device, indent=2)}

Explain the server status using this structure:

Status:
Say whether the power and CO₂ intensity look normal, high, or efficient.

Possible Cause:
Explain what might be causing this power / emissions level.

Recommended Action:
Suggest one simple improvement.

Guidelines:

- Use short sentences
- Use simple words
- Mention numbers when helpful
- Keep the explanation clear and professional
"""

    return chat(prompt)


# -----------------------------------------
# DAILY REPORT
# -----------------------------------------

def generate_report(readings: list, summary: dict, region: dict) -> str:

    prompt = f"""
You are an AI assistant generating a daily carbon and sustainability report for a data center.

Carbon emissions are calculated using a region-specific emission factor.

Selected Region:
{json.dumps(region, indent=2)}

Device Readings:
{json.dumps(readings, indent=2)}

System Summary:
{json.dumps(summary, indent=2)}

Write a clear, professional, and easy-to-read daily report using the exact structure below.

--- DAILY CARBON REPORT ---

Region:
State the selected region and its emission factor in one sentence.

System Overview:
Summarize:

- total energy usage
- total carbon emissions
- overall system performance

Key Observations:

List 2 to 3 important findings such as:

- highest CO₂-emitting server (use worst_device, worst_co2_kg_per_hr from summary)
- unusual power or emissions vs peers
- threshold alerts
- efficiency concerns

Environmental Impact:

Explain in simple terms:

- how the selected region affects carbon emissions
- sustainability performance

Recommended Actions:

Provide 2 to 3 practical steps to:

- reduce energy usage
- reduce carbon emissions
- improve efficiency

Guidelines:

- Use short sentences
- Use bullet points where helpful
- Highlight important numbers
- Keep the language simple
- Make the report easy for non-technical users to understand
- Maintain a professional tone
"""

    return chat(prompt)