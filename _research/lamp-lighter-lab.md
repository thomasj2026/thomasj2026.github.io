---
title: "Graduate Research Assistant — Lamp Lighter Lab"
excerpt: "Concurrent optimization of robotic hardware and control for bipedal and quadrupedal robots, supervised by Steve Heim."
demo: hopper
collection: research
role: "Graduate Research Assistant · Lamp Lighter Lab"
school: "Cornell University"
dates: "Nov 2026 – Present"
tech: ["Reinforcement learning", "MuJoCo", "PyTorch"]
date: 2026-11-01
gallery:
  - file: lamp-lighter-lab.png
    alt: "LampLighter Lab logo: a line-drawn street lamp above the words LampLighter Lab and the motto Build the light"
  - text: "More images coming soon"
header:
  teaser: portfolio/lamp-lighter-lab-teaser.png
---

Working on concurrent optimization of robotic hardware and control for bipedal and quadrupedal robots, supervised by Steve Heim.

### Why design both together

A robot's legs and its controller depend on each other. In the running model above, a stiffer leg needs a steeper landing angle to stay up, so the best controller for one leg makes another leg fall. Choosing the hardware first and tuning the controller afterwards can miss pairs that would have worked well. Concurrent optimization searches over both at the same time.

### Where a tail helps

When the leg swings forward in the air, the body tips back. A tail that swings the other way cancels that, so the body stays level. It also adds weight, which is one more reason to choose the hardware and the controller together.

### Slip and Slide

In the same lab I work on [Slip and Slide]({{ site.baseurl }}/research/slip-and-slide/), which teaches a robot dog to slide on purpose on low-friction ground.
