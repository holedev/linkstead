---
status: accepted
---

# A System Administrator restores or purges a Deleted Link

ADR-0004 made deletion keep a Link's row, so its Link Code stayed taken for good. That left
Deleted Links nowhere to go. A System Administrator could find one only by typing its code; one
deleted by mistake could not come back; and a code a Unit wanted again - its own, for a new poster -
was retired for ever, together with Visits and a history nobody needed.

So a System Administrator now has the list of Deleted Links, and two things to do with each:

- **Restore** it to a Unit - its own, or another live one when its own was dissolved or the Link
  belongs elsewhere now. It comes back **switched off**. Visitors see the switched-off notice
  instead of the old Target, which was presumably unwanted. The Unit sets a new Target and
  switches it on. Its Link Code, Visits and history are as they were, and the deletion and the
  restoration are recorded in the history.
- **Purge** it. The row goes, with its history, its Visits and its own logo file, and its Link
  Code is **free again**: anyone may take it next. This is deliberate and cannot be undone. The
  Link Code must be typed back, and the confirmation says plainly that what is printed with that
  code will lead wherever the next Link with it does.

Only a System Administrator does either, never a Unit and never through the API. Only a Link
already deleted can be purged, so freeing a code always takes two separate decisions.

ADR-0004's reason still stands, and it is why purging is the System Administrator's alone and
the confirmation says so. A code is freed when the Organization decides that nothing printed with
it still matters, not as a side effect of tidying.

## Considered Options

- **Keep ADR-0004 unchanged** - rejected. A mistaken deletion could not be undone, a retired code
  could never serve its own Unit again, and the Deleted Links had no place to be seen.
- **Purge, but keep the code retired** - rejected. The data goes but the code stays taken. It
  answers the clutter, not the need that brought this up: to use the code again.
- **Restore with the old Target live** - rejected. The Link was deleted for a reason; sending
  people straight back to where it pointed would undo that without anyone choosing it.
- **Let a Unit Manager purge** - rejected. A code freed is a risk to the whole Organization's name,
  as ADR-0004 says. That decision belongs to the Organization.
