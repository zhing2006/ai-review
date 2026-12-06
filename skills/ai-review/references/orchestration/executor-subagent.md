# Generic backend: native SubAgents

Select this backend only after the Cindy and Orca probes miss. Spawn actual SubAgents through the host's native facility (for example `spawn_agent`, an Agent tool or a subagent extension). A second section written by the lead is not a SubAgent.

1. Claim ready jobs up to the host's free slots. Use one worker for both lite lenses and independent workers for concurrent standard/adversarial lenses. Set a read-only reviewer role where available. Supply only the task, relevant evidence and executor prompt; avoid sharing the lead's suspected conclusion.
2. Bind the returned agent handle and job ticket. If the host separates creation and messaging, send the full spec after binding. Require the complete response in the final message. The SubAgent reviews its packet directly. The lead owns any external CLI job and runs it in a durable session.
3. Wait for whichever worker completes first. Record its response using the same ticket; fill the freed slot. Resume/follow up by the recorded handle for retries or confirmations. Read already delivered output before creating a replacement.
4. Record exhausted, denied or malformed jobs according to the shared retry contract. Release only the agents allocated by this run. If native spawning is unavailable, report the capability gap and obtain a decision on a different execution mode.
