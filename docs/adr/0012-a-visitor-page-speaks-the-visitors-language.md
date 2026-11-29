---
status: accepted
---

# A visitor page speaks the visitor's language

ADR-0007 had the pages visitors meet - the introduction at `/`, the notices, the password page -
speak the Organization's language, with English beneath when that was another. It served the one
visitor it was written for, who scans a poster and reads only English. Everyone else read every
sentence twice, and the introduction, with its pictures, read as two pages pressed into one.

So a visitor page now speaks one language at a time:

- the one the visitor chose with `?lang=`, which the page keeps on its way back to `/`;
- else the first one their browser asks for (`Accept-Language`) that there is a dictionary for;
- else the Organization's.

Every page links to the same page in each other language, named in that language itself, with no
script. The answer varies with `Accept-Language`, and says so (`Vary`), and the introduction names
each language's address for search engines.

The visitor ADR-0007 worried about is still served: a browser set to English gets English at
once, and anyone else is one link away from it. The admin UI is unchanged: it speaks the
Organization's language only, for the people who work in it.

## Considered Options

- **Keep English beneath** - rejected. It doubles every page for every visitor to serve the few
  whose browser would have asked for English anyway.
- **Always the Organization's language, with a switch** - rejected. A visitor whose browser asks
  for English would land on a page they may not read, to find a switch in it.
- **Remember the choice in a cookie** - not now. `?lang=` carries it as far as the visitor goes
  from one page - back to `/` - and a cookie is one more thing a visitor page would set.
