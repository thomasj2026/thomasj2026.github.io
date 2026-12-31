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
---

Most walking robots treat a slip as a mistake. Slip and Slide teaches a robot dog to use it: push with some feet, let the others glide, and brake with a controlled slide.

## What I worked on

This is a team project that began in Cornell's MAE 5110 course and builds on the Lamp Lighter Lab's BigRedGym training code. It sits alongside my [concurrent optimization]({{ site.baseurl }}/research/lamp-lighter-lab/) research in the lab. My work includes:

* **Estimating speed and friction:** created and trained a neural network that estimates the robot's speed and the floor's friction from half a second of sensor history. It cut forward-speed error 7 times, from 0.46 to 0.065 m/s RMSE, compared with always guessing the average speed
* **Settling quickly:** the friction estimate and the robot's body both settle within half a second
* **Using only onboard sensors:** fine-tuned the PPO policy on the network's estimates instead of the simulator's exact values, so it can run on a robot that can't measure them directly
* **Faster training:** replayed the simulator's physics as recorded GPU graphs, making training about 4 to 6 times faster
* **Running on the robot:** debugged the policy on hardware and moved control to 50 Hz, a rate the onboard computer can hold
* **Closing the sim-to-real gap:** trained with up to 40 ms of motor delay, based on robot logs, and from the way the real robot stands

## How it works

* **Push and glide:** each leg has its own clock. A foot drives the robot, then glides if dragging it costs little, which is true on ice and false on a dry floor
* **Feeling the floor:** with no friction sensor, a small network estimates friction and body speed from half a second of motion, joint and torque data
* **A speed it can keep:** the target speed changes only as fast as the estimated friction allows
* **Steering a slide:** turning and braking share the same friction, and at least half is always kept for braking
* **Practice on many floors:** in simulation, friction ranges from 0.05, like wet ice, to 1.0, and can change mid-run or differ between feet
* **Shoves:** training pushes the robot every 5 seconds, by up to 0.5 m/s, so it learns to recover while its feet slip
