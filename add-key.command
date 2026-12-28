#!/bin/zsh
# Copy an API key, then run this. It saves the key from your clipboard without showing it.
umask 077
k="$(pbpaste | tr -d '[:space:]')"; f=~/.reel-voice.env
case "$k" in
  sk-ant-*) n=ANTHROPIC_API_KEY; label=Claude;;
  AIza*|AQ.*) n=GEMINI_API_KEY; label=Gemini;;
  *) echo "The clipboard doesn't hold a Claude or Gemini key. Copy the key, then run this again."; exit 1;;
esac
[ ${#k} -ge 30 ] || { echo "That key looks cut off. Copy all of it, then run this again."; exit 1; }
{ [ -f $f ] && grep -v "^$n=" $f; printf '%s=%s\n' $n "$k"; } > $f.new && mv $f.new $f && echo "$label key saved."
