"""
Connectivity test for the Azure AI Foundry endpoint (model: gpt-5.6-luna).

Run:     python azure_api_test.py
Requires: pip install openai
"""

import os
import sys


ENDPOINT = "https://azure-paid-model-resource.services.ai.azure.com/openai/v1"

API_KEY = os.getenv("AZURE_API_KEY", "").strip()

MODEL = "gpt-5.6-luna"


def main() -> int:
    if not API_KEY:
        print("AZURE_API_KEY is not set; skipping Azure connectivity test.", file=sys.stderr)
        return 1
    from openai import OpenAI
    client = OpenAI(base_url=ENDPOINT, api_key=API_KEY)

    response = client.responses.create(
        model=MODEL,
        input="What is the capital of France? Answer in one word.",
    )

    print(f"answer: {response.output_text}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
