set -eu
npm ci --no-audit --no-fund --ignore-scripts --omit=optional
curl --fail --location --silent --show-error --retry 3 https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/657e078c94084481950a2d555a941481f715536b/LFM2.5-350M-Q4_K_M.gguf -o model.gguf
echo '7e6f72643caafc9a68256686638c4d7916f2cec76d1df478d4c3ddcd95a6aed4  model.gguf' | sha256sum -c -
