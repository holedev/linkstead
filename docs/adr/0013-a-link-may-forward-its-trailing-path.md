---
status: accepted
---

# A Link may forward its Trailing Path

A Link answered one address: `/gh`. Anything after it - `/gh/x` - showed the notice for an unknown
address. Some Links point at the root of something bigger, a GitHub account, a documentation site,
a shared folder, and their Units want `/gh/x` to reach `https://github.com/holedev/x` without one
Link per page.

So a Link may have **Path Forwarding**. With it, the **Trailing Path** and the visitor's query are
put onto the Target: into its path, the Target's own query first, its fragment kept last, the case
as typed. Without it, nothing changes: a Trailing Path is an unknown address, and the query is
dropped as before. It is off unless the Unit switches it on for that Link. Members switch it in the
UI, and every switch is recorded with who made it; an API Key may choose it when it creates a Link,
as it chooses the Redirect Type, and cannot switch it afterwards.

This does not loosen the flat namespace (ADR-0002). The Link Code is still the one segment after
the domain; `x` names nothing in this system and is only passed on.

**The Trailing Path never reaches above the Target's own path.** A segment that is `.` or `..`,
written plainly or encoded, or that carries an encoded `/` or `\`, makes the address unknown: the
Link would otherwise send people under the Organization's domain to someone else's page on the
same site. Within the Target's path, though, it reaches anything. A Target at the root of a site
lets anyone make an address under the Organization's domain that leads to any page there. That is
allowed, since it is what a Unit pointing at its own site wants, and the UI says so beside the
switch.

Whatever the Link is - switched off, expired, deleted, warning of an unsafe Target, behind a
password - an address through it is the same. The Safety Check looks at the Target alone: asking
Google about every address a visitor makes up would spend the quota on strangers' inventions and
delay every redirect. A preview fetcher reads the forwarded page, not the Link's own preview, which
describes the Link's Target and not `x`.

## Considered Options

- **Every Link forwards** - rejected. A Link printed for one page gains, unasked, an address for
  every string a visitor types, and sends mistyped ones to the Target site's own error page,
  counted as Visits.
- **Counting the first segment of the Trailing Path** - rejected. It is the first thing kept that
  a visitor typed, which can carry a token or an email address, and a stranger can make up as many
  as they like. Checking that the forwarded page exists before counting it would bound that, but
  a login-walled page looks missing to the Worker, and each new segment costs a request to the
  Target's site.
- **Forbidding Path Forwarding on a Target at the root of a site** - rejected. A Unit pointing at
  its own site is the common case, and the risk is its own to take once told.
