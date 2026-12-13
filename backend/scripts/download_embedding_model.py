"""
Download the sentence-transformers model once, at install/build time.

    python scripts/download_embedding_model.py models/all-MiniLM-L6-v2

Then set EMBEDDING_MODEL_PATH=models/all-MiniLM-L6-v2 (and optionally
HF_HUB_OFFLINE=1) so the server loads it from disk instead of the network.
"""

import sys
from pathlib import Path

from sentence_transformers import SentenceTransformer

MODEL_NAME = "all-MiniLM-L6-v2"


def main():
    target = Path(sys.argv[1] if len(sys.argv) > 1 else f"models/{MODEL_NAME}")
    target.parent.mkdir(parents=True, exist_ok=True)
    SentenceTransformer(MODEL_NAME).save(str(target))
    print(f"Saved {MODEL_NAME} to {target.resolve()}")
    print(f"Set EMBEDDING_MODEL_PATH={target}")


if __name__ == "__main__":
    main()
