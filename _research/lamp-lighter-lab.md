---
title: "Graduate Research Assistant — Lamp Lighter Lab"
excerpt: "Using hardware, control and reinforcement learning to study how animals of different sizes hop with their tails, supervised by Steve Heim."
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

I use hardware, control and reinforcement learning to study how animals move with their tails, and how that changes with the size and shape of the body and tail. I work on two- and four-legged robots, supervised by Steve Heim.

## Built to follow a speed

The demo compares a starting design with one found by optimizing the body, tail, leg stiffness, motors and controller gains together. Both have 30 cm legs. I gave both the same 48 tests of 30 seconds each, with a speed command that kept changing between 0 and 3 m/s:

- **Starting design:** fell in 47.
- **Optimized design:** fell in none, and stayed within 0.05 m/s of the command on average. It holds 3 m/s, about 10 leg lengths per second.

The biggest changes were legs about six times stiffer and knee motors moved up to the hip, which makes the legs lighter to swing. The tail matters too: without it, the optimized robot fell in 7 of the 48.

## Steering with the tail

In the air there is nothing to push against, so when the tail sweeps one way the body turns the other way. The feet then hold the body in place while the tail starts swinging back, and the robot turns again on a later hop. Kangaroo rats use their tails in a similar way when they leap from predators.

- **Turning:** the robot turned to random headings at up to 1.5 m/s and usually ended within 1° of the target.
- **Recovering:** after a sideways knock, the tail brings it back on course in about a second. With the tail held still, it stays 4 to 11° off.
- **A different body:** the search for steering doubled the tail length, from 26 cm to about 51 cm. The best tail depends on the job.

## Why the body, tail and controller go together

A red kangaroo's tail is about three quarters as long as its head and body. A kangaroo rat's is about one and a half times as long. In the demo's body and tail map, with one controller for every robot, smaller bodies need longer tails to keep hopping.

The controller matters just as much. I tested 72 pairs of body size and tail length in simulation, at a target of 0.5 m/s:

- **One controller for all of them:** 22 pairs met the hopping target.
- **A controller tuned to each one:** 47 pairs met it. The largest bodies still missed because they overworked the motors.

Designing the body first and the controller afterwards would rule out many designs that work. Concurrent optimization searches over both together.

## How the robot works

- **Legs:** both legs push off together, like a kangaroo's. The controller makes each leg act as a spring, and places the feet to hold the speed.
- **Tail, up and down:** this joint counters the swing of the legs and keeps the body level.
- **Tail, side to side:** this joint steers. It stays still in the speed demo, where the robot can't turn.
- **Simulation:** I wrote the model and controller in Python with MuJoCo. The demo runs the same model in your browser.

## Slip and Slide

In the same lab I work on [Slip and Slide]({{ site.baseurl }}/research/slip-and-slide/), which teaches a robot dog to slide on purpose on low-friction ground.
