---
title: "Slip and Slide: Learned Sliding for a Robot Dog"
excerpt: "Teaching a Unitree Go2 robot dog to slide on purpose, so it can move and stop on low-friction ground."
demo: slide
collection: research
role: "Graduate Research Assistant · Lamp Lighter Lab"
school: "Cornell University"
same_role: true # listed under the project before it, without repeating the role
dates: "Nov 2026 – Present"
tech: ["Reinforcement learning (PPO)", "MuJoCo Warp", "PyTorch", "State estimation", "Unitree Go2"]
code: "https://github.com/Echo-Lee/MAE5110-LeggedRobot-Project/tree/ti237CU/warp-cuda-graph"
date: 2026-10-31
redirect_from: /portfolio/portfolio-10/
gallery:
  - file: unitree-go2.jpg
    alt: "Unitree Go2 quadruped robot walking on snow, side view"
    caption: 'The robot model we used, a Unitree Go2. This is not our robot. Photo: HotNews Romania, <a href="https://commons.wikimedia.org/wiki/File:Unitree_Go2_of_Salvamont_side_view.jpg">CC BY 3.0</a>'
header:
  teaser: portfolio/unitree-go2.jpg
---

Most walking robots treat a slip as a mistake. Slip and Slide teaches a robot dog to use it: push with some feet, let the others glide, and brake with a controlled slide.

## How it works

* **Push and glide:** each leg has its own clock. In the push half, the foot drives the robot. In the glide half, it can stay on the ground if dragging it costs little, which is true on ice and false on a dry floor. The policy learns when to do which.
* **Feeling the floor:** the robot has no friction sensor. A small network reads half a second of motion, joint and torque data and estimates friction and body speed. It learns alongside the policy.
* **A speed it can keep:** on slippery ground the robot cannot speed up or stop quickly, so its target speed changes only as fast as the estimated friction allows.
* **Steering a slide:** the robot can also change its heading while it slides. Turning and braking share the same friction, so a turning slide runs longer than a straight one. At least half of the friction is always kept for braking.
* **Practice on many floors:** in simulation the friction ranges from 0.05, like wet ice, to 1.0. It can change partway through a run and differ between feet.
* **Shoves:** training pushes the robot every 5 seconds, changing its speed by up to 0.5 m/s, so it learns to recover while its feet slip.

## What I worked on

Slip and Slide is part of my research with the Lamp Lighter Lab, alongside [concurrent optimization]({{ site.baseurl }}/research/lamp-lighter-lab/). It is a team project that began in Cornell's MAE 5110 course and builds on the lab's BigRedGym training code. My commits include:

* Replaying the simulator's physics as recorded GPU graphs, which made training about 4 to 6 times faster
* Debugging the policy on the robot and moving control to 50 Hz, a rate its onboard computer can hold
* Training with up to 40 ms of motor delay, based on logs from the robot
* Training from the way the real robot stands, including starts from rest
