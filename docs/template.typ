#let figure-placeholder(caption, path-hint) = {
  figure(
    kind: image,
    box(
      width: 100%,
      inset: 16pt,
      stroke: (paint: black, thickness: 0.6pt, dash: "dashed"),
      align(center)[
        #text(size: 9.5pt, weight: "bold")[Figure Placeholder]
        #v(3pt)
        #text(size: 9pt)[Place asset in #raw(path-hint)]
      ],
    ),
    caption: caption,
  )
}

#let report(
  title: "",
  subtitle: "",
  course: "",
  group: "",
  members: (),
  repo: "",
  body,
) = {
  set document(title: title, author: members.map(m => m.name))

  set page(
    paper: "a4",
    margin: (x: 2.5cm, y: 2.5cm),
  )

  set text(
    font: ("New Computer Modern", "Latin Modern Roman"),
    size: 10.5pt,
    fill: black,
    lang: "en",
  )

  set par(
    justify: true,
    leading: 0.6em,
    spacing: 0.85em,
  )

  show raw: set text(
    font: ("Latin Modern Mono", "DejaVu Sans Mono"),
    size: 9pt,
    fill: black,
  )
  show raw.where(block: true): block.with(
    width: 100%,
    inset: 8pt,
    stroke: (left: 0.8pt + black),
  )

  show link: underline
  show link: set text(fill: black)

  set table(
    stroke: (_, y) => if y == 0 { (bottom: 0.5pt + black) } else { none },
    inset: (x: 7pt, y: 5.5pt),
    fill: none,
  )
  show table: set par(justify: false)
  show table: set text(size: 9.5pt)
  show table.cell.where(y: 0): set text(weight: "bold")
  show table: it => block(stroke: (top: 0.9pt + black, bottom: 0.9pt + black), it)

  // Cover page
  page(header: none, footer: none)[
    #v(2fr)
    #align(center)[
      #text(size: 12pt)[#course]
      #v(0.9cm)
      #text(size: 28pt, weight: "bold")[#title]
      #v(0.3cm)
      #text(size: 13pt)[#subtitle]
      #v(1.1cm)
      #line(length: 45%, stroke: 0.6pt + black)
      #v(1.1cm)
      #text(size: 11.5pt, weight: "bold")[Group #group]
      #v(0.5cm)
      #block(width: 72%)[
        #table(
          columns: (1fr, auto),
          align: (left, right),
          [Name], [Student ID],
          ..members.map(m => (m.name, m.id)).flatten(),
        )
      ]
    ]
    #v(2fr)
    #align(center)[
      #set text(size: 10pt)
      Repository: #link(repo)[#repo]
    ]
    #v(1fr)
  ]

  // Content pages
  counter(page).update(1)
  set page(
    header: context {
      if counter(page).get().first() > 0 {
        set text(size: 9pt, fill: black)
        grid(
          columns: (1fr, 1fr),
          align(left)[#title — #group],
          align(right)[#course],
        )
        v(-4pt)
        line(length: 100%, stroke: 0.4pt + black)
      }
    },
    footer: context {
      set text(size: 9pt, fill: black)
      align(center)[#counter(page).display("1")]
    },
  )

  set heading(numbering: "1.1")
  show heading.where(level: 1): it => {
    v(0.7em)
    text(size: 14pt, weight: "bold", fill: black, it)
    v(0.25em)
  }
  show heading.where(level: 2): it => {
    v(0.5em)
    text(size: 11.5pt, weight: "bold", fill: black, it)
    v(0.15em)
  }
  show heading.where(level: 3): it => {
    v(0.35em)
    text(size: 10.5pt, weight: "bold", fill: black, it)
  }

  body
}
