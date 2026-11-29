---
status: accepted
---

# A Target may be exempted from the Safety Check

Every Target is looked up in Google Safe Browsing when it is set and again each day. A Link under
the Organization's domain that leads to a phishing page borrows the Organization's name, so a
listed Target is refused, and a Link whose Target becomes listed warns its visitors instead of
sending them on.

Google is sometimes wrong. A file host, a conference platform, the Organization's own subdomain
can be listed for a while, and every poster carrying a Link to it then shows visitors a warning
nobody can lift. So a **System Administrator** may give one Link a **Safety Exemption**: their word
that its current Target is safe.

The exemption is narrow on purpose:

- **Only a System Administrator gives or withdraws it**, never a Member or a Unit Manager, and
  never through the API. The risk of a phishing page under the Organization's domain is the
  Organization's, not one Unit's.
- **It is for the Target the Link has when it is given.** Changing the Target ends it, and the new
  Target is checked like any other. An exemption is never a standing licence for whatever the Link
  is pointed at next.
- **The Link is still checked.** Its mark is kept up to date every day; only the warning is left
  out. The System Administrator can see whether Google still lists it, and withdraw the exemption
  once it does not.
- Giving it, withdrawing it and its end through a change of Target are recorded in the Link's
  history with who did it.

A listed Target that a person enters in the UI is still refused, but they may save it anyway: the
Link is then an Unsafe Link from the start, warning its visitors until a System Administrator
exempts it. Without that, a false listing on the day a Link is made would leave nothing to exempt.
An API Key cannot save a listed Target.

## Considered Options

- **Members switch the check off for their own Links** - rejected. It is exactly the hole the check
  closes: anyone able to create a Link could put a phishing page under the Organization's name.
- **An exemption bound to the Link, or to the Target's host** - rejected. Either survives a change
  of Target, so one exemption given for a false listing would wave through what comes after it.
- **An exempt Link is no longer looked up** - rejected. Nobody would learn when Google stopped
  listing it, and the exemption would outlive its reason.
- **No exemption: the visitor can already choose to go on** - rejected. A warning on every opening
  of a printed QR is a cost the Unit cannot end, for a listing it knows to be wrong.
