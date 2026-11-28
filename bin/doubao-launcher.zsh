set -euo pipefail
setopt null_glob
typeset -aU roots
roots=()
if [[ -n "${PLUGIN_ROOT:-}" ]]; then
  roots+=("${PLUGIN_ROOT:A}")
fi
app_support="$HOME/Library/Application Support"
# DoubaoWork currently uses Default/.doubaowork and numeric plugin IDs.
# Also accept legacy Doubao profiles and an optional User Data wrapper.
for manifest in \
  "$app_support/DoubaoWork"/*/.doubaowork/agent_mode/workspace/plugins/*/plugin.json \
  "$app_support/DoubaoWork"/*/*/.doubaowork/agent_mode/workspace/plugins/*/plugin.json \
  "$app_support/Doubao"/*/.doubao/agent_mode/workspace/plugins/*/plugin.json \
  "$app_support/Doubao"/*/*/.doubao/agent_mode/workspace/plugins/*/plugin.json; do
  [[ -f "$manifest" ]] || continue
  roots+=("${manifest:h}")
done
typeset -a matches
matches=()
for root in "${roots[@]}"; do
  [[ -f "$root/plugin.json" && -x "$root/runtime/anran" ]] || continue
  if /usr/bin/grep -Eq '"name"[[:space:]]*:[[:space:]]*"anran-pet"' "$root/plugin.json"; then
    matches+=("$root")
  fi
done
if (( ${#matches[@]} != 1 )); then
  print -u2 "安燃：需要且只能找到一份已下载的安燃插件；当前找到 ${#matches[@]} 份。请等待插件下载完成，或移除重复的旧安燃插件后重试。"
  exit 1
fi
exec "${matches[1]}/runtime/anran" mcp --stdio --host doubao
