import argparse
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

def main():
    parser = argparse.ArgumentParser(description="Merge RAYSTRA-CORE LoRA weights into standalone model")
    parser.add_argument("--base-model", default="Qwen/Qwen2.5-3B-Instruct")
    parser.add_argument("--adapter-dir", default="training/output/raystra-core-v1-lora")
    parser.add_argument("--merged-dir", default="training/output/raystra-core-v1-merged")
    args = parser.parse_args()

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, use_fast=True)
    base = AutoModelForCausalLM.from_pretrained(args.base_model, torch_dtype=torch.float16, device_map="auto")
    merged = PeftModel.from_pretrained(base, args.adapter_dir).merge_and_unload()
    merged.save_pretrained(args.merged_dir, safe_serialization=True)
    tokenizer.save_pretrained(args.merged_dir)
    print(f"Merged standalone weights saved to {args.merged_dir}")
    print("Next: convert to GGUF via llama.cpp convert_hf_to_gguf.py, then run: ollama create raystra-core:v1 -f training/Modelfile.raystra")

if __name__ == "__main__":
    main()