---
title: "Magnetic-Adhesion Climbing Robot — RIP Lab"
excerpt: "Infrastructure inspection robot, supervised by A. Trimble."
demo: climber
collection: research
role: "Mobile Robotics Research Assistant · RIP Lab"
school: "University of Hawaiʻi at Mānoa"
dates: "May 2024 – Jul 2026"
gallery:
  - file: climbing-robot.jpg
    alt: "Magnetic-adhesion infrastructure inspection robot"
  - file: rip-test-rig.jpg
    alt: "Climbing robot held to a blue steel door by its magnets, with four soft kettlebells resting on its frame"
    caption: "Holding on to a steel door with 22 lb of extra weight on the robot"
  - file: rip-caster-wheel.jpg
    alt: "Swing-arm caster with a blue-taped magnetic wheel mounted under the robot frame"
    caption: "Magnetic wheel on a swing-arm caster mounted to the robot frame"
  - file: rip-wheel-lattice-test.jpg
    alt: "Black 3D-printed lattice wheel with rim magnets resting on a steel plate in a tensile testing machine"
    caption: "Wheel pull-off testing: Investigating compliant magnetic wheel designs with 95A TPU"
  - file: rip-wheel-curves.png
    alt: "Chart of pull force against height for three runs of the printed magnetic wheel, peaking between 379 and 389 N just above the plate and falling as the wheel lifts away"
    caption: "Force curves from this 95A TPU wheel test: three runs, with peaks of 379, 387 and 389 N. The shaded part is where the wheel is still pressed on the plate."
  - file: rip-wheel-test.jpg
    alt: "Magnetic wheel prototype mounted in a tensile testing machine above a steel plate"
    caption: "Verifying adhesion force for final curvature and magnet geometry design"
  - file: rip-jig-curves.png
    alt: "Chart of pull force against distance for three magnet arrays: flat peaks at 404 N, 6.25 inch curve at 276 N and 4.5 inch curve at 208 N"
    caption: "Force curves from the magnet jig, three runs each. Bending the array to a wheel's curve lowers the peak pull: 404 N flat, 276 N on a 6.25 in curve and 208 N on a 4.5 in curve."
  - file: rip-wheel-force-model.png
    alt: "Measured wheel pull-off force after the peak compared with fitted exponential and lumped reluctance models, with residuals"
    caption: "Wheel pull-off force vs. distance after the force peak: measured data with fitted exponential and lumped reluctance models"
  - file: rip-port-enclosure-cad.png
    alt: "Onshape CAD render of designed PORT electronics enclosure with custom strain relief wire design"
    caption: "Onshape CAD render of designed PORT electronics enclosure with custom strain relief wire design"
  - file: rip-battery-enclosure.jpg
    alt: "Clear battery enclosure with cells, fan, heater, and microcontroller"
    caption: "Battery enclosure testing jig with cooling fan, heating element, and I2c temperature sensor"
  - file: rip-enclosure-heat-model.png
    alt: "Measured enclosure temperature compared with a two-node lumped heat transfer model"
    caption: "Enclosure temperature vs. time: measured data and two-node lumped heat transfer model (12 V heater and fan)"
tech: ["Onshape", "MATLAB", "COMSOL", "Python"]
date: 2026-07-01
redirect_from: /portfolio/portfolio-3/
header:
  teaser: portfolio/climbing-robot.jpg
---

Designed and developed a 50-lb robot that inspects and climbs steel surfaces using magnetic adhesion, from the magnet geometry through the sensor-fusion software that keeps it stable.

The robot maps its surroundings with LiDAR and uses SLAM to avoid obstacles as it drives.

## How it holds on

The magnets only have to press the wheels against the steel. On a wall, friction from that pressure carries the weight. On a ceiling, the magnets carry it directly. The pull drops quickly as the gap to the steel grows, as the pull-off test below shows, so magnet geometry matters.

![Climbing robot held to a blue steel door by its magnets, with four soft kettlebells resting on its frame]({{ site.baseurl }}/images/portfolio/rip-test-rig.jpg)
*Load test: the robot holding on to a steel door with 22 lb of extra weight.*

## What I did

* Optimized magnetic-adhesion geometry in MATLAB and COMSOL FEA before fabrication to achieve stable vertical-surface operation, operating at speeds of 0.1 m/s.
* Rapid-prototyped robotic parts such as sensor housings and caster wheels in Onshape, produced in-house via FDM and resin 3D printing
* Built a Python/C++ ROS 2 pipeline that fuses dual 9-DOF IMU streams through an Extended Kalman Filter, visualized live in RViz2
* Built a Python tool that monitors battery-enclosure temperature within 5% of a reference sensor across a full runtime cycle

