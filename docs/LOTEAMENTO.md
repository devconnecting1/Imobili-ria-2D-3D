# Land development maps (`/loteamento`)

A page that shows one development twice: as a line drawing (before) and as a
coloured top view (after). "Download picture" saves what is on screen as a PNG,
upright, to send on a phone.

The drawing is for a long, narrow development: the public road at one end, one
access street along one side, parking and shops, a gatehouse, a deck and two
sand courts, one row of numbered lots and a square at the far end. It is an
illustration, not to scale: lengths are shortened so the whole land fits.

On a wide screen the road is on the left; on a tall one it is at the bottom.

## Someone's own project

The code holds only a made-up example. A real project goes in the address,
after `#`, which the browser never sends to the server. Do not add a client's
data to the repository.

```
/loteamento#nome=...&local=...&entrada=...&lotes=28&frente=10&prof=25&guarita=100&area=16000
```

| Key | Meaning |
| --- | --- |
| `nome` | name of the development; without it the example is shown |
| `local` | place |
| `entrada` | the public road at the entrance |
| `lotes` | how many lots, numbered from 01 (1 to 100) |
| `frente`, `prof` | lot width and depth in metres |
| `guarita` | metres from the road to the gatehouse |
| `area` | total land area in square metres |

Another layout needs its own drawing next to this one.
