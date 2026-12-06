# Project Documentation

Final project report for **ambad** written in **Typst**.

## Structure

```text
docs/
├── main.typ                 # Report metadata and section includes
├── template.typ             # Page layout, cover page, tables, placeholders
├── sections/
│   ├── 01-overview.typ      # Project summary, requirements, team table, links
│   ├── 02-architecture.typ  # System diagram, data flow, message format
│   ├── 03-hardware.typ      # Components and pinout
│   ├── 04-roles.typ         # Individual contributions (1 page+ per member)
│   └── members/             # Edit your own file here
│       ├── pasin.typ
│       ├── pitiwat.typ
│       ├── kittichet.typ
│       └── kittichon.typ
└── assets/
    ├── diagrams/            # Architecture and flow diagrams
    └── images/              # Hardware photos and UI screenshots
```

## Build Commands

Run from the repository root:

```bash
mkdir -p docs/build
typst compile docs/main.typ docs/build/ambad-report.pdf
```

Watch and recompile automatically while editing:

```bash
typst watch docs/main.typ docs/build/ambad-report.pdf
```

## Editing Guide

1. Update student IDs and live app URL in `docs/main.typ` and `docs/sections/01-overview.typ`.
2. Edit only your own file in `docs/sections/members/` (target at least 1 full page per member).
3. Put images or diagrams in `docs/assets/images/` or `docs/assets/diagrams/`, then replace `figure-placeholder(...)` calls with `#figure(image("../assets/..."), caption: [...])`.
