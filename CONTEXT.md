# Arc — domain language

Desktop widgets: a Tauri 2 host and React windows.

## Terms

| Term              | Meaning                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Widget**        | One frameless window (`widget-<id>`) with one React component                                                      |
| **Controller**    | Hidden window. The only one that opens, moves and closes windows; owns the tray, autostart and quit                |
| **Action**        | A request from any window to the controller, sent as an event (`core/actions.ts`)                                  |
| **Document**      | `settings`, `notes` or `tasks`: a JSON file that Rust owns. Windows read it, send patches and get change events    |
| **Workspace**     | The part of the settings about windows and look: visibility, positions, lock, keep on top, arrange, theme, surface |
| **Widget data**   | The part of the settings about content: cities, price rows, calendar mode, pomodoro lengths                        |
| **Theme**         | `dark` (default), `light` or `system`                                                                              |
| **Surface**       | What windows are made of: `solid`, `translucent` (blurred desktop) or `glass` (Liquid Glass, macOS 26 only)        |
| **Accent**        | `gold` (default, the Ahuryx colour), `mono`, `blue`, `green` or `rose`                                             |
| **Catalog**       | Titles and window heights of the widgets, without React (`core/widgetCatalog.ts`)                                  |
| **Live feed**     | Data that refreshes on a timer and knows when it is stale (`core/liveFeed.ts`): weather and prices                 |
| **Arrange**       | Stack the visible widgets in columns from the left and right edge of the main screen                               |
| **Auto-arrange**  | When on (default), every change of widgets, sides or gaps arranges again                                           |
| **Calendar mode** | Gregorian with English text, or Jalali (شمسی) with Persian text in Vazirmatn                                       |

## Rules

- Only the controller manages windows. Other windows send an action.
- Rust writes the files, one patch at a time, so two windows cannot overwrite
  each other. Never keep settings anywhere else.
- Stored data can be old, edited by hand or broken: read it through the
  `normalize` step of its store, which fills in defaults.
- Resetting the settings must never touch notes or tasks.
- Every window has only the permissions it needs (`src-tauri/capabilities/`),
  and a new data source must be added to the CSP in `src-tauri/tauri.conf.json`.
- Dates and time zones go through `lib/dates.ts`.
