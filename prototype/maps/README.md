# Optional maps

This folder holds optional maps that are loaded by the web game at startup.

- `index.json` lists map JSON files in load order.
- Each map file is a normal map JSON exported by the map editor, with a stable `id` and `name`.
- Optional maps appear in the “可选地图” group in the new-game map selector.
- The desktop build copies this folder into `web/maps/`, so the same files are used by web and desktop builds.

To add a map:

1. Save or export it from the map editor.
2. Put the JSON file in this folder.
3. Add its filename to `index.json`.
4. Reload the game. The map should appear under “可选地图”.

Example `index.json`:

```json
[
  "medium-depth.json",
  "deep-warehouse.json"
]
```

All maps are normalized, capacity-checked and validated when loaded.
