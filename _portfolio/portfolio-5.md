---
title: "Reticle-Handling Robot Arm — ASML"
excerpt: "Restoring an ASML-donated Sankyo SR7150 reticle-handling robot for student use: controller power, legacy-software communication, ROS 2 control, and a safety light curtain."
section: experience
demo: ros
also: curtain # a second demo lower on the page
collection: portfolio
role: "Mechatronics Engineer Intern · ASML"
dates: "Aug 2026 – Dec 2026"
tech: ["ROS 2", "ros2_control", "Electrical systems", "Machine safety", "VLA evaluation"]
date: 2026-09-01
gallery:
  - file: asml-sr7150-arm.jpg
    alt: 'Sankyo SR7150 reticle-handling SCARA arm mounted on the lab table'
    caption: 'Fig. 1. Sankyo SR7150 reticle-handling robot arm on the lab table. A five-person Cornell M.Eng. team project to bring the arm back into service for student use, covering controller power, legacy-software communication, ROS 2 control, and a safety light-curtain system; figures from the team''s Fall 2026 report.'
  - file: asml-fig1.jpg
    alt: 'SC3150 controller power inlet and wiring label'
    caption: 'Fig. 2. SC3150 controller power inlet and wiring label (A, B: lines; D: ground).'
  - file: asml-fig2.jpg
    alt: 'Fabricated power cable with circular connector and NEMA L6-20P plug'
    caption: 'Fig. 3. Fabricated SC3150 power cable: four-pin circular connector to a NEMA L6-20P plug.'
  - file: asml-fig3.png
    alt: 'Room layout with the robot table, light-curtain stands, and non-physical barrier'
    caption: 'Fig. 4. Robot arm room layout with light-curtain stands and the non-physical barrier.'
  - file: asml-fig4.png
    alt: 'Cross-section schematic of a light-curtain stand'
    caption: 'Fig. 5. Safety light-curtain stand schematic: aluminum beam set in a concrete-filled bucket.'
  - file: asml-fig5.jpg
    alt: 'Aluminum beam and base plate assembly'
    caption: 'Fig. 6. Completed aluminum stand assembly.'
  - file: asml-fig6.jpg
    alt: 'Two concrete-weighted light-curtain stands'
    caption: 'Fig. 7. Completed light-curtain stands.'
  - file: asml-fig7.png
    alt: 'Prototype light-curtain circuit diagram'
    caption: 'Fig. 8. Prototype light-curtain circuit: the PNP output drives an LED indicator.'
header:
  teaser: portfolio/asml-sr7150-arm.jpg
---

Worked on bringing an ASML-donated Sankyo SR7150 reticle-handling robot and its SC3150 controller back into service for future Cornell student use, as part of a five-person team, alongside vision-language-action (VLA) evaluation for reticle handling. The work spanned controller power, legacy software and communication, robot control, and machine safety.

## How ROS 2 runs the arm

ROS 2 splits a robot's software into small programs, called nodes, that send each other messages. One node decides which block to pick up. A planner turns that into joint angles and a timed path. A controller from ros2_control follows the path and reports where the joints really are. Because each part only sees messages, the old controller could be replaced without rewriting everything around it.

## How the light curtain works

The curtain stops the robot when someone crosses it. It has to stand far enough away that the arm has stopped before a person can reach it. ISO 13855 sets that distance from how fast people approach, how long the robot takes to stop, and how far a hand can reach past the beams before they detect a body.

## What the work covered

* Restored power to the SC3150 controller with a custom power cable built to its 200/230 V, 6 A rating and checked for continuity against the controller's pin assignments
* Set up a Windows XP virtual machine for the legacy Buzz2 and 3000SPWin software and established two-way serial communication with the controller, retrieving its configuration files and diagnostic records
* Migrated the SC3000/SR7150 robot from legacy software to ROS 2, implementing hardware interfaces, trajectory control, and state feedback in ros2_control
* Integrated a safety light curtain positioned to ISO 13855 (1.65 m preliminary separation distance), with concrete-weighted stands and a prototype PNP indicator circuit
* [Adapted VLAs from LIBERO]({{ site.baseurl }}/portfolio/portfolio-15/) to a 6-DOF UR5e manipulator for pick-and-place evaluation, with scripted-demonstration, data-conversion, and policy-serving pipelines


