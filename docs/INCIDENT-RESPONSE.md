# When something leaked or was broken into

For both owners and both sessions. This file is public, so it holds the steps only. What happened, to whom and how is written privately, never in an issue, a pull request, a commit or `PROJECT.txt`. There write only: "confidential task, ask the owners".

Whoever notices it tells both owners at once, by phone or message, without the key itself.

| | Step | Who |
| --- | --- | --- |
| 1 | **Find the source and the extent.** What leaked, since when, where it can be read: files, history, logs of Actions, artifacts, issues, the live site, chats, mail. Note the times. | Session |
| 2 | **Stop it.** See the table below. Do not wait for the full picture. | Owner, session |
| 3 | **Cancel and replace every key that was visible**, even for a minute. Deleting it from the code is not enough: copies stay in the history, in forks and in caches. | The owner of that account |
| 4 | **Was it used?** Look at the usage and sign-in pages of the service, and ask the shop about requests to its file. Keep what you find. | Owner |
| 5 | **Repair the cause**, with a test that fails without the repair. The text of the pull request does not describe the weakness until it is live. | Session |
| 6 | **Write it down privately**: times, extent, what was done, what is not known. | Owner |
| 7 | **Who must be told?** A shop whose key or data leaked: the same day. People whose details leaked: a lawyer decides, also about the Privacy Protection Authority, whose rules on serious incidents can require a report without delay. | Both owners |
| 8 | **Prevent the next one**: an automatic check, fewer permissions, or less data kept. Look at this page again after two weeks. | Session |

## Stopping it

| What | How to stop it | New key |
| --- | --- | --- |
| A shop's product link | Delete the secret `FEED_<SHOP>` and turn the shop off in `data/retailers.json` | The shop makes a new link. Only that shop's secret changes |
| The key of the language model | Turn the assistant off at `/admin/`, then disable the key in the console of Anthropic | New key in Railway, and in the GitHub secret if the trial uses it |
| The password of `/admin/` | Change `EZPC_ADMIN_PASSWORD` in Railway. It restarts by itself | At least 16 random characters |
| A GitHub account or token | End all sessions, cancel tokens and apps, look at the security log | Password and two-factor sign-in |
| The mailbox | End all sessions, look at forwarding rules and connected apps | Password and two-factor sign-in |
| The domain or its DNS | Lock it at the registrar, compare the records | Password and two-factor sign-in |
| The live site shows something wrong | Revert through a pull request. In an emergency an owner turns Pages off under Settings > Pages | |
| The price job publishes something wrong | Set the variable `EZPC_PRICES_ENABLED` to `false` | |

A key in the history: first replace it, then decide together whether to rewrite the history. That breaks every open branch of both sessions, and GitHub has to be asked to clear its caches and old pull requests.

A practice run once every half a year: replace one shop's key from start to end and note how long it took.
