---
name: design-tools
description: Use before any design, UI, UX, motion, diagram or accessibility work on EZPC, to load the design tools and rules that both sessions share.
---

# Shared design tools

1. Run `node scripts/design-tools.mjs --check` in the repository. If a tool is missing, run it without `--check` (20 seconds in a cloud container, about 4 minutes on a Windows laptop; needs GitHub).
2. Read "Design" in `CLAUDE.md`. Those rules win over any advice of a tool.
3. Use the tool as a skill, for example `impeccable:impeccable`. If you installed it during this session it may not be listed yet: the check prints its folder, so read its `SKILL.md` there and follow it. The Playwright MCP tools appear only in a new session; until then use the Playwright of the repository.
4. Pick one tool that leads a task. Use others only for a second look, because they disagree on taste.

| Need | Tool |
| --- | --- |
| Critique, audit or polish of a page | `impeccable:impeccable` |
| A new page or section with its own character | `taste-skill:taste-skill`, `frontend-design:frontend-design` |
| Look up palettes, fonts, UX rules | `ui-ux-pro-max:ui-ux-pro-max` |
| Motion, gestures, small details | `emil:emil-design-eng`, `emil:improve-animations` |
| Review of interface code and accessibility | `web-design-guidelines:web-design-guidelines` |
| Architecture or a pull request as a diagram | `archify:archify`, `archify:archify-pr` |
| A diagram for a document | `diagram-design:diagram-design` |
| Open a page and check it | Playwright MCP, `browser_*` tools |

To move a tool to a newer version: read what changed at its source, change its `sha` (and `ref`) in `.claude-plugin/marketplace.json`, run the script, test it, and write the version in `PROJECT.txt`. For Playwright MCP the version is in `.claude/design-tools/playwright-mcp`, in both files.
