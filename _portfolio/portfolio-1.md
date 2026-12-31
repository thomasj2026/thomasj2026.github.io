---
title: "Autonomous Surface Vessel — Team Kanaloa"
excerpt: "A 400-lb self-righting unmanned surface vessel built for littoral zone surveying."
top: 1
demo: vessel
also: cutaway # a second demo lower on the page
collection: portfolio
role: "Lead Systems Engineer · Team Kanaloa"
school: "University of Hawaiʻi at Mānoa"
dates: "Aug 2025 – May 2026"
tech: ["ROS2", "C++", "PID control", "FEA", "Gazebo", "Sensor Fusion"]
gallery:
  - file: kanaloa-usv.jpg
    alt: "Team Kanaloa autonomous surface vessel on the water at sand island"

  - file: kanaloa-poster.jpg
    alt: "Team Kanaloa project poster"
    caption: "Project poster: RIP-C, an unmanned surface vessel for littoral zone surveying"

  - file: kanaloa-hull-fea.png
    alt: "Hull FEA results table with von Mises stress plots for wave impacts on the top, front, and side of the hull"
    caption: "Hull FEA under wave impacts on the top, front, and side"

  - file: kanaloa-motor-mount-sketch.png
    alt: "Dimensioned Onshape sketch of the motor mount with a 30 degree angle"
    caption: "Motor mount sketch in Onshape, with 30° stress cones around the 1/4-20 bolts for a watertight seal"

  - file: kanaloa-enclosure.jpg
    alt: "Sealed sensor enclosure with antenna and cable gland"
    caption: "Watertight enclosure for the GPS and IMU localization sensors"

  - file: kanaloa-enclosure-open.jpg
    alt: "Open enclosure showing the sensor board"
    caption: "Inside the enclosure: Teensy 4.1, Zed F9P GPS receiver, and BNO055 IMU on a custom PCB"

  - file: kanaloa-electrical-power.jpg
    alt: "Electronics box power section with main bus bars, 200 A T-fuse, batteries, and PLA mounting boards"
    caption: "Electrical assembly: main bus, 200 A T-fuse, batteries, and PLA mounting boards"

  - file: kanaloa-electrical-integration.jpg
    alt: "Electronics box with ESCs, Teensy 4.1, cooling fan, breakers, Ubiquiti Prism, POE injector, router, NUC, and buck converters"
    caption: "Electrical integration: ESCs, Teensy 4.1, breakers, Ubiquiti Prism, POE injector, GL.iNet router, ASUS NUC, and buck converters"

  - file: kanaloa-sector-antenna.jpg
    alt: "Sector antenna mounted on a black tripod"
    caption: "Sector antenna for field testing, paired with the Ubiquiti Prism on board for land-to-boat communications"

  - file: kanaloa-pcb.png
    alt: "KiCad layout of the custom localization PCB"
    caption: "Custom PCB layout in KiCad"

  - file: kanaloa-pcb-alt.png
    alt: "Alternate view of the custom localization PCB"
    caption: "Custom PCB, second view"

  - file: kanaloa-ros-control.png
    alt: "ROS 2 motorcontrol node graph"
    caption: "ROS 2 control graph: /cmd_vel to the port and starboard motor controllers"

  - file: kanaloa-ros-localization.png
    alt: "ROS 2 localization node graph"
    caption: "ROS 2 localization graph: GPS and IMU fused through local and global EKFs"

  - file: kanaloa-gps-path.png
    alt: "Field test path on a campus map"
    caption: "Field test path from start to end on the campus map"

  - file: kanaloa-sim-forward.png
    alt: "Gazebo simulation compared with the Fossen model for a forward maneuver"
    caption: "Gazebo simulation vs. Fossen hydrodynamic model: forward maneuver"
    
  - file: kanaloa-sim-turn.png
    alt: "Gazebo simulation compared with the Fossen model for a right turn"
    caption: "Gazebo simulation vs. Fossen hydrodynamic model: right turn while moving forward"
date: 2026-05-01
header:
  teaser: portfolio/kanaloa-usv.jpg
---

I led systems engineering on a 400 lb unmanned surface vessel built for littoral zone surveying, from its self-righting hull to the software that lets it navigate on its own.

## What I did

* **Hull:** compared composite layups (XPS foam core, 10 oz fiberglass, marine-grade epoxy) with FEA to reach a factor of safety of 5 in 4-foot waves
* **Localization:** implemented an Extended Kalman Filter that fuses GPS and IMU data with RTCM corrections for centimeter-level real-time positioning
* **Control:** modeled the vessel in URDF and validated the C++ PID control and autonomy stack in Gazebo before on-water testing
* **Drivers:** wrote low-level ROS 2 drivers and hardware interfaces (I2C, UART, SPI, USB) for the vessel's sensors and electronics
* **Cooling:** built an aluminum plate into the bottom of the hull to cool the electronics passively

## How it works

**Self-righting:** the heavy parts sit low, so when the hull rolls over, its own weight pulls it back upright. The cutaway below shows how the batteries sit at the very bottom.

**Steering:** two thrusters sit side by side at the stern, and running them at different speeds turns the vessel. A ROS 2 node turns velocity commands into port and starboard motor commands.

**Localization:** GPS and IMU data are fused through a local and a global EKF. In the demo, the controller steers by that kind of estimate, so when GPS is lost, small errors add up and the vessel heads for the wrong place.
