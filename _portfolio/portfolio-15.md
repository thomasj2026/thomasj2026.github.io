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

Part of my ASML internship was evaluating vision-language-action (VLA) policies for a UR5e. LIBERO is a simulation benchmark for robot policies that follow written instructions. It is wired to one arm, the 7-DOF Franka Panda. This framework runs its tasks with a 6-DOF arm, a UR5e by default, collects demonstrations for that arm, and evaluates VLA policies on it.

## How it works

A VLA policy gets two camera images, the robot's state and a sentence such as "put the bowl on the plate". It returns seven numbers: how far to move and turn the gripper, and whether to open or close it. Those numbers describe the gripper, not the joints, so the action format stays the same when the arm changes. What changes is reach, wrist motion and how the arm looks to the cameras.

## What had to be fixed for a new arm

* **Robot classes:** LIBERO only knows the Panda, so the framework generates the classes for any 6-DOF arm and every task file loads with it
* **Start pose:** inverse kinematics puts the UR5e gripper at the Panda's home pose, within 0.02 mm
* **Test layouts:** the 50 fixed layouts per task are saved as Panda states, so object, drawer and door positions are copied into the UR5e scene
* **Gripper:** the simulated Robotiq 2F-85 jammed half closed because its fingers hit each other, which contact exclusions fix
* **Demonstrations:** the LIBERO demos are Panda only, so a scripted expert records new ones in the same file layout

## Plugging in a policy

The model runs in its own Python environment, or on another machine, and talks to the simulator over a websocket. The client uses the openpi message format by default. Any other model needs one function that takes an observation and returns an action or a chunk of actions.

For SmolVLA, the route is to collect UR5e demos, convert them to a LeRobot dataset, fine-tune in a cloud GPU notebook that can resume from its last checkpoint, then serve the checkpoint back to the simulator.

## Scripted expert results

The scripted expert succeeded in 23 of 50 episodes on LIBERO Spatial, 9 of 50 on Object and 4 of 24 on Goal. It checks what the arm can reach and generates training data. It is not a learned policy, and there are no VLA success rates here.

* Two Spatial tasks worked every time. Bowls in or on the cabinet never did
* Tall, light bottles and cans tip over during the approach, because the gripper has only a few millimeters of clearance around them
* Only successful runs are saved as demos, so a low rate means more attempts, not bad data

The other half of the internship was bringing a [reticle-handling robot arm]({{ site.baseurl }}/portfolio/portfolio-5/) back into service.
