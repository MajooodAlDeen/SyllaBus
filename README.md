# SyllaBus

A Chrome extension that finds the course outlines in your University of Guelph
CourseLink (D2L Brightspace) courses.

Unofficial: not made or endorsed by the University of Guelph or D2L.

## Status

The dashboard groups courses by semester, keeps resource sites apart, and gives
shows in a table whether each outline was found. **Found** opens it. When it cannot tell which item is the
outline, you choose it and the choice is remembered. Downloading is not built yet.

Log in to CourseLink in the same Chrome profile first. SyllaBus uses that login
and never sees your password.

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
| `schools/` | One settings file per school |
| `platforms/` | Code for a learning system (D2L Brightspace) |
| `core/` | Logic that depends on neither |

The **Copy structure report** button on the dashboard copies the field names and
types of CourseLink's responses, without their values, for debugging.

## Privacy

Course data stays on your computer and is sent to no other server. Never commit
real course data or personal details to this repository.
