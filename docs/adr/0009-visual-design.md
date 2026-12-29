# 9. Use the "Sofá" design with colors based on Omni

- Status: Accepted
- Date: 2026-12-27

## Context

The screens from issue #5 on need one visual direction. Three navigable prototypes were
compared (Cinema, Sofá and Canal), and then thirteen color schemes for the chosen one.
The prototypes were throwaway. Commit `7a3b79f` keeps the final round: Sofá in nine color
schemes.

## Decision

- **Direction:** Sofá. Round shapes, one color per participant, and a six-seat sofa
  that shows how full a room is. The stage is on the left and the thumbnails are on
  the right; on phones they go below the stage.
- **Colors:** a dark theme based on the Omni editor theme. Borders and secondary text
  are lighter than in the original, for contrast.
- **Number keys:** each stream shows its number, and pressing it puts the stream on
  the stage. On phones the numbers are hidden.
- **Tokens:** CSS custom properties in `apps/web/src/ui/tokens.css`, named by purpose.
  Components use CSS Modules, which Vite supports without another dependency.
- **Fonts:** Baloo 2 and Nunito Sans, served by the app instead of Google Fonts, so
  that visitors' addresses are not sent to a third party.

- **Icons:** in the room, the controls are icons, drawn in `ui/Icon.tsx`. A tip shows the name
  and the key of each one, and screen readers say the name. Outside the room, where people
  read before they choose, the buttons keep their text.
- **Controls over the video:** those of the stage are over its picture, as in most video sites,
  and hide after three seconds. On a phone, the first touch only brings them back.
- **Invite:** with something on air, it is an icon alone in the bottom right corner.
- **Red ends something:** the screen button is green and the webcam one is neutral. Both turn
  red on air, when they stop it, and the one that leaves the room is always red.

## Consequences

- A unit test checks the contrast of the tokens of both themes against WCAG AA.
- The light theme (#18), "Lavanda", only replaces the values of the colors. The dark one stays the
  default, and a video on the full screen is dark in both. `index.html` applies the saved choice
  before the page is drawn.
- The sofa, the stage and the number keys are built by the issues of their screens.
