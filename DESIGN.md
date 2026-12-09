# NYC Civic Suite — Design System (`DESIGN.md`)

Extracted from live inspection of `teenage.engineering` and `linear.app`, fused with `creative-dev` (`Lenis` + `GSAP` + `ScrollTrigger`) and `drevic-kit` typography.

## 1. Typography Scale
- **Display:** `Newsreader` (`-0.022em` tracking, `1.05` line-height, masked `.line-mask > .reveal-item` GSAP entrance).
- **Body:** `DM Sans` (`15px–16px`, `1.6` line-height).
- **Technical Specs / IDs / Metrics:** `JetBrains Mono` (`tabular-nums`, uppercase `10px–11px` eyebrows, `0.16em` tracking).

## 2. Borders, Grid Matrices & Elevation
- **Teenage Engineering Hairline Matrices:** `0px`-gap CSS grid cells (`border-top` on container, `border-right` + `border-bottom` on cells) for metrics and suite directories.
- **Linear Retina Hairlines & Tactile States:** `1px` borders (`0.5px` on `>=2dppx`), `0.16s ease-out` transitions, `:active { transform: scale(0.97) }` tactile button compression.
- **Cursor-Tracking Spotlight Cards:** `[data-spotlight]` tracks pointer `--spot-x` / `--spot-y` for a localized radial border/surface sheen on `(hover: hover) and (pointer: fine)`.

## 3. Kinetic Motion (`creative-dev`)
- **Lenis** inertial smooth scroll synced to `gsap.ticker`.
- **Masked Typography** (`[data-reveal-text] .line-mask > .reveal-item`, `yPercent: 115 -> 0`, `rotate: 2.5 -> 0`, `power4.out`).
- **Magnetic Primary CTAs** (`[data-magnetic]`, desktop pointer only).
- **Atmosphere:** Fixed `pointer-events: none` SVG `.film-grain` overlay (`opacity: 0.03`).
- **Safety:** Respects `prefers-reduced-motion: reduce` and guards hover/magnetic/spotlight effects behind `(hover: hover) and (pointer: fine)`.
