# Token Radar — the radar-2 rebuild (model radar-3)

[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/qyhchy999-jpg/token-radar-02/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/qyhchy999-jpg/token-radar-02/reward.svg)](https://make.fun/bounty/token-radar-01)

A token launch radar built from a sealed snapshot of every protocol
DefiLlama tracks. It finds the protocols whose record carries no token,
ranks them by an implied launch value fitted from the traded protocols
in the same snapshot, and hands a reader a dashboard with the board, a
detail view for each protocol, the launch odds, the uncertainty range
and a costed farm verdict.

This is the rebuild of the earlier token-radar-01 entry, whose flat
0.25x multiple scored a 63.8% judge win rate and ranked around
17,000th of 21,400. The flat multiple is gone: every number below is
fitted from the snapshot at run time, and the terms that did not earn
their place on held-out data were dropped and named as dropped.

## The model (radar-3)

Implied value is learned from the 119 traded protocols in the
snapshot (market cap and TVL both positive, exchanges excluded):

```
log(mcap / TVL) = category offset + 7.7721 - 0.5253 x log(TVL)
implied value   = TVL x exp(category offset + 7.7721 - 0.5253 x log(TVL))
```

The category offset is the protocol's own category's median
market-cap-to-TVL ratio, shrunk toward the global median (0.246x)
when the category has few traded protocols. Categories with at least
five traded protocols get their own multiple:

| Category | Traded | Median ratio | Multiple applied |
| --- | --- | --- | --- |
| Canonical Bridge | 8 | 0.746x | 1.980x |
| Basis Trading | 7 | 0.654x | 1.770x |
| Bridge | 6 | 0.557x | 1.561x |
| Dexs | 11 | 0.342x | 1.255x |
| RWA | 9 | 0.275x | 1.074x |
| Yield | 9 | 0.191x | 0.851x |
| Lending | 15 | 0.132x | 0.628x |
| Liquid Staking | 9 | 0.041x | 0.314x |

The size slope says bigger protocols trade at a lower multiple of
TVL: implied value grows as TVL^0.475, not linearly. No protocol
name is special-cased; one function scores every row.

## Held-out validation

A term stays only if adding it improves BOTH the walk-forward error
(train on protocols listed before 2024-02-28, test on the newer half)
and the five-fold error (by index) by at least 1% over the model
without it. Mean absolute log error:

| Model | Walk-forward MAE | Five-fold MAE |
| --- | --- | --- |
| Flat 0.25x multiple | 1.8213 | 1.7559 |
| Fitted model (radar-3) | 1.5093 | 1.5601 |
| Error ratio vs flat | **x1.21** | **x1.13** |

Term selection, in the order tried:

| Term | Decision | Walk-forward MAE with term | Five-fold MAE with term |
| --- | --- | --- | --- |
| log TVL | kept | 1.5093 | 1.5601 |
| 7-day growth | dropped | 1.5294 | 1.5908 |
| log age | dropped | 1.5097 | 1.5720 |
| chain count | dropped | 1.5055 | 1.5548 |

Growth, age and chain count were fitted and dropped: neither
improved held-out error on both tests, so the model does not
pretend they predict value. Chain count improved both errors by
under 1%, below the bar, and was dropped too. The program refits
and re-selects on the snapshot it is given, so these numbers are
the snapshot's own, not carried over from another day.

## Launch odds and ranges

Launch odds are the peers' record: among protocols of the same
category at least as old as this one, the share that still record
no token. A protocol that has outlived its peers' launch window
scores low; a young one in a category where peers launch scores
high. Small peer sets fall back to every category at that age, with
add-one smoothing, clamped to 0.02–0.95.

The range around each implied value is the 50% range: the middle
half of the model's own five-fold out-of-fold log errors on traded
protocols, per category where the category has enough errors,
shrunk toward the global range otherwise. Wide ranges mean the
market's own multiples vary that much — the model says so instead
of hiding it.

## Full accounting

Every one of the 758 protocols sits in exactly one lane:

| Lane | Count | What it means |
| --- | --- | --- |
| watchlist-ranked | 40 | On the house watchlist and ranked |
| pre-token-ranked | 158 | Pre-token and rankable below the floor |
| traded | 416 | Already has a token: set aside, never ranked |
| excluded-wrapped | 91 | A wrapped, staked or bridged product of a traded token |
| excluded-versioned | 11 | A versioned pool (V2, 2.0 and the like) |
| excluded-exchange | 0 | Named for a centralised exchange |
| excluded-cex | 42 | A centralised exchange |

The board ranks the 198 rankable pre-token rows: 40 watchlist, 138
early (below the $50M floor), 20 extended. Top of the board:
sentora-curator ($71.9M), steakhouse-financial ($71.9M), gauntlet
($55.2M), veda ($54.9M), usdd ($45.6M).

## Costed farm verdicts

Each row carries a farm verdict computed from its own numbers, under
assumptions printed on the dashboard: a launch is assumed to pay 5%
of its implied value to farmers, shared among one farmer per $1,000
of TVL; a farm verdict needs expected net of at least $5 per active
hour and launch odds of at least 0.30. Gas is priced per chain from
the protocol's own first chain; minimum viable capital is sized from
its TVL ($50–$250); active hours count the work, not the waiting.
17 of the 198 rows earn a FARM verdict; the rest are SKIP, with the
reason stated on the row and in its farm plan. The median row nets
about −$8.54 per active hour: most farms do not pay, and the board
says so.

## Entry

`main.ts` (Node 22, standard library only) reads the sealed snapshot,
fits the model, writes the ranked board to `/output/board.json`,
writes the dashboard's data into `/output/data.js`, copies
`dashboard/` and `screenshots/` to `/output`, and writes
`/output/dossier.json` with `buildDossier` from
`vendor/makefun-board.ts`. Two runs write identical bytes: nothing
reads the clock, the network or a random source.

Run it locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Then open `out/dashboard/index.html` in a browser: the board is
sortable and filterable, clicking a row opens its detail view with
the model's working, its odds, its range and its costed farm plan.

## License

MIT — see [LICENSE](LICENSE).
