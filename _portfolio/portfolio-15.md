---
title: "Vision-Language-Action Models for 6-DOF Arms using LIBERO"
excerpt: "A LIBERO simulation framework that runs, collects data for and evaluates vision-language-action policies on a 6-DOF UR5e instead of the 7-DOF Franka Panda."
section: experience
demo: vla
collection: portfolio
role: "Mechatronics Engineer Intern · ASML"
dates: "Fall 2026"
tech: ["Python", "LIBERO", "robosuite / MuJoCo", "LeRobot / SmolVLA", "Inverse kinematics"]
date: 2026-11-08
gallery:
  - file: vla-scene.jpg
    alt: 'UR5e with a Robotiq gripper holding a black bowl by its rim above a plate'
    caption: 'Fig. 1. The browser demo from this page: a UR5e with a Robotiq 2F-85 carrying a bowl to the plate. This is a rendering of the demo, not a frame from the simulator.'
  - file: vla-scripted-expert.png
    alt: 'Bar charts of scripted-expert successes per task for the LIBERO Spatial, Object and Goal suites'
    caption: 'Fig. 2. Scripted expert with the UR5e and Robotiq 2F-85 in the framework, using the fixed LIBERO layouts and time limits: 46% on Spatial, 18% on Object, 17% on Goal. The expert reads object positions from the simulator. It is not a VLA.'
header:
  teaser: portfolio/vla-scene.jpg
---

LIBERO is a simulation benchmark for robot policies that follow written instructions, and it is wired to one arm, the 7-DOF Franka Panda. During my ASML internship I built a framework that runs its tasks on a 6-DOF UR5e, collects demonstrations for that arm, and evaluates vision-language-action (VLA) policies on it.

## What I built

* **Support for any 6-DOF arm:** the framework generates the robot classes LIBERO needs, so every task file loads with the new arm
* **Matching start pose:** inverse kinematics puts the UR5e gripper at the Panda's home pose to within 0.02 mm
* **Matching test layouts:** object, drawer and door positions from LIBERO's 50 fixed layouts per task are copied into the UR5e scene
* **A working gripper:** the simulated Robotiq 2F-85 jammed half closed because its fingers hit each other, which I fixed with contact exclusions
* **New demonstrations:** a scripted expert records UR5e demos in the same file layout as the Panda-only originals
* **Policy serving:** the model runs in its own Python environment, or on another machine, and talks to the simulator over a websocket

## How it works

A VLA policy receives two camera images, the robot's state and a sentence such as "put the bowl on the plate". It returns seven numbers: how far to move and turn the gripper, and whether to open or close it. Those numbers describe the gripper, not the joints, so the action format stays the same when the arm changes.

For SmolVLA, the route is to collect UR5e demos, convert them to a LeRobot dataset, fine-tune on a cloud GPU, and serve the checkpoint back to the simulator.

## Scripted expert results

The scripted expert checks what the arm can reach and generates training data. It is not a learned policy, and there are no VLA success rates here.

* **Success rate:** 23 of 50 episodes on LIBERO Spatial, 9 of 50 on Object and 4 of 24 on Goal
* **What worked:** two Spatial tasks succeeded every time
* **What did not:** bowls in or on the cabinet never succeeded, and tall, light bottles tipped over because the gripper has only a few millimeters of clearance
* **Effect on training data:** only successful runs are saved, so a low rate means more attempts, not bad data

The other half of the internship was bringing a [reticle-handling robot arm]({{ site.baseurl }}/portfolio/portfolio-5/) back into service.
