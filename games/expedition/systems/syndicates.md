# Syndicates: Great Works + Grand Exhibition  (owner: /pitch)
Offline. Members are simulated players running the real rules; no server.
Built in four parts: P7a member AI, P7b syndicate + Great Works, P7c Grand
Exhibition, P7d co-op fights + friend codes.

## Rules
- **Members:** each has a name, a charter and a personality: thrift,
  boldness, generosity and focus (0–1). Each also keeps a favour score toward
  you and every other member (−10…+10).
  - **Same rules:** a member runs a full settlement on the same pure `step()`,
    in a Web Worker, and plays through the same actions as you.
  - **Hand:** a utility AI scores the possible actions (assign, build,
    upgrade, ship, stance, found, road, expedition), weighted by personality.
    It acts every 4–12s and takes a 20–60s break now and then.
  - **Time:** members advance only while you play, from a fixed seed, and are
    saved in your save. On screen they tick at full rate; off screen, at 1 Hz.
- **Your syndicate:** you plus 4 members (P7a ships 1 ally). A needs board shows
  each member's top need ("20 timber"). Ship a cart to a member's hall to fill
  it: favour +1 per 10 units. Members fill your needs in turn, more often the
  higher their favour and generosity.
- **Great Works:** three works, each in 4 stages built from mixed cargo:
  - **Span:** stage 1 is 60 timber, 40 stone, 20 tools. Finished: carts are
    20% faster everywhere.
  - **Lighthouse:** finished, ships carry 10 more and expeditions go 1 leg
    further.
  - **Observatory:** finished, Spy foresight shows one more order (and it
    hints at space).
  - Later stages ×1.5 each. Any member can contribute. A finished work also
    gives every member its relic (a look).
- **Grand Exhibition (P7c):** two rival syndicates (3 members each, ticking at
  1 Hz) build their own works and trade with the same cultures, so their carts
  cut your prices too.
  - **Season:** 60 min of play. Score = stages × 10 + distinct cargo types
    given × 2 + culture favour (all drift stages) × 1.
  - **Ranks:** carved in the Grand Hall. Rewards are looks and relic dust
    (12/6/3). Nothing is ever lost.
  - **Rivals:** you can ship to their members (Trade) or Spy on a rival
    syndicate (its next stage and needs).
- **P7d:**
  - An ally lends squads to a board fight and commands them itself.
  - An imported ledger code becomes a member: their settlement as a snapshot,
    with an AI hand whose personality comes from their stats.

## UI  (owner: /style)
- **The gallery grows:** swipe sideways from the region to walk the gallery.
- **Syndicate hall:** member plinths in a row, each a live miniature with its
  name carved. The needs board is slate tablets hung from a beam with chalk
  needs. The Works plinth stands in the centre, where scaffolding rises stage
  by stage.
- **Note-stones:** small carved stones that surface on a member's rim ("WREN
  SENT 20 TIMBER") and sink after 30s.
- **Rival halls:** seen through arches, with banners in their colours.
- **Grand Hall:** the gallery's far end has a dais with three plaques. At
  season's end a brass bell rings, the camera cranes up, and the ranks are
  chiselled.

## State
`syndicate{members[{id,name,charter,traits,favour{},state,seed}],
works[{kind,stage,given{}}], needs[]}`, `exhibition{season,t,rivals[],ranks[]}`.

## Out of scope
Live human play, chat, buying anything, members that can raid or take from you.
