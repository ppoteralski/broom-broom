# Tesla Browser Capability Findings

Wyniki uruchomienia `Tesla Browser Capability Explorer` (`index.html` w tym repo) bezpośrednio w przeglądarce Tesli — in-car web view.

- **Data:** 2026-08-04, ~16:54
- **UA:** `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)` — Chromium/WebKit-based embedded browser
- **Środowisko:** online, viewport 1183x921, sieć 4g (downlink ~1.25 Mb/s, rtt ~150ms)

## Cel

Repo `broom-broom` ma zbudować stronkę emulującą dźwięk silnika ("broom broom"), który zmienia się w zależności od jazdy. Ten dokument mówi, które API w Tesla browser da się użyć jako źródło sygnału jazdy (prędkość/przyspieszenie), a które są martwe.

## Sensor-by-sensor

| Sensor / API | Status | Notatki |
|---|---|---|
| **Geolocation** | 🟢 działa | Zwraca realne `latitude`/`longitude`/`accuracy` + pola `speed`, `heading`. **Jedyne wiarygodne źródło prędkości.** |
| **DeviceMotion** | 🟢 (event fires) ale dane martwe | `acceleration`, `accelerationIncludingGravity`, `rotationRate` — wszystko zera mimo że event się odpala. Permissions API mówi `accelerometer: granted`, ale realnych danych brak. **Nie nadaje się do napędzania dźwięku silnika.** |
| **DeviceOrientation** | 🟢 (event fires) ale dane martwe | `alpha`/`beta`/`gamma`/`absolute` — wszystko `null`. Podobnie jak DeviceMotion — API obecne, dane nieużywalne. |
| **Permissions API** | 🟢 działa | `camera`: denied, `microphone`: denied (oczekiwane, nieużywane), `accelerometer`/`gyroscope`: granted (ale patrz wyżej — dane i tak martwe), `notifications`: denied, `geolocation`: granted. |
| **Battery API** | 🟢 działa | Zwraca `charging`/`level`/`chargingTime`/`dischargingTime` — to syntetyczny obiekt baterii przeglądarki, nie bateria pojazdu. |
| **Network Information API** | 🟢 działa | `effectiveType: 4g`, `downlink: ~1.25`, `rtt: ~150`, `saveData: false`. Przydatne tylko gdyby dźwięk/dane ładowały się online — niepotrzebne do lokalnego syntezatora dźwięku. |
| **Media Devices** | 🟢 działa | `enumerateDevices()` zwraca audioinput/audiooutput bez `label` (brak permission) — spójne z mic denied. |
| **Storage Estimate** | 🟢 działa | `quota`/`usage` dostępne — przydatne gdyby trzeba było cache'ować sample'y dźwięku. |
| **Gamepad API** | 🟡 supported, brak podłączonego | Nieistotne dla tego projektu. |
| **Clipboard API** | 🟡 supported (wymaga user gesture) | Nieistotne. |
| **Wake Lock API** | 🟡 supported (nie requestowane domyślnie) | **Warto rozważyć** — trzymanie ekranu aktywnego podczas jazdy z odtwarzanym dźwiękiem. |

## Event Monitor

Tap na ekranie generuje pełny syntetyczny łańcuch eventów (typowy dla Chromium touch-to-mouse synthesis):

```
touchstart → pointerdown → click → mousedown → mousemove → mouseup → touchend
```

Brak specjalnej obsługi potrzebnej dla UI — standardowe touch/click listenery wystarczą.

## Runtime API Discovery

Sekcja 3 (skan `window.*`) nie znalazła żadnych proprietary Tesla API do prędkości/RPM pojazdu — tylko standardowe Web API constructors (WebGL, SVG, Navigation API, Geolocation ctors itd.). Potwierdza to, że **Geolocation to jedyny realny sygnał prędkości dostępny z poziomu web layer** w tej przeglądarce.

## Wniosek dla feature "broom broom"

Napędzaj pitch/volume dźwięku silnika przez `navigator.geolocation.watchPosition()` i pole `coords.speed` (m/s) — nie przez DeviceMotion/DeviceOrientation, które w tej przeglądarce nie zwracają realnych danych mimo że API jest "supported" i permission jest "granted". Prędkość z GPS aktualizuje się rzadziej niż akcelerometr więc dla płynności dźwięku trzeba interpolować/smoothować wartość między odczytami (np. exponential smoothing) zamiast używać jej surowo.
