# Glossary

Use these terms in code, tests and documents.

- **Room:** a disposable place where participants share screens and webcams. It
  expires some time after it becomes empty, or if nobody joins, and closes when it reaches its
  maximum duration, even with people inside.
- **Room code:** the long random identifier of a room, carried by its link. Knowing
  it is enough to join.
- **Group password:** the single password, shared by the group of friends, required
  to create a room. It is not needed to join one.
- **Room password:** an optional password that who creates a room chooses for it. Joining then
  requires it, besides the link. A room that has one is **locked**.
- **Participant:** someone connected to a room. All participants have the same
  powers; there is no owner.
- **Seat:** the secret that a browser tab keeps so that it is the same participant after
  a reload. The server turns it into the identity that the others see.
- **Nickname:** the name a participant types when joining. It may be repeated within
  a room and does not identify a person.
- **Screen share:** the live video of a participant's screen, window or tab, with
  its audio when available. It is not the webcam.
- **Stage:** the large area of the room that highlights a stream. Each participant
  has their own; it is not synchronized.
- **Floating window:** the small window of the browser that shows one stream over the other
  programs. The interface calls it "picture-in-picture", the name that people know.
- **Thumbnail:** the small version of a stream that is not on the stage.
