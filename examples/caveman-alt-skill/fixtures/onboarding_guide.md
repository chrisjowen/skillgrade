# Engineer Onboarding Guide

Welcome to the team. This guide describes everything a newly hired engineer is
expected to complete during their first two weeks, who is responsible for each
step, and the gates that must be cleared before you can be trusted with
production responsibilities. Read it in full on day one and revisit it at the
end of each week to confirm you are on track.

## Goals

By the end of onboarding you should be able to: check out and build every
service you own, open and merge a pull request through the standard review
process, respond to a low-severity alert without supervision, and explain the
high-level architecture of the platform to another engineer. Onboarding is
designed to take **two weeks** of full-time effort. If you fall behind because
of meetings, holidays, or hardware delays, tell your manager early so the
schedule can be adjusted rather than silently skipped.

## Week 1: Environment and context

The first week is about getting set up and building a mental model of the
system. Concretely, you will:

- Set up your laptop using the standard provisioning script. This installs the
  toolchain, configures VPN access, and registers your SSH keys.
- Request access to the code repositories. Repository access **requires manager
  approval** and is granted per team, so request only the repos you need.
- Read the architecture docs in the `docs/` folder, end to end. Pay particular
  attention to the request lifecycle and the data ownership boundaries between
  services.
- Attend the three onboarding sessions: security basics, the deployment
  pipeline walkthrough, and the on-call expectations briefing.

By Friday of week one you should have a local build of your primary service
running and passing its unit tests.

## Week 2: Hands-on practice

The second week moves from reading to doing. You will:

- Shadow **two incident response rotations**. Sit with the primary responder,
  watch how they triage alerts, and ask questions afterwards rather than during
  the active incident.
- Pair with an assigned mentor on a starter ticket. The goal is to ship one
  small, real change to production through the normal review and release flow.
- Run the deployment pipeline yourself, under supervision, so the mechanics are
  familiar before you ever do it during an incident.

## On-call readiness

On-call is the point where mistakes have real customer impact, so it is gated
carefully. You may join the **on-call** rotation only after **all** of the
following are true:

1. **Manager approval** has been recorded.
2. **Two incident shadows** have been completed and signed off by the primary
   responder you shadowed.
3. You have passed the on-call quiz, which covers escalation paths, severity
   levels, and the rollback procedure.

Do **not** take a primary on-call shift before every item above is complete. If
you are ever paged and unsure how to proceed, escalate immediately — escalating
early is always preferred over guessing.

## Getting help

Your manager owns your onboarding plan, your mentor owns your day-to-day
questions, and the `#eng-onboarding` channel is monitored for anything that
falls between the two. There is no penalty for asking questions; the only
mistake is staying blocked in silence.
