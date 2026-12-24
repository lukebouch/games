---
name: deploy
description: Trigger this whenever the user asks to deploy.
---

The user asking to deploy is the go-ahead to restart the live server, including while people are playing. The script restarts it only if the change needs that. Deploy straight away: the script is the whole job, with no tests and no check for who is playing.

1. Run [`scripts/deploy.sh`](../../../scripts/deploy.sh) with a 10 minute timeout. It finds the main checkout itself, so it works from any worktree. Done when it exits.
2. Report by exit code. If it stashed anything, at any exit code, also list the files and the command that restores them, and leave them stashed:
   - **0**: the commit that is live, whether only the page changed or the server was replaced, and any warning it printed.
   - **1**: nothing was deployed and the old server is untouched. Give the reason. Leave branches and commits as they are: what to do with them is the user's decision.
   - **2**: the new version failed to start, or the server didn't take the new page. Give the cause from what it printed, and whether the previous version is back.
   - **Anything else, or a timeout**: run `docker ps -a --filter name=games-game` and report what is actually running.
