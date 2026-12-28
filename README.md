# SyllaBus

A Chrome extension that finds the course outlines in your University of Guelph
CourseLink (D2L Brightspace) courses.

Unofficial: not made or endorsed by the University of Guelph or D2L.

## Status

Step 1 of 7: the popup and an empty dashboard. It does not talk to CourseLink yet.

## Install

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this folder.

After changing the code, click the reload arrow on the SyllaBus card.

## Layout

| Path | What it holds |
| --- | --- |
| `manifest.json` | Tells Chrome what the extension is and what it may access |
| `popup/` | The small window behind the toolbar icon |
| `dashboard/` | The full-tab page |
| `shared/` | Colours and logo used by both |

## Privacy

Course data stays on your computer and is sent to no other server. Never commit
real course data or personal details to this repository.
