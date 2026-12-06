# APEX-9 on Netlify

What is in here
- public/index.html  the game
- netlify/functions  the backend: judge (calls Claude), lb (leaderboard), start and submit (ranked run + 6 hour lock)
- dev.mjs            optional local test server (node dev.mjs), no keys needed

Deploy (Netlify CLI or Git, not plain file drop, so the functions get built)
1. Put this folder in a GitHub repo and import it in Netlify (build command empty, publish dir: public)
   or run:  npm i -g netlify-cli  then  netlify deploy --prod
2. In Netlify: Site configuration > Environment variables, add
   ANTHROPIC_API_KEY   your key from console.anthropic.com   (required, makes the judge work)
   APEX_SALT           any long random text                  (recommended, scrambles stored ids)
   Optional: ANTHROPIC_MODEL (default claude-haiku-5-5), JUDGE_PER_DAY (default 6000), JUDGE_PER_IP_HOUR (default 150)
3. Redeploy once after adding the variables.

Notes
- Leaderboard data lives in Netlify Blobs automatically, nothing to set up.
- No accounts: players pick a nickname. Nicknames are unique and tied to the device. The 6 hour lock is per device plus a per-network cap.
- The server rebuilds scores from the tier of each answer, checks timing and flight distance, and caps judge calls so a bad actor cannot run up your bill. It cannot stop someone from clearing their browser data to get a second entry.
- Cost: only answers that are not on the built-in lists call Claude.
