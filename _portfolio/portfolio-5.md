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

On a five-person team, I helped bring an ASML-donated Sankyo SR7150 reticle-handling robot and its controller back into service for Cornell students. The work covered controller power, legacy software, ROS 2 control and machine safety.

## What the work covered

* **ROS 2 migration:** moved the robot from legacy software to ROS 2, with hardware interfaces, trajectory control and state feedback in ros2_control
* **Machine safety:** integrated a safety light curtain positioned to ISO 13855 (1.65 m preliminary separation distance), with weighted stands and a prototype indicator circuit
* **Controller power:** built a custom power cable for the controller's 200/230 V, 6 A rating and checked it against the pin assignments
* **Legacy communication:** set up a Windows XP virtual machine for the original Buzz2 and 3000SPWin software, established two-way serial communication, and recovered the controller's configuration and diagnostic files
* **VLA evaluation:** [adapted VLAs from LIBERO]({{ site.baseurl }}/portfolio/portfolio-15/) to a 6-DOF UR5e for pick-and-place, with pipelines for demonstrations, data conversion and policy serving

## How ROS 2 runs the arm

ROS 2 splits a robot's software into small programs, called nodes, that send each other messages. In the demo, one node picks a block, a planner turns that into a timed path, and a controller follows the path and reports where the joints really are. Because each part only sees messages, one can be replaced without rewriting the rest.

## How the light curtain works

The curtain stops the robot when someone crosses it. ISO 13855 sets how far away it must stand, from how fast people approach, how long the robot takes to stop, and how far a hand can reach past the beams before they detect a body.
