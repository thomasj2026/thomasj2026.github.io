---
title: "4-DOF Pick-and-Place Robot Arm — Lynxmotion AL5A"
excerpt: "Inverse kinematics and straight-line trajectory control for a 4-DOF arm performing pick-and-place tasks."
demo: arm
collection: portfolio
role: "ME 452 Course Project · University of Hawaiʻi at Mānoa"
dates: "Aug 2025 – Dec 2025"
tech: ["Arduino / C++", "Inverse kinematics", "Jacobian analysis", "Trajectory planning"]
date: 2025-12-01
gallery:
  - file: al5a-arm-3d.png
    alt: "3D render of a 4-DOF arm with base, shoulder, elbow and wrist servos, posed by the inverse kinematics over a block"
    caption: "Blender render of the arm built from Lynxmotion CAD parts (L1 = 93, L2 = 107, L3 = 85 mm) posed by the closed-form IK for the wrist target (150, 60, 55) mm"
  - file: al5a-kinematics.png
    alt: "Top and side view kinematic diagrams of the AL5A arm with link lengths and joint angles"
    caption: "Kinematic model: base yaw θ1, shoulder θ2, elbow θ3; L1 = 93 mm, L2 = 107 mm, L3 = 85 mm"
  - file: al5a-workspace.png
    alt: "Reachable wrist-point workspace in the arm plane with pick, place, and home targets marked"
    caption: "Wrist-point workspace with shoulder and elbow inside 0–180°, with home and the block 1 approach target"
  - file: al5a-ik-trajectory.png
    alt: "3D plot of the commanded straight-line path and a plot of servo commands over the full program"
    caption: "Commanded Cartesian path and the IK servo commands over the two-block pick-and-place program"
  - file: al5a-jacobian-ellipses.png
    alt: "Velocity and force manipulability ellipses drawn at the wrist for five arm poses"
    caption: "Jacobian velocity (v = J q̇) and force (τ = Jᵀ F) ellipses at five poses along the block 1 approach"
  - file: al5a-manipulability.png
    alt: "Heatmap of manipulability across the workspace with the program path overlaid"
    caption: "Manipulability |det J| across the workspace, with the block 1 approach overlaid"
  - file: al5a-velocity-force.png
    alt: "Joint rates from the inverse Jacobian and static joint torques per newton along the block 1 approach"
    caption: "Approach to block 1 at 35 mm/s: joint rates from q̇ = J⁻¹ v (checked against the IK) and static torques from τ = Jᵀ F"
header:
  teaser: portfolio/al5a-arm-3d.png
---

Programmed a [Lynxmotion AL5A](https://wiki.lynxmotion.com/info/wiki/lynxmotion/view/ses-v1/ses-v1-robots/ses-v1-arms/al5a-arm-rev-2-1/) 4-DOF robot arm (base, shoulder, elbow, wrist, plus a gripper) on an Arduino to pick up two blocks and place them at a drop-off location.

## How it works

The program gives the wrist a target position. The base angle comes straight from x and y. The shoulder, elbow and wrist then form a triangle with two known sides, 93 mm and 107 mm, so the shoulder and elbow angles have an exact solution. The wrist servo cancels the other two angles so the gripper keeps its pitch.

## What I did

* Derived closed-form inverse kinematics that map a target wrist position (x, y, z) to base, shoulder, and elbow angles, with the wrist servo set from the shoulder and elbow angles to hold the gripper's pitch constant
* Moved the gripper along straight Cartesian lines by interpolating each move into 200 IK steps, giving smooth, constant-speed motion between the pick and place points
* Analyzed the arm's workspace, manipulability, and Jacobian velocity and force behavior along the programmed path

