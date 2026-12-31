---
title: "Vision-Language-Action Models for 6-DOF Arms using LIBERO"
excerpt: "A LIBERO simulation framework for collecting data, training and testing vision-language-action policies on a 6-DOF UR5e instead of the 7-DOF Franka Panda."
section: experience
demo: vla
collection: portfolio
role: "Software Engineer Intern · ASML"
dates: "Fall 2026"
tech: ["Python", "LIBERO", "robosuite / MuJoCo", "LeRobot / SmolVLA", "Inverse kinematics"]
date: 2026-11-08
gallery:
  - file: vla-scene.jpg
    alt: 'UR5e with a Robotiq gripper holding a black bowl by its rim above a plate'
    caption: 'The browser demo from this page: a UR5e with a Robotiq 2F-85 carrying a bowl to the plate. This is a rendering of the demo, not a frame from the simulator.'
header:
  teaser: portfolio/vla-scene.jpg
---

LIBERO is a simulation benchmark for robot policies that follow written instructions, and it is built around one arm, the 7-DOF Franka Panda. During my ASML internship I built a framework that runs its tasks on 6-DOF arms, starting with a UR5e. It covers the whole path from simulating a task to collecting demonstrations, training a vision-language-action (VLA) policy and testing it. It is simulation only.

## What I built

* **LIBERO on 6-DOF arms:** the framework generates the robot classes LIBERO needs, so its tasks load with a UR5e and a Robotiq 2F-85 gripper. Another arm can be added with a config file and a calibration step
* **The same starting point:** inverse kinematics puts the UR5e gripper at the Panda's home pose to within 0.02 mm, and LIBERO's 50 fixed layouts per task are copied into the new scene, so every policy faces the same tests
* **A working gripper:** the simulated Robotiq 2F-85 jammed half closed because its fingers hit each other, which I fixed with contact exclusions
* **Demonstration pipeline:** a scripted pick-and-place expert performs the tasks and records each successful run as training data
* **Training pipeline:** a converter turns the demonstrations into a LeRobot dataset, and a notebook fine-tunes SmolVLA on a cloud GPU
* **Policy server:** any policy, learned or scripted, can plug in through one interface, and the evaluator runs it on the fixed layouts and saves videos

The simulator, demonstrations and evaluation are working. The training pipeline is written, and the next step is collecting the first full UR5e dataset and training on it.

## How it works

1. **Set the scene:** the simulator loads a LIBERO task, places the objects in one of the fixed layouts and moves the arm to its starting pose
2. **Observe:** the policy receives two camera images, one of the scene and one from the wrist, along with the gripper's position, rotation and finger widths, and a sentence such as "put the bowl on the plate"
3. **Act:** it returns seven numbers: how far to move the gripper in three directions, how far to turn it about three axes, and whether to open or close it
4. **Repeat:** a policy can plan several steps at once. The arm carries out some of them, then the policy looks again and makes a new plan

**Why it works on a different arm:** the seven numbers describe the gripper, not the joints. The controller works out the joint motion, so the action format stays the same when the arm changes.

**Why the policy runs separately:** the simulator and the training tools need conflicting software versions. The policy runs in its own Python environment, or on another machine with a GPU, and talks to the simulator over a websocket.

The other half of the internship was bringing a [reticle-handling robot arm]({{ site.baseurl }}/portfolio/portfolio-5/) back into service.
