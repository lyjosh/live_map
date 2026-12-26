# Apex Drive

Apex Drive is a standalone Expo dashboard for mounted phones and tablets. The first launch opens an offline San Francisco demonstration with an illustrated map, sample trip and weather, and a silent media preview. Switch to **Live** for foreground GPS, live map tiles and local weather.

## Start here

Use Node.js 22.18 or newer and pnpm. On Windows, Android builds require Android Studio, an SDK, and an emulator or USB-connected device. Local iOS builds require macOS and Xcode.

```sh
pnpm install
pnpm web
```

For a native development build, run the command for your platform. MapLibre includes custom native code and needs the development client.

```sh
pnpm android
pnpm ios
pnpm start
```

`pnpm build:web` exports static files to `dist/`. Serve the directory over localhost or HTTPS for browser geolocation. The browser preview uses local storage. Native builds persist preferences and destinations in SQLite.

## Live configuration

Copy `.env.example` to `.env`. The live map defaults to [OpenFreeMap](https://openfreemap.org/) and the weather adapter uses [Open-Meteo](https://open-meteo.com/). Review provider terms and attribution before deployment.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_MAP_STYLE` | Light MapLibre style JSON |
| `EXPO_PUBLIC_MAP_STYLE_DARK` | Dark MapLibre style JSON |
| `EXPO_PUBLIC_GEOCODER_URL` | Your authorized Nominatim-compatible endpoint |
| `EXPO_PUBLIC_ROUTER_URL` | Your authorized OSRM-compatible endpoint |
| `EXPO_PUBLIC_FORECAST_URL` | Forecast endpoint compatible with Open-Meteo |
| `EXPO_PUBLIC_US_ALERTS_URL` | U.S. alert endpoint compatible with [NWS](https://www.weather.gov/documentation/services-web-alerts) |

Search sends only submitted queries. Routing sends the current position and destination to the configured router. Forecast requests use a position rounded to two decimal places. Treat every Expo public variable as visible in the bundled app. Use a backend to protect provider credentials when required. The demo works offline. Live tiles, geocoding, routing, and fresh weather require network access. GPS trip measurements can continue when a location fix is available and the app remains foregrounded.

## Current release scope

- Portrait stacks the map, media, driving and weather widgets. Landscape positions them alongside the map. Settings cover appearance, accent, widgets, shortcuts, units, map style, voice language, orientation and keep-awake preferences.
- The live route adapter supports destination search, route preview, spoken steps, ETA and rerouting. Live guidance requires configured services; validate road, maneuver and arrival behavior on physical devices before public release.
- Live music opens the selected provider. The sample player animates progress silently. Spotify App Remote, MusicKit, Android media sessions, Siri and Android App Actions are future native integrations.
- The phone shortcut hands the number to the device dialer. Detailed weather includes hourly forecast, precipitation, visibility and U.S. National Weather Service alerts where coverage is available. Additional alert regions, posted limits, live traffic, offline map packs, background guidance and OBD-II are future work.
- The app labels GPS estimates separately from OEM telemetry. Use a mounted device and set destinations or change settings while parked.

## Verify and build

```sh
pnpm typecheck
pnpm test
pnpm build:web
```

The EAS profiles cover development clients, internal distribution, and production builds. Before release, configure the EAS project and signing, verify package identifiers, and complete the device and provider checks in [the implementation plan](docs/implementation-plan.md).

The demo cover in `assets/twilight.jpg` was created with built-in image generation. Its prompt asked for an original square album cover showing a violet coastal city at dusk from a distant overlook, misty mountain silhouettes, a dark foreground, faint pink city lights, a soft coral sun, and subtle film grain. The artwork needed to read at thumbnail size and contain no text, frame, or logo.
