const recipes = [
  {
    "id": "rig-datasheet-pal",
    "kind": "rig",
    "name": "Datasheet Pal",
    "hw": "Bench · 8 GB RAM · 3.4 GB download",
    "gpu": "rig ram8",
    "engine": "Rig · llama.cpp + pypdf · cites pages",
    "repo": "https://huggingface.co/ggml-org/embeddinggemma-2-GGUF",
    "cmd": "llama-server -hf ggml-org/embeddinggemma-2-GGUF:Q8_0 --embeddings --no-mmproj --port 8081"
  },
  {
    "id": "rig-firmware-pal",
    "kind": "rig",
    "name": "Firmware Pal",
    "hw": "Bench · 16 GB RAM · 5.8 GB download",
    "gpu": "rig ram16",
    "engine": "Rig · llama.cpp + Aider + PlatformIO · ESP32",
    "repo": "https://huggingface.co/bartowski/MiMo-V2.6-Distill-Qwen-9B-GGUF",
    "cmd": "llama-server -hf bartowski/MiMo-V2.6-Distill-Qwen-9B-GGUF:Q4_K_M --no-mmproj -c 32768"
  },
  {
    "id": "rig-bench-eye",
    "kind": "rig",
    "name": "Bench Eye",
    "hw": "Bench · 16 GB RAM · 6.6 GB download",
    "gpu": "rig ram16",
    "engine": "Rig · llama.cpp vision · wiring check",
    "repo": "https://huggingface.co/unsloth/Qwen3.5-9B-GGUF",
    "cmd": "llama-server -hf unsloth/Qwen3.5-9B-GGUF:Q4_K_M"
  },
  {
    "id": "lfm3-1.7b",
    "name": "LFM3 · 1.7B",
    "hw": "Notes · 8 GB RAM · 1.1 GB download",
    "gpu": "ram8",
    "engine": "llama.cpp · MLX",
    "repo": "https://huggingface.co/LiquidAI/LFM3-1.7B-GGUF",
    "cmd": "llama-server -hf LiquidAI/LFM3-1.7B-GGUF:Q4_K_M"
  },
  {
    "id": "qwen3.5-4b",
    "name": "Qwen 3.5 · 4B",
    "hw": "All-rounder · 8 GB RAM · 3.4 GB download",
    "gpu": "ram8",
    "engine": "llama.cpp · MLX · text + images",
    "repo": "https://huggingface.co/ggml-org/Qwen3.5-4B-GGUF",
    "cmd": "llama-server -hf ggml-org/Qwen3.5-4B-GGUF:Q4_K_M"
  },
  {
    "id": "gemma4-e4b",
    "name": "Gemma 4 · E4B",
    "hw": "Vision · 16 GB RAM · 5.2 GB download",
    "gpu": "ram16",
    "engine": "llama.cpp · MLX · text + images",
    "repo": "https://huggingface.co/ggml-org/gemma-4-E4B-it-GGUF",
    "cmd": "llama-server -hf ggml-org/gemma-4-E4B-it-GGUF:Q4_0"
  },
  {
    "id": "muse-glimmer-1.5-30b",
    "name": "Muse Glimmer 1.5 · 30B",
    "hw": "Code · 32 GB RAM · 21 GB download",
    "gpu": "ram32",
    "engine": "llama.cpp · MLX · text + images",
    "repo": "https://huggingface.co/ggml-org/Muse-Glimmer-1.5-30B-GGUF",
    "cmd": "llama-server -hf ggml-org/Muse-Glimmer-1.5-30B-GGUF:Q4_K_M"
  },
  {
    "id": "inkling-2-mini",
    "name": "Inkling 2 Mini · 26B-A5B",
    "hw": "All-rounder · 32 GB RAM · 17 GB download",
    "gpu": "ram32",
    "engine": "llama.cpp · MLX · text + images",
    "repo": "https://huggingface.co/unsloth/Inkling-2-Mini-GGUF",
    "cmd": "llama-server -hf unsloth/Inkling-2-Mini-GGUF:UD-Q4_K_M"
  },
  {
    "id": "qwen4-35b-a3b",
    "name": "Qwen 4 · 35B-A3B",
    "hw": "Long jobs · 48 GB RAM · 36 GB download",
    "gpu": "ram48",
    "engine": "llama.cpp · MLX · text + images",
    "repo": "https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF",
    "cmd": "llama-server -hf unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_M"
  }
];
;
;
;
;
;
function element(tag,text,cls){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(cls)node.className=cls;
 return node;
}
function external(label,url){
 const link=element('a',label);
 link.href=url;link.target='_blank';link.rel='noopener noreferrer';
 return link;
}
