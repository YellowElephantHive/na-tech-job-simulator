#!/bin/zsh
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd -- "$(dirname -- "$0")"
echo 'Open http://127.0.0.1:4180 in your browser. Keep this window open while using the simulator.'
npm run local
printf '\nPress Return to close this window. '
read
