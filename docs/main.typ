#import "template.typ": report

#show: report.with(
  title: "ambad",
  subtitle: "Embedded System Lab Final Project",
  course: "2110366 Embedded System Lab",
  group: "ruamjai",
  members: (
    (name: "Pasin Thanyakasikol", id: "6732025921"),
    (name: "Pitiwat Kittiwimonchai", id: "6732023621"),
    (name: "Kittichet Arayasujin", id: "6732005321"),
    (name: "Kittichon Chaonawig", id: "6731305421"),
  ),
  repo: "https://github.com/moomaideng/ambad",
)

#include "sections/01-overview.typ"
#include "sections/02-architecture.typ"
#include "sections/03-hardware.typ"
#include "sections/04-roles.typ"
