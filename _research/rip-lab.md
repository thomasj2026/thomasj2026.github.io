---
title: "Magnetic-Adhesion Climbing Robot — RIP Lab"
excerpt: "A magnetic robot that climbs and inspects steel infrastructure, supervised by A. Zachary Trimble."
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
    caption: "Pull-off test of a compliant magnetic wheel printed in 95A TPU"
  - file: rip-wheel-curves.png
    alt: "Chart of pull force against height for three runs of the printed magnetic wheel, peaking between 379 and 389 N just above the plate and falling as the wheel lifts away"
    caption: "Force curves from this 95A TPU wheel test: three runs, with peaks of 379, 387 and 389 N. The shaded part is where the wheel is still pressed on the plate."
  - file: rip-wheel-test.jpg
    alt: "Magnetic wheel prototype mounted in a tensile testing machine above a steel plate"
    caption: "Measuring adhesion force to choose the final wheel curvature and magnet geometry"
  - file: rip-jig-curves.png
    alt: "Chart of pull force against distance for three magnet arrays: flat peaks at 404 N, 6.25 inch curve at 276 N and 4.5 inch curve at 208 N"
    caption: "Force curves from the magnet jig, three runs each. Bending the array to a wheel's curve lowers the peak pull: 404 N flat, 276 N on a 6.25 in curve and 208 N on a 4.5 in curve."
  - file: rip-wheel-force-model.png
    alt: "Measured wheel pull-off force after the peak compared with fitted exponential and lumped reluctance models, with residuals"
    caption: "Wheel pull-off force vs. distance after the force peak: measured data with fitted exponential and lumped reluctance models"
  - file: rip-port-enclosure-cad.png
    alt: "Onshape CAD render of designed PORT electronics enclosure with custom strain relief wire design"
    caption: "PORT electronics enclosure in Onshape, with custom strain relief for the wiring"
  - file: rip-battery-enclosure.jpg
    alt: "Clear battery enclosure with cells, fan, heater, and microcontroller"
    caption: "Battery enclosure test rig with a cooling fan, heater and I²C temperature sensor"
  - file: rip-enclosure-heat-model.png
    alt: "Measured enclosure temperature compared with a two-node lumped heat transfer model"
    caption: "Enclosure temperature vs. time: measured data and two-node lumped heat transfer model (12 V heater and fan)"
tech: ["Onshape", "MATLAB", "COMSOL", "Python"]
code: "https://github.com/RIPLaboratoryUH/iir-ws"
date: 2026-07-01
redirect_from: /portfolio/portfolio-3/
header:
  teaser: portfolio/climbing-robot.jpg
---

I designed and built a 50 lb robot that climbs and inspects steel structures, from the magnets in its wheels to the sensor-fusion software that tracks its orientation.

## What I did

* **Magnetic adhesion:** optimized wheel and magnet geometry in MATLAB and COMSOL before fabrication, reaching stable operation on vertical surfaces at 0.1 m/s
* **Mechanical design:** designed sensor housings, caster wheels and other parts in Onshape and made them in-house with FDM and resin 3D printing
* **State estimation:** built a Python/C++ ROS 2 pipeline that fuses two 9-DOF IMUs with an Extended Kalman Filter, shown live in RViz2
* **Thermal testing:** built a Python tool that tracks battery-enclosure temperature to within 5% of a reference sensor over a full runtime cycle

## How it holds on

Magnets around the rim of each wheel pull it against the steel. They form a Halbach array: each magnet is turned a quarter turn from the last, which strengthens the field on the side facing the steel and weakens it on the side facing the robot. On a wall, friction from that pull carries the weight. On a ceiling, the magnets carry it directly. The pull drops quickly as the gap to the steel grows, so magnet and wheel geometry decide how much the robot can carry.

![Climbing robot held to a blue steel door by its magnets, with four soft kettlebells resting on its frame]({{ site.baseurl }}/images/portfolio/rip-test-rig.jpg)
*Load test: holding on to a steel door with 22 lb of extra weight.*

## How it finds its way

The robot maps its surroundings with LiDAR and uses SLAM to avoid obstacles as it drives.
